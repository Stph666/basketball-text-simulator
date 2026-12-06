// ========== 奖项评选（2026-12-05）：候选池 + 排名 + 票数 ==========
// 借鉴 Perfect Player 的做法：奖项不该是"掷骰子决定给不给你"，
// 而应该是"你和全联盟一起排，排第几就说什么话"。
//
// 每项奖赏这样算：
//   1. 用 league.ts 的联盟数据线做候选池；
//   2. 按各自的评分公式排序；
//   3. 取前 N 名，玩家如果进榜就返回名次；
//   4. 是否真的获奖，由「名次 + 一点随机」决定（第 1 稳拿，2-3 有概率，4+ 基本没戏）。
//
// 这样改的直接好处：
//   · 玩家能看到"差 0.8 分进一阵"，而不是莫名其妙拿/不拿；
//   · 位置权重不同的球员（防守型中锋）也能在 DPOY/一防里排到前面，
//     而不是被一套通用 OVR 权重压死。

import type { Player, SeasonRecord } from '../types';
import { random } from './random';
import { generateLeagueLines, type LeagueSeasonLine } from './league';

export type AwardKey =
  | 'mvp' | 'dpoy' | 'allNBAFirst' | 'allNBASecond' | 'allDefensive'
  | 'allStar' | 'scoringTitle' | 'assistTitle' | 'roy';

/** 一项奖的评选结果 */
export interface AwardRace {
  key: AwardKey;
  /** 中文名 */
  label: string;
  /** 玩家在候选池里的名次（1-based；0 = 未进榜/没资格） */
  userRank: number;
  /** 玩家评分 */
  userScore: number;
  /** 候选人总数 */
  poolSize: number;
  /** 玩家是否最终获奖 */
  won: boolean;
  /** 前三名（含玩家位置），用于 UI 展示"你和谁在争" */
  top: Array<{ name: string; team: string; score: number; isUser: boolean }>;
}

/** 各项奖的评分函数：分数越高越靠前 */
const SCORERS: Record<AwardKey, (l: LeagueSeasonLine) => number> = {
  // MVP：得分 + 组织 + 战绩代理（用 OVR 近似球队地位）
  mvp: l => l.ppg * 1.00 + l.apg * 0.55 + l.rpg * 0.25 + l.ovr * 0.42,
  // DPOY：抢断 + 盖帽 + 篮板为主，OVR 只做很小的修正
  // （早期版本 OVR 权重 0.16，导致 86 OVR 的后卫凭 OVR 就能挤进 DPOY 前 4，防守数据形同虚设）
  dpoy: l => l.spg * 10.0 + l.bpg * 9.0 + l.rpg * 0.50 + l.ovr * 0.05,
  // 一阵：综合产出
  allNBAFirst: l => l.ppg * 0.85 + l.rpg * 0.35 + l.apg * 0.40 + l.ovr * 0.55,
  allNBASecond: l => l.ppg * 0.85 + l.rpg * 0.35 + l.apg * 0.40 + l.ovr * 0.55,
  // 一防：只看防守
  allDefensive: l => l.spg * 9.5 + l.bpg * 9.0 + l.rpg * 0.65 + l.ovr * 0.04,
  // 全明星：人气 + 产出（人气用 OVR 代理）
  allStar: l => l.ppg * 0.75 + l.apg * 0.30 + l.rpg * 0.20 + l.ovr * 0.85,
  scoringTitle: l => l.ppg,
  assistTitle: l => l.apg,
  // 最佳新秀：只在 nbaRookie 阶段评选，用 OVR 与产出
  roy: l => l.ppg * 0.9 + l.rpg * 0.3 + l.apg * 0.3 + l.ovr * 0.5,
};

const LABELS: Record<AwardKey, string> = {
  mvp: '常规赛 MVP',
  dpoy: '最佳防守球员',
  allNBAFirst: '最佳阵容一阵',
  allNBASecond: '最佳阵容二阵',
  allDefensive: '最佳防守阵容',
  allStar: '全明星',
  scoringTitle: '得分王',
  assistTitle: '助攻王',
  roy: '最佳新秀',
};

/** 各项奖的名额与"进了前几名才算有戏" */
const SLOTS: Record<AwardKey, number> = {
  mvp: 1, dpoy: 1, allNBAFirst: 5, allNBASecond: 5, allDefensive: 5,
  allStar: 24, scoringTitle: 1, assistTitle: 1, roy: 1,
};

/** 玩家在当前阶段可参评哪些奖 */
function eligibleAwards(player: Player): AwardKey[] {
  if (player.careerStage === 'nbaRookie') {
    return ['roy', 'allStar', 'allNBAFirst', 'allNBASecond', 'allDefensive', 'scoringTitle', 'assistTitle', 'mvp', 'dpoy'];
  }
  if (player.careerStage === 'nba') {
    return ['mvp', 'dpoy', 'allNBAFirst', 'allNBASecond', 'allDefensive', 'allStar', 'scoringTitle', 'assistTitle'];
  }
  return [];
}

/** 获奖概率：名次 → 概率
 *  名额本身就是"被选中"的定义：一阵 5 人、全明星 24 人。
 *  所以只要排进名额内，就应当基本锁定（留 3% 的"评选意外"制造一点点悬念）；
 *  排不进名额就不该靠运气偷到——那会把排名系统变成另一种掷骰子。
 *  （早期版本给第 7 名只有 22% 概率，导致 30 分 7 次全明星却年年落选，明显不合理。）
 */
function winChance(rank: number, slots: number): number {
  if (rank <= 0 || rank > slots) return 0;
  return 0.97;
}

/**
 * 运行本赛季所有奖项的评选。
 * @param player 玩家
 * @param sr 玩家本赛季数据
 * @param options.includeAllStar 是否包含全明星（全明星在赛季中期颁，通常单独调用）
 */
export function runAwardRaces(player: Player, sr: SeasonRecord): AwardRace[] {
  const awardKeys = eligibleAwards(player);
  if (awardKeys.length === 0 || sr.games <= 0) return [];

  const lines = generateLeagueLines(player, sr);
  const races: AwardRace[] = [];

  for (const key of awardKeys) {
    const scorer = SCORERS[key];
    const ranked = [...lines]
      .map(l => ({ line: l, score: scorer(l) }))
      .sort((a, b) => b.score - a.score);

    const userIdx = ranked.findIndex(r => r.line.isUser);
    const userRank = userIdx >= 0 ? userIdx + 1 : 0;
    const slots = SLOTS[key];
    // 一阵/二阵必须互斥：一阵给前 5，二阵给第 6-10 名。
    // 早期版本两者共用同一个评分，结果同一个人既进一阵又进二阵（现实里不可能）。
    const rankOffset = key === 'allNBASecond' ? 5 : 0;

    // 最佳新秀只让新秀参评（用 OVR 区间近似：新人 OVR 通常在 65~85）
    const pool = key === 'roy'
      ? ranked.filter(r => r.line.ovr <= 86)
      : ranked;
    const userRankInPool = key === 'roy'
      ? (pool.findIndex(r => r.line.isUser) + 1)
      : userRank;

    const finalRank = key === 'allNBASecond' && userRankInPool > 0 ? userRankInPool - rankOffset : userRankInPool;
    const won = finalRank > 0 && finalRank <= slots && random() < winChance(finalRank, slots);

    races.push({
      key,
      label: LABELS[key],
      userRank: finalRank,
      userScore: Math.round((ranked[userIdx]?.score ?? 0) * 10) / 10,
      poolSize: pool.length,
      won,
      top: pool.slice(rankOffset, rankOffset + 3).map(r => ({
        name: r.line.name,
        team: r.line.team,
        score: Math.round(r.score * 10) / 10,
        isUser: r.line.isUser,
      })),
    });
  }

  return races;
}

/** 把评选结果压成"人话"，给 UI / 新闻播报用 */
export function describeRace(race: AwardRace): string {
  if (race.userRank <= 0) return `${race.label}：未进候选`;
  const suffix = race.userRank === 1 ? '第 1' : `第 ${race.userRank}`;
  return `${race.label}：${suffix}（评分 ${race.userScore}）${race.won ? ' · 获奖' : ''}`;
}
