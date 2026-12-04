// ============================================================
// Phase 4 回归：One-and-Done + 3/4/5★ 评级解锁
// 验证：
//  ① 解锁事件 hs_aau_rising_star 成功 → unlockedStar 解锁到当前 OVR 档位（OVR64→4★），updateHsRating 按 OVR 评出 4★
//  ② 美国路线 四星/五星 + OVR>66 + 已宣布参选 → 大一大二即可转入 draft
//  ③ 中国路线 不受 One-and-Done 影响，仍固定 3 年毕业
//  ④ 美国 5★ 但未宣布参选 → 不会提前转出
// 运行：npx tsx src/scripts/simulator/Phase4Check.ts
// ============================================================

import type { Player } from '../../types';
import { GAME_CONFIG } from '../../config/game-data';
import { EVENT_LIBRARY } from '../../config/events';
import { advanceSeasonCore } from '../../utils/careerCore';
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

function makeUsCollegePlayer(overrides: Partial<Player> & { peak?: number; declared?: boolean; ovr?: number; season?: number }): Player {
  const p = createTestPlayer();
  (p.origin as any).region = 'usa';
  p.careerStage = 'college';
  p.currentSeason = overrides.season ?? GAME_CONFIG.highSchoolYears + 1;
  p.ovr = overrides.ovr ?? 70;
  p.usRecruit = { ...createUsRecruit(), peakStarRating: overrides.peak ?? 5, unlockedStar: 5 };
  p.declaredForDraft = overrides.declared ?? false;
  return p;
}

// ---------- ① 解锁事件 → 评出 4★ ----------
console.log('\n[① 解锁事件 hs_aau_rising_star]');
{
  const p = createTestPlayer();
  (p.origin as any).region = 'usa';
  p.careerStage = 'highSchool';
  p.currentSeason = 2;
  p.ovr = 64; // 候选 4★（≥62）
  p.usRecruit = createUsRecruit(); // unlockedStar 默认 2

  const ev = EVENT_LIBRARY.find(e => e.id === 'hs_aau_rising_star')!;
  assert(!!ev, '事件 hs_aau_rising_star 存在于事件库');

  setRandomSeed('phase4-force-success'); // 强制成功
  const res = resolveEventCore(p, ev, [ev], 0, 0, {});
  setRandomSeed(null);

  assert(res.player.usRecruit!.unlockedStar === 4, '事件成功 → unlockedStar 解锁到当前 OVR 档位（OVR64→4★）');
  // resolveEventCore 末尾会按 attributes 重算 ovr；此处直接置高 ovr 以验证“解锁后按 OVR 评星”逻辑
  res.player.ovr = 64;
  updateHsRating(res.player);
  assert(res.player.usRecruit!.starRating === 4, `解锁后 OVR64 评出 4★（实际 ${res.player.usRecruit!.starRating}）`);
  assert(res.player.usRecruit!.peakStarRating === 4, 'peakStarRating 记录为 4');
  assert((res.player.titles ?? []).includes('四星高中生'), '称号“四星高中生”已写入 titles');
}

// ---------- ② 美国 One-and-Done 提前转出 ----------
console.log('\n[② 美国 5★ + OVR70 + 已宣布参选]');
{
  const p = makeUsCollegePlayer({ peak: 5, ovr: 70, declared: true, season: GAME_CONFIG.highSchoolYears + 1 });
  const res = advanceSeasonCore(p, GAME_CONFIG, {}, true);
  assert(res.stageTransition === true, '大一结束即触发阶段转换');
  assert(res.showDraft === true, '转换目标为 NBA 选秀（showDraft）');
  assert(res.player.careerStage === 'draft', 'careerStage 已变为 draft');
}

// ---------- ③ 中国路线不受 OAD 影响 ----------
console.log('\n[③ 中国路线 强天赋也不提前转出]');
{
  const p = createTestPlayer(); // 默认 china
  p.careerStage = 'college';
  p.currentSeason = GAME_CONFIG.highSchoolYears + 1; // 仅大学第 1 年
  p.ovr = 80;
  const res = advanceSeasonCore(p, GAME_CONFIG, {}, true);
  assert(res.stageTransition === false, '中国路线大学第 1 年不转换（仍打满 3 年）');
}

// ---------- ④ 美国 5★ 但未宣布 → 不提前转出 ----------
console.log('\n[④ 美国 5★ 未宣布参选 → 不提前转出]');
{
  const p = makeUsCollegePlayer({ peak: 5, ovr: 70, declared: false, season: GAME_CONFIG.highSchoolYears + 1 });
  const res = advanceSeasonCore(p, GAME_CONFIG, {}, true);
  assert(res.stageTransition === false, '未宣布参选 → 大一大二不转出');

  // 宣布后下一次推进应转出
  const p2 = makeUsCollegePlayer({ peak: 5, ovr: 70, declared: true, season: GAME_CONFIG.highSchoolYears + 2 });
  const res2 = advanceSeasonCore(p2, GAME_CONFIG, {}, true);
  assert(res2.stageTransition === true && res2.player.careerStage === 'draft', '宣布后大二结束转入 draft');
}

console.log(`\n=== Phase 4 回归结果：通过 ${pass} / 失败 ${fail} ===`);
if (fail > 0) process.exit(1);
