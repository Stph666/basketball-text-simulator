// ============================================================
// Phase A1 回归：赛季主体赛事基座（进程驱动里程碑）
// 验证：
//   1. 美高路线 planSeasonCompetitions 返回 2 个赛事（冬季·州锦标赛 + 夏季·AAU 俱乐部联赛）
//   2. advanceSeasonCore 后 player.seasonCompetitions 正确；州锦标赛(hs_season)/AAU(hs_aau)
//      作为 isGuaranteed 事件必入抽选队列（不再与日常 opportunity 抢槽位）
//   3. 国内路线：campus 低 OVR 空 / 高 OVR 1 个 CHBL / 青训空 / 职业阶段空（B 接入耐高 CHBL）
// 运行：npx tsx src/scripts/simulator/SeasonCompetitionCheck.ts
// ============================================================

import type { Player } from '../../types';
import { CORE_ATTRIBUTES } from '../../types';
import { GAME_CONFIG, calcOVR } from '../../config/game-data';
import { createTestPlayer } from './testData';
import { createUsRecruit } from '../../utils/usRecruit';
import { advanceSeasonCore } from '../../utils/careerCore';
import { planSeasonCompetitions } from '../../utils/seasonCompetition';
import { filterEvents, selectEvents } from '../../utils/events';

let pass = 0;
let fail = 0;
function assert(cond: boolean, msg: string) {
  if (cond) { pass++; console.log('  ✅', msg); }
  else { fail++; console.log('  ❌ 失败:', msg); }
}

// 构造一名「高能力美高球员」：advanceSeasonCore 末尾会用 calcOVR(attributes, position.id) 重算 ovr，
// 因此必须顶高 attributes（而非仅改 ovr 表面值），否则 ovr 会被覆盖回 ~44，
// 导致封星事件的 minOvr:56 / condition:ovr>=56 双双不通过而被 filterEvents 剔除。
function makeUsHs(season = 2): Player {
  const p = createTestPlayer();
  (p.origin as any).region = 'usa';
  p.careerStage = 'highSchool';
  p.currentSeason = season;
  for (const attr of CORE_ATTRIBUTES) p.attributes[attr] = 64;
  p.ovr = calcOVR(p.attributes, p.position);
  p.usRecruit = { ...createUsRecruit(), unlockedStar: 2 };
  return p;
}

// ---------- ① planSeasonCompetitions 直接验证 ----------
console.log('\n[① 美高路线 planSeasonCompetitions]');
{
  const comps = planSeasonCompetitions(makeUsHs());
  assert(comps.length === 2, `美高路线 seasonCompetitions 含 2 个赛事，实际 ${comps.length}`);
  assert(comps.some(c => c.competitionId === 'hs_state_championship'), '含「州锦标赛」(hs_state_championship)');
  assert(comps.some(c => c.competitionId === 'hs_aau_league'), '含「AAU 俱乐部联赛」(hs_aau_league)');
  const state = comps.find(c => c.competitionId === 'hs_state_championship')!;
  assert(state.gamePhase === 'hs_season' && state.region === 'usa', '州锦标赛相位=hs_season / 地区=usa');
}

// ---------- ② advanceSeasonCore 接入 + isGuaranteed 必入队 ----------
console.log('\n[② advanceSeasonCore 后 seasonCompetitions + 确定性调度]');
{
  const p = makeUsHs();
  const res = advanceSeasonCore(p, GAME_CONFIG, {}, true);
  assert((res.player.seasonCompetitions?.length ?? 0) === 2,
    `advanceSeasonCore 后 seasonCompetitions = 2，实际 ${res.player.seasonCompetitions?.length ?? 0}`);

  // 冬季 hs_season 抽选：州锦标赛(isGuaranteed)必入队
  const seasonPool = filterEvents(res.player, {}, 'hs_season', true);
  const seasonSelected = selectEvents(seasonPool, 0, 1, 2, true);
  assert(seasonSelected.some(e => e.id === 'hs_us_state_championship'),
    '冬季抽选 hs_season：州锦标赛(isGuaranteed)必入队（确定性，不占随机槽位）');

  // 夏季 hs_aau 抽选：AAU(isGuaranteed)必入队
  const aauPool = filterEvents(res.player, {}, 'hs_aau', true);
  const aauSelected = selectEvents(aauPool, 0, 2, 2, true);
  assert(aauSelected.some(e => e.id === 'hs_aau_rising_star'),
    '夏季抽选 hs_aau：AAU 俱乐部联赛(isGuaranteed)必入队（确定性）');
}

// ---------- ③ 国内路线（campus 低 OVR 空 / 高 OVR 1 个 CHBL / 青训空）----------
console.log('\n[③ 国内路线 CHBL（校园线按 OVR 门票，青训线空）]');
{
  // 校园线低 OVR（<55）→ 空
  const low = createTestPlayer();
  (low.origin as any).region = 'china';
  low.developmentRoute = 'campus';
  low.careerStage = 'highSchool';
  low.currentSeason = 2;
  low.ovr = 50;
  assert(planSeasonCompetitions(low).length === 0, '校园线低 OVR(50) seasonCompetitions 为空');

  // 校园线高 OVR（≥55）→ 1 个 CHBL
  const high = createTestPlayer();
  (high.origin as any).region = 'china';
  high.developmentRoute = 'campus';
  high.careerStage = 'highSchool';
  high.currentSeason = 2;
  high.ovr = 65;
  const chbl = planSeasonCompetitions(high);
  assert(chbl.length === 1 && chbl[0].competitionId === 'chbl', `校园线高 OVR(65) → 1 个 CHBL，实际 ${chbl.length}`);

  // 青训线 → 空
  const youth = createTestPlayer();
  (youth.origin as any).region = 'china';
  youth.developmentRoute = 'youthTraining';
  youth.careerStage = 'highSchool';
  youth.currentSeason = 2;
  youth.ovr = 65;
  assert(planSeasonCompetitions(youth).length === 0, '青训线 seasonCompetitions 为空');

  // 职业阶段 → 空
  const pro = createTestPlayer();
  pro.careerStage = 'nba';
  pro.currentSeason = 5;
  assert(planSeasonCompetitions(pro).length === 0, '职业阶段(nba) seasonCompetitions 为空');
}

console.log(`\n=== SeasonCompetitionCheck 通过 ${pass} / 失败 ${fail} ===`);
if (fail > 0) process.exit(1);
