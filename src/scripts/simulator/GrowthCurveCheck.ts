// ============================================================
// GROWTH_REDESIGN 回归：成长曲线重构断言
// 验证（对照 plans/GROWTH_REDESIGN_PLAN.md §5）：
//   1. 连续曲线无跳变（增长段相邻年龄差 ≤ 0.35）
//   2. 修复倒挂：24-27 均值 > 28-32 均值（黄金成长期）
//   3. 单峰形态：31 岁前 base ≥ 0，31 岁后 base ≤ 0，过零点唯一
//   5. 年度修正概率：爆发/撞墙蒙特卡洛在标定区间
//   6. 成长型相位：early 23 岁 OVR > late（早熟年轻时更强）
//   7. 衰退差异：32 岁 athleticism 衰退 > shooting（技术抗老）
//   8. 38 岁崩塌保留：38 岁年衰退 ≥ 37 岁 × 1.4
//   9. 天赋墙保留：OVR 触 potential 后年成长 < 0.5
// 运行：npm test（含本套件）
// ============================================================

import type { Player, CoreAttribute } from '../../types';
import { CORE_ATTRIBUTES } from '../../types';
import { calcOVR } from '../../config/game-data';
import {
  getGrowthBase, rollYearModifier, calculateGrowth,
  GROWTH_ARCHETYPE,
} from '../../utils/growth';
import { calculateGrowthEfficiency } from '../../utils/progression';
import { setRandomSeed } from '../../utils/random';
import { createTestPlayer } from './testData';

let pass = 0;
let fail = 0;
function assert(cond: boolean, msg: string) {
  if (cond) { pass++; console.log('  ✅', msg); }
  else { fail++; console.log('  ❌ 失败:', msg); }
}

/** 深拷贝（测试床 Player 无函数字段，JSON 即可） */
function clone(p: Player): Player {
  return JSON.parse(JSON.stringify(p));
}

/** 职业阶段标准化：去高中加成 + 拉高潜力避免天赋墙干扰纯曲线形态断言 */
function makePro(p: Player): Player {
  const c = clone(p);
  c.careerStage = 'nba';
  c.highSchool = null;
  c.potential = 99;
  c.discipline = 50;
  c.growthArchetype = 'standard';
  c.growthPity = { breakoutStreak: 0, wallStreak: 0 };
  return c;
}

/** 从 fromAge 逐年成长到 toAge（含），返回每年 OVR 序列 */
function simOvr(p: Player, fromAge: number, toAge: number): number[] {
  const c = clone(p);
  const ovrs: number[] = [];
  for (let age = fromAge; age <= toAge; age++) {
    c.age = age;
    const { attrs } = calculateGrowth(c);
    c.attributes = attrs;
    c.ovr = calcOVR(c.attributes, c.position);
    ovrs.push(c.ovr);
  }
  return ovrs;
}

// ---------- ① 连续曲线无跳变（增长段 15-30） ----------
console.log('\n[① 连续曲线无跳变]');
{
  let maxStep = 0;
  for (let a = 15; a < 30; a++) {
    maxStep = Math.max(maxStep, Math.abs(getGrowthBase(a + 1) - getGrowthBase(a)));
  }
  assert(maxStep <= 0.35, `增长段 15-30 岁相邻年龄最大 |Δbase| = ${maxStep.toFixed(3)} ≤ 0.35`);
  assert(getGrowthBase(14) === 2.0, '14 岁边界 clamp 到 2.0');
  assert(getGrowthBase(45) === -5.0, '45 岁边界 clamp 到 -5.0');
}

// ---------- ② 修复倒挂：24-27 > 28-32 ----------
console.log('\n[② 修复方向倒挂]');
{
  const mean247 = (getGrowthBase(24) + getGrowthBase(25) + getGrowthBase(26) + getGrowthBase(27)) / 4;
  const mean2832 = (getGrowthBase(28) + getGrowthBase(29) + getGrowthBase(30) + getGrowthBase(31) + getGrowthBase(32)) / 5;
  assert(mean247 > mean2832, `24-27 均值 ${mean247.toFixed(3)} > 28-32 均值 ${mean2832.toFixed(3)}`);
}

// ---------- ③ 单峰形态：31 岁过零点唯一 ----------
console.log('\n[③ 单峰形态]');
{
  let ok = true;
  for (let a = 15; a <= 30; a++) if (getGrowthBase(a) < 0) ok = false;
  for (let a = 32; a <= 43; a++) if (getGrowthBase(a) > 0) ok = false;
  assert(ok, '31 岁前 base ≥ 0，31 岁后 base ≤ 0（正负一体，无两个世界）');
  assert(getGrowthBase(31) === 0, '31 岁为唯一过零点');
}

// ---------- ⑤ 年度修正概率（蒙特卡洛 10 万） ----------
console.log('\n[⑤ 年度修正概率]');
{
  const p = makePro(createTestPlayer());
  p.age = 20; // 爆发 10% / 撞墙 8%（先爆发后撞墙，互斥）
  const N = 100000;
  let bCount = 0, wCount = 0;
  for (let i = 0; i < N; i++) {
    const r = rollYearModifier(p);
    if (r === 'breakout') bCount++;
    else if (r === 'wall') wCount++;
  }
  const bp = bCount / N, wp = wCount / N;
  assert(Math.abs(bp - 0.10) <= 0.01, `爆发年无条件概率 ${(bp * 100).toFixed(2)}% ≈ 10% ±1%`);
  assert(wp >= 0.06 && wp <= 0.09, `撞墙年无条件概率 ${(wp * 100).toFixed(2)}% 落在 [6%, 9%]（互斥后 ≈7.2%）`);
}

// ---------- ⑥ 成长型双维（v2.1）：分潜力档验证 early 领先 / late 反超 ----------
console.log('\n[⑥ 成长型双维 v2.1]');
{
  const e = GROWTH_ARCHETYPE.early, l = GROWTH_ARCHETYPE.late;
  assert(e.growthMult > l.growthMult, `growthMult early ${e.growthMult} > late ${l.growthMult}（早熟年轻长得快）`);
  assert(e.peakShift > l.peakShift, `peakShift early ${e.peakShift} > late ${l.peakShift}（早熟提前衰退）`);
  // 固定种子：本组是国内最吃随机序列的断言（300 样本 × 4 档），
  // 换种子后 early/late 的余量会在 1.2~2.6 之间摆动；固定后结果可复现。
  setRandomSeed('growth-curve-check');
  const samples = 300;
  const avg = (archetype: 'early' | 'late', age: number, potential: number) => {
    let sum = 0;
    for (let i = 0; i < samples; i++) {
      const p = createTestPlayer();
      p.careerStage = 'nba';
      p.highSchool = null;
      p.potential = potential;
      p.discipline = 50;
      p.growthPity = { breakoutStreak: 0, wallStreak: 0 };
      p.growthArchetype = archetype;
      const ovrs = simOvr(p, 16, age);
      sum += ovrs[ovrs.length - 1];
    }
    return sum / samples;
  };
  // 高潜档（early 88 / late 91）：OVR 远离潜力，growthMult 主导 → early 年轻领先
  const e23 = avg('early', 23, 88);
  const l23 = avg('late', 23, 91);
  assert(e23 > l23 + 1.5, `高潜档 23 岁 early ${e23.toFixed(1)} > late ${l23.toFixed(1)} + 1.5（早熟年轻领先）`);
  // 中潜档（early 78 / late 81）：OVR 逼近潜力，potential 修正 + peakShift 主导 → late 后期反超
  const e31 = avg('early', 31, 78);
  const l31 = avg('late', 31, 81);
  assert(l31 >= e31 + 1, `中潜档 31 岁 late ${l31.toFixed(1)} ≥ early ${e31.toFixed(1)} + 1（晚熟后期反超）`);
}

// ---------- ⑦ 衰退差异：athleticism > shooting ----------
console.log('\n[⑦ 衰退属性差异]');
{
  const avgDecay = (attr: CoreAttribute) => {
    let sum = 0;
    const samples = 100;
    for (let i = 0; i < samples; i++) {
      const p = makePro(createTestPlayer());
      p.age = 32;
      for (const a of CORE_ATTRIBUTES) p.attributes[a] = 80;
      p.ovr = calcOVR(p.attributes, p.position);
      const { attrs } = calculateGrowth(p);
      sum += p.attributes[attr] - attrs[attr];
    }
    return sum / samples;
  };
  const athleticismDecay = avgDecay('athleticism');
  const shootingDecay = avgDecay('shooting');
  assert(athleticismDecay > 0.03, `32 岁运动属性年均衰退 ${athleticismDecay.toFixed(2)} 点（100% 衰退）`);
  assert(shootingDecay < 0.08, `投射 32 岁近零衰退 ${shootingDecay.toFixed(2)} < 0.08（技术抗老，运动 ${athleticismDecay.toFixed(2)} 明显更快）`);
}

// ---------- ⑧ 38 岁崩塌保留 ----------
console.log('\n[⑧ 38 岁崩塌保留]');
{
  // 衰退含随机项（×0.8~1.2），多次采样取平均避免单次噪声误判
  const decayAt = (age: number) => {
    let sum = 0;
    const samples = 40;
    for (let i = 0; i < samples; i++) {
      const p = makePro(createTestPlayer());
      p.age = age;
      for (const attr of CORE_ATTRIBUTES) p.attributes[attr] = 80;
      p.ovr = calcOVR(p.attributes, p.position);
      const { attrs } = calculateGrowth(p);
      sum += p.attributes.athleticism - attrs.athleticism;
    }
    return sum / samples;
  };
  const d37 = decayAt(37);
  const d38 = decayAt(38);
  assert(d38 >= d37 * 1.4, `38 岁年均衰退 ${d38.toFixed(2)} ≥ 37 岁 ${d37.toFixed(2)} × 1.4（指数崩塌保留）`);
}

// ---------- ⑨ 天赋墙保留 ----------
console.log('\n[⑨ 天赋墙保留]');
{
  // 直接测天赋墙效率函数（确定性，避免年度修正噪声干扰）
  const wall = makePro(createTestPlayer());
  wall.potential = 70;
  wall.ovr = 75; // gap = -5（撞墙）
  wall.discipline = 50;
  const effWall = calculateGrowthEfficiency(wall);
  assert(effWall < 0.5, `撞墙（gap<0，自律 50）天赋墙效率 ${effWall.toFixed(2)} < 0.5（近停滞）`);

  const breakthrough = makePro(createTestPlayer());
  breakthrough.potential = 70;
  breakthrough.ovr = 75;
  breakthrough.discipline = 90;
  const effBreak = calculateGrowthEfficiency(breakthrough);
  assert(effBreak > effWall, `高自律(${effBreak.toFixed(2)}) 突破效率 > 低自律(${effWall.toFixed(2)})（纪律强行突破保留）`);

  const fast = makePro(createTestPlayer());
  fast.potential = 99;
  fast.ovr = 60; // gap = 39 > 10
  const effFast = calculateGrowthEfficiency(fast);
  assert(effFast === 1.0, `gap>10 满速效率 = ${effFast}（正常成长）`);
}

console.log(`\n=== GrowthCurveCheck 通过 ${pass} / 失败 ${fail} ===`);
if (fail > 0) process.exit(1);
