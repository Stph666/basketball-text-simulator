// ============================================================
// Phase A2 回归：美国路线战绩呈现（预结算 + 封星事件写回战绩）
// 验证：
//   1. advanceSeasonCore 后，advanceSeasonCompetitions 把赛事推进到「决赛待定」或「前序出局」
//   2. 封星事件成功 resolve → 对应赛事 status='champion'（写回战绩）
//   3. 封星事件 effects 接线正确（成功 choice 含 champion、失败/未夺冠含 finalist）
// 运行：npx tsx src/scripts/simulator/A2CompetitionCheck.ts
// ============================================================

import type { Player } from '../../types';
import { CORE_ATTRIBUTES } from '../../types';
import { GAME_CONFIG, calcOVR } from '../../config/game-data';
import { createTestPlayer } from './testData';
import { createUsRecruit } from '../../utils/usRecruit';
import { advanceSeasonCore, resolveEventCore } from '../../utils/careerCore';

let pass = 0;
let fail = 0;
function assert(cond: boolean, msg: string) {
  if (cond) { pass++; console.log('  ✅', msg); }
  else { fail++; console.log('  ❌ 失败:', msg); }
}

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

function findComp(player: Player, id: string) {
  const found = (player.seasonCompetitions ?? []).find(c => c.competitionId === id);
  if (!found) throw new Error(`赛季赛事 ${id} 不存在`);
  return found;
}

// ---------- ① advanceSeasonCompetitions 预结算推进 ----------
console.log('\n[① advanceSeasonCore 后 advanceSeasonCompetitions 预结算]');
{
  const p = makeUsHs();
  const res = advanceSeasonCore(p, GAME_CONFIG, {}, true);
  const comps = res.player.seasonCompetitions!;
  assert(comps.length === 2, `seasonCompetitions = 2，实际 ${comps.length}`);

  for (const c of comps) {
    const finalIdx = c.stages.length - 1;
    const ok = c.status === 'active' || c.status === 'eliminated';
    assert(ok, `${c.name}：预结算后 status 为 active(进决赛) 或 eliminated(前序出局)，实际 ${c.status}`);
    // 进决赛则指向决赛阶段；出局则停在前序某级
    const reachedValid = c.status === 'active'
      ? c.currentStageIndex === finalIdx
      : c.currentStageIndex >= 0 && c.currentStageIndex < finalIdx;
    assert(reachedValid, `${c.name}：currentStageIndex 与 status 一致（active→决赛 / eliminated→出局级）`);
  }
}

// ---------- ② 封星事件 resolve → 战绩写回（champion / finalist） ----------
// 注意：不要用 Math.random = () => 0 这类「钉死随机」的做法——simulateSeasonStats 内的
// randomNormal 有 u===0 的拒绝采样保护，恒定 0 会陷入死循环。这里用真实随机，
// 只断言「战绩被写回（status 变为 champion 或 finalist，不再停留在预结算的 active/eliminated）」。
console.log('\n[② 封星事件 resolve 写回战绩]');
{
  const p = makeUsHs();
  const res = advanceSeasonCore(p, GAME_CONFIG, {}, true);

  const stateEv = res.yearEvents.find(e => e.id === 'hs_us_state_championship');
  assert(!!stateEv, 'yearEvents 含州锦标赛封星事件');
  if (stateEv) {
    const sIdx = res.yearEvents.indexOf(stateEv);
    resolveEventCore(res.player, stateEv, res.yearEvents, sIdx, 0, {}, true);
    const state = findComp(res.player, 'hs_state_championship');
    assert(state.status === 'champion' || state.status === 'finalist',
      `州锦标赛封星 resolve 后战绩写回（champion/finalist），实际 ${state.status}`);
  }

  const aauEv = res.yearEvents.find(e => e.id === 'hs_aau_rising_star');
  assert(!!aauEv, 'yearEvents 含 AAU 封星事件');
  if (aauEv) {
    const aIdx = res.yearEvents.indexOf(aauEv);
    resolveEventCore(res.player, aauEv, res.yearEvents, aIdx, 0, {}, true);
    const aau = findComp(res.player, 'hs_aau_league');
    assert(aau.status === 'champion' || aau.status === 'finalist',
      `AAU 封星 resolve 后战绩写回（champion/finalist），实际 ${aau.status}`);
  }
}

// ---------- ③ 封星事件 effects 接线正确（静态） ----------
console.log('\n[③ 封星事件 effects 接线]');
{
  // 重新 advance 取事件定义
  const p = makeUsHs();
  const res = advanceSeasonCore(p, GAME_CONFIG, {}, true);

  const stateEv = res.yearEvents.find(e => e.id === 'hs_us_state_championship')!;
  const aauEv = res.yearEvents.find(e => e.id === 'hs_aau_rising_star')!;

  // 解析 choice.effects（可能是数组或动态函数）为 EventEffect[]，便于静态断言接线
  const effs = (ch: any): any[] => (typeof ch.effects === 'function' ? ch.effects(res.player) : ch.effects) as any[];
  const failEffs = (ch: any): any[] => (ch.failureEffects && ch.failureEffects.length ? ch.failureEffects : []) as any[];

  const stateChampion = stateEv.choices.some(ch =>
    effs(ch).some((e: any) => e.type === 'seasonCompetition' && e.target === 'hs_state_championship' && e.value === 'champion'));
  assert(stateChampion, '州锦标赛：成功 choice 含 seasonCompetition→hs_state_championship→champion');

  const stateFinalist = stateEv.choices.some(ch =>
    effs(ch).some((e: any) => e.type === 'seasonCompetition' && e.value === 'finalist') ||
    failEffs(ch).some((e: any) => e.type === 'seasonCompetition' && e.value === 'finalist'));
  assert(stateFinalist, '州锦标赛：未夺冠路径含 seasonCompetition→finalist');

  const aauChampion = aauEv.choices.some(ch =>
    effs(ch).some((e: any) => e.type === 'seasonCompetition' && e.target === 'hs_aau_league' && e.value === 'champion'));
  assert(aauChampion, 'AAU：成功 choice 含 seasonCompetition→hs_aau_league→champion');

  const aauFinalist = aauEv.choices.some(ch =>
    effs(ch).some((e: any) => e.type === 'seasonCompetition' && e.value === 'finalist') ||
    failEffs(ch).some((e: any) => e.type === 'seasonCompetition' && e.value === 'finalist'));
  assert(aauFinalist, 'AAU：未夺冠路径含 seasonCompetition→finalist');
}

console.log(`\n=== A2CompetitionCheck 通过 ${pass} / 失败 ${fail} ===`);
if (fail > 0) process.exit(1);
