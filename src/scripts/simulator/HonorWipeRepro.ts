// ============================================================
// 荣誉跨事件被误删复现（HonorWipeRepro）
// 验证：事件 A 成功挣来的荣誉，是否会被同赛季事件 B 的失败移除逻辑误删。
// 直接调用 handleSpecialEventSideEffects（与 resolveEventCore 内部同一函数），
// 等价于「先 resolve 事件 A（成功），再 resolve 事件 B（失败）」的真实顺序。
// 运行：npx tsx src/scripts/simulator/HonorWipeRepro.ts
// ============================================================

import type { Player, HonorEntry } from '../../types';
import { createTestPlayer } from './testData';
import { handleSpecialEventSideEffects } from '../../utils/careerEffects';

let pass = 0;
let fail = 0;
function assert(cond: boolean, msg: string) {
  if (cond) { pass++; console.log('  ✅', msg); }
  else { fail++; console.log('  ❌ 失败:', msg); }
}

function makeNba(season: number): Player {
  const p = createTestPlayer();
  p.careerStage = 'nba';
  p.currentSeason = season;
  p.ovr = 92;
  p.honors = [];
  p.careerStats.championships = 0;
  p.careerStats.mvpCount = 0;
  return p;
}

function hasHonor(p: Player, keyword: string): boolean {
  return p.honors.some(h => h.title.includes(keyword) && h.season === p.currentSeason);
}

console.log('\n[复现 A：nba_championship 成功挣到总冠军，之后 nba_playoff_hero 失败]');
{
  const p = makeNba(5);
  // 模拟 nba_championship SUCCESS 已经把总冠军写进 honors（含计数器 ++）
  const champ: HonorEntry = { title: '第5赛季 总冠军', league: 'NBA', season: 5 };
  p.honors.push(champ);
  p.careerStats.championships = 1;

  // 同赛季，另一个季后赛事件 nba_playoff_hero 失败（真实调用后置钩子）
  handleSpecialEventSideEffects(p, 'nba_playoff_hero', false, 0);

  console.log('    事件后 honors:', p.honors.map(h => h.title).join(' | ') || '(空)');
  console.log('    careerStats.championships =', p.careerStats.championships);
  assert(hasHonor(p, '总冠军'), '总冠军应保留（是事件成功挣来的，不是结算保底）');
  assert(p.careerStats.championships === 1, 'championships 计数器应仍为 1');
}

console.log('\n[复现 B（对照）：nba_championship 成功挣到总冠军，之后一个无关事件成功]');
{
  const p = makeNba(5);
  p.honors.push({ title: '第5赛季 总冠军', league: 'NBA', season: 5 });
  p.careerStats.championships = 1;

  // 一个不会触碰总冠军的事件成功（例如 nba_record_chase 之类，这里用占位 id 走默认分支）
  handleSpecialEventSideEffects(p, 'some_unrelated_event', true, 0);

  assert(hasHonor(p, '总冠军'), '总冠军保留');
  assert(p.careerStats.championships === 1, 'championships 仍为 1');
}

console.log('\n[复现 C：nba_mvp 成功挣到 MVP，之后 nba_playoff_hero 失败（应不影响 MVP）]');
{
  const p = makeNba(5);
  p.honors.push({ title: '第5赛季 常规赛MVP', league: 'NBA', season: 5 });
  p.careerStats.mvpCount = 1;

  handleSpecialEventSideEffects(p, 'nba_playoff_hero', false, 0);

  assert(hasHonor(p, '常规赛MVP'), 'MVP 应保留（不受总冠军移除逻辑牵连）');
  assert(p.careerStats.mvpCount === 1, 'mvpCount 仍为 1');
}

console.log('\n[复现 D：结算保底发了总冠军，nba_championship 失败 → 移除（这是设计意图，应发生）]');
{
  const p = makeNba(5);
  // 注意：这里模拟的是「结算自动发的保底总冠军」，与事件成功挣来的标题无法区分
  p.honors.push({ title: '第5赛季 总冠军', league: 'NBA', season: 5 });
  p.careerStats.championships = 1;

  handleSpecialEventSideEffects(p, 'nba_championship', false, 0);

  assert(!hasHonor(p, '总冠军'), '设计意图：事件失败应移除本季总冠军');
  assert(p.careerStats.championships === 0, 'championships 归零');
}

console.log(`\n=== 结果：通过 ${pass}，失败 ${fail} ===`);
if (fail > 0) process.exit(1);
