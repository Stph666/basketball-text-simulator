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

  // ========== 动态生成各项数据（2026-12-05 重写：让六维真正决定你的打法） ==========
  // 旧实现的问题：ppg/rpg/apg 全部以「OVR 差值」为主干，六维只做 ±5 的微调，
  // 于是「练什么」和「打出什么数据」几乎无关，玩家感受不到属性存在。
  // 新实现：先按六维算出「球权使用率 / 篮板嗅觉 / 组织权重 / 防守压迫」四个派生量，
  // 再让它们分别决定 ppg / rpg / apg / spg+bpg，OVR 只保留一个较小的整体修正。
  const A = (k: keyof typeof attrs) => clamp(attrs[k] ?? 50, 1, 99);

  // 1) 进攻端：投射 + 终结决定「你自己能拿多少分」
  //    得分手段 = 投射 (跳投/三分) 与 终结 (篮下) 的加权，中锋终结权重更高
  const isBig = player.position === 'C' || player.position === 'PF';
  const isGuard = player.position === 'PG' || player.position === 'SG';
  const scoringSkill = isBig
    ? A('finishing') * 0.62 + A('shooting') * 0.23 + A('athleticism') * 0.15
    : A('shooting') * 0.58 + A('finishing') * 0.27 + A('athleticism') * 0.15;
  //    球权使用率（0.10~0.34）：得分能力越强越吃球权，控卫额外 +，内线 -（吃助攻不持球）
  const usage = clamp(
    0.10 + Math.pow(clamp((scoringSkill - 25) / 70, 0, 1), 1.25) * 0.24 + (isGuard ? 0.012 : -0.006),
    0.10, 0.34,
  );
  //    效率：投射手感决定真实命中率，运动能力加成快攻
  const efficiency = 1 + (A('shooting') - 55) * 0.0045 + (A('athleticism') - 55) * 0.0015;

  // 2) 篮板：防守 + 身高，内线乘数更大（后卫抢板本来就少）
  const reboundPosMult = player.position === 'C' ? 1.55
    : player.position === 'PF' ? 1.35 : player.position === 'SF' ? 1.0 : 0.62;
  const reboundSkill = (A('defense') * 0.6 + A('athleticism') * 0.4);

  // 3) 组织：传球属性主导，持球能力决定能不能把球送到位
  const playmakingSkill = A('playmaking') * 0.75 + A('ballControl') * 0.25;
  //    助攻还受「队友能不能进」影响：用球队 rating 粗略代理（无球队时按 78）
  const teammateQuality = 0.85 + (player.position ? 0 : 0); // 占位，保持纯函数

  // 4) 防守压迫：抢断靠外线脚步 + 预判，盖帽靠身高 + 对抗
  const perimeterDefense = A('defense') * 0.55 + A('athleticism') * 0.25 + A('playmaking') * 0.20;
  const interiorDefense = A('defense') * 0.55 + A('athleticism') * 0.25 + A('finishing') * 0.20;

  // 用幂函数把「技能 30~99」映射成「新秀级 ~ 得分王级」：
  // 线性公式会让 60 分和 80 分只差 3 分，玩家看不出训练的意义；幂函数能把差距拉开。
  const curve = (skill: number) => Math.pow(clamp((skill - 28) / 71, 0, 1), 1.55);

  let ppg = (
    // +3.2 是「空切/补篮/罚球」的保底得分：即使技能不高，只要上场就有产出
    (curve(scoringSkill) * 26 * (0.72 + usage * 1.55) + 3.2 + (player.ovr - 78) * 0.20) * efficiency
    + randomNormal(0, 1.8)
  ) * minutesMod;

  let rpg = (
    (curve(reboundSkill) * 14.0 + 1.4) * reboundPosMult
    + randomNormal(0, 0.9)
  ) * minutesMod;

  let apg = (
    (curve(playmakingSkill) * 12.0 + 0.5) * (isGuard ? 1.22 : isBig ? 0.70 : 1.0)
    + randomNormal(0, 0.7)
  ) * minutesMod * teammateQuality;

  let spg = (
    (0.2 + curve(perimeterDefense) * 2.6) * (isGuard ? 1.25 : isBig ? 0.55 : 1.0)
    + randomNormal(0, 0.15)
  ) * minutesMod;

  let bpg = (
    (0.06 + curve(interiorDefense) * 3.4) * (isBig ? 1.30 : player.position === 'SF' ? 0.45 : 0.20)
    + randomNormal(0, 0.10)
  ) * minutesMod;

  // 命中率：投射属性主导，终结/运动略微影响（篮下出手多的人整体 FG% 更高）
  let fgPct = (0.36 + (A('shooting') / 99) * 0.20 + (A('finishing') / 99) * 0.06 + randomNormal(0, 0.014));
  let threePct = (0.20 + (A('shooting') / 99) * 0.24 + randomNormal(0, 0.014));
  let ftPct = (0.52 + (A('shooting') / 99) * 0.33 + randomNormal(0, 0.02));

  // ========== 严格钳制上下限 ==========
  // 2026-12-05：上限从「明显够不到」的位置放宽，让顶级球员之间的差距也能体现出来
  ppg = clamp(ppg, 0.5, 42.0);
  rpg = clamp(rpg, 0.2, 20.0);
  apg = clamp(apg, 0.2, 16.0);
  spg = clamp(spg, 0.1, 3.8);
  bpg = clamp(bpg, 0.1, 4.2);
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