// ============================================================
// 单次生涯模拟器（无头测试床 · 暴露日志）
// 运行方式：npx tsx src/scripts/simulator/SingleRun.ts
//          （或 npx ts-node src/scripts/simulator/SingleRun.ts）
// ============================================================

import type { Player, GameConfig, CoreAttribute, CareerStage } from '../../types';
import { CBA_TEAMS, calcOVR } from '../../config/game-data';
import { clamp, randomNormal } from '../../utils/random';
import { advanceSeasonCore, resolveEventCore, calculateDraftPosition } from '../../utils/careerCore';
import { createTestPlayer, getDefaultConfig } from './testData';

// ========== 随机决策代理（使用原生 Math.random 返回合法索引） ==========
class RandomAgent {
  /** 返回 [0, len) 区间的合法随机索引；len <= 0 时返回 -1 */
  static pickIndex(len: number): number {
    if (len <= 0) return -1;
    return Math.floor(Math.random() * len);
  }
}

// ========== 玩家深克隆（隔离测试床上下文，避免污染纯函数入参） ==========
function clonePlayer(p: Player): Player {
  return {
    ...p,
    attributes: { ...p.attributes },
    metaAttributes: { ...p.metaAttributes },
    careerStats: { ...p.careerStats },
    careerHistory: [...p.careerHistory],
    achievements: [...p.achievements],
    honors: [...p.honors],
    teamOffers: [...p.teamOffers],
    assets: [...p.assets],
    tags: [...p.tags],
    collegeOffers: [...p.collegeOffers],
    seasonFeedback: [...p.seasonFeedback],
    contract: p.contract ? { ...p.contract } : null,
  };
}

// ========== 阶段决策点自动处理（与 store 对应 action 语义一致） ==========

/** 接受大学录取（随机选一所可录取的大学） */
function autoAcceptCollege(p: Player): Player {
  if (p.collegeOffers.length === 0) return p;
  const offer = p.collegeOffers[RandomAgent.pickIndex(p.collegeOffers.length)];
  const np = clonePlayer(p);
  np.college = offer.college;
  np.collegeName = offer.college.name;
  np.teamName = offer.college.name;
  np.careerStage = 'college';
  np.collegeOffers = [];
  for (const [attr, bonus] of Object.entries(offer.college.bonuses)) {
    if (bonus && np.attributes[attr as CoreAttribute] !== undefined) {
      np.attributes[attr as CoreAttribute] = clamp(np.attributes[attr as CoreAttribute] + bonus, 1, 99);
    }
  }
  np.ovr = calcOVR(np.attributes, np.position);
  if (offer.scholarship) np.wealth += 50000;
  return np;
}

/** 加入 CBA 青训队（随机选一支） */
function autoJoinYouthTeam(p: Player): Player {
  const team = CBA_TEAMS[RandomAgent.pickIndex(CBA_TEAMS.length)];
  if (!team) return p;
  const np = clonePlayer(p);
  np.cbaTeam = team;
  np.teamName = `${team.name}二队`;
  np.careerStage = 'youth_2nd';
  np.attributes.athleticism = clamp(np.attributes.athleticism + 3, 1, 99);
  np.attributes.defense = clamp(np.attributes.defense + 2, 1, 99);
  np.attributes.finishing = clamp(np.attributes.finishing + 1, 1, 99);
  np.wealth += 30000;
  np.ovr = calcOVR(np.attributes, np.position);
  return np;
}

/** 处理选秀（OVR < 55 落选进入自由市场，否则签约新秀合同） */
function autoResolveDraft(p: Player, config: GameConfig): Player {
  const np = clonePlayer(p);
  if (np.ovr < 55) {
    np.careerStage = 'freeAgent';
    np.currentSeason = 0;
    np.draftPosition = null;
    np.isFreeAgent = true;
    np.teamName = '';
    np.ovr = calcOVR(np.attributes, np.position);
    return np;
  }

  const draft = calculateDraftPosition(np);
  np.careerStage = 'nbaRookie';
  np.currentSeason = 0;
  np.draftPosition = draft.position;
  np.teamName = draft.team.name;
  np.isFreeAgent = false;

  const maxSalary = 12000000;
  const minSalary = 1100000;
  const salary = Math.round(
    maxSalary - (draft.position - 1) / 59 * (maxSalary - minSalary) + randomNormal(0, 300000),
  );

  np.contract = {
    teamId: draft.team.id,
    teamName: draft.team.name,
    length: config.rookieContractYears,
    remainingYears: config.rookieContractYears,
    salaryPerYear: clamp(salary, minSalary, maxSalary),
    guaranteed: true,
    isRookie: true,
    hasBirdRights: false,
  };
  np.wealth += np.contract.salaryPerYear;
  np.hasBirdRights = false;
  np.ovr = calcOVR(np.attributes, np.position);

  if (draft.position <= 5) {
    np.metaAttributes.fame = clamp(np.metaAttributes.fame + 25, 0, 100);
  } else if (draft.position <= 14) {
    np.metaAttributes.fame = clamp(np.metaAttributes.fame + 15, 0, 100);
  } else if (draft.position <= 30) {
    np.metaAttributes.fame = clamp(np.metaAttributes.fame + 8, 0, 100);
  }

  return np;
}

/** 接受自由球员报价（随机选一份） */
function autoAcceptOffer(p: Player): Player {
  if (p.teamOffers.length === 0) return p;
  const offer = p.teamOffers[RandomAgent.pickIndex(p.teamOffers.length)];
  const np = clonePlayer(p);
  np.freeAgentSeasons = 0;
  np.careerStage = offer.league as CareerStage;
  np.contract = {
    teamId: offer.teamName,
    teamName: offer.teamName,
    length: offer.years,
    remainingYears: offer.years,
    salaryPerYear: offer.salary,
    guaranteed: true,
    isRookie: false,
    hasBirdRights: false,
  };
  np.teamName = offer.teamName;
  np.isFreeAgent = false;
  np.teamOffers = [];
  np.wealth += offer.salary;
  np.hasBirdRights = false;
  np.ovr = calcOVR(np.attributes, np.position);
  return np;
}

// ========== 主循环 ==========
function run(): void {
  let player = createTestPlayer();
  const config = getDefaultConfig();
  let eventTriggerCounts: Record<string, number> = {};
  let seasonCount = 0;
  const maxSeasons = 60;

  console.log('========== 无头生涯模拟开始 ==========');
  console.log(`球员：${player.name} | 位置：${player.position} | 出身：${player.origin.name} | 路线：${player.developmentRoute}`);

  while (player.careerStage !== 'retired' && seasonCount < maxSeasons) {
    const result = advanceSeasonCore(player, config, eventTriggerCounts, false);
    player = result.player;

    // 处理阶段决策点
    if (result.showCollegeOffers) {
      player = autoAcceptCollege(player);
    } else if (result.showCbaYouth) {
      player = autoJoinYouthTeam(player);
    } else if (result.showDraft) {
      player = autoResolveDraft(player, config);
    } else if (result.showFreeAgency) {
      player = autoAcceptOffer(player);
    }

    // 结算本赛季事件
    let activeEvent = result.activeEvent;
    let yearEvents = result.yearEvents;
    let allEventsResolved = result.allEventsResolved;
    let eventIndex = result.eventIndex;

    while (!allEventsResolved && activeEvent) {
      const choiceIdx = RandomAgent.pickIndex(activeEvent.choices.length);
      if (choiceIdx < 0) break;
      const evRes = resolveEventCore(
        player, activeEvent, yearEvents, eventIndex, choiceIdx, eventTriggerCounts, false,
      );
      player = evRes.player;
      yearEvents = evRes.yearEvents;
      allEventsResolved = evRes.allEventsResolved;
      eventIndex = evRes.eventIndex;
      eventTriggerCounts = evRes.triggerCounts;

      // resolveEventCore 返回 activeEvent: null（设计为等待 UI 调 nextEvent）
      // 无头测试床需手动激活下一个事件
      if (!allEventsResolved && eventIndex < yearEvents.length) {
        activeEvent = yearEvents[eventIndex];
      } else {
        activeEvent = null;
      }
    }

    seasonCount++;
  }

  // 打印单次生涯摘要
  console.log('\n========== 生涯摘要 ==========');
  console.log(`退役年龄：${player.age} | 循环迭代：${seasonCount} | 最终阶段：${player.careerStage}`);
  console.log(`最终 OVR：${player.ovr} | 生涯场均：${player.careerStats.careerPPG}分 ${player.careerStats.careerRPG}板 ${player.careerStats.careerAPG}助`);
  console.log(`总出场：${player.careerStats.totalGames} | 总得分：${player.careerStats.totalPoints}`);
  console.log(`荣誉数：${player.honors.length} | 总冠军：${player.careerStats.championships} | 全明星：${player.careerStats.allStarSelections}`);
  console.log(`生涯财富：$${player.wealth.toLocaleString()} | 触发事件种类：${Object.keys(eventTriggerCounts).length}`);
}

run();
