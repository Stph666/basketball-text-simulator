// ============================================================
// GROWTH_REDESIGN 阶段 OVR 基准带落带验证（§5-4）
// 四档 potential 各跑 N 生涯，测 24/27/31 岁 OVR 中位数是否落在 M4 基准带（±3 容差）。
// 只做验证输出，不 fail（调参由人工看报告后只调 GROWTH_CURVE_ANCHORS/BASE_GROWTH_COEFF）。
// 跑法：npx tsx src/scripts/simulator/GrowthBandCheck.ts [--iterations 100]
// ============================================================

import type { Player, GameConfig, CoreAttribute, CareerStage } from '../../types';
import { CBA_TEAMS, calcOVR } from '../../config/game-data';
import { clamp, randomNormal } from '../../utils/random';
import { advanceSeasonCore, resolveEventCore, calculateDraftPosition } from '../../utils/careerCore';
import { createTestPlayer, getDefaultConfig } from './testData';
import { createAgent } from './Agents';

// ========== auto 决策（复用 BatchRunner 逻辑） ==========
function clonePlayer(p: Player): Player {
  return JSON.parse(JSON.stringify(p));
}

function autoAcceptCollege(p: Player): Player {
  if (p.collegeOffers.length === 0) return p;
  const offer = p.collegeOffers.find(
    o => p.culturalScore >= o.culturalReq || (p.ovr >= o.ovrReq && p.culturalScore >= o.culturalFloor),
  ) || p.collegeOffers[0];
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

function autoJoinYouthTeam(p: Player): Player {
  const team = CBA_TEAMS[Math.floor(Math.random() * CBA_TEAMS.length)];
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
  const np = clonePlayer(p);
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

// ========== 单生涯：跑完整推进，记录 24/27/31 岁 OVR ==========
function runCareer(potential: number): { ovr24: number | null; ovr27: number | null; ovr31: number | null } {
  let player = createTestPlayer();
  player.potential = potential;
  player.growthArchetype = 'standard'; // 固定 standard，排除成长型相位干扰基准带
  const agent = createAgent('minmax');
  const config = getDefaultConfig();
  let eventTriggerCounts: Record<string, number> = {};
  const result = { ovr24: null as number | null, ovr27: null as number | null, ovr31: null as number | null };
  let maxSeasons = 60;

  while (player.careerStage !== 'retired' && maxSeasons > 0) {
    if (agent.getTrainingFocus) player.trainingFocus = agent.getTrainingFocus(player);
    const r = advanceSeasonCore(player, config, eventTriggerCounts, true);
    player = r.player;

    if (player.age === 24) result.ovr24 = player.ovr;
    if (player.age === 27) result.ovr27 = player.ovr;
    if (player.age === 31) result.ovr31 = player.ovr;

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
  return result;
}

// ========== 四档 potential 落带验证 ==========
const BANDS: Array<{ name: string; potential: number; band24: [number, number]; band27: [number, number]; band31: [number, number] }> = [
  { name: '低潜 65-74', potential: 70, band24: [68, 74], band27: [74, 80], band31: [74, 80] },
  { name: '中潜 75-84', potential: 80, band24: [76, 82], band27: [82, 88], band31: [82, 88] },
  { name: '高潜 85-92', potential: 88, band24: [84, 89], band27: [89, 94], band31: [89, 94] },
  { name: '顶级 93-99', potential: 96, band24: [90, 94], band27: [95, 99], band31: [95, 99] },
];

function median(arr: number[]): number {
  const s = [...arr].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

function parseArgs(): number {
  const i = process.argv.indexOf('--iterations');
  return i >= 0 && process.argv[i + 1] ? parseInt(process.argv[i + 1], 10) : 100;
}

const N = parseArgs();
console.log(`\n=== 阶段 OVR 基准带落带验证（每档 ${N} 生涯） ===\n`);
for (const band of BANDS) {
  const ovr24: number[] = [], ovr27: number[] = [], ovr31: number[] = [];
  for (let i = 0; i < N; i++) {
    const r = runCareer(band.potential);
    if (r.ovr24 != null) ovr24.push(r.ovr24);
    if (r.ovr27 != null) ovr27.push(r.ovr27);
    if (r.ovr31 != null) ovr31.push(r.ovr31);
  }
  const m24 = ovr24.length ? median(ovr24) : 0;
  const m27 = ovr27.length ? median(ovr27) : 0;
  const m31 = ovr31.length ? median(ovr31) : 0;
  const in24 = m24 >= band.band24[0] - 3 && m24 <= band.band24[1] + 3;
  const in27 = m27 >= band.band27[0] - 3 && m27 <= band.band27[1] + 3;
  const in31 = m31 >= band.band31[0] - 3 && m31 <= band.band31[1] + 3;
  const flag = (ok: boolean) => ok ? '✅' : '❌';
  console.log(`[${band.name}] 24 岁中位 ${m24.toFixed(1)}${flag(in24)}（带 ${band.band24[0]}-${band.band24[1]}）| 27 岁 ${m27.toFixed(1)}${flag(in27)}（带 ${band.band27[0]}-${band.band27[1]}）| 31 岁 ${m31.toFixed(1)}${flag(in31)}（带 ${band.band31[0]}-${band.band31[1]}）`);
}
console.log('\n（仅报告，不 fail。落带不达标时只调 GROWTH_CURVE_ANCHORS/BASE_GROWTH_COEFF）');
