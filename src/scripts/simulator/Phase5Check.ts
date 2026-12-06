// Phase 5 回归：顶级赛事邀请条件化（麦当劳 / Hoop Summit / 乔丹经典赛）
// 验证：① 触发门限（麦当劳=5★ / Hoop Summit=5★美国队 / 乔丹经典赛=4★或5★，均不看 247 排名）；② eliteInvitation 写入 usRecruit.eliteInvitations。
import { createTestPlayer } from './testData';
import { createUsRecruit } from '../../utils/usRecruit';
import { filterEvents } from '../../utils/events';
import { resolveEventCore } from '../../utils/careerCore';
import { EVENT_LIBRARY } from '../../config/events';
import type { Player } from '../../types';
import { setRandomSeed } from '../../utils/random';

let pass = 0;
let fail = 0;
function assert(cond: boolean, msg: string) {
  if (cond) { pass++; console.log('  ✅ ' + msg); }
  else { fail++; console.log('  ❌ ' + msg); }
}

function buildUsaHs(overrides: {
  ovr?: number; starRating?: 2 | 3 | 4 | 5 | null; rank247?: number | null;
} = {}): Player {
  const p = createTestPlayer();
  (p.origin as any).region = 'usa';
  p.careerStage = 'highSchool';
  p.currentSeason = 3;
  p.age = 18;
  p.ovr = overrides.ovr ?? 64;
  p.usRecruit = createUsRecruit();
  if (overrides.starRating !== undefined) p.usRecruit.starRating = overrides.starRating;
  if (overrides.rank247 !== undefined) p.usRecruit.rank247 = overrides.rank247;
  // 测试直接设 starRating 即为期望星级，视为已解锁到该档
  p.usRecruit.unlockedStar = (p.usRecruit.starRating ?? 2) as 2 | 3 | 4 | 5;
  return p;
}

// 1. 麦当劳：仅五星（starRating===5），不看 247 排名
{
  const p = buildUsaHs({ starRating: 5, rank247: 40 });
  const ids = filterEvents(p, {} as Record<string, number>, 'hs_season', true).map(e => e.id);
  assert(ids.includes('hs_us_mcdonalds'), '5★ + 全美#40 → 麦当劳在候选池');
}
{
  const p = buildUsaHs({ starRating: 2, rank247: 900 });
  const ids = filterEvents(p, {} as Record<string, number>, 'hs_season', true).map(e => e.id);
  assert(!ids.includes('hs_us_mcdonalds'), '2★ + 全美#900 → 麦当劳不在候选池');
}
{
  const p = buildUsaHs({ starRating: 4, rank247: 10 });
  const ids = filterEvents(p, {} as Record<string, number>, 'hs_season', true).map(e => e.id);
  assert(!ids.includes('hs_us_mcdonalds'), '4★(非5★) + 全美#10 → 麦当劳不在候选池（仅五星）');
}

// 2. Hoop Summit：仅五星美国队（starRating===5），不看 247 排名（世界队联动中国为后续工作）
{
  const p = buildUsaHs({ starRating: 5, rank247: 20 });
  const ids = filterEvents(p, {} as Record<string, number>, 'hs_season', true).map(e => e.id);
  assert(ids.includes('hs_us_hoop_summit'), '5★ + 全美#20 → Hoop Summit 在候选池');
}
{
  const p = buildUsaHs({ starRating: 4, rank247: 10 });
  const ids = filterEvents(p, {} as Record<string, number>, 'hs_season', true).map(e => e.id);
  assert(!ids.includes('hs_us_hoop_summit'), '4★(非5★) + 全美#10 → Hoop Summit 不在候选池（仅五星）');
}

// 3. 乔丹经典赛：四星或五星（starRating>=4），不看 247 排名
{
  const p = buildUsaHs({ starRating: 5, rank247: 10 });
  const ids = filterEvents(p, {} as Record<string, number>, 'hs_season', true).map(e => e.id);
  assert(ids.includes('hs_us_jordan_classic'), '5★ + 全美#10 → 乔丹经典赛在候选池');
}
{
  const p = buildUsaHs({ starRating: 4, rank247: 10 });
  const ids = filterEvents(p, {} as Record<string, number>, 'hs_season', true).map(e => e.id);
  assert(ids.includes('hs_us_jordan_classic'), '4★ + 全美#10 → 乔丹经典赛在候选池（四星即可触发）');
}

// 4. 仅高三（currentSeason>=highSchoolYears）可入选：高二即便五星也不进候选池
{
  const p = buildUsaHs({ starRating: 5, rank247: 10 });
  p.currentSeason = 1; // 高二（advance 前视角），抽选时远未达高三门槛
  const ids = filterEvents(p, {} as Record<string, number>, 'hs_season', true).map(e => e.id);
  assert(!ids.includes('hs_us_mcdonalds'), '高二(CS=1) 5★ → 麦当劳不在候选池（仅高三 senior 可入选）');
  assert(!ids.includes('hs_us_hoop_summit'), '高二(CS=1) 5★ → Hoop Summit 不在候选池（仅高三）');
  assert(!ids.includes('hs_us_jordan_classic'), '高二(CS=1) 5★ → 乔丹经典赛不在候选池（仅高三）');
}

// 5. eliteInvitation 效果写入
{
  const p = buildUsaHs({ starRating: 5, rank247: 10 });
  const ev = EVENT_LIBRARY.find(e => e.id === 'hs_us_jordan_classic')!;
  setRandomSeed('phase5-force-success'); // 强制走成功分支
  const res = resolveEventCore(p, ev, [ev], 0, 0, {});
  setRandomSeed(null);
  assert(
    res.player.usRecruit!.eliteInvitations.includes('jordanClassic'),
    '乔丹经典赛成功 → eliteInvitations 写入 jordanClassic',
  );
}
{
  const p = buildUsaHs({ starRating: 5, rank247: 40 });
  const ev = EVENT_LIBRARY.find(e => e.id === 'hs_us_mcdonalds')!;
  setRandomSeed('phase5-force-success-2');
  const res = resolveEventCore(p, ev, [ev], 0, 0, {});
  setRandomSeed(null);
  assert(
    res.player.usRecruit!.eliteInvitations.includes('mcdonalds'),
    '麦当劳成功 → eliteInvitations 写入 mcdonalds',
  );
}

console.log(`\nPhase 5 回归：${pass} 通过 / ${fail} 失败`);
if (fail > 0) process.exit(1);
