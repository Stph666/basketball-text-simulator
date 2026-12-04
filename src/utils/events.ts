// ============================================================
// 事件过滤引擎（纯函数）
// 严格的短路执行顺序：stage(粗筛) -> gamePhase(粗筛) -> condition(精筛)
// 低成本检查前置，昂贵的自定义条件函数最后执行，降低性能开销
//
// 2026-12-04 重构（抽取质量）：
// - weightedPick 由「排序截断」改为真正的「无放回加权抽样」
// - 加入触发疲劳：同一事件在生涯中触发越多，权重越低，避免少数事件霸榜
// - 加入稀有度闸门：越稀有的事件越难被放行，保证 rare/epic/legendary 的稀缺感
// - SLOT_QUOTAS 扩容 + selectEvents 真正使用 min/max，让每赛季事件数有上下限
// ============================================================

import type { Player, CoreAttribute, GameEvent, EventCategory, EventRarity } from '../types';
import { GAME_CONFIG } from '../config/game-data';
import { EVENT_LIBRARY } from '../config/events';
import { random } from './random';

/** 计算当前阶段已过年数 */
export function calcYearsInStage(player: Player): number {
  const stage = player.careerStage;
  if (stage === 'highSchool') {
    return player.currentSeason;
  } else if (stage === 'college') {
    return player.currentSeason - GAME_CONFIG.highSchoolYears;
  } else if (stage === 'youth_2nd') {
    return player.currentSeason - GAME_CONFIG.highSchoolYears;
  } else if (stage === 'cba') {
    return player.currentSeason - GAME_CONFIG.highSchoolYears - GAME_CONFIG.cbaYouthYears;
  } else {
    // nbaRookie, nba, euroleague, freeAgent: currentSeason 已在进入职业时重置
    return player.currentSeason;
  }
}

/** 事件池过滤：按短路顺序依次执行三级过滤，再补充其余标量校验 */
export function filterEvents(
  player: Player,
  eventTriggerCounts: Record<string, number> = {},
  gamePhase?: 'regular_season' | 'offseason' | 'playoffs' | 'hs_season' | 'hs_aau' | 'chbl',
  silent: boolean = true
): GameEvent[] {
  const stage = player.careerStage;
  const age = player.age;
  const ovr = player.ovr;
  const yearsInStage = calcYearsInStage(player);

  const result = EVENT_LIBRARY.filter(ev => {
    // 1. stage 粗筛：阶段不匹配，直接短路
    if (!ev.stage.includes(stage)) return false;

    // 2. gamePhase 粗筛：赛季阶段不匹配，直接短路（未设置则不过滤）
    if (ev.gamePhase && gamePhase && ev.gamePhase !== gamePhase) return false;

    // 3. condition 精筛：自定义条件函数开销最高，最后执行
    if (ev.condition && !ev.condition(player)) return false;

    // ===== 其余标量过滤（廉价比较，兜底校验） =====
    if (ev.region && ev.region !== player.origin.region) return false;
    if (ev.minAge !== undefined && age < ev.minAge) return false;
    if (ev.maxAge !== undefined && age > ev.maxAge) return false;
    if (ev.minOvr !== undefined && ovr < ev.minOvr) return false;
    if (ev.maxOvr !== undefined && ovr > ev.maxOvr) return false;
    if (ev.minSeasonInStage !== undefined && yearsInStage < ev.minSeasonInStage) return false;
    if (ev.requireAttr) {
      const attrVal = player.attributes[ev.requireAttr.attr as CoreAttribute];
      if (attrVal < ev.requireAttr.min) return false;
    }
    // maxTriggersPerCareer 校验：已达生涯触发上限则剔除
    if (ev.maxTriggersPerCareer !== undefined && (eventTriggerCounts[ev.id] || 0) >= ev.maxTriggersPerCareer) {
      return false;
    }
    return true;
  }) as GameEvent[];

  if (!silent) {
    console.log(`[filterEvents] 阶段=${stage} 候选事件=${result.length}`);
  }
  return result;
}

// ========== 槽位配额定义 ==========
/** 各分类的独立槽位配额（2026-12 扩容：从每槽 1 个提升为 1~2 个，让赛季信息量更足） */
interface SlotQuota {
  /** 该分类每赛季最少抽取数（有可用事件时） */
  min: number;
  /** 该分类每赛季最多抽取数 */
  max: number;
}

const SLOT_QUOTAS: Record<EventCategory, SlotQuota> = {
  discipline: { min: 1, max: 1 },    // 每赛季必出 1 个
  opportunity: { min: 0, max: 2 },   // 质变机会 0~2 个
  match: { min: 0, max: 2 },         // 比赛相关 0~2 个
  daily: { min: 0, max: 2 },         // 日常事件 0~2 个
  career: { min: 0, max: 2 },        // 职业节点 0~2 个
};

/** 稀有度放行概率：越稀有的事件越不容易被抽到 */
const RARITY_GATE: Record<EventRarity, number> = {
  common: 1.0,
  uncommon: 0.85,
  rare: 0.5,
  epic: 0.28,
  // 2026-12-04 可玩性改造（反馈 #10）：legendary 从 0.12 提到 0.18。
  // 旧值叠加严苛 condition 后，全库 2 条 legendary 潜力事件在 150 段生涯里只出现 1 次，
  // 玩家完全感知不到"稀有事件改变命运"的存在感。
  legendary: 0.18,
};

/** 单次抽取的尝试上限，防止极端情况下死循环 */
const MAX_PICK_ATTEMPTS = 60;

/** 计算单个事件的动态权重 */
function eventWeight(ev: GameEvent, yearsInStage: number, triggerCount: number): number {
  const baseWeight = ev.weight ?? 1;
  const targetYear = ev.minSeasonInStage ?? 1;
  const yearDiff = Math.abs(yearsInStage - targetYear);
  // 年份契合度：越接近事件设计的登场年份，权重越高
  const yearWeight = Math.exp(-yearDiff * 0.5);
  // 触发疲劳：同一事件每多触发一次，权重显著衰减（1, 1/2.5, 1/3.5, ...）
  const fatigue = 1 / (1 + triggerCount * 1.5);
  // 个体抖动：保持同一赛季内的随机性
  const jitter = 0.65 + random() * 0.7;
  return Math.max(0.001, baseWeight * yearWeight * fatigue * jitter);
}

/**
 * 按权重从池中抽取最多 count 个事件（真正的无放回加权随机）。
 * - 每抽中一个就从池中移除，避免同一池内重复
 * - 稀有度闸门：抽中后按 RARITY_GATE 决定是否放行，未放行则重新抽
 */
function weightedPick(
  pool: GameEvent[],
  count: number,
  yearsInStage: number,
  triggerCounts: Record<string, number> = {}
): GameEvent[] {
  if (pool.length === 0 || count <= 0) return [];

  const remaining = pool.slice();
  const picked: GameEvent[] = [];
  const target = Math.min(count, pool.length);

  while (picked.length < target && remaining.length > 0) {
    let chosenIndex = -1;
    // 稀有度闸门可能拒绝多次，这里限制尝试次数，兜底取最后一个候选
    for (let attempt = 0; attempt < MAX_PICK_ATTEMPTS; attempt++) {
      const weights = remaining.map(ev =>
        eventWeight(ev, yearsInStage, triggerCounts[ev.id] || 0)
      );
      const total = weights.reduce((a, b) => a + b, 0);
      let r = random() * total;
      let idx = remaining.length - 1;
      for (let i = 0; i < weights.length; i++) {
        r -= weights[i];
        if (r <= 0) { idx = i; break; }
      }
      const candidate = remaining[idx];
      const gate = RARITY_GATE[candidate.rarity] ?? 1.0;
      if (random() < gate) {
        chosenIndex = idx;
        break;
      }
      // 未放行：从本轮候选中临时排除，继续尝试
      remaining.splice(idx, 1);
      if (remaining.length === 0) break;
    }
    if (chosenIndex < 0) break;
    picked.push(remaining[chosenIndex]);
    remaining.splice(chosenIndex, 1);
  }

  return picked;
}

/**
 * 多槽位独立抽取（纯函数）：各类别按独立槽位筛选并抽取，禁止单一数组全局截断。
 *
 * 槽位配额见 SLOT_QUOTAS；抽取总数受 min/max 约束：
 * - 先按槽位抽出一批候选，再按 min/max 截断/补足
 * - min 为下限：候选不足时按权重继续补（从仍可用的池中）
 * - max 为上限：超出部分按权重优先级裁剪
 *
 * @param silent 为 true 时屏蔽 console.log（批量运行/无头测试床性能保护）
 */
export function selectEvents(
  available: GameEvent[],
  min: number,
  max: number,
  yearsInStage: number = 1,
  silent: boolean = true,
  triggerCounts: Record<string, number> = {}
): GameEvent[] {
  if (available.length === 0) return [];

  // 必发事件（isGuaranteed）直接入队，不参与槽位竞争
  const guaranteedEvents = available.filter(ev => ev.isGuaranteed === true);
  const pool = available.filter(ev => ev.isGuaranteed !== true);

  // 按分类分槽
  const slots: Record<EventCategory, GameEvent[]> = {
    discipline: [],
    match: [],
    opportunity: [],
    daily: [],
    career: [],
  };

  for (const ev of pool) {
    const cat = ev.category;
    if (slots[cat]) {
      slots[cat].push(ev);
    } else {
      // 未知分类兜底归入 daily
      slots.daily.push(ev);
    }
  }

  const selected: GameEvent[] = [...guaranteedEvents];
  const usedIds = new Set(selected.map(ev => ev.id));

  // 按槽位抽取
  (Object.keys(SLOT_QUOTAS) as EventCategory[]).forEach(cat => {
    const quota = SLOT_QUOTAS[cat];
    const slotPool = slots[cat];
    if (slotPool.length === 0) return;
    // 槽位数量本身也带随机：在 [min, max] 之间取一个整数
    const want = quota.min + Math.floor(random() * (quota.max - quota.min + 1));
    if (want <= 0) return;
    const picked = weightedPick(slotPool, want, yearsInStage, triggerCounts);
    for (const ev of picked) {
      if (!usedIds.has(ev.id)) {
        selected.push(ev);
        usedIds.add(ev.id);
      }
    }
  });

  // 总数约束：min 补足 / max 裁剪（guaranteed 事件始终保留）
  const minTotal = Math.max(0, min);
  const maxTotal = Math.max(minTotal, max);
  const optional = selected.filter(ev => ev.isGuaranteed !== true);

  // 补足下限：从所有未选中的候选里按权重继续抽
  if (optional.length + guaranteedEvents.length < minTotal) {
    const rest = pool.filter(ev => !usedIds.has(ev.id));
    const need = minTotal - (optional.length + guaranteedEvents.length);
    const extra = weightedPick(rest, need, yearsInStage, triggerCounts);
    for (const ev of extra) {
      if (!usedIds.has(ev.id)) {
        selected.push(ev);
        usedIds.add(ev.id);
      }
    }
  }

  // 裁剪上限：保底 guaranteed + discipline 槽位，其余按顺序裁掉
  if (selected.length > maxTotal) {
    const keep: GameEvent[] = [];
    const droppable: GameEvent[] = [];
    for (const ev of selected) {
      if (ev.isGuaranteed === true || ev.category === 'discipline') keep.push(ev);
      else droppable.push(ev);
    }
    const remain = Math.max(0, maxTotal - keep.length);
    return [...keep, ...droppable.slice(0, remain)];
  }

  if (!silent) {
    const breakdown = Object.entries(slots)
      .filter(([, evs]) => evs.length > 0)
      .map(([cat, evs]) => `${cat}=${evs.length}`)
      .join(' ');
    console.log(`[selectEvents] 抽取事件=${selected.length}（${breakdown}）`);
  }

  return selected;
}
