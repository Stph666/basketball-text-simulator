import type { Player, SeasonRecord, CareerStage } from '../types';
import { clamp, randomNormal } from './random';
import { GAME_CONFIG } from '../config/game-data';

// ========== 夺冠概率算法（纯函数） ==========
/**
 * 球队夺冠概率（2026-08-27 统一为赛季结算与自由球员展示共享的单一公式）：
 * 玩家 OVR 主导（超出 80 的部分每点 +3%），球队 rating ≥ 80 的争冠级再 +10%，clamp 0~95%。
 * 约束：careerCore 赛季结算与 CareerHub 自由球员报价展示必须用同一个函数，
 * 否则会出现"显示 60% 夺冠概率"但实际结算完全无关的脱钩（原 UI 公式 50+(rating-70)*0.8 即此病）。
 * @param playerOvr  玩家 OVR (1-99)
 * @param teamRating 球队实力评分 (60-99)
 * @returns 夺冠概率 0-0.95
 */
export function calculateTeamChampionProb(playerOvr: number, teamRating: number): number {
  let p = (playerOvr - 80) * 0.03;
  if (teamRating >= 80) p += 0.10;
  return clamp(p, 0, 0.95);
}

/**
 * 计算球队夺冠概率，综合球队评分、球员 OVR 和季后赛增益。
 * @param teamRating  球队实力评分 (60-99)
 * @param playerOvr   球员 OVR (1-99)
 * @param playoffBoost 季后赛微操 Buff（0-1），由事件触发
 * @returns 夺冠概率 0-100（百分比）
 */
export function calculateChampionshipProbability(
  teamRating: number,
  playerOvr: number,
  playoffBoost: number = 0
): number {
  // 降级保护：若球队配置缺失 champOdds（如 CBA/Euroleague），用 rating 推算确保模拟绝不失效
  const champOdds = Math.max(0.05, Math.min(0.8, (teamRating - 70) / 30 * 0.5));
  // 综合权重：球队占 30%，球员占 70%
  const weighted = teamRating * 0.3 + playerOvr * 0.7;
  // 联盟夺冠阈值：综合评分需超过 70 才有争冠基础
  const threshold = 70;
  // 基础概率：超出阈值的部分映射到 0-100%
  const baseProb = clamp((weighted - threshold) / 30, 0, 1) * 100;
  // 乘以降级保护系数，加上季后赛增益
  const finalProb = clamp(baseProb * champOdds * 5 + playoffBoost * 100, 0, 100);
  return Math.round(finalProb * 10) / 10;
}

// ========== 各阶段联赛及格线（Baseline OVR）与基准数据 ==========
const LEAGUE_BASELINE: Partial<Record<CareerStage, { baseOvr: number; ppg: number; rpg: number; apg: number }>> = {
  highSchool: { baseOvr: 30, ppg: 12, rpg: 4, apg: 3 },
  college:    { baseOvr: 45, ppg: 10, rpg: 3, apg: 2 },
  youth_2nd:  { baseOvr: 45, ppg: 10, rpg: 3, apg: 2 },
  cba:        { baseOvr: 60, ppg: 9,  rpg: 3, apg: 2 },
  euroleague: { baseOvr: 70, ppg: 8,  rpg: 3, apg: 2 },
  nbaRookie:  { baseOvr: 75, ppg: 9,  rpg: 3, apg: 2 },
  nba:        { baseOvr: 75, ppg: 9,  rpg: 3, apg: 2 },
  freeAgent:  { baseOvr: 70, ppg: 8,  rpg: 3, apg: 2 },
};

// ========== 赛季模拟（基于相对联赛基准的数据生成） ==========
export function simulateSeasonStats(player: Player): SeasonRecord {
  const stage = player.careerStage;
  const attrs = player.attributes;

  const baseline = LEAGUE_BASELINE[stage];
  if (!baseline) {
    // draft / retired 等阶段直接返回全 0 占位
    return {
      season: player.currentSeason, age: player.age, stage: player.careerStage,
      teamName: player.teamName, games: 0,
      ppg: 0, rpg: 0, apg: 0, spg: 0, bpg: 0,
      fgPct: 0, threePct: 0, ftPct: 0,
      ovr: player.ovr,
      madePlayoffs: false,
    };
  }

  // ========== 出场时间（MPG） ==========
  const ovrDiff = player.ovr - baseline.baseOvr;
  let mpg: number;
  if (ovrDiff >= 5) {
    mpg = clamp(36 + randomNormal(0, 2), 24, 42);   // 核心
  } else if (ovrDiff >= -2) {
    mpg = clamp(28 + randomNormal(0, 3), 15, 36);   // 轮换
  } else {
    mpg = clamp(18 + randomNormal(0, 4), 5, 24);    // 边缘/替补
  }

  // ========== 伤病修正 ==========
  const injuryMod = player.injuryStatus
    ? Math.max(0.5, 1 - player.injuryRecoveryWeeks / 20)
    : 1;
  const minutesMod = (mpg / 36) * injuryMod;

  // ========== 比赛场次 ==========
  // 健康对出勤的影响采用"温和底线"：健康满编，低健康才明显缺席，
  // 避免 health 中等（60-70）就被腰斩到五六十场。
  // 出勤率 = 0.85 + 0.15 * (health/100)，即 health=100 满编、health=70 约 97%、health=0 仍有 85%。
  const health = player.metaAttributes.health ?? 100;
  const availability = 0.85 + 0.15 * (Math.max(0, Math.min(100, health)) / 100);
  let gamesPlayed: number;
  if (stage === 'highSchool') gamesPlayed = Math.round(GAME_CONFIG.highSchoolGames * availability);
  else if (stage === 'college') gamesPlayed = Math.round(GAME_CONFIG.collegeGames * availability);
  else if (stage === 'youth_2nd') gamesPlayed = Math.round(GAME_CONFIG.cbaYouthGames * availability);
  else if (stage === 'cba') gamesPlayed = Math.round(GAME_CONFIG.cbaGames * availability);
  else if (stage === 'freeAgent') gamesPlayed = 0;
  else gamesPlayed = Math.round(GAME_CONFIG.nbaGames * availability);

  // ========== 动态生成各项数据（含专项属性加成） ==========
  const scoringBonus = ((attrs.shooting || 50) - 50) * 0.15;
  const playmakingBonus = ((attrs.playmaking || 50) - 50) * 0.1;
  const defenseBonus = ((attrs.defense || 50) - 50) * 0.1;
  // 防守数据专项：大幅拉高 defense 属性权重，确保防守精英能稳定产出可观的抢断/盖帽
  const defenseAttr = attrs.defense || 50;

  let ppg = (baseline.ppg + (ovrDiff * 0.7) + scoringBonus + randomNormal(0, 2)) * minutesMod;
  let rpg = (baseline.rpg + (ovrDiff * 0.25) + defenseBonus + randomNormal(0, 1)) * minutesMod;
  let apg = (baseline.apg + (ovrDiff * 0.25) + playmakingBonus + randomNormal(0, 1)) * minutesMod;
  // 抢断：defense 与 playmaking 复合 + 位置乘数（后卫 1.3，小前 1.0，大前/中锋 0.6）
  const stealsPosMult = player.position === 'PG' || player.position === 'SG' ? 1.3
    : player.position === 'SF' ? 1.0
    : 0.6;
  const stealsBase = (0.5 + (defenseAttr - 50) * 0.04 + (attrs.playmaking - 50) * 0.03) * stealsPosMult;
  let spg = (stealsBase + randomNormal(0, 0.2)) * minutesMod;

  // 盖帽：身高修正因子 + athleticism与defense复合 + 位置乘数（中锋 1.5，大前 1.3，小前 0.8，后卫 0.3）
  const heightFactor = (player.height - 180) / 30 * 1.2;
  const blockPosMult = player.position === 'C' ? 1.5
    : player.position === 'PF' ? 1.3
    : player.position === 'SF' ? 0.8
    : 0.3;
  const blockBase = (0.3 + (attrs.athleticism - 50) * 0.03 + (defenseAttr - 50) * 0.03) * heightFactor * blockPosMult;
  let bpg = (blockBase + randomNormal(0, 0.2)) * minutesMod;

  // 命中率（基于 shooting 属性）
  let fgPct = (0.32 + (attrs.shooting / 99) * 0.25 + randomNormal(0, 0.015)) * minutesMod;
  let threePct = (0.22 + (attrs.shooting / 99) * 0.22 + randomNormal(0, 0.015)) * minutesMod;
  let ftPct = (0.50 + (attrs.shooting / 99) * 0.35 + randomNormal(0, 0.02));

  // ========== 严格钳制上下限 ==========
  ppg = clamp(ppg, 0.5, 38.0);
  rpg = clamp(rpg, 0.2, 18.0);
  apg = clamp(apg, 0.2, 14.0);
  spg = clamp(spg, 0.1, 3.0);
  bpg = clamp(bpg, 0.1, 3.2);
  fgPct = clamp(fgPct, 0.25, 0.60);
  threePct = clamp(threePct, 0.15, 0.48);
  ftPct = clamp(ftPct, 0.40, 0.95);

  // 2026-08-25 移除场均评价标签生成（"场均3.0抢断,防守尖兵"等）。
  // 原因：用户反馈这些标签较尬且占地方，赛季数据卡片不需要再加修饰语。
  // SeasonRecord.highlights 字段已从 types/index.ts 同步删除。

  return {
    season: player.currentSeason,
    age: player.age,
    stage: player.careerStage,
    teamName: player.teamName,
    games: gamesPlayed,
    ppg: Math.round(ppg * 10) / 10,
    rpg: Math.round(rpg * 10) / 10,
    apg: Math.round(apg * 10) / 10,
    spg: Math.round(spg * 10) / 10,
    bpg: Math.round(bpg * 10) / 10,
    fgPct: Math.round(fgPct * 1000) / 1000,
    threePct: Math.round(threePct * 1000) / 1000,
    ftPct: Math.round(ftPct * 1000) / 1000,
    ovr: player.ovr,
    madePlayoffs: false,
  };
}