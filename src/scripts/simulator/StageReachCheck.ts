// ============================================================
// 阶段可达性探针（P2 派发前侦察工具）
// 用途：统计各 careerStage 的生涯触达率与平均停留赛季数，回答
//       「某个格子的事件在测试床里到底能不能被抽到」。
// 背景：欧洲联赛（euroleague）与自由球员（freeAgent）两格目前 0 事件，
//       且这两个阶段只能通过「接受报价 / 落选」进入，不像 NBA 是生涯主干。
//       若触达率极低，往该格投产的事件将永远验不了收（BatchRunner 覆盖 0）。
// 跑法：npx tsx src/scripts/simulator/StageReachCheck.ts [--iterations 200] [--strategy minmax]
//       不传 --strategy 时依次跑 minmax / pro / random 三种策略对比。
// 口径：按 iter%3 轮换三条路线（中国校园 / 中国青训 / 美国校园→NCAA），与 BatchRunner 一致。
// ============================================================

import type { Player, CoreAttribute, CareerStage, DevelopmentRoute, OriginRegion } from '../../types';
import { CBA_TEAMS, calcOVR } from '../../config/game-data';
import { clamp, randomNormal } from '../../utils/random';
import { advanceSeasonCore, resolveEventCore, calculateDraftPosition } from '../../utils/careerCore';
import { createTestPlayer, getDefaultConfig } from './testData';
import { createAgent } from './Agents';

// ========== auto 决策（复制 BatchRunner / GrowthBandCheck 口径） ==========
function cloneP(p: Player): Player {
  return JSON.parse(JSON.stringify(p));
}

function autoAcceptCollege(p: Player): Player {
  if (p.collegeOffers.length === 0) return p;
  const offer = p.collegeOffers.find(
    o => p.culturalScore >= o.culturalReq || (p.ovr >= o.ovrReq && p.culturalScore >= o.culturalFloor),
  ) || p.collegeOffers[0];
  const np = cloneP(p);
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

function autoJoinYouthTeam(p: Player): Player {
  const team = CBA_TEAMS[Math.floor(Math.random() * CBA_TEAMS.length)];
  if (!team) return p;
  const np = cloneP(p);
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

function autoResolveDraft(p: Player, config: ReturnType<typeof getDefaultConfig>): Player {
  const np = cloneP(p);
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
  const salary = Math.round(maxSalary - (draft.position - 1) / 59 * (maxSalary - minSalary) + randomNormal(0, 300000));
  np.contract = {
    teamId: draft.team.id, teamName: draft.team.name,
    length: config.rookieContractYears, remainingYears: config.rookieContractYears,
    salaryPerYear: clamp(salary, minSalary, maxSalary),
    guaranteed: true, isRookie: true, hasBirdRights: false,
  };
  np.wealth += np.contract.salaryPerYear;
  np.hasBirdRights = false;
  np.ovr = calcOVR(np.attributes, np.position);
  return np;
}

function autoAcceptOffer(p: Player): Player {
  if (p.teamOffers.length === 0) return p;
  const offer = p.teamOffers.reduce((best, cur) => cur.salary > best.salary ? cur : best);
  const np = cloneP(p);
  np.freeAgentSeasons = 0;
  np.careerStage = offer.league as CareerStage;
  np.contract = {
    teamId: offer.teamName, teamName: offer.teamName,
    length: offer.years, remainingYears: offer.years,
    salaryPerYear: offer.salary, guaranteed: true, isRookie: false, hasBirdRights: false,
  };
  np.teamName = offer.teamName;
  np.isFreeAgent = false;
  np.teamOffers = [];
  np.wealth += offer.salary;
  np.hasBirdRights = false;
  np.ovr = calcOVR(np.attributes, np.position);
  return np;
}

// ========== 单生涯：记录每个 stage 停留的赛季数 ==========
function runOne(strategy: string, route: DevelopmentRoute, region: OriginRegion): Map<string, number> {
  let player = createTestPlayer(route, region);
  const agent = createAgent(strategy);
  const config = getDefaultConfig();
  let eventTriggerCounts: Record<string, number> = {};
  const seasons = new Map<string, number>();
  let maxSeasons = 60;

  while (player.careerStage !== 'retired' && maxSeasons > 0) {
    if (agent.getTrainingFocus) player.trainingFocus = agent.getTrainingFocus(player);
    const st = player.careerStage;
    seasons.set(st, (seasons.get(st) ?? 0) + 1);

    const r = advanceSeasonCore(player, config, eventTriggerCounts, true);
    player = r.player;

    if (r.showCollegeOffers) player = autoAcceptCollege(player);
    else if (r.showCbaYouth) player = autoJoinYouthTeam(player);
    else if (r.showDraft) player = autoResolveDraft(player, config);
    else if (r.showFreeAgency) player = autoAcceptOffer(player);

    let activeEvent = r.activeEvent;
    let yearEvents = r.yearEvents;
    let allEventsResolved = r.allEventsResolved;
    let eventIndex = r.eventIndex;
    while (!allEventsResolved && activeEvent) {
      const choiceIdx = agent.chooseOption(activeEvent, player);
      if (choiceIdx < 0 || choiceIdx >= activeEvent.choices.length) break;
      const evRes = resolveEventCore(player, activeEvent, yearEvents, eventIndex, choiceIdx, eventTriggerCounts, true);
      player = evRes.player;
      yearEvents = evRes.yearEvents;
      allEventsResolved = evRes.allEventsResolved;
      eventIndex = evRes.eventIndex;
      eventTriggerCounts = evRes.triggerCounts;
      if (!allEventsResolved && eventIndex < yearEvents.length) activeEvent = yearEvents[eventIndex];
      else activeEvent = null;
    }
    maxSeasons--;
  }
  return seasons;
}

// ========== 统计输出 ==========
function runStrategy(strategy: string, iterations: number) {
  const reach = new Map<string, number>();
  const staySum = new Map<string, number>();

  for (let i = 0; i < iterations; i++) {
    // 三条路线轮换，与 BatchRunner 的 iter%3 口径一致
    const route: DevelopmentRoute = i % 3 === 1 ? 'youthTraining' : 'campus';
    const region: OriginRegion = i % 3 === 2 ? 'usa' : 'china';
    const seasons = runOne(strategy, route, region);
    for (const [st, cnt] of seasons) {
      reach.set(st, (reach.get(st) ?? 0) + 1);
      staySum.set(st, (staySum.get(st) ?? 0) + cnt);
    }
  }

  console.log(`\n---------- 策略 ${strategy}（${iterations} 生涯，三路线轮换） ----------`);
  console.log('阶段            触达生涯   触达率    触达者平均停留赛季');
  const ordered = [...reach.entries()].sort((a, b) => b[1] - a[1]);
  for (const [st, cnt] of ordered) {
    const avgStay = (staySum.get(st) ?? 0) / cnt;
    const flag = cnt / iterations < 0.05 ? '  ← 触达率过低，投产无法验收' : '';
    console.log(
      `${st.padEnd(14)} ${String(cnt).padStart(6)}   ${(cnt / iterations * 100).toFixed(1).padStart(6)}%   ${avgStay.toFixed(2).padStart(8)}${flag}`,
    );
  }
}

function parseArgs(): { iterations: number; strategies: string[] } {
  const args = process.argv.slice(2);
  const iIdx = args.indexOf('--iterations');
  const iterations = iIdx >= 0 && args[iIdx + 1] ? parseInt(args[iIdx + 1], 10) : 200;
  const sIdx = args.indexOf('--strategy');
  const strategies = sIdx >= 0 && args[sIdx + 1] ? [args[sIdx + 1]] : ['minmax', 'pro', 'random'];
  return { iterations, strategies };
}

const { iterations, strategies } = parseArgs();
console.log('\n=== 阶段可达性探针（P2 派发前侦察） ===');
console.log('判定口径：触达率 <5% 的阶段，往该格投产的事件在 BatchRunner 中几乎无法验收。');
for (const s of strategies) runStrategy(s, iterations);
console.log('\n（诊断探针，不做断言）');
