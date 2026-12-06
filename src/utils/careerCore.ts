// ============================================================
// 生涯核心纯函数（无头测试床 / 状态与计算隔离层）
// 严格遵循 specs/CONSTRAINTS.md：
//   - 所有数值模拟、成长、概率判定均为纯函数
//   - 绝对禁止调用 get()/set()，禁止产生副作用
//   - silent === true 时屏蔽内部 console.log（批量运行性能保护）
// ============================================================

import type {
  Player, GameConfig, GameEvent, SeasonRecord, EventEffect,
  CoreAttribute, MetaAttribute, HonorEntry, Asset,
} from '../types';
import {
  GAME_CONFIG, calcOVR, getTaxRate, BASE_LIVING_COST, LIVING_COST_PER_FAME, RETIREMENT_FUND_RATE,
} from '../config/game-data';
import { clamp, random } from './random';
import { simulateSeasonStats } from './simulation';
import { calculateGrowth } from './growth';
import { calculateMoraleMultiplier, applyMoraleSoftDecay, growPotential } from './progression';
import { calculatePlayerTags } from './tags';
import { calcYearsInStage, filterEvents, selectEvents } from './events';
import { EVENT_LIBRARY } from '../config/events';
import { planSeasonCompetitions, advanceSeasonCompetitions } from './seasonCompetition';
import { getEffectiveSuccessProb } from './eventProb';
import { applyEventEffect, handleSpecialEventSideEffects } from './careerEffects';
import { updateHsRating, updateReceivedOffers } from './usRecruit';
import { clonePlayer } from './playerClone';
import { calculateSeasonAwards } from './careerHonors';
import { runAwardRaces, type AwardRace } from './awards';
import { generateNewsBriefing } from './careerBriefing';
import { handleStageTransition } from './careerTransitions';
import { calculateDraftPosition, generateCollegeOffers, generateFreeAgentOffers } from './careerOffers';

// re-export：消费方（store / 测试床）仍从 careerCore 取这些公式（DECOUPLING 批3 后实现已移到域文件）
export { clonePlayer };
export { calculateDraftPosition, generateCollegeOffers, generateFreeAgentOffers };

// ========== 类型定义 ==========

/** 事件结算结果（供 UI 渲染） */
export interface LastEventResult {
  eventName: string;
  choiceText: string;
  success: boolean;
  effects: string[];
  /** 实际生效的效果数组（供结算 UI 判定真实收益/损失） */
  appliedEffects: EventEffect[];
  /** 效果反馈文本数组（从 effect.feedback 提取） */
  feedbacks: string[];
}


/** advanceSeasonCore 返回值：核心循环状态 + store 薄封装层所需编排字段 */
export interface AdvanceSeasonCoreResult {
  player: Player;
  activeEvent: GameEvent | null;
  yearEvents: GameEvent[];
  allEventsResolved: boolean;
  eventIndex: number;
  // 以下为编排层（store / 测试床）所需的附加字段
  stageTransition: boolean;
  notification: string;
  showCollegeOffers: boolean;
  showCbaYouth: boolean;
  showDraft: boolean;
  showFreeAgency: boolean;
  seasonResult: SeasonRecord | null;
  seasonJustCompleted: boolean;
  newsBriefing: string[];
  seasonHonorsPopup: HonorEntry[] | null;
  /** 2026-12-05 奖项评选明细（与全联盟一起排名），供 UI 显示"你排第几、差多少分" */
  awardRaces: AwardRace[] | null;
  retired: boolean;
}

/** resolveEventCore 返回值 */
export interface ResolveEventCoreResult {
  player: Player;
  activeEvent: GameEvent | null;
  yearEvents: GameEvent[];
  allEventsResolved: boolean;
  eventIndex: number;
  triggerCounts: Record<string, number>;
  lastEventResult: LastEventResult | null;
}

// ========== 工具函数 ==========

// OVR 唯一实现（DECOUPLING 批1）：calcOVR 是唯一公式，此处 re-export 供 store 等旧调用方兼容。
export { calcOVR };


// ========== 事件效果应用 ==========

// ========== 成长/衰退系统（状态写入层：调用纯函数 calculateGrowth 后写入 player.attributes） ==========
function applyGrowth(player: Player): void {
  const beforeAttrs = player.attributes;
  const { attrs, yearModifier } = calculateGrowth(player);
  player.attributes = attrs;

  // 衰退段对比文案（技术流缓降）：32+ 岁运动能力明显下滑但投射手感仍在
  if (player.age >= 32) {
    const athDecay = beforeAttrs.athleticism - attrs.athleticism;
    const shootDecay = beforeAttrs.shooting - attrs.shooting;
    if (athDecay > 0.4 && shootDecay < athDecay * 0.5) {
      player.seasonFeedback.push('你的投篮手感依然在线，但第一步明显慢了');
    }
  }

  // 年度修正标记（transient）+ pity streak 维护 + 叙事反馈
  player.lastYearModifier = yearModifier;
  const pity = player.growthPity ?? { breakoutStreak: 0, wallStreak: 0 };
  if (yearModifier === 'breakout') {
    pity.breakoutStreak = 0;
    player.seasonFeedback.push('🔥 突破之年：休赛期你的训练成果集中兑现，能力突飞猛进');
  } else if (player.age >= 18 && player.age <= 31) {
    pity.breakoutStreak += 1;
  } else {
    pity.breakoutStreak = 0;
  }
  if (yearModifier === 'wall') {
    pity.wallStreak = 0;
    player.seasonFeedback.push('🧱 撞墙之年：你撞上了新秀墙，这一年进步异常艰难（这是几乎所有球星的必经之路）');
  } else if (player.age >= 19 && player.age <= 27) {
    pity.wallStreak += 1;
  } else {
    pity.wallStreak = 0;
  }
  player.growthPity = pity;

  // 2026-12-04 可玩性改造（反馈 #9）：潜力可通过日常训练缓慢提升（上限 12 点）。
  // 只有还在增长段（非衰退期）才生效，且每年最多 +1；有提升时给出叙事反馈。
  if (player.age <= 33) {
    const beforePotential = player.potential;
    const afterPotential = growPotential(player);
    if (afterPotential > beforePotential) {
      player.potential = afterPotential;
      player.seasonFeedback.push(`📈 你的上限被重新定义：训练让潜力从 ${beforePotential} 涨到 ${afterPotential}`);
    }
  }

  // 生活方式修正值自然衰减（每年-2，通过事件积累来维持）
  player.lifestyleModifier = clamp(player.lifestyleModifier - 2, 0, 100);

  if (player.injuryRecoveryWeeks > 0) {
    player.injuryRecoveryWeeks = Math.max(0, player.injuryRecoveryWeeks - 52);
    if (player.injuryRecoveryWeeks <= 0) {
      player.injuryStatus = null;
    }
    player.metaAttributes.health = clamp(player.metaAttributes.health + 5, 0, 100);
  }
}

// ========== 退役检查（技能制：不受年龄强制限制） ==========
function checkRetirement(player: Player, config: GameConfig = GAME_CONFIG): boolean {
  const minAge = config.retireMinAge;
  const maxAge = config.retireMaxAge;

  // 青年/非职业阶段不会退役（由阶段转换处理）
  if (player.careerStage === 'highSchool' || player.careerStage === 'college'
    || player.careerStage === 'youth_2nd') {
    return false;
  }

  // 硬顶：达到配置上限年龄必然退役
  if (player.age >= maxAge) return true;

  // 软性退役：过了下限年龄后，按"能力 + 体能余量"综合判断，而不是单看 OVR 一刀切。
  // 2026-12-04：旧逻辑 `age>=38 && ovr<70` 在 40 岁前后会同时满足多个条件，
  // 导致 40 岁以上球员几乎必退、退役年龄分布只剩 42 一个点。改为分档概率，
  // 让"老将多打一两年"成为真实可能性。
  if (player.age >= minAge) {
    // OVR 跌破 55 的老将，基本失去轮换价值，直接退役
    if (player.ovr < 55) return true;

    // 生涯末年：年龄越大、能力越低，退役概率越高（用确定性阈值模拟概率，避免每季抖动过大）
    const yearsPastMin = player.age - minAge;                 // 0 起
    const ovrFloor = 70 + yearsPastMin * 1.1;                  // 32 岁 70 → 40 岁 78.8
    // 体能/健康双低时门槛再抬高 4 点
    const staminaPenalty = player.metaAttributes.health < 45 || player.stamina < 40 ? 4 : 0;
    if (player.ovr < ovrFloor + staminaPenalty) return true;

    // 38 岁以后即便能力尚可，也有概率选择退役（每年递增）
    if (player.age >= 38) {
      const retireChance = clamp((player.age - 37) * 0.12 - (player.ovr - 78) * 0.02, 0, 0.85);
      if (random() < retireChance) return true;
    }

    // 连续两个赛季没人要，现实里也就退役了
    if (player.freeAgentSeasons >= 2) return true;
  }

  return false;
}

// ========== 赛季荣誉结算（仅 NBA 阶段） ==========

// ========== 动态事件上下文替换（文本根据玩家阶段自适应） ==========
function applyEventContext(event: GameEvent, player: Player): GameEvent {
  let description = event.description;

  if (event.id === 'hs_cn_scout_visit' && player.careerStage === 'highSchool') {
    description = description.replace(
      'CUBA名校的球探',
      '多所CUBA名校和CBA青年队的球探',
    );
  }
  if (event.id === 'cu_cn_cba_scout' && player.careerStage === 'college') {
    description = '多支职业球队的球探出现在了观众席上，传闻你的名字已经登上了各大选秀网站的预测榜单。';
  }

  const safeChoices = event.choices.map(choice => ({
    ...choice,
    text: typeof choice.text === 'function' ? choice.text(player) : choice.text,
    effects: typeof choice.effects === 'function' ? choice.effects(player) : choice.effects,
  }));

  return { ...event, description, choices: safeChoices };
}

// ========== 选秀系统 ==========
// marketValue 单位约定：value=1 表示 10 万元（即 player.marketValue 直接以元为单位递增）。
// marketValue 在选秀公式中归一化为 marketScore：50 万=1 分，500 万=10 分，1000 万+ = 20 分封顶，
// 加权 0.5 进入 draftScore（与 fame 同量级的一半）—— 让"受伤跌行情""场外风波扣市场估值"等事件
// 真实影响选秀顺位，而不是只改了一个不被消费的字段。





// ============================================================
// 核心 1：推进赛季（纯函数，无 get()/set()）
// ============================================================
/**
 * 构造 advanceSeasonCore 的统一返回对象。
 * 提供中性默认值，调用方只覆盖差异字段，避免 15 字段字面量在 4 处重复同步。
 */
function buildSeasonResult(
  partial: Partial<AdvanceSeasonCoreResult> & { player: Player }
): AdvanceSeasonCoreResult {
  return {
    activeEvent: null,
    yearEvents: [],
    allEventsResolved: true,
    eventIndex: 0,
    stageTransition: false,
    notification: '',
    showCollegeOffers: false,
    showCbaYouth: false,
    showDraft: false,
    showFreeAgency: false,
    seasonResult: null,
    seasonJustCompleted: false,
    newsBriefing: [],
    seasonHonorsPopup: null,
    awardRaces: null,
    retired: false,
    ...partial,
  };
}

// ============================================================
// 核心 1b：赛季内流水线（纯函数，无副作用）
// 负责"推进一个赛季"的全部数值结算：
//   克隆玩家 → 成长/伤病/比赛 → 荣誉/新闻 → 生涯统计 → 合同/资产 → 休赛期恢复。
// 不负责分支判断（退役 / 合同到期 / 事件生成），那些由 advanceSeasonCore 编排。
// 入参 player 不会被修改（内部先 clone），返回的 player 是新的成熟态对象。
// ============================================================
export interface SeasonPipelineResult {
  player: Player;
  seasonRecord: SeasonRecord;
  seasonHonors: HonorEntry[];
  newsBriefing: string[];
  /** 2026-12-05：本赛季奖项评选明细（联盟排名），供 UI 展示"你排第几" */
  awardRaces: AwardRace[];
}

export function runSeasonPipeline(player: Player): SeasonPipelineResult {
  const updatedPlayer = clonePlayer(player);

  // 赛季反馈日志清空
  updatedPlayer.seasonFeedback = [];

  updatedPlayer.currentSeason++;
  updatedPlayer.age++;

  // 跨赛季清理：重置季后赛事件淘汰标记
  updatedPlayer.playoffEliminated = false;

  // 高中阶段：文化分每赛季增长（仅国内校园路线，US 青训或 NCAA 路线不执行）
  if (updatedPlayer.careerStage === 'highSchool' && updatedPlayer.developmentRoute === 'campus' && updatedPlayer.highSchool && updatedPlayer.origin.region === 'china') {
    const baseCulturalGrowth = updatedPlayer.highSchool.academicGrowth ?? 20;
    const culturalMultiplier = updatedPlayer.energyFocus === 'academic' ? 1.3
      : updatedPlayer.energyFocus === 'hoops' ? 0.75
      : 1.0;
    updatedPlayer.culturalScore = clamp(
      updatedPlayer.culturalScore + Math.round(baseCulturalGrowth * culturalMultiplier),
      0, 700,
    );
  }

  // 士气复利倍率：成长结算前显式计算并推流反馈
  const moraleMultiplier = calculateMoraleMultiplier(updatedPlayer);
  if (moraleMultiplier > 1) {
    updatedPlayer.seasonFeedback.push('高昂的士气让你本赛季的训练事半功倍（x1.2倍）');
  } else if (moraleMultiplier < 1) {
    updatedPlayer.seasonFeedback.push('低迷的士气拖累了你本赛季的训练效果（x0.7倍）');
  }

  applyGrowth(updatedPlayer);

  // 全局体力潮汐：常规赛基础消耗
  updatedPlayer.stamina = clamp(updatedPlayer.stamina - 5, 0, 100);

  // 伤病惩罚联动
  const injuryProbability = updatedPlayer.stamina < 50 ? 0.30 : 0.04;
  if (random() < injuryProbability && !updatedPlayer.injuryStatus) {
    updatedPlayer.injuryStatus = '疲劳性伤病';
    updatedPlayer.injuryRecoveryWeeks = 10 + Math.floor(random() * 18);
    updatedPlayer.metaAttributes.health = clamp(updatedPlayer.metaAttributes.health - 8, 0, 100);
    updatedPlayer.attributes.athleticism = clamp(updatedPlayer.attributes.athleticism - 2, 1, 99);
  }

  updatedPlayer.ovr = calcOVR(updatedPlayer.attributes, updatedPlayer.position);

  // 追踪生涯最高 OVR
  updatedPlayer.peakOvr = Math.max(updatedPlayer.peakOvr || 0, updatedPlayer.ovr);

  // 美国高中路线：每赛季末更新评级 / 称号 / 滚动 Offer（Q5：仅美国）
  if (updatedPlayer.careerStage === 'highSchool' && updatedPlayer.origin.region === 'usa' && updatedPlayer.usRecruit) {
    updateHsRating(updatedPlayer);
    updateReceivedOffers(updatedPlayer);
  }

  const seasonRecord = simulateSeasonStats(updatedPlayer);
  // 计算本季是否进入季后赛（NBA / 新秀阶段按战绩概率，其他阶段恒 false）
  const isPro = updatedPlayer.careerStage === 'nba' || updatedPlayer.careerStage === 'nbaRookie';
  const playoffProb = isPro
    ? clamp((seasonRecord.ovr - 70) * 0.04, 0.03, 0.95)
    : 0;
  seasonRecord.madePlayoffs = isPro && random() < playoffProb;
  updatedPlayer.madePlayoffs = seasonRecord.madePlayoffs;

  if (updatedPlayer.careerStage === 'nba' || updatedPlayer.careerStage === 'nbaRookie') {
    updatedPlayer.careerStats.nbaSeasonsPlayed += 1;
  }

  // 2026-12-05 奖项评选（借鉴 PP）：先和全联盟 500 多人一起排名，再决定给谁奖。
  // 旧实现是 calculateSeasonAwards 内部直接 random() 掷骰子，玩家看不到竞争过程。
  // 现在 awards.ts 给出「你排第几 / 前三是谁 / 差多少分」，奖项本身是否获得由名次决定。
  const awardRaces = runAwardRaces(updatedPlayer, seasonRecord);
  const seasonHonors = calculateSeasonAwards(updatedPlayer, seasonRecord, awardRaces);
  if (seasonHonors.length > 0) {
    updatedPlayer.honors = [...updatedPlayer.honors, ...seasonHonors];
  }

  const newsBriefing = generateNewsBriefing(updatedPlayer, seasonRecord);

  if (seasonHonors.length > 0) {
    newsBriefing.push('--- 🏆 赛季荣誉 ---');
    for (const honor of seasonHonors) {
      newsBriefing.push(honor.title);
    }
  }

  // 更新生涯统计
  updatedPlayer.careerHistory = [...updatedPlayer.careerHistory, seasonRecord];
  updatedPlayer.careerStats.totalGames += seasonRecord.games;
  updatedPlayer.careerStats.totalPoints += Math.round(seasonRecord.ppg * seasonRecord.games);
  updatedPlayer.careerStats.totalRebounds += Math.round(seasonRecord.rpg * seasonRecord.games);
  updatedPlayer.careerStats.totalAssists += Math.round(seasonRecord.apg * seasonRecord.games);
  updatedPlayer.careerStats.totalSteals += Math.round(seasonRecord.spg * seasonRecord.games);
  updatedPlayer.careerStats.totalBlocks += Math.round(seasonRecord.bpg * seasonRecord.games);

  const totalG = updatedPlayer.careerStats.totalGames || 1;
  updatedPlayer.careerStats.careerPPG = Math.round(updatedPlayer.careerStats.totalPoints / totalG * 10) / 10;
  updatedPlayer.careerStats.careerRPG = Math.round(updatedPlayer.careerStats.totalRebounds / totalG * 10) / 10;
  updatedPlayer.careerStats.careerAPG = Math.round(updatedPlayer.careerStats.totalAssists / totalG * 10) / 10;

  // 合同年限递减
  if (updatedPlayer.contract) {
    updatedPlayer.contract = {
      ...updatedPlayer.contract,
      remainingYears: updatedPlayer.contract.remainingYears - 1,
    };
    updatedPlayer.wealth += updatedPlayer.contract.salaryPerYear;
    // 2026-12-04 可玩性改造：累计生涯薪资（税前口径），资产解锁门槛依赖它
    updatedPlayer.careerEarnings = (updatedPlayer.careerEarnings ?? 0) + updatedPlayer.contract.salaryPerYear;
    if (updatedPlayer.contract.isRookie && updatedPlayer.contract.length >= 2) {
      updatedPlayer.hasBirdRights = true;
    }

    // —— 财富消耗出口：先税后到手 + 固定生活开销 ——
    const tax = updatedPlayer.contract.salaryPerYear * getTaxRate(updatedPlayer.contract.salaryPerYear);
    const livingCost = BASE_LIVING_COST + updatedPlayer.metaAttributes.fame * LIVING_COST_PER_FAME;
    updatedPlayer.wealth = Math.max(0, updatedPlayer.wealth - tax - livingCost);
  }

  // —— 退役规划基金年化（独立于 assets，单独累计） ——
  if (updatedPlayer.retirementFund > 0) {
    updatedPlayer.retirementFund = Math.round(updatedPlayer.retirementFund * (1 + RETIREMENT_FUND_RATE));
  }

  // 资产维护扣费、分红返现与效果结算
  if (updatedPlayer.assets.length > 0) {
    const remainingAssets: Asset[] = [];
    let totalDividend = 0;
    for (const asset of updatedPlayer.assets) {
      // 维护费照扣；付不起则失去该资产（不含可售房产——房产零维护不会触发）
      if (updatedPlayer.wealth >= asset.annualCost) {
        updatedPlayer.wealth -= asset.annualCost;
        remainingAssets.push(asset);
      }
      // 分红真实返现（无论是否付得起维护费，持有即享现金回报）
      if (asset.dividend) {
        totalDividend += asset.dividend;
      }
    }
    if (totalDividend > 0) {
      updatedPlayer.wealth += totalDividend;
    }
    updatedPlayer.assets = remainingAssets;

    const hasMansion = updatedPlayer.assets.some(a => a.type === 'mansion');
    if (hasMansion) {
      const mansionAssets = updatedPlayer.assets.filter(a => a.type === 'mansion');
      const bestMansion = Math.max(...mansionAssets.map(a => a.effectValue));
      updatedPlayer.metaAttributes.morale = clamp(updatedPlayer.metaAttributes.morale + bestMansion, 0, 100);
    }

    const hasInvestment = updatedPlayer.assets.some(a => a.type === 'investment');
    if (hasInvestment) {
      const investmentAssets = updatedPlayer.assets.filter(a => a.type === 'investment');
      const bestInvestment = Math.max(...investmentAssets.map(a => a.effectValue));
      updatedPlayer.metaAttributes.fame = clamp(updatedPlayer.metaAttributes.fame + bestInvestment, 0, 100);
    }

    // 奢侈品：名气增益（morale 已通过豪宅路径，这里只加名气）
    const luxuryAssets = updatedPlayer.assets.filter(a => a.type === 'luxury');
    if (luxuryAssets.length > 0) {
      const bestLuxury = Math.max(...luxuryAssets.map(a => a.effectValue));
      updatedPlayer.metaAttributes.fame = clamp(updatedPlayer.metaAttributes.fame + bestLuxury, 0, 100);
    }

    // 2026-12-04 可玩性改造（反馈 #5「资产作用不明显」）：给高阶段资产补上此前只在文案里
    // 承诺、代码却没实现的机制收益。
    //  - 豪华游艇：perkDesc 写「名气 +15，士气 +5」，但旧代码只加了名气，士气部分被漏掉；
    //  - 个人篮球学院（legacy_academy）：perkDesc 写「退役时传奇评分 +800」，旧代码完全没接。
    for (const asset of updatedPlayer.assets) {
      if (asset.id === 'luxury_yacht') {
        updatedPlayer.metaAttributes.morale = clamp(updatedPlayer.metaAttributes.morale + 5, 0, 100);
      }
      if (asset.id === 'legacy_academy') {
        updatedPlayer.metaAttributes.morale = clamp(updatedPlayer.metaAttributes.morale + 8, 0, 100);
      }
    }
  }

  // 士气软衰减（均值引力）
  applyMoraleSoftDecay(updatedPlayer);

  // 休赛期恢复
  updatedPlayer.stamina = clamp(updatedPlayer.stamina + 25, 0, 100);

  return { player: updatedPlayer, seasonRecord, seasonHonors, newsBriefing, awardRaces };
}

export function advanceSeasonCore(
  player: Player,
  config: GameConfig,
  triggerCounts: Record<string, number>,
  silent: boolean = true
): AdvanceSeasonCoreResult {
  // ========== 0. 阶段转换检查 ==========
  const transition = handleStageTransition(player, config);
  if (transition.transitioned) {
    return buildSeasonResult({
      player: transition.updatedPlayer,
      stageTransition: true,
      notification: transition.notification,
      showCollegeOffers: transition.showCollegeOffers,
      showCbaYouth: transition.showCbaYouth,
      showDraft: transition.showDraft,
      // 2026-12-04 修复：此前漏传 showFreeAgency，导致「大学/青训结束未获选秀关注 →
      // 进入自由市场」的球员明明已生成报价，却永远弹不出签约面板，卡死在 freeAgent 直到退役。
      showFreeAgency: transition.showFreeAgency,
    });
  }

  // ========== 1. 正常赛季推进（赛季内流水线已抽到 runSeasonPipeline） ==========
  const { player: updatedPlayer, seasonRecord, seasonHonors, newsBriefing, awardRaces } = runSeasonPipeline(player);

  // 赛季主体赛事（进程驱动里程碑基座）：规划本季征战的赛事。
  // 美高路线一季含两个：冬季·州锦标赛 + 夏季·AAU 俱乐部联赛（均为"肯定能打"的比赛）。
  // 国内路线与职业阶段本期不接入（返回空，A2 扩展耐高 CHBL / 联赛阶段机）。
  updatedPlayer.seasonCompetitions = planSeasonCompetitions(updatedPlayer);
  // 预结算本季赛事战绩（前序阶段按 OVR 概率自动判定，决赛待封星事件写回）
  advanceSeasonCompetitions(updatedPlayer);

  // 检查退役
  if (checkRetirement(updatedPlayer, config)) {
    updatedPlayer.careerStage = 'retired';
    if (!silent) {
      console.log(`[advanceSeasonCore] 退役：${updatedPlayer.name} 于 ${updatedPlayer.age} 岁结束生涯`);
    }
    return buildSeasonResult({
      player: updatedPlayer,
      stageTransition: true,
      notification: '你决定结束辉煌的篮球生涯，感谢这些年来的付出与热爱。',
      seasonResult: seasonRecord,
      seasonJustCompleted: true,
      newsBriefing,
      seasonHonorsPopup: seasonHonors.length > 0 ? seasonHonors : null,
      awardRaces: awardRaces.length > 0 ? awardRaces : null,
      retired: true,
    });
  }

  // 无合同自由球员：每个赛季重新询价（2026-12-04 修复）
  // 此前只有「合同到期」这一条路径会生成报价。若球员从选秀落选 / 青训未达标 / 大学直接
  // 进市场时没签成，就会永远停在 freeAgent：没有合同 → 下季不会触发「合同到期」分支 →
  // 再也不会生成任何报价 → 白耗到 32 岁被退役。这里补一条赛季初的再就业询价。
  if (updatedPlayer.careerStage === 'freeAgent' && !updatedPlayer.contract) {
    const offers = generateFreeAgentOffers(updatedPlayer);
    updatedPlayer.teamOffers = offers;
    updatedPlayer.isFreeAgent = true;
    if (offers.length === 0) {
      updatedPlayer.freeAgentSeasons = (updatedPlayer.freeAgentSeasons || 0) + 1;
    }
    return buildSeasonResult({
      player: updatedPlayer,
      stageTransition: true,
      notification: offers.length > 0
        ? '自由球员市场开启，各队报价已经送到你的经纪人手中。'
        : '这个赛季没有球队向你发出邀请，你的经纪人仍在四处奔走...',
      showFreeAgency: offers.length > 0,
      seasonResult: seasonRecord,
      seasonJustCompleted: true,
      newsBriefing,
      seasonHonorsPopup: seasonHonors.length > 0 ? seasonHonors : null,
      awardRaces: awardRaces.length > 0 ? awardRaces : null,
    });
  }

  // 合同到期 → 全球自由球员市场
  if (updatedPlayer.contract && updatedPlayer.contract.remainingYears <= 0) {
    updatedPlayer.isFreeAgent = true;
    updatedPlayer.contract = null;
    const offers = generateFreeAgentOffers(updatedPlayer);
    updatedPlayer.teamOffers = offers;
    if (offers.length === 0) {
      updatedPlayer.freeAgentSeasons = (updatedPlayer.freeAgentSeasons || 0) + 1;
    }
    if (!silent) {
      console.log(`[advanceSeasonCore] 合同到期：${updatedPlayer.name} 进入自由市场（${offers.length} 份报价）`);
    }
    return buildSeasonResult({
      player: updatedPlayer,
      stageTransition: true,
      notification: '合同到期，你已成为自由球员！全球各队报价已经到来...',
      showFreeAgency: true,
      seasonResult: seasonRecord,
      seasonJustCompleted: true,
      newsBriefing,
      seasonHonorsPopup: seasonHonors.length > 0 ? seasonHonors : null,
      awardRaces: awardRaces.length > 0 ? awardRaces : null,
    });
  }

  // 正常推进：生成新事件
  updatedPlayer.seasonPlayoffBoost = 0;
  updatedPlayer.tags = calculatePlayerTags(updatedPlayer);

  // 事件抽选：美高美国路线拆双相位（冬季校队 hs_season + 夏季 AAU hs_aau），其余阶段走原相位
  const yearsInStage = calcYearsInStage(updatedPlayer);

  // 每赛季事件数上下限（2026-12 接线：此前 eventsPerYearMin/Max 是死配置，从未被读取）
  const evMin = config.eventsPerYearMin;
  const evMax = config.eventsPerYearMax;
  // 单相位内的抽取上限：保证多相位合计落在 [evMin, evMax] 附近
  const phaseMax = Math.max(1, Math.ceil(evMax / 2));

  let newEvents: GameEvent[];
  if (updatedPlayer.careerStage === 'highSchool' && updatedPlayer.origin.region === 'usa') {
    const seasonPart = selectEvents(
      filterEvents(updatedPlayer, triggerCounts, 'hs_season', silent), 0, phaseMax, yearsInStage, silent, triggerCounts);
    const aauPart = selectEvents(
      filterEvents(updatedPlayer, triggerCounts, 'hs_aau', silent), 0, phaseMax, yearsInStage, silent, triggerCounts, false);
    newEvents = [...seasonPart, ...aauPart];
  } else if (updatedPlayer.careerStage === 'highSchool' && updatedPlayer.origin.region === 'china' && updatedPlayer.developmentRoute === 'campus') {
    // 国内校园线：耐高 CHBL 相位（hs_cn_* 无 gamePhase，filterEvents 不过滤未设置者，照常入池）
    const available = filterEvents(updatedPlayer, triggerCounts, 'chbl', silent);
    newEvents = selectEvents(available, evMin, evMax, yearsInStage, silent, triggerCounts);
  } else {
    // 推导赛季相位：进季后赛→playoffs，否则常规赛。
    const gamePhase: 'regular_season' | 'playoffs' = updatedPlayer.madePlayoffs ? 'playoffs' : 'regular_season';
    const available = filterEvents(updatedPlayer, triggerCounts, gamePhase, silent);
    const mainPart = selectEvents(available, 0, phaseMax, yearsInStage, silent, triggerCounts);
    // 休赛期节点：赛季末追加一次 offseason 相位抽取（池为空时零开销）。
    // 2026-12 修正（用户反馈「后期每季都是同样的事件」）：
    // 旧版这里二次过滤成「只保留显式声明 gamePhase:'offseason' 的事件」，而 nba 阶段这类
    // 事件只有 7 条、扣掉 maxTriggersPerCareer 用尽的之后，老将期每季只剩
    // `nba_late_body_maintenance` 一条可抽 —— 实测它在 30 段生涯里被抽中 91 次，
    // 单段生涯连续 7 季出现。现在改为：允许"未设 gamePhase（全相位通用）"的事件也参与
    // 休赛期抽取，同时用 usedIds 去重，避免同一个事件在常规赛与休赛期各弹一次。
    const mainIds = new Set(mainPart.map(ev => ev.id));
    const offseasonPool = filterEvents(updatedPlayer, triggerCounts, 'offseason', silent)
      .filter(ev => ev.gamePhase === 'offseason' || ev.gamePhase === undefined)
      .filter(ev => !mainIds.has(ev.id));
    // applySlotMin=false：休赛期是本季第二次抽取，分类 min 已在常规赛相位满足，
    // 再强制一次会让"休赛期唯一可重复的 discipline 事件"垄断老将期（实测 92/498）。
    const offseasonPart = selectEvents(offseasonPool, 0, Math.max(1, evMax - mainPart.length), yearsInStage, silent, triggerCounts, false);
    newEvents = [...mainPart, ...offseasonPart];

    // 总量下限兜底（2026-12 修复）：上面两个相位都是 min=0 抽取，实测平均只有 1.0~1.5 个/赛季，
    // 低于 eventsPerYearMin=2 的设计值，玩家一个赛季看不到几件事。这里从"本赛季全部合法候选池"
    // 里按权重补足到 evMin，避免出现"打完整季只弹一个事件"的空洞感。
    if (newEvents.length < evMin) {
      const used = new Set(newEvents.map(ev => ev.id));
      const restPool = [...available, ...offseasonPool].filter(ev => !used.has(ev.id));
      const need = Math.min(evMin - newEvents.length, Math.max(0, evMax - newEvents.length));
      const topUp = selectEvents(restPool, need, need, yearsInStage, true, triggerCounts, false);
      newEvents = [...newEvents, ...topUp.filter(ev => !used.has(ev.id))];
    }
  }

  // 总数兜底：过多则按权重裁剪到 evMax
  if (newEvents.length > evMax) newEvents = newEvents.slice(0, evMax);
  const contextualEvents = newEvents.map(e => applyEventContext(e, updatedPlayer));
  const hasEvents = contextualEvents.length > 0;

  if (!silent) {
    console.log(`[advanceSeasonCore] 第${seasonRecord.season}赛季 ${updatedPlayer.name} ${updatedPlayer.age}岁 ${updatedPlayer.careerStage} OVR=${updatedPlayer.ovr} PPG=${seasonRecord.ppg} 事件=${contextualEvents.length}`);
  }

  return buildSeasonResult({
    player: updatedPlayer,
    activeEvent: hasEvents ? contextualEvents[0] : null,
    yearEvents: contextualEvents,
    allEventsResolved: !hasEvents,
    seasonResult: seasonRecord,
    seasonJustCompleted: true,
    newsBriefing,
    seasonHonorsPopup: seasonHonors.length > 0 ? seasonHonors : null,
  });
}

// ============================================================
// 核心 2：结算事件（纯函数，无 get()/set()）
// ============================================================
/** 季后赛关键战后置钩子：标记淘汰 & 荣誉事件覆盖 & 休赛期自律随机增益 */

/**
 * 风险回报系数（2026-12-04 可玩性改造，反馈 #11「概率分布不合理」/#12「奖励与剧情对不上」）。
 *
 * 旧版问题：264 个选项里 83% 用 dynamicProb，但成功率高的选项和成功率低的选项给同样的奖励，
 * 于是玩家永远挑"最稳的那个"，高风险高回报的赌局变成纯吃亏。
 *
 * 新版：成功率越低，成功后的**硬收益**（属性 / 财富 / 商业价值）越大，最高 1.5 倍。
 * 只放大正向的 attr/wealth/marketValue，不动士气/名气这类软收益，也不动失败惩罚，
 * 避免"低概率 = 高惩罚 + 低收益"的双重惩罚。
 */
function getRiskRewardMultiplier(successProb: number): number {
  if (successProb >= 0.85) return 1;
  if (successProb >= 0.65) return 1.08;
  if (successProb >= 0.45) return 1.2;
  if (successProb >= 0.25) return 1.35;
  return 1.5;
}

/** 按风险系数放大单个 effect（只放大正向硬收益，其余原样返回） */
function scaleEffectForRisk(effect: EventEffect, multiplier: number): EventEffect {
  if (multiplier === 1) return effect;
  if (typeof effect.value !== 'number' || effect.value <= 0) return effect;
  const scaledMetaTargets = new Set(['fame', 'marketability', 'morale']);
  if (effect.type === 'meta' && !scaledMetaTargets.has(String(effect.target))) return effect;
  if (effect.type !== 'attr' && effect.type !== 'wealth' && effect.type !== 'marketValue' && effect.type !== 'meta') return effect;
  return { ...effect, value: Math.round(effect.value * multiplier) };
}

export function resolveEventCore(
  player: Player,
  activeEvent: GameEvent,
  yearEvents: GameEvent[],
  eventIndex: number,
  choiceIndex: number,
  triggerCounts: Record<string, number>,
  silent: boolean = true
): ResolveEventCoreResult {
  const choice = activeEvent.choices[choiceIndex];

  if (!choice) {
    return {
      player: clonePlayer(player),
      activeEvent,
      yearEvents,
      allEventsResolved: eventIndex + 1 >= yearEvents.length,
      eventIndex,
      triggerCounts,
      lastEventResult: null,
    };
  }

  const updatedPlayer = clonePlayer(player);

  const beforeAttrs = { ...updatedPlayer.attributes };
  const beforeMeta = { ...updatedPlayer.metaAttributes };
  const beforeWealth = updatedPlayer.wealth;
  const beforeCultural = updatedPlayer.culturalScore;
  const beforeLifestyle = updatedPlayer.lifestyleModifier;
  const beforePotential = updatedPlayer.potential;

  // 检查前置属性条件
  let meetsRequirements = true;
  if (choice.requirements) {
    meetsRequirements = choice.requirements.every(req => {
      return updatedPlayer.attributes[req.attr] >= req.min;
    });
  }

  // 动态成功率：dynamicProb 优先，否则降级为 probability
  // 实际成功率统一走 eventProb.getEffectiveSuccessProb（带乐观偏置），
  // 保证 UI 显示与判定值一致——避免"明明 95% 还失败"的认知撕裂。
  let successProb: number;
  let isSuccess: boolean;

  if (choice.dynamicProb) {
    const rawProb = choice.dynamicProb(updatedPlayer);
    // 防护：dynamicProb 必须返回有限数。非有限数（如漏写 return 的 undefined/NaN）
    // 回退到 probability，若也没有则视为必成功，避免 random() < NaN 永远失败。
    if (typeof rawProb !== 'number' || !Number.isFinite(rawProb)) {
      const fallback = choice.probability;
      if (fallback === 100) {
        isSuccess = true;
        successProb = 1;
      } else if (fallback !== undefined && fallback !== null) {
        successProb = getEffectiveSuccessProb(fallback, updatedPlayer.careerStage);
        isSuccess = random() < successProb;
      } else {
        isSuccess = true;
        successProb = 1;
      }
    } else if (rawProb >= 100) {
      isSuccess = true;
      successProb = 1;
    } else {
      successProb = getEffectiveSuccessProb(rawProb, updatedPlayer.careerStage);
      isSuccess = random() < successProb;
    }
  } else if (choice.probability === 100) {
    isSuccess = true;
    successProb = 1;
  } else {
    successProb = getEffectiveSuccessProb(choice.probability ?? 0.5, updatedPlayer.careerStage);
    isSuccess = random() < successProb;
  }

  const appliedEffects: EventEffect[] = [];
  const feedbacks: string[] = [];

  const resolvedText: string = typeof choice.text === 'function' ? choice.text(updatedPlayer) : choice.text;
  const resolvedEffects: EventEffect[] = typeof choice.effects === 'function' ? choice.effects(updatedPlayer) : choice.effects;

  if (isSuccess && meetsRequirements) {
    // 风险回报：低成功率选项成功后硬收益更高（反馈 #11/#12）
    const riskMultiplier = getRiskRewardMultiplier(successProb);
    for (const rawEffect of resolvedEffects) {
      const effect = scaleEffectForRisk(rawEffect, riskMultiplier);
      applyEventEffect(updatedPlayer, effect);
      appliedEffects.push(effect);
      const currentFeedback = effect.feedback ?? null;
      if (currentFeedback) {
        feedbacks.push(currentFeedback);
      }
    }
  } else if (!isSuccess) {
    const failureEffects: EventEffect[] = choice.failureEffects && choice.failureEffects.length > 0
      ? choice.failureEffects
      : [{ type: 'meta', target: 'morale', value: -2, feedback: '尝试没有达到预期效果。' }];
    for (const effect of failureEffects) {
      applyEventEffect(updatedPlayer, effect);
      appliedEffects.push(effect);
      const currentFeedback = effect.feedback ?? null;
      if (currentFeedback) {
        feedbacks.push(currentFeedback);
      }
    }
  }

  // 常规属性应用完成后调用后置钩子
  handleSpecialEventSideEffects(updatedPlayer, activeEvent.id, isSuccess, choiceIndex);

  // 条件不满足时额外惩罚
  let penaltyApplied = false;
  if (!meetsRequirements) {
    updatedPlayer.metaAttributes.morale = clamp(updatedPlayer.metaAttributes.morale - 5, 0, 100);
    updatedPlayer.metaAttributes.health = clamp(updatedPlayer.metaAttributes.health - 3, 0, 100);
    penaltyApplied = true;
  }

  updatedPlayer.ovr = calcOVR(updatedPlayer.attributes, updatedPlayer.position);

  // 生成效果描述
  const effectDescs: string[] = [];
  const CORE_NAMES: Record<string, string> = {
    shooting: '投射', finishing: '终结', athleticism: '运动', ballControl: '持球', defense: '防守', playmaking: '组织',
  };
  const META_NAMES: Record<string, string> = {
    fame: '名气', health: '健康', morale: '士气', purity: '清白',
  };

  for (const attr of Object.keys(beforeAttrs) as CoreAttribute[]) {
    const diff = updatedPlayer.attributes[attr] - beforeAttrs[attr];
    if (Math.abs(diff) > 0.1) {
      effectDescs.push(`${CORE_NAMES[attr] || attr} ${diff > 0 ? '+' : ''}${Math.round(diff)}`);
    }
  }
  for (const meta of Object.keys(beforeMeta) as MetaAttribute[]) {
    const diff = updatedPlayer.metaAttributes[meta] - beforeMeta[meta];
    if (Math.abs(diff) > 0.1) {
      let desc = `${META_NAMES[meta] || meta} ${diff > 0 ? '+' : ''}${Math.round(diff)}`;
      // 士气：附加当前值与训练效率倍率。士气对成长的影响（×1.2 / ×0.7）藏在引擎里，
      // 玩家只看「士气 +3」无法理解其价值，故在此显式标出档位，让间接收益变得可见。
      if (meta === 'morale') {
        const cur = Math.round(updatedPlayer.metaAttributes.morale);
        const mult = calculateMoraleMultiplier(updatedPlayer);
        const hint = mult > 1 ? `训练效率 ×${mult}` : mult < 1 ? `训练效率 ×${mult}，拖累成长` : '训练效率正常';
        desc += `（当前 ${cur} · ${hint}）`;
      }
      effectDescs.push(desc);
    }
  }
  const wealthDiff = updatedPlayer.wealth - beforeWealth;
  // 单位：1 万 = 10000 元。差异 < 1 万元（小于显示精度）则跳过，避免出现"-0 万"的伪信号。
  if (Math.abs(wealthDiff) >= 10000) {
    const w = wealthDiff > 0
      ? `+${Math.round(wealthDiff / 10000)}万`
      : `-${Math.round(Math.abs(wealthDiff) / 10000)}万`;
    effectDescs.push(`财富 ${w}`);
  }
  const culturalDiff = updatedPlayer.culturalScore - beforeCultural;
  if (Math.abs(culturalDiff) > 0.1) {
    effectDescs.push(`文化分 ${culturalDiff > 0 ? '+' : ''}${Math.round(culturalDiff)}`);
  }
  const lifestyleDiff = updatedPlayer.lifestyleModifier - beforeLifestyle;
  if (Math.abs(lifestyleDiff) > 0.1) {
    effectDescs.push(`健康生活 ${lifestyleDiff > 0 ? '+' : ''}${Math.round(lifestyleDiff)}`);
  }

  if (!isSuccess && appliedEffects.length === 0) {
    effectDescs.push('挑战失败，未获得任何加成');
  } else if (!isSuccess && appliedEffects.length > 0) {
    effectDescs.push(`结果不尽如人意（成功率${Math.round(successProb * 100)}%）`);
  }
  if (penaltyApplied) {
    effectDescs.push('条件不满足，受到额外惩罚');
  }

  // Q3：事件 attr 软上限衰减标注——「名义正值 attr 合计 vs 实际 diff」对比，任一属性实际 < 名义则标注
  if (isSuccess && meetsRequirements) {
    const attrAlias: Record<string, string> = {
      'teamwork': 'playmaking', 'rebound': 'defense', 'rebounding': 'defense', 'basketballIQ': 'playmaking',
    };
    const nominalPos: Partial<Record<CoreAttribute, number>> = {};
    for (const eff of resolvedEffects) {
      if (eff.type === 'attr' && typeof eff.value === 'number' && eff.value > 0) {
        const mapped = (attrAlias[eff.target as string] || eff.target) as CoreAttribute;
        if (beforeAttrs[mapped] !== undefined) {
          nominalPos[mapped] = (nominalPos[mapped] || 0) + eff.value;
        }
      }
    }
    const decayed = (Object.keys(nominalPos) as CoreAttribute[]).some(
      attr => updatedPlayer.attributes[attr] - beforeAttrs[attr] < (nominalPos[attr] || 0) - 0.1
    );
    if (decayed) {
      effectDescs.push('⚠ 已触及潜力上限，属性收益衰减');
    }
  }

  // Q5：潜力突破（type:'potential' 事件）——potential 变化时第一行插高亮行 + seasonFeedback 留痕
  if (updatedPlayer.potential !== beforePotential) {
    effectDescs.unshift(`✦ 潜力上限突破：${beforePotential} → ${updatedPlayer.potential}`);
    updatedPlayer.seasonFeedback.push(`📰 潜力上限获球探圈重新评估，上调至 ${updatedPlayer.potential}`);
  }

  // 跨赛季剧情旗标（2026-12-06）：给玩家一个"这个选择以后会被提起"的确定性信号，
  // 否则玩家只看到属性/士气数字，感知不到选择被记住了。
  const beforeFlags = player.storyFlags ?? {};
  const afterFlags = updatedPlayer.storyFlags ?? {};
  const flagKeys = Object.keys(afterFlags).filter(k => (afterFlags[k] ?? 0) !== (beforeFlags[k] ?? 0));
  if (flagKeys.length > 0) {
    effectDescs.push('🔗 埋下伏笔（这个选择会在之后的赛季里被提起）');
  }

  const eventResult: LastEventResult = {
    eventName: activeEvent.name,
    choiceText: resolvedText,
    success: isSuccess && meetsRequirements,
    effects: effectDescs,
    appliedEffects,
    feedbacks,
  };

  const nextIdx = eventIndex + 1;

  const newTriggerCounts = { ...triggerCounts };
  newTriggerCounts[activeEvent.id] = (newTriggerCounts[activeEvent.id] || 0) + 1;

  if (!silent) {
    console.log(`[resolveEventCore] ${activeEvent.name} → 「${resolvedText}」 ${isSuccess && meetsRequirements ? '成功' : '失败'}`);
  }

  // 事件链：结算后把 nextEventId 指向的事件追加到本赛季队列尾部。
  // 约束：仅在本赛季内生效；同一事件不重复入队；目标事件仍需通过阶段/条件/次数校验。
  let chainedEvents = yearEvents;
  if (activeEvent.nextEventId) {
    const alreadyQueued = yearEvents.some(ev => ev.id === activeEvent.nextEventId);
    const nextDef = EVENT_LIBRARY.find(ev => ev.id === activeEvent.nextEventId);
    const count = newTriggerCounts[activeEvent.nextEventId!] || 0;
    const notOverLimit = nextDef?.maxTriggersPerCareer === undefined || count < nextDef.maxTriggersPerCareer;
    if (nextDef && !alreadyQueued && notOverLimit) {
      // 目标事件仍需通过阶段/年龄/能力三重硬校验，避免"高中事件的后续跟着你打进 NBA"。
      const p2 = updatedPlayer;
      const stageOk = nextDef.stage.includes(p2.careerStage);
      const ageOk = (nextDef.minAge === undefined || p2.age >= nextDef.minAge)
        && (nextDef.maxAge === undefined || p2.age <= nextDef.maxAge);
      const ovrOk = (nextDef.minOvr === undefined || p2.ovr >= nextDef.minOvr)
        && (nextDef.maxOvr === undefined || p2.ovr <= nextDef.maxOvr);
      const gateOk = !nextDef.condition || nextDef.condition(p2);
      if (stageOk && ageOk && ovrOk && gateOk) {
        chainedEvents = [...yearEvents, applyEventContext(nextDef, updatedPlayer)];
      }
    }
  }

  return {
    player: updatedPlayer,
    activeEvent: null,
    yearEvents: chainedEvents,
    allEventsResolved: nextIdx >= chainedEvents.length,
    eventIndex: nextIdx,
    triggerCounts: newTriggerCounts,
    lastEventResult: eventResult,
  };
}
