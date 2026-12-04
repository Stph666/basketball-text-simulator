// ============================================================
// POTENTIAL_SOFT_CAP 回归：事件 attr 软上限 + 潜力突破呈现
// 验证：
//   1. getEventAttrCapFactor 三段边界（潜力内 1.0 / ×0.8 / ×0.5 / ×0.3，无硬封顶）
//   2. round 行为（×0.8: +3→+2；×0.5: +2→+1；×0.3: +1→0 不写入）
//   3. 负值豁免（惩罚全额）
//   4. type:'potential' 提顶后 factor 恢复 1.0
//   5. 录取 bonus 衰减（assets.ts）
//   6. effectDescs ⚠ 衰减标注 + ✦ 潜力突破高亮行 + seasonFeedback 留痕
// 运行：npm test（含本套件）
// ============================================================

import { CORE_ATTRIBUTES, type GameEvent, type College, type CollegeOffer } from '../../types';
import { calcOVR } from '../../config/game-data';
import { getEventAttrCapFactor } from '../../utils/progression';
import { applyEventEffect } from '../../utils/careerEffects';
import { resolveEventCore } from '../../utils/careerCore';
import { applyCollegeEnrollment } from '../../utils/assets';
import { createTestPlayer } from './testData';

let pass = 0;
let fail = 0;
function assert(cond: boolean, msg: string) {
  if (cond) { pass++; console.log('  ✅', msg); }
  else { fail++; console.log('  ❌ 失败:', msg); }
}

/** 构造指定 potential + OVR 的测试球员（6 项属性全设 ovrTarget，加权平均=ovrTarget） */
function makePlayer(potential: number, ovrTarget: number) {
  const p = createTestPlayer();
  p.potential = potential;
  for (const attr of CORE_ATTRIBUTES) p.attributes[attr] = ovrTarget;
  p.ovr = calcOVR(p.attributes, p.position);
  return p;
}

// ---------- ① factor 三段边界 ----------
console.log('\n[① factor 三段边界]');
{
  assert(getEventAttrCapFactor(makePlayer(80, 79)) === 1.0, '潜力内 overshoot<0 → 1.0');
  assert(getEventAttrCapFactor(makePlayer(80, 80)) === 0.8, 'overshoot 0 → 0.8');
  assert(getEventAttrCapFactor(makePlayer(80, 82)) === 0.8, 'overshoot 2 → 0.8（<3 段）');
  assert(getEventAttrCapFactor(makePlayer(80, 83)) === 0.5, 'overshoot 3 → 0.5');
  assert(getEventAttrCapFactor(makePlayer(80, 84)) === 0.5, 'overshoot 4 → 0.5（<5 段）');
  assert(getEventAttrCapFactor(makePlayer(80, 85)) === 0.3, 'overshoot 5 → 0.3');
  assert(getEventAttrCapFactor(makePlayer(80, 88)) === 0.3, 'overshoot 8 → 0.3（无硬封顶仍生效）');
}

// ---------- ② round 行为 ----------
console.log('\n[② round 行为]');
{
  const p1 = makePlayer(80, 80); // factor 0.8
  const b1 = p1.attributes.shooting;
  applyEventEffect(p1, { type: 'attr', target: 'shooting', value: 3 });
  assert(p1.attributes.shooting === b1 + 2, '×0.8: +3 → +2');

  const p2 = makePlayer(80, 83); // factor 0.5
  const b2 = p2.attributes.shooting;
  applyEventEffect(p2, { type: 'attr', target: 'shooting', value: 2 });
  assert(p2.attributes.shooting === b2 + 1, '×0.5: +2 → +1');

  const p3 = makePlayer(80, 85); // factor 0.3
  const b3 = p3.attributes.shooting;
  applyEventEffect(p3, { type: 'attr', target: 'shooting', value: 1 });
  assert(p3.attributes.shooting === b3, '×0.3: +1 → +0（不写入）');
}

// ---------- ③ 负值豁免 ----------
console.log('\n[③ 负值豁免]');
{
  const p = makePlayer(80, 85); // factor 0.3
  const b = p.attributes.shooting;
  applyEventEffect(p, { type: 'attr', target: 'shooting', value: -2 });
  assert(p.attributes.shooting === b - 2, '负值豁免：-2 全额生效');
}

// ---------- ④ type:'potential' 提顶后恢复 1.0 ----------
console.log('\n[④ 提顶恢复]');
{
  const p = makePlayer(80, 85); // factor 0.3
  applyEventEffect(p, { type: 'potential', target: 'potential', value: 10 }); // 80 → 90
  assert(p.potential === 90, 'potential 80 → 90');
  assert(getEventAttrCapFactor(p) === 1.0, '提顶后 overshoot<0 → 恢复 1.0');
}

// ---------- ⑤ 录取 bonus 衰减 ----------
console.log('\n[⑤ 录取 bonus 衰减]');
{
  const college: College = { id: 'c', name: 'x', desc: '', bonuses: { shooting: 3 }, region: 'china', prestige: 50 };
  const offer: CollegeOffer = { college, scholarship: false, tier: 1, culturalReq: 0, ovrReq: 0, culturalFloor: 0, admitByCultural: true, admitByOvr: false };
  const p = makePlayer(80, 85); // factor 0.3
  const b = p.attributes.shooting;
  const p2 = applyCollegeEnrollment(p, offer); // shooting +3 → ×0.3 → +1
  assert(p2.attributes.shooting === b + 1, '录取 bonus 衰减：+3 → +1');
}

// ---------- ⑥ effectDescs ⚠ 衰减标注 ----------
console.log('\n[⑥ effectDescs ⚠ 标注]');
{
  const p = makePlayer(80, 85); // overshoot 5, factor 0.3
  const ev: GameEvent = {
    id: 'cap_test_attr', name: '衰减测试', description: '', category: 'career', rarity: 'common', isGood: true, stage: ['nba'],
    choices: [{ text: '加投射', probability: 100, effects: [{ type: 'attr', target: 'shooting', value: 3 }] }],
  };
  const r = resolveEventCore(p, ev, [ev], 0, 0, {});
  assert(r.lastEventResult?.effects.some(e => e.includes('⚠')) === true, 'effectDescs 含 ⚠ 衰减标注');
}

// ---------- ⑦ ✦ 潜力突破高亮行 + seasonFeedback ----------
console.log('\n[⑦ ✦ 潜力突破高亮]');
{
  const p = makePlayer(75, 75);
  const ev: GameEvent = {
    id: 'cap_test_pot', name: '突破测试', description: '', category: 'career', rarity: 'legendary', isGood: true, stage: ['nba'],
    choices: [{ text: '突破', probability: 100, effects: [{ type: 'potential', target: 'potential', value: 6 }] }],
  };
  const r = resolveEventCore(p, ev, [ev], 0, 0, {});
  assert(r.player.potential === 81, 'potential 75 → 81');
  assert(r.lastEventResult?.effects[0].includes('✦') === true, 'effectDescs 首行含 ✦ 高亮');
  assert(r.player.seasonFeedback.some(f => f.includes('潜力上限')) === true, 'seasonFeedback 含潜力上限留痕');
}

console.log(`\n=== PotentialCapCheck 通过 ${pass} / 失败 ${fail} ===`);
if (fail > 0) process.exit(1);
