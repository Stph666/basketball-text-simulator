// ============================================================
// Phase B 回归：国内耐高 CHBL 连环赛制（仅 campus 校园线）
// 验证：
//   1. campus+china+OVR≥55 → planSeasonCompetitions 返回 1 个 CHBL（5 段 + stageDifficulty）
//   2. 门票守门：OVR=54 → 空；OVR=55 → 1 个
//   3. 青训线（youthTraining）不接
//   4. 美高路线仍 2 个（回归保护）
//   5. 剪枝：eliminated 停于 [0,3]，chbl_finals condition false
//   6. 全链路 advanceSeasonCore 后含 chbl；finals condition 守门
//   7. resolveEventCore：finals 终态写回（champion/finalist 不悬停）+ honor 落地
//   8. 全明星 condition：八强有资格 / 附加赛出局无资格
//   9. honor 去重：同季重复 resolve 不产生第二条「耐高全明星」
//  10. 引擎默认路径：美高不设 stageDifficulty → 走默认对手 50，行为不变
// 运行：npx tsx src/scripts/simulator/ChblCheck.ts
// ============================================================

import type { Player, GameEvent, SeasonCompetition, EventEffect } from '../../types';
import { CORE_ATTRIBUTES } from '../../types';
import { GAME_CONFIG, calcOVR } from '../../config/game-data';
import { createTestPlayer } from './testData';
import { advanceSeasonCore, resolveEventCore } from '../../utils/careerCore';
import { planSeasonCompetitions, advanceSeasonCompetitions } from '../../utils/seasonCompetition';
import { EVENT_LIBRARY } from '../../config/events';

let pass = 0;
let fail = 0;
function assert(cond: boolean, msg: string) {
  if (cond) { pass++; console.log('  ✅', msg); }
  else { fail++; console.log('  ❌ 失败:', msg); }
}

const CHBL_STAGES: SeasonCompetition['stages'] = ['chbl_base', 'chbl_region', 'chbl_playin', 'chbl_final8', 'chbl_champion'];

function getEvent(id: string): GameEvent {
  const ev = EVENT_LIBRARY.find(e => e.id === id);
  if (!ev) throw new Error(`事件不存在: ${id}`);
  return ev;
}

// 构造国内 campus 球员（直接设 ovr；不经过 advanceSeasonCore，故无需顶高 attributes）
function makeCampus(ovr: number, route: 'campus' | 'youthTraining' = 'campus', season = 2): Player {
  const p = createTestPlayer();
  p.origin.region = 'china';
  p.developmentRoute = route;
  p.careerStage = 'highSchool';
  p.currentSeason = season;
  p.ovr = ovr;
  return p;
}

// 直接给 player 装上指定状态的 CHBL 赛事（绕过随机预结算，构造确定性场景）
function setComp(p: Player, status: SeasonCompetition['status'], index: number): void {
  p.seasonCompetitions = [{
    competitionId: 'chbl',
    name: '耐高联赛 CHBL',
    gamePhase: 'chbl',
    region: 'china',
    stages: CHBL_STAGES,
    stageDifficulty: [46, 52, 58, 64],
    currentStageIndex: index,
    status,
    season: p.currentSeason,
  }];
}

// ---------- ① 门票与赛事定义 ----------
console.log('\n[① campus 门票与赛事定义]');
{
  const comps = planSeasonCompetitions(makeCampus(70));
  assert(comps.length === 1, `campus OVR70 → 1 个赛事，实际 ${comps.length}`);
  const c = comps[0];
  assert(c.competitionId === 'chbl', 'competitionId === chbl');
  assert(c.gamePhase === 'chbl' && c.region === 'china', 'gamePhase=chbl / region=china');
  assert(c.stages.length === 5, `stages 长度 5，实际 ${c.stages.length}`);
  assert((c.stageDifficulty?.length ?? 0) === 4, `stageDifficulty 长度 4，实际 ${c.stageDifficulty?.length}`);
}

// ---------- ② 门票守门 ----------
console.log('\n[② 门票守门（OVR 阈值）]');
{
  assert(planSeasonCompetitions(makeCampus(54)).length === 0, 'campus OVR54 → 空（未达标）');
  assert(planSeasonCompetitions(makeCampus(55)).length === 1, 'campus OVR55 → 1 个（恰好达标）');
}

// ---------- ③ 青训线不接 ----------
console.log('\n[③ 青训线不接 CHBL]');
{
  assert(planSeasonCompetitions(makeCampus(80, 'youthTraining')).length === 0, 'youthTraining 高 OVR → 空');
}

// ---------- ④ 美高路线回归保护 ----------
console.log('\n[④ 美高路线仍 2 个]');
{
  const p = createTestPlayer();
  p.origin.region = 'usa';
  p.careerStage = 'highSchool';
  p.currentSeason = 2;
  const comps = planSeasonCompetitions(p);
  assert(comps.length === 2, `美高路线仍 2 个赛事，实际 ${comps.length}`);
}

// ---------- ⑤ 剪枝：淘汰停于 [0,3]，finals 守门 ----------
console.log('\n[⑤ 剪枝 + 总决赛事件守门]');
{
  const ev = getEvent('chbl_finals');
  let eliminated = 0;
  let pruneOk = true;
  for (let i = 0; i < 200; i++) {
    const p = makeCampus(55); // 门票年低 OVR，大概率首轮/次轮出局
    p.seasonCompetitions = planSeasonCompetitions(p);
    advanceSeasonCompetitions(p);
    const c = p.seasonCompetitions![0];
    if (c.status === 'eliminated') {
      eliminated++;
      if (!(c.currentStageIndex >= 0 && c.currentStageIndex <= 3)) pruneOk = false;
      if (ev.condition!(p) !== false) pruneOk = false;
    }
  }
  assert(eliminated > 0, `200 次低 OVR 出现 ${eliminated} 次淘汰（剪枝可见）`);
  assert(pruneOk, `所有 ${eliminated} 个淘汰样本均停在 [0,3] 且 chbl_finals condition=false`);
}

// ---------- ⑥ 全链路 + finals 守门 ----------
console.log('\n[⑥ 全链路 advanceSeasonCore + finals condition]');
{
  // 顶高 attributes（advanceSeasonCore 末尾会 calcOVR 重算，避免被覆盖回低值）
  const p = createTestPlayer();
  p.origin.region = 'china';
  p.developmentRoute = 'campus';
  p.careerStage = 'highSchool';
  p.currentSeason = 2;
  for (const attr of CORE_ATTRIBUTES) p.attributes[attr] = 70;
  p.ovr = calcOVR(p.attributes, p.position);
  const res = advanceSeasonCore(p, GAME_CONFIG, {}, true);
  assert((res.player.seasonCompetitions ?? []).some(c => c.competitionId === 'chbl'),
    'advanceSeasonCore 后 seasonCompetitions 含 chbl');

  const finals = getEvent('chbl_finals');
  const live = makeCampus(70); setComp(live, 'active', 4);
  assert(finals.condition!(live) === true, '活着进决赛(index=4, active) → condition true');
  const dead = makeCampus(70); setComp(dead, 'eliminated', 2);
  assert(finals.condition!(dead) === false, '附加赛出局(index=2, eliminated) → condition false');
}

// ---------- ⑦ resolveEventCore 终态写回 ----------
console.log('\n[⑦ resolveEventCore 终态写回 + honor 落地]');
{
  const ev = getEvent('chbl_finals');

  // 7a 选项1「虽败犹荣」：成功/失败均写 finalist（确定性，不依赖随机）
  let finalistOk = true;
  for (let i = 0; i < 10; i++) {
    const p = makeCampus(70); setComp(p, 'active', 4);
    const r = resolveEventCore(p, ev, [ev], 0, 1, {}, true);
    if (r.player.seasonCompetitions![0].status !== 'finalist') finalistOk = false;
  }
  assert(finalistOk, '选项1(虽败犹荣) resolve 后必为 finalist（10 次采样）');

  // 7b 选项0「率队夺冠」：多次采样，status 不悬停 active；champion→含 honor，finalist→不含
  let sawChampion = 0;
  let sawFinalist = 0;
  let noHang = true;
  let honorMatch = true;
  for (let i = 0; i < 60; i++) {
    const p = makeCampus(56); // rawProb=0.5，有效成功率约 0.75，两种结果均可现
    setComp(p, 'active', 4);
    const r = resolveEventCore(p, ev, [ev], 0, 0, {}, true);
    const status = r.player.seasonCompetitions![0].status;
    if (status !== 'champion' && status !== 'finalist') noHang = false;
    const hasHonor = r.player.honors.some(h => h.title.includes('耐高总冠军') && h.season === r.player.currentSeason);
    if (status === 'champion') { sawChampion++; if (!hasHonor) honorMatch = false; }
    else if (status === 'finalist') { sawFinalist++; if (hasHonor) honorMatch = false; }
  }
  assert(noHang, '选项0 resolve 后 status 不悬停 active');
  assert(honorMatch, 'champion→含「耐高总冠军」 / finalist→不含');
  assert(sawChampion > 0 && sawFinalist > 0, `两种终态均可见（champion=${sawChampion}, finalist=${sawFinalist}）`);
}

// ---------- ⑧ 全明星 condition 守门 ----------
console.log('\n[⑧ 全明星 condition（八强资格）]');
{
  const ev = getEvent('chbl_all_star');
  const p8 = makeCampus(65); p8.metaAttributes.fame = 40; setComp(p8, 'eliminated', 3);
  assert(ev.condition!(p8) === true, '八强出局(index=3)+OVR65+fame40 → true');
  const p2 = makeCampus(65); p2.metaAttributes.fame = 40; setComp(p2, 'eliminated', 2);
  assert(ev.condition!(p2) === false, '附加赛出局(index=2) → false');
  const p4 = makeCampus(70); p4.metaAttributes.fame = 50; setComp(p4, 'active', 4);
  assert(ev.condition!(p4) === true, '总决赛参与者(index=4)+OVR70+fame50 → true');
  const pLow = makeCampus(59); pLow.metaAttributes.fame = 50; setComp(pLow, 'eliminated', 3);
  assert(ev.condition!(pLow) === false, '八强出局但 OVR59<60 → false');
}

// ---------- ⑨ honor 去重 ----------
console.log('\n[⑨ honor 去重（同季不重复）]');
{
  const mockAllStar: GameEvent = {
    id: 'mock_chbl_all_star',
    name: 'mock all star',
    description: 'mock',
    category: 'opportunity',
    rarity: 'common',
    isGood: true,
    stage: ['highSchool'],
    choices: [
      { text: 'a', probability: 100, effects: [
        { type: 'honor', target: 'chblAllStar', value: 1, feedback: '入选全明星' } as EventEffect,
      ] },
      { text: 'b', probability: 100, effects: [] },
    ],
  };
  const p = makeCampus(70);
  const r1 = resolveEventCore(p, mockAllStar, [mockAllStar], 0, 0, {}, true);
  const count1 = r1.player.honors.filter(h => h.title.includes('耐高全明星') && h.season === r1.player.currentSeason).length;
  assert(count1 === 1, `第一次 resolve 后「耐高全明星」=1，实际 ${count1}`);

  const r2 = resolveEventCore(r1.player, mockAllStar, [mockAllStar], 0, 0, {}, true);
  const count2 = r2.player.honors.filter(h => h.title.includes('耐高全明星') && h.season === r2.player.currentSeason).length;
  assert(count2 === 1, `第二次 resolve 后仍=1（去重生效），实际 ${count2}`);
}

// ---------- ⑩ 引擎默认路径（美高不设 stageDifficulty → 默认对手 50） ----------
console.log('\n[⑩ 引擎默认对手强度（美高行为不变）]');
{
  const p = createTestPlayer();
  p.origin.region = 'usa';
  p.careerStage = 'highSchool';
  p.currentSeason = 2;
  const comps = planSeasonCompetitions(p);
  assert(comps.every(c => c.stageDifficulty === undefined), '美高赛事不设置 stageDifficulty（走默认对手 50）');

  const p2 = createTestPlayer();
  p2.origin.region = 'usa';
  p2.careerStage = 'highSchool';
  p2.currentSeason = 2;
  p2.ovr = 60;
  p2.seasonCompetitions = planSeasonCompetitions(p2);
  advanceSeasonCompetitions(p2);
  assert(p2.seasonCompetitions!.every(c => c.status === 'active' || c.status === 'eliminated'),
    '美高 advanceSeasonCompetitions 无 stageDifficulty 正常结算');
}

console.log(`\n=== ChblCheck 通过 ${pass} / 失败 ${fail} ===`);
if (fail > 0) process.exit(1);
