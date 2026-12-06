// ========== 经典模式：抽卡建号（借鉴 Perfect Player 的 build 玩法） ==========
// 设计取舍（2026-12-04）：
//   PP 原版是 13 轮 × 13 项属性，一轮锁一个属性。对文字模拟器来说太长，
//   这里压成 6 轮（对应本项目的六维），每轮抽 5 名球员、选 1 名、锁 1 项，
//   保留"抽卡决定上限 + 换位衰减 + 历史球星惊喜"三个核心手感，但一局 1 分钟能走完。
//
//   和「自建模式」的区别：
//   · 自建 = 你用身高/臂展/体重和出身去"算"出一个球员，属性可预期；
//   · 经典 = 你抽到什么就是什么，可能开局拿一手烂牌，也可能抽到现役超巨。
//   两种模式共用同一套后续规则（成长/事件/退役），不存在"经典模式作弊"。

import type { CoreAttribute } from '../types';
import { CORE_ATTRIBUTES } from '../types';
import { clamp, random, shuffle } from './random';
import {
  NBA_ROSTER,
  ROSTER_ATTR_KEYS,
  type RosterPlayer,
} from '../config/league-roster';

/** 六维属性在 13 项原始属性里的映射权重 */
const ATTR_MAP: Record<CoreAttribute, Partial<Record<(typeof ROSTER_ATTR_KEYS)[number], number>>> = {
  shooting:     { threePT: 0.55, MID: 0.45 },
  finishing:    { FIN: 0.65, DNK: 0.35 },
  athleticism:  { ATH: 0.75, STR: 0.25 },
  ballControl:  { HAN: 0.80, CLU: 0.20 },
  defense:      { PDEF: 0.45, IDEF: 0.35, BLK: 0.20 },
  playmaking:   { PAS: 0.85, HAN: 0.15 },
};

/** 每一轮抽卡要锁的属性顺序（从"最能定义球员"到"最能补短板"） */
export const CLASSIC_ROUND_ORDER: CoreAttribute[] = [
  'shooting', 'finishing', 'athleticism', 'ballControl', 'defense', 'playmaking',
];

/** 每轮可选球员张数 */
export const CLASSIC_CARDS_PER_ROUND = 5;
/** 全局「换一批」次数 */
export const CLASSIC_REROLLS = 3;
/** 抽到历史球星（惊喜卡）的概率 */
export const CLASSIC_LEGEND_CHANCE = 0.2;

/** 把 13 项原始属性折算成某个六维属性的值（原始尺度 25~99） */
export function mapToCoreAttr(player: RosterPlayer, attr: CoreAttribute): number {
  const w = ATTR_MAP[attr];
  let sum = 0;
  let weight = 0;
  for (const key of ROSTER_ATTR_KEYS) {
    const k = w[key];
    if (!k) continue;
    sum += player.a[ROSTER_ATTR_KEYS.indexOf(key)] * k;
    weight += k;
  }
  return weight > 0 ? sum / weight : 50;
}

/** 各位置在某属性上的平均原始值（用于换位衰减） */
const POS_AVG: Record<string, Record<CoreAttribute, number>> = (() => {
  const acc: Record<string, Record<CoreAttribute, { sum: number; n: number }>> = {};
  for (const p of NBA_ROSTER) {
    const pos = p.pos;
    acc[pos] ??= {} as Record<CoreAttribute, { sum: number; n: number }>;
    for (const attr of CORE_ATTRIBUTES) {
      acc[pos][attr] ??= { sum: 0, n: 0 };
      acc[pos][attr].sum += mapToCoreAttr(p, attr);
      acc[pos][attr].n += 1;
    }
  }
  const out: Record<string, Record<CoreAttribute, number>> = {};
  for (const pos of Object.keys(acc)) {
    out[pos] = {} as Record<CoreAttribute, number>;
    for (const attr of CORE_ATTRIBUTES) {
      out[pos][attr] = acc[pos][attr].n > 0 ? acc[pos][attr].sum / acc[pos][attr].n : 50;
    }
  }
  return out;
})();

/**
 * 换位衰减：用一个中锋的篮板去填控卫的技能，本来就会打折。
 * 公式取自 PP（`min(1, POS_AVG[你的位置][属性] / POS_AVG[球员位置][属性])`）。
 */
export function getPositionPenalty(userPos: string, cardPos: string, attr: CoreAttribute): number {
  const user = POS_AVG[userPos]?.[attr] ?? 50;
  const card = POS_AVG[cardPos]?.[attr] ?? 50;
  if (card <= 0) return 1;
  return clamp(user / card, 0.55, 1);
}

/**
 * 原始尺度（25~99）→ 本项目初始属性尺度（22~72）。
 * 之所以拉满到 72：本项目 `computeInitialAttributes` 的自建模式默认 18~60，
 * 经典模式要让「抽到超巨」和「抽到龙套」拉开差距，所以上限比自建高、下限比自建低。
 */
export function scaleToInitialAttr(rawValue: number): number {
  return Math.round(clamp(rawValue * 0.5, 22, 60));
}

/** 一张抽出来的卡 */
export interface ClassicCard {
  player: RosterPlayer;
  /** 本轮的六维值（已含换位衰减，已折算到本项目尺度） */
  value: number;
  /** 衰减前的值，UI 用它显示「原始 62 ×0.94」 */
  rawValue: number;
  penalty: number;
  /** 历史球星惊喜卡：额外 +6 并高亮 */
  legend: boolean;
}

/** 历史球星池：按原版 ovr 取头部（PP 用独立的历史球星数据，这里用现役顶级球员代替） */
const LEGEND_POOL = [...NBA_ROSTER].sort((a, b) => b.ovr - a.ovr).slice(0, 24);

/** 抽一轮：随机一支球队 + 5 张卡（20% 概率替换一张为历史球星） */
export function drawCards(userPos: string, attr: CoreAttribute, teamId?: string): { teamId: string; cards: ClassicCard[] } {
  const teams = [...new Set(NBA_ROSTER.map(p => p.team))];
  const tid = teamId ?? teams[Math.floor(random() * teams.length)];
  const pool = NBA_ROSTER.filter(p => p.team === tid);
  const picked = shuffle(pool).slice(0, CLASSIC_CARDS_PER_ROUND);

  // 卡池不足 5 张时用其他队补（正常每队 12+ 人，不会触发，防御性兜底）
  while (picked.length < CLASSIC_CARDS_PER_ROUND) {
    picked.push(NBA_ROSTER[Math.floor(random() * NBA_ROSTER.length)]);
  }

  const cards: ClassicCard[] = picked.map(p => makeCard(p, userPos, attr));

  if (random() < CLASSIC_LEGEND_CHANCE) {
    const legend = LEGEND_POOL[Math.floor(random() * LEGEND_POOL.length)];
    const idx = Math.floor(random() * cards.length);
    cards[idx] = makeCard(legend, userPos, attr, true);
  }

  return { teamId: tid, cards };
}

function makeCard(p: RosterPlayer, userPos: string, attr: CoreAttribute, legend = false): ClassicCard {
  const raw = mapToCoreAttr(p, attr);
  const penalty = getPositionPenalty(userPos, p.pos, attr);
  const adjusted = raw * penalty + (legend ? 6 : 0);
  return {
    player: p,
    rawValue: Math.round(raw),
    penalty,
    legend,
    value: scaleToInitialAttr(adjusted),
  };
}

/** 一轮的结果 */
export interface ClassicPick {
  round: number;
  attr: CoreAttribute;
  card: ClassicCard;
}

/** 抽卡进度 */
export interface ClassicBuildState {
  round: number;          // 0-based
  picks: ClassicPick[];
  rerollsLeft: number;
  teamId: string;
  cards: ClassicCard[];
  done: boolean;
}

export function startClassicBuild(userPos: string): ClassicBuildState {
  const first = drawCards(userPos, CLASSIC_ROUND_ORDER[0]);
  return {
    round: 0,
    picks: [],
    rerollsLeft: CLASSIC_REROLLS,
    teamId: first.teamId,
    cards: first.cards,
    done: false,
  };
}

/** 换一批（消耗一次重摇） */
export function rerollClassicCards(state: ClassicBuildState, userPos: string): ClassicBuildState {
  if (state.rerollsLeft <= 0) return state;
  const attr = CLASSIC_ROUND_ORDER[state.round];
  const next = drawCards(userPos, attr, state.teamId);
  return { ...state, cards: next.cards, rerollsLeft: state.rerollsLeft - 1 };
}

/** 选一张卡，锁一项属性，进入下一轮 */
export function pickClassicCard(state: ClassicBuildState, cardIndex: number, userPos: string): ClassicBuildState {
  const attr = CLASSIC_ROUND_ORDER[state.round];
  const card = state.cards[cardIndex];
  if (!card) return state;
  const picks = [...state.picks, { round: state.round, attr, card }];
  const nextRound = state.round + 1;
  if (nextRound >= CLASSIC_ROUND_ORDER.length) {
    return { ...state, picks, done: true };
  }
  const next = drawCards(userPos, CLASSIC_ROUND_ORDER[nextRound]);
  return { ...state, round: nextRound, picks, teamId: next.teamId, cards: next.cards, done: false };
}

/** 抽卡结果 → 六维属性 */
export function classicPicksToAttributes(picks: ClassicPick[]): Record<CoreAttribute, number> {
  const out = {} as Record<CoreAttribute, number>;
  for (const attr of CORE_ATTRIBUTES) {
    const pick = picks.find(p => p.attr === attr);
    // 没抽到的属性给一个保底（理论上 6 轮刚好覆盖六维）
    out[attr] = pick ? pick.card.value : 35;
  }
  return out;
}

/**
 * 抽卡结果 → 潜力。
 * 注意用「原始值」而不是折算后的六维：潜力代表"这个人能长多高"，
 * 不该因为把他放在不熟悉的位置（换位衰减）就被打掉天花板。
 */
export function classicPicksToPotential(picks: ClassicPick[]): number {
  const raw = picks.reduce((a, p) => a + p.card.rawValue, 0) / Math.max(1, picks.length);
  // raw 约 55~95 → 潜力约 62~97
  return Math.round(clamp(62 + (raw - 55) * 0.95, 60, 97));
}
