// ============================================================
// Phase C 回归：关联模块接入（轻加成）
// 验证：
//   1. 录取加成生效：ovr=ovrReq-3 + 耐高总冠军 → 北大 offer；同 OVR 无荣誉 → 拿不到
//   2. 加成 cap：四类荣誉全有 → bonus 不超过 +4
//   3. 文化通道不受影响：culturalScore < culturalFloor 时，有荣誉也走不通 byOvr
//   4. 美高荣誉落地：州锦标赛夺冠 → honors 含「州锦标赛冠军」+ comp.status=champion 双写；去重
//   5. finalist 无荣誉：州锦标赛所有未夺冠路径不含 honor effect
//   6. marketValue 增量：chbl_finals 夺冠 +250000；all_star 入选 +100000
//   7. title 契约锁：honor case 写入 title 与 C2 匹配关键字一致
// 运行：npx tsx src/scripts/simulator/PhaseCCheck.ts
// ============================================================

import type { Player, GameEvent, EventEffect, HonorEntry } from '../../types';
import { createTestPlayer } from './testData';
import { resolveEventCore, generateCollegeOffers } from '../../utils/careerCore';
import { EVENT_LIBRARY } from '../../config/events';
import { COLLEGES_CN } from '../../config/game-data';

let pass = 0;
let fail = 0;
function assert(cond: boolean, msg: string) {
  if (cond) { pass++; console.log('  ✅', msg); }
  else { fail++; console.log('  ❌ 失败:', msg); }
}

function getEvent(id: string): GameEvent {
  const ev = EVENT_LIBRARY.find(e => e.id === id);
  if (!ev) throw new Error(`事件不存在: ${id}`);
  return ev;
}

// 国内 campus 球员（直接设 ovr；generateCollegeOffers 不重算 ovr）
function makeCampus(ovr: number, honors: HonorEntry[] = []): Player {
  const p = createTestPlayer();
  p.origin.region = 'china';
  p.developmentRoute = 'campus';
  p.careerStage = 'highSchool';
  p.currentSeason = 2;
  p.ovr = ovr;
  p.honors = honors;
  return p;
}

// 美高球员（荣誉落地测试用）
function makeUsHs(): Player {
  const p = createTestPlayer();
  p.origin.region = 'usa';
  p.developmentRoute = 'campus';
  p.careerStage = 'highSchool';
  p.currentSeason = 2;
  return p;
}

// 必成 mock 事件（probability:100 魔法值 → isSuccess=true，绕开随机）
function makeMockEvent(effects: EventEffect[]): GameEvent {
  return {
    id: 'mock_c',
    name: 'mock',
    description: 'mock',
    category: 'opportunity',
    rarity: 'common',
    isGood: true,
    stage: ['highSchool'],
    choices: [
      { text: 'a', probability: 100, effects },
      { text: 'b', probability: 100, effects: [] },
    ],
  };
}

const PKU_ID = 'col_pku';
const PKU_OVR_REQ = COLLEGES_CN.find(c => c.id === PKU_ID)!.ovrReq!; // 52

// ---------- ① 录取加成生效 ----------
console.log('\n[① 录取加成生效]');
{
  const offersNoHonor = generateCollegeOffers(makeCampus(PKU_OVR_REQ - 3));
  assert(!offersNoHonor.some(o => o.college.id === PKU_ID), `ovr=${PKU_OVR_REQ - 3} 无荣誉 → 北大不 offer`);

  const offersHonor = generateCollegeOffers(makeCampus(PKU_OVR_REQ - 3, [
    { title: '第2赛季 耐高总冠军', league: 'CHBL', season: 2 },
  ]));
  assert(offersHonor.some(o => o.college.id === PKU_ID), `ovr=${PKU_OVR_REQ - 3} + 耐高总冠军(+3) → 北大 offer（轻加成生效）`);
}

// ---------- ② 加成 cap ----------
console.log('\n[② 加成 cap ≤ +4]');
{
  const allHonors: HonorEntry[] = [
    { title: '第1赛季 耐高总冠军', league: 'CHBL', season: 1 },
    { title: '第1赛季 州锦标赛冠军', league: 'HS-US', season: 1 },
    { title: '第1赛季 AAU 俱乐部联赛冠军', league: 'HS-US', season: 1 },
    { title: '第1赛季 耐高全明星', league: 'CHBL', season: 1 },
  ];
  // 四荣誉（原始累加 9）→ cap 4：ovr=52-4=48 → 有效 52 → 北大 offer
  assert(generateCollegeOffers(makeCampus(PKU_OVR_REQ - 4, allHonors)).some(o => o.college.id === PKU_ID),
    '四荣誉 ovr=48（bonus cap 4 → 有效 52）→ 北大 offer');
  // 若 bonus>4（如 9），ovr=47+9=56 ≥ 52 也会 offer——能区分 cap 生效
  assert(!generateCollegeOffers(makeCampus(PKU_OVR_REQ - 5, allHonors)).some(o => o.college.id === PKU_ID),
    '四荣誉 ovr=47 → 北大不 offer（证明 bonus 未超过 4）');
}

// ---------- ③ 文化通道不受影响 ----------
console.log('\n[③ 文化底线（culturalFloor）仍卡]');
{
  const p = makeCampus(80, [{ title: '第2赛季 耐高总冠军', league: 'CHBL', season: 2 }]);
  p.culturalScore = 300; // 低于北大缺省 culturalFloor 400
  assert(!generateCollegeOffers(p).some(o => o.college.id === PKU_ID),
    'ovr80+荣誉 但文化分300 < floor400 → 北大不 offer（荣誉不绕过文化底线）');
}

// ---------- ④ 美高荣誉落地 + 去重 + 双写 ----------
console.log('\n[④ 美高荣誉落地（州锦标赛夺冠）]');
{
  const stateEv = getEvent('hs_us_state_championship');
  // 4a 静态：夺冠 choice 含 honor(usStateChampion)
  const winEffects = stateEv.choices[0].effects as EventEffect[];
  assert(winEffects.some(e => e.type === 'honor' && e.target === 'usStateChampion'),
    '州锦标赛夺冠 choice 含 honor(usStateChampion)');

  // 4b 动态：mock 必成（seasonCompetition champion + honor）→ honors 含「州锦标赛冠军」且 status=champion
  const mock = makeMockEvent([
    { type: 'seasonCompetition', target: 'hs_state_championship', value: 'champion' },
    { type: 'honor', target: 'usStateChampion', value: 1, feedback: '夺冠' },
  ]);
  const p4 = makeUsHs();
  p4.seasonCompetitions = [{
    competitionId: 'hs_state_championship', name: '州锦标赛', gamePhase: 'hs_season', region: 'usa',
    stages: ['state_quarter', 'state_semi', 'state_final'], currentStageIndex: 2, status: 'active', season: 2,
  }];
  const r4 = resolveEventCore(p4, mock, [mock], 0, 0, {}, true);
  assert(r4.player.honors.some(h => h.title.includes('州锦标赛冠军') && h.season === r4.player.currentSeason),
    'resolve 后 honors 含「州锦标赛冠军」');
  assert(r4.player.seasonCompetitions![0].status === 'champion', 'resolve 后 comp.status=champion（双写）');

  // 4c 去重：同一事件再次 resolve 不重复入荣誉
  const r4b = resolveEventCore(r4.player, mock, [mock], 0, 0, {}, true);
  assert(r4b.player.honors.filter(h => h.title.includes('州锦标赛冠军')).length === 1,
    '重复 resolve 不重复入荣誉（去重）');
}

// ---------- ⑤ finalist 无荣誉 ----------
console.log('\n[⑤ finalist 路径无荣誉]');
{
  const stateEv = getEvent('hs_us_state_championship');
  const choice1Fx = stateEv.choices[1].effects as EventEffect[];
  const allFinalistFx = [
    ...(stateEv.choices[0].failureEffects ?? []),
    ...choice1Fx,
    ...(stateEv.choices[1].failureEffects ?? []),
  ];
  assert(allFinalistFx.every(e => e.type !== 'honor'), '州锦标赛所有未夺冠路径不含 honor effect');

  const mockF = makeMockEvent([
    { type: 'seasonCompetition', target: 'hs_state_championship', value: 'finalist' },
  ]);
  const p5 = makeUsHs();
  p5.seasonCompetitions = [{
    competitionId: 'hs_state_championship', name: '州锦标赛', gamePhase: 'hs_season', region: 'usa',
    stages: ['state_quarter', 'state_semi', 'state_final'], currentStageIndex: 2, status: 'active', season: 2,
  }];
  const r5 = resolveEventCore(p5, mockF, [mockF], 0, 0, {}, true);
  assert(!r5.player.honors.some(h => h.title.includes('州锦标赛冠军')), 'finalist resolve 后 honors 不含「州锦标赛冠军」');
}

// ---------- ⑥ marketValue 增量 ----------
console.log('\n[⑥ marketValue 增量]');
{
  // 静态：chbl_finals 夺冠含 marketValue 25；all_star 入选（两选项）含 marketValue 10
  const finals = getEvent('chbl_finals');
  const finalsWinFx = finals.choices[0].effects as EventEffect[];
  assert(finalsWinFx.some(e => e.type === 'marketValue' && e.value === 25), 'chbl_finals 夺冠含 marketValue +25');
  const allStar = getEvent('chbl_all_star');
  for (const ch of allStar.choices) {
    const fx = ch.effects as EventEffect[];
    assert(fx.some(e => e.type === 'marketValue' && e.value === 10), 'chbl_all_star 入选含 marketValue +10');
  }

  // 动态：mock 必成 marketValue 25 → +2500000（value=1 = 10 万元；+25 = 250 万）
  const mockMv = makeMockEvent([{ type: 'marketValue', target: 'marketValue', value: 25 }]);
  const p6 = makeCampus(70);
  const before = p6.marketValue;
  const r6 = resolveEventCore(p6, mockMv, [mockMv], 0, 0, {}, true);
  assert(r6.player.marketValue - before === 2500000, `marketValue +25 → +250万（实际 ${(r6.player.marketValue - before) / 10000} 万）`);
}

// ---------- ⑦ title 契约锁 ----------
console.log('\n[⑦ honor title 与 C2 匹配关键字契约]');
{
  const contract: { target: string; keyword: string }[] = [
    { target: 'chblChampion', keyword: '耐高总冠军' },
    { target: 'chblAllStar', keyword: '耐高全明星' },
    { target: 'usStateChampion', keyword: '州锦标赛冠军' },
    { target: 'aauChampion', keyword: 'AAU 俱乐部联赛冠军' },
  ];
  for (const row of contract) {
    const mockH = makeMockEvent([{ type: 'honor', target: row.target, value: 1, feedback: 'x' }]);
    const r = resolveEventCore(makeCampus(70), mockH, [mockH], 0, 0, {}, true);
    assert(r.player.honors.some(h => h.title.includes(row.keyword) && h.season === r.player.currentSeason),
      `honor ${row.target} → title 含「${row.keyword}」（契约一致）`);
  }
}

console.log(`\n=== PhaseCCheck 通过 ${pass} / 失败 ${fail} ===`);
if (fail > 0) process.exit(1);
