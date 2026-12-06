// ============================================================
// Phase 4b 回归：封星事件「非链式 · 可跳级」机制
// 验证用户拍板：封星事件统一门槛 OVR≥56（达三星标准即给评星机会），
//   成功解锁到"当时 OVR 候选档位"，可跳级（无星直评高星），不锁层级。
// 运行：npx tsx src/scripts/simulator/Phase4bCheck.ts
// ============================================================

import type { Player } from '../../types';
import { EVENT_LIBRARY } from '../../config/events';
import { createUsRecruit, updateHsRating } from '../../utils/usRecruit';
import { createTestPlayer } from './testData';
import { resolveEventCore } from '../../utils/careerCore';
import { setRandomSeed } from '../../utils/random';

let pass = 0;
let fail = 0;
function assert(cond: boolean, msg: string) {
  if (cond) { pass++; console.log('  ✅', msg); }
  else { fail++; console.log('  ❌ 失败:', msg); }
}

function makeUsHsPlayer(ovr: number, season = 2, unlocked: 2 | 3 | 4 | 5 = 2): Player {
  const p = createTestPlayer();
  (p.origin as any).region = 'usa';
  p.careerStage = 'highSchool';
  p.currentSeason = season;
  p.ovr = ovr;
  p.usRecruit = { ...createUsRecruit(), unlockedStar: unlocked };
  return p;
}

// 强制事件选择第一个选项（成功分支）
function forceSuccess(p: Player, evId: string) {
  const ev = EVENT_LIBRARY.find(e => e.id === evId)!;
  assert(!!ev, `事件 ${evId} 存在于事件库`);
  // 2026-12-04：事件判定/结算已切到种子 PRNG（utils/random 的 random()），
  // 不再走 Math.random，这里改用 setRandomSeed 固定随机流，等价于"强制首选项 + 必成功"。
  setRandomSeed('phase4b-force-success');
  const res = resolveEventCore(p, ev, [ev], 0, 0, {});
  setRandomSeed(null);
  return res;
}

// ---------- ① 未封星：OVR56 仅 2★ ----------
console.log('\n[① 未封星 OVR56 → 仅 2★]');
{
  const p = makeUsHsPlayer(56, 2, 2);
  updateHsRating(p);
  assert(p.usRecruit!.starRating === 2, `OVR56 未封星 → 仅 2★（实际 ${p.usRecruit!.starRating}）`);
  assert(p.usRecruit!.unlockedStar === 2, 'unlockedStar 仍默认 2');
}

// ---------- ② 跳级：无星 OVR62 打封星事件 → 直接 4★ ----------
console.log('\n[② 无星 OVR62 封星事件 → 直接解锁 4★]');
{
  const p = makeUsHsPlayer(62, 2, 2);
  const res = forceSuccess(p, 'hs_aau_rising_star');
  assert(res.player.usRecruit!.unlockedStar === 4, `无星 OVR62 → 直接 unlockedStar=4（实际 ${res.player.usRecruit!.unlockedStar}）`);
  res.player.ovr = 62;
  updateHsRating(res.player);
  assert(res.player.usRecruit!.starRating === 4, `解锁后评出 4★（实际 ${res.player.usRecruit!.starRating}）`);
}

// ---------- ③ 跳级：无星 OVR68 打封星事件 → 直接 5★ ----------
console.log('\n[③ 无星 OVR68 封星事件 → 直接解锁 5★]');
{
  const p = makeUsHsPlayer(68, 2, 2);
  const res = forceSuccess(p, 'hs_aau_rising_star');
  assert(res.player.usRecruit!.unlockedStar === 5, `无星 OVR68 → 直接 unlockedStar=5（实际 ${res.player.usRecruit!.unlockedStar}）`);
  res.player.ovr = 68;
  updateHsRating(res.player);
  assert(res.player.usRecruit!.starRating === 5, `解锁后评出 5★（实际 ${res.player.usRecruit!.starRating}）`);
  assert((res.player.titles ?? []).includes('五星高中生'), '称号“五星高中生”已写入 titles');
}

// ---------- ④ 封顶守门：已 5★ 不再触发 ----------
console.log('\n[④ 已 5★ → 封星事件 condition 为 false]');
{
  const p = makeUsHsPlayer(70, 2, 5);
  const ev = EVENT_LIBRARY.find(e => e.id === 'hs_aau_rising_star')!;
  assert(ev.condition?.(p) === false, '已 5★（unlockedStar=5）→ hs_aau_rising_star 不触发（封顶守门）');
  const ev2 = EVENT_LIBRARY.find(e => e.id === 'hs_us_state_championship')!;
  assert(ev2.condition?.(p) === false, '已 5★ → hs_us_state_championship 不触发');
}

// ---------- ⑤ max 不倒退：已 4★ 但当前 OVR 仅 56，再打封星事件仍 4★ ----------
console.log('\n[⑤ 已 4★ 即使当前 OVR 掉到 56，unlockedStar 不倒退]');
{
  const p = makeUsHsPlayer(56, 2, 4);
  const res = forceSuccess(p, 'hs_aau_rising_star');
  assert(res.player.usRecruit!.unlockedStar === 4, `已 4★ + 当前 OVR56 → 仍 unlockedStar=4（实际 ${res.player.usRecruit!.unlockedStar}）`);
}

// ---------- ⑥ 新增封神战事件：存在且门槛一致 ----------
console.log('\n[⑥ hs_us_state_championship 事件]');
{
  const ev = EVENT_LIBRARY.find(e => e.id === 'hs_us_state_championship')!;
  assert(!!ev, '事件 hs_us_state_championship 存在于事件库');
  const p = makeUsHsPlayer(62, 2, 2);
  assert(ev.condition?.(p) === true, 'hs_us_state_championship 对 OVR62 美高生 condition 为 true');
  const pLow = makeUsHsPlayer(50, 2, 2);
  assert(ev.condition?.(pLow) === false, 'hs_us_state_championship 对 OVR50（未达三星门槛）condition 为 false');
  const res = forceSuccess(p, 'hs_us_state_championship');
  assert(res.player.usRecruit!.unlockedStar === 4, `hs_us_state_championship 成功 OVR62 → unlockedStar=4（实际 ${res.player.usRecruit!.unlockedStar}）`);
}

console.log(`\n=== Phase 4b 回归结果：通过 ${pass} / 失败 ${fail} ===`);
if (fail > 0) process.exit(1);
