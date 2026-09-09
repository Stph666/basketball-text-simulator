// ============================================================
// 事件过滤引擎（纯函数）
// 严格的短路执行顺序：stage(粗筛) -> gamePhase(粗筛) -> condition(精筛)
// 低成本检查前置，昂贵的自定义条件函数最后执行，降低性能开销
// ============================================================

import type { Player, CoreAttribute, GameEvent, EventCategory } from '../types';
import { GAME_CONFIG } from '../config/game-data';
import { EVENT_LIBRARY } from '../config/events';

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
/** 各分类的独立槽位配额 */
interface SlotQuota {
  /** 该分类每赛季最多抽取的事件数 */
  max: number;
}

const SLOT_QUOTAS: Record<EventCategory, SlotQuota> = {
  discipline: { max: 1 },   // 每赛季必出 1 个（有可用事件时）
  opportunity: { max: 1 },   // 独立抽取 0~1 个质变事件
  match: { max: 1 },         // 季后赛/特定比赛阶段独立抽取 0~1 个
  daily: { max: 1 },         // 日常事件 0~1 个
  career: { max: 1 },        // 职业节点事件 0~1 个
};

/** 按权重从池中抽取最多 n 个事件（加权随机，非简单截断） */
function weightedPick(pool: GameEvent[], count: number, yearsInStage: number): GameEvent[] {
  if (pool.length === 0 || count <= 0) return [];

  const withWeight = pool.map(ev => {
    const baseWeight = ev.weight ?? 1;
    const targetYear = ev.minSeasonInStage ?? 1;
    const yearDiff = Math.abs(yearsInStage - targetYear);
    const yearWeight = Math.exp(-yearDiff * 0.5);
    const randomFactor = 0.5 + Math.random() * 1.0;
    return { event: ev, weight: baseWeight * yearWeight * randomFactor };
  });

  withWeight.sort((a, b) => b.weight - a.weight);
  return withWeight.slice(0, Math.min(count, pool.length)).map(w => w.event);
}

/**
 * 多槽位独立抽取（纯函数）：各类别按独立槽位筛选并抽取，禁止单一数组全局截断。
 *
 * 槽位配额：
 * - discipline: 每赛季必出 1 个（有可用事件时）
 * - opportunity: 独立抽取 0~1 个满足前置条件的质变事件
 * - match: 季后赛/特定比赛阶段独立抽取 0~1 个
 * - daily / career: 抽取 0~1 个日常或节点事件
 *
 * @param silent 为 true 时屏蔽 console.log（批量运行/无头测试床性能保护）
 */
export function selectEvents(
  available: GameEvent[],
  _min: number,
  _max: number,
  yearsInStage: number = 1,
  silent: boolean = true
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

  // discipline 槽位：有可用事件时必出 1 个
  if (slots.discipline.length > 0) {
    selected.push(...weightedPick(slots.discipline, SLOT_QUOTAS.discipline.max, yearsInStage));
  }

  // opportunity 槽位：独立抽取 0~1 个
  if (slots.opportunity.length > 0) {
    selected.push(...weightedPick(slots.opportunity, SLOT_QUOTAS.opportunity.max, yearsInStage));
  }

  // match 槽位：独立抽取 0~1 个
  if (slots.match.length > 0) {
    selected.push(...weightedPick(slots.match, SLOT_QUOTAS.match.max, yearsInStage));
  }

  // daily 槽位：抽取 0~1 个
  if (slots.daily.length > 0) {
    selected.push(...weightedPick(slots.daily, SLOT_QUOTAS.daily.max, yearsInStage));
  }

  // career 槽位：抽取 0~1 个
  if (slots.career.length > 0) {
    selected.push(...weightedPick(slots.career, SLOT_QUOTAS.career.max, yearsInStage));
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
