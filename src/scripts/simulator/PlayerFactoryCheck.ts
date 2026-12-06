// ============================================================
// DECOUPLING 批2 回归：playerFactory / offers 纯函数断言
// 验证：
//   1. 美高初始属性 +5（USA_HS_INITIAL_BONUS），与国内路线同源公式
//   2. 属性区间 18-45（多次采样不越界）
//   3. 文化分隔离：美高 culturalScore=0，国内绑定高中 baseAcademic
//   4. 潜力：street +7 / academy -3，clamp 60-99
//   5. 新秀工资：顺位区间内 + 顺位越靠前越高（均值）
//   6. 按顺位加名气：≤5 加 25 / ≤14 加 15 / ≤30 加 8
// 运行：npm test（含本套件）
// ============================================================

import { CORE_ATTRIBUTES } from '../../types';
import { calcOVR } from '../../config/game-data';
import { setRandomSeed } from '../../utils/random';
import {
  ORIGINS, POSITIONS, FAMILIES, HIGH_SCHOOLS_CN, HIGH_SCHOOLS_US, getBodyBuild,
} from '../../config/game-data';
import {
  computeInitialAttributes, computePotential, createInitialPlayer, USA_HS_INITIAL_BONUS,
} from '../../utils/playerFactory';
import { calculateRookieSalary, applyDraftFameBonus } from '../../utils/offers';
import { createTestPlayer } from './testData';

let pass = 0;
let fail = 0;
function assert(cond: boolean, msg: string) {
  if (cond) { pass++; console.log('  ✅', msg); }
  else { fail++; console.log('  ❌ 失败:', msg); }
}

const china = ORIGINS[0];        // 辽宁
const usa = ORIGINS.find(o => o.region === 'usa')!;
const pos = POSITIONS[0];
const family = FAMILIES[1];
const hsCn = HIGH_SCHOOLS_CN[0];
const hsUs = HIGH_SCHOOLS_US[0];

// ---------- ① 美高 +5（同 origin 下「有高中」触发 isUsaHs 加成） ----------
console.log('\n[① 美高初始属性 +5]');
{
  const bodyCn = getBodyBuild(190, 82, 195, pos.id);
  assert(USA_HS_INITIAL_BONUS === 5, `USA_HS_INITIAL_BONUS 常量 = ${USA_HS_INITIAL_BONUS}`);
  const usNoHs = computeInitialAttributes({ origin: usa, position: pos, family, highSchool: null, youthClub: null }, bodyCn, false);
  const usHs = computeInitialAttributes({ origin: usa, position: pos, family, highSchool: hsUs, youthClub: null }, bodyCn, false);
  let extra = 0;
  for (const attr of CORE_ATTRIBUTES) extra = Math.max(extra, usHs[attr] - usNoHs[attr]);
  assert(extra >= USA_HS_INITIAL_BONUS, `美高（有高中）比无高中起点高至少 ${USA_HS_INITIAL_BONUS}（实测 ${extra}）`);
}

// ---------- ② 属性区间 18-60（2026-12-04 出身接线后上限从 45 提到 60）----------
console.log('\n[② 属性区间]');
{
  const body = getBodyBuild(190, 82, 195, pos.id);
  let inRange = true;
  let minSeen = 999;
  let maxSeen = 0;
  for (let i = 0; i < 200; i++) {
    const attrs = computeInitialAttributes({ origin: china, position: pos, family, highSchool: hsCn, youthClub: null }, body, true);
    for (const attr of CORE_ATTRIBUTES) {
      minSeen = Math.min(minSeen, attrs[attr]);
      maxSeen = Math.max(maxSeen, attrs[attr]);
      if (attrs[attr] < 18 || attrs[attr] > 60) { inRange = false; break; }
    }
  }
  assert(inRange, `200 次采样属性均在 [18, 60]（实测 ${minSeen.toFixed(0)}~${maxSeen.toFixed(0)}）`);
}

// ---------- ②b 出身差异必须可感知（反馈 #1/#2）----------
console.log('\n[②b 出身差异可感知]');
{
  const body = getBodyBuild(190, 82, 195, pos.id);
  // 同一建模、同一家庭、同一随机种子，比较"美国出身 vs 中国出身"的开局 OVR
  setRandomSeed('origin-check');
  const pCn = computeInitialAttributes({ origin: china, position: pos, family, highSchool: hsCn, youthClub: null }, body, true);
  setRandomSeed('origin-check');
  const pUs = computeInitialAttributes({ origin: usa, position: pos, family, highSchool: hsUs, youthClub: null }, body, true);
  const ovrCn = calcOVR(pCn);
  const ovrUs = calcOVR(pUs);
  assert(ovrUs - ovrCn >= 4, `美国出身开局 OVR 明显高于中国（${ovrUs} vs ${ovrCn}，差距 ${ovrUs - ovrCn} 点）`);
}

// ---------- ③ 文化分隔离 ----------
console.log('\n[③ 文化分隔离]');
{
  const input = {
    name: 't', jerseyNumber: 1, handedness: 'right' as const,
    origin: china, position: pos, family, highSchool: hsCn, youthClub: null,
    height: 190, weight: 82, wingspan: 195,
    developmentRoute: 'campus' as const, background: 'street' as const,
  };
  const cnPlayer = createInitialPlayer(input);
  assert(cnPlayer.culturalScore === hsCn.baseAcademic, `国内线 culturalScore = 高中 baseAcademic（${cnPlayer.culturalScore}）`);

  const usInput = { ...input, origin: usa, highSchool: hsUs };
  const usPlayer = createInitialPlayer(usInput);
  assert(usPlayer.culturalScore === 0, '美高线 culturalScore = 0（彻底隔离）');
  assert(usPlayer.usRecruit !== undefined, '美高线初始化 usRecruit 招募状态');
  assert(usPlayer.ovr >= 1 && usPlayer.ovr <= 99, '创建后 OVR 合法区间');
}

// ---------- ④ 潜力公式 ----------
console.log('\n[④ 潜力公式]');
{
  assert(computePotential('street', 80) === 87, 'street 80 → 87（+7）');
  assert(computePotential('academy', 80) === 77, 'academy 80 → 77（-3）');
  assert(computePotential('street', 95) <= 99, 'street 高 base 不超 99（clamp）');
  assert(computePotential('academy', 60) >= 60, 'academy 低 base 不低于 60（clamp）');
}

// ---------- ⑤ 新秀工资区间与递减 ----------
console.log('\n[⑤ 新秀工资]');
{
  let inRange = true;
  for (let i = 0; i < 100; i++) {
    const s1 = calculateRookieSalary(1);
    const s30 = calculateRookieSalary(30);
    const s60 = calculateRookieSalary(60);
    if (s1 < 1_100_000 || s1 > 12_000_000) inRange = false;
    if (s30 < 1_100_000 || s30 > 12_000_000) inRange = false;
    if (s60 < 1_100_000 || s60 > 12_000_000) inRange = false;
  }
  assert(inRange, '100 次采样工资均在 [110万, 1200万]');

  // 均值递减：状元均值 > 30 顺位均值 > 60 顺位均值
  let avg1 = 0, avg30 = 0, avg60 = 0;
  const N = 500;
  for (let i = 0; i < N; i++) {
    avg1 += calculateRookieSalary(1);
    avg30 += calculateRookieSalary(30);
    avg60 += calculateRookieSalary(60);
  }
  avg1 /= N; avg30 /= N; avg60 /= N;
  assert(avg1 > avg30 && avg30 > avg60, `工资均值递减（状元 ${Math.round(avg1)} > 30顺 ${Math.round(avg30)} > 60顺 ${Math.round(avg60)}）`);
}

// ---------- ⑥ 按顺位加名气 ----------
console.log('\n[⑥ 按顺位加名气]');
{
  const p = createTestPlayer();
  const before = p.metaAttributes.fame;
  applyDraftFameBonus(p, 3);
  assert(p.metaAttributes.fame - before === 25, '≤5 顺位 +25 名气');
  const p2 = createTestPlayer();
  const b2 = p2.metaAttributes.fame;
  applyDraftFameBonus(p2, 10);
  assert(p2.metaAttributes.fame - b2 === 15, '6-14 顺位 +15 名气');
  const p3 = createTestPlayer();
  const b3 = p3.metaAttributes.fame;
  applyDraftFameBonus(p3, 25);
  assert(p3.metaAttributes.fame - b3 === 8, '15-30 顺位 +8 名气');
  const p4 = createTestPlayer();
  const b4 = p4.metaAttributes.fame;
  applyDraftFameBonus(p4, 45);
  assert(p4.metaAttributes.fame === b4, '>30 顺位不加名气');
}

console.log(`\n=== PlayerFactoryCheck 通过 ${pass} / 失败 ${fail} ===`);
if (fail > 0) process.exit(1);
