// ============================================================
// 2026-08-27 用户反馈 9 项修复回归（BugfixCheck）
// 覆盖：
//   1. 伤病事件门槛：health<60 才触发 + maxTriggersPerCareer=2
//   2. AAU 名帅考察双选项 + basketballIQ/rebounding attr 映射落地
//   3. 防守荣誉门槛（calculateSeasonAwards 内联，代码审查；此处间接验证属性映射不破坏）
//   4/6. 概率偏置：getEffectiveSuccessProb = raw + 0.10（判定比展示高 10%）
//   5. 夺冠概率共享公式：calculateTeamChampionProb（结算与展示同源）
//   7. 荣誉事件联动：nba_mvp / nba_allstar_game_mvp 失败 → 移除本季自动荣誉
//   8a. 失冠同步移除 FMVP（杜绝 FMVP > 总冠军）
// 运行：npx tsx src/scripts/simulator/BugfixCheck.ts
// ============================================================

import type { Player, GameEvent, EventEffect, HonorEntry } from '../../types';
import { createTestPlayer } from './testData';
import { resolveEventCore, generateCollegeOffers } from '../../utils/careerCore';
import { getEffectiveSuccessProb } from '../../utils/eventProb';
import { calculateTeamChampionProb } from '../../utils/simulation';
import { calculateLegacyScore, getFinalGrade } from '../../utils/legacy';
import { EVENT_LIBRARY } from '../../config/events';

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

function makeNba(season = 2, honors: HonorEntry[] = []): Player {
  const p = createTestPlayer();
  p.origin.region = 'usa';
  p.developmentRoute = 'campus';
  p.careerStage = 'nba';
  p.currentSeason = season;
  p.ovr = 90;
  p.honors = honors;
  return p;
}

function makeMockEvent(id: string, effects: EventEffect[], failureEffects: EventEffect[] = []): GameEvent {
  return {
    id,
    name: 'mock',
    description: 'mock',
    category: 'career',
    rarity: 'common',
    isGood: true,
    stage: ['nba'],
    choices: [
      // 主选项：probability 100 必成，应用传入 effects（测 attr 映射落地）
      { text: 'a', probability: 100, effects, failureEffects },
      { text: 'b', probability: 100, effects: [] },
    ],
  };
}

// ---------- ① 伤病事件门槛 ----------
console.log('\n[① 伤病事件触发门槛]');
{
  const ev = getEvent('nba_major_injury');
  assert(ev.maxTriggersPerCareer === 2, 'nba_major_injury 生涯最多触发 2 次');
  const lowHealth = makeNba(); lowHealth.metaAttributes.health = 40;
  assert(ev.condition!(lowHealth) === true, '健康值 40（<60）→ condition true');
  const highHealth = makeNba(); highHealth.metaAttributes.health = 80;
  assert(ev.condition!(highHealth) === false, '健康值 80（≥60）→ condition false');
}

// ---------- ② AAU 名帅考察双选项 + attr 映射落地 ----------
console.log('\n[② AAU 名帅考察 + 遗留 attr 映射]');
{
  const ev = getEvent('hs_aau_coach_watch');
  assert(ev.choices.length >= 2, 'hs_aau_coach_watch 至少 2 个选项（双路线）');

  // basketballIQ → playmaking 映射落地（mock 主选项必成，choiceIndex 0）
  const mock = makeMockEvent('mock_attr', [
    { type: 'attr', target: 'basketballIQ', value: 2, feedback: 'x' },
    { type: 'attr', target: 'rebounding', value: 2, feedback: 'x' },
  ]);
  const p = makeNba();
  const beforePlay = p.attributes.playmaking;
  const beforeDef = p.attributes.defense;
  const r = resolveEventCore(p, mock, [mock], 0, 0, {}, true);
  assert(r.player.attributes.playmaking - beforePlay === 2, 'attr basketballIQ +2 → playmaking +2（映射落地）');
  assert(r.player.attributes.defense - beforeDef === 2, 'attr rebounding +2 → defense +2（映射落地）');
}

// ---------- ③ 概率换算：显示即真值（2026-12 去掉隐藏 +10% 偏置）----------
console.log('\n[③ 概率换算（显示值 = 判定值，无隐藏偏置）]');
{
  assert(getEffectiveSuccessProb(0.6, 'nba') === 0.6, 'raw 60% → 有效 60%（NBA，不再 +10%）');
  assert(getEffectiveSuccessProb(0.5, 'highSchool') === 0.5, 'raw 50% → 有效 50%（青年，不再 +10%）');
  assert(getEffectiveSuccessProb(0.95, 'nba') === 0.95, 'raw 95% → 有效 95%（不再被夹到 99%）');
  assert(getEffectiveSuccessProb(0.1, 'nba') === 0.1, 'raw 10% → 有效 10%（不再保底 30%）');
  assert(getEffectiveSuccessProb(60, 'nba') === 0.6, '百分数写法 60 → 60%');
  assert(getEffectiveSuccessProb(0, 'nba') === 0, 'raw 0 → 0%');
  assert(getEffectiveSuccessProb(1, 'nba') === 1, 'raw 1 → 100%');
  assert(getEffectiveSuccessProb(Number.NaN, 'nba') === 1, 'NaN → 必成（防护）');
}

// ---------- ④ 夺冠概率共享公式 ----------
console.log('\n[④ 夺冠概率共享公式]');
{
  assert(Math.abs(calculateTeamChampionProb(85, 92) - 0.25) < 1e-9, 'ovr85+强队 → 25%');
  assert(Math.abs(calculateTeamChampionProb(90, 92) - 0.40) < 1e-9, 'ovr90+强队 → 40%');
  assert(Math.abs(calculateTeamChampionProb(85, 65) - 0.15) < 1e-9, 'ovr85+弱队 → 15%（无强队加成）');
  assert(Math.abs(calculateTeamChampionProb(75, 92) - 0.0) < 1e-9, 'ovr75 未达争冠门槛 → 0%');
  assert(Math.abs(calculateTeamChampionProb(95, 92) - 0.55) < 1e-9, 'ovr95+强队 → 55%');
}

// ---------- ⑤ 荣誉事件联动：MVP / AMVP 失败移除 ----------
console.log('\n[⑤ 荣誉事件失败移除（MVP/AMVP）]');
{
  const seedHonors: HonorEntry[] = [
    { title: '第2赛季 NBA常规赛MVP', league: 'NBA', season: 2 },
    { title: '第2赛季 NBA全明星赛MVP', league: 'NBA', season: 2 },
  ];
  let failChecked = 0;
  let failAllOk = true;
  for (let i = 0; i < 40; i++) {
    const p = makeNba(2, seedHonors.map(h => ({ ...h })));
    // 模拟 MVP 事件失败（probability 0 → 有效 30%，70% 失败）
    const ev = getEvent('nba_mvp');
    const r = resolveEventCore(p, ev, [ev], 0, 0, {}, true);
    if (r.lastEventResult && !r.lastEventResult.success) {
      failChecked++;
      const hasMvp = r.player.honors.some(h => h.title.includes('常规赛MVP') && h.season === 2);
      if (hasMvp) failAllOk = false;
    }
  }
  assert(failChecked > 0, `MVP 事件失败样本出现（${failChecked}/40）`);
  assert(failAllOk, '所有失败样本均移除本季「常规赛MVP」（脱钩修复）');
}

// ---------- ⑥ 失冠同步移除 FMVP ----------
console.log('\n[⑥ 失冠同步移除 FMVP]');
{
  const seedHonors: HonorEntry[] = [
    { title: '第2赛季 NBA总冠军', league: 'NBA', season: 2 },
    { title: '第2赛季 NBA总决赛MVP', league: 'NBA', season: 2 },
  ];
  let failChecked = 0;
  let failAllOk = true;
  for (let i = 0; i < 40; i++) {
    const p = makeNba(2, seedHonors.map(h => ({ ...h })));
    const ev = getEvent('nba_championship');
    const r = resolveEventCore(p, ev, [ev], 0, 0, {}, true);
    if (r.lastEventResult && !r.lastEventResult.success) {
      failChecked++;
      const hasChamp = r.player.honors.some(h => h.title.includes('总冠军') && h.season === 2);
      const hasFmvp = r.player.honors.some(h => h.title.includes('总决赛MVP') && h.season === 2);
      if (hasChamp || hasFmvp) failAllOk = false;
    }
  }
  assert(failChecked > 0, `总决赛事件失败样本出现（${failChecked}/40）`);
  assert(failAllOk, '所有失败样本均同时移除「总冠军」与「总决赛MVP」（杜绝 FMVP>总冠军）');
}

// ---------- ⑦ 结算评级阈值（S 不再容易） ----------
console.log('\n[⑦ 结算评级阈值]');
{
  const hon = (title: string, season: number): HonorEntry => ({ title, league: 'NBA', season });

  // 顶级超巨：3冠+2FMVP+2MVP+2DPOY+5一阵+10全明星+1得分王+1AMVP，总得分 20000
  const top = makeNba(12, [
    hon('第1赛季 NBA总冠军', 1), hon('第1赛季 NBA总决赛MVP', 1), hon('第1赛季 NBA全明星赛MVP', 1),
    hon('第2赛季 NBA常规赛MVP', 2), hon('第2赛季 NBA最佳防守球员', 2),
    hon('第3赛季 NBA得分王', 3), hon('第4赛季 NBA总冠军', 4), hon('第4赛季 NBA总决赛MVP', 4),
    hon('第5赛季 NBA常规赛MVP', 5), hon('第5赛季 NBA最佳防守球员', 5),
    hon('第7赛季 NBA总冠军', 7),
  ].concat(
    [1, 2, 3, 4, 5].map(s => hon(`第${s}赛季 NBA最佳阵容一阵`, s)),
    [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(s => hon(`第${s}赛季 NBA全明星`, s)),
  ));
  top.careerStats.totalPoints = 20000;
  top.careerStats.nbaSeasonsPlayed = 12;
  top.metaAttributes.fame = 90;
  const topScore = calculateLegacyScore(top);
  // 2026-12-04 计分重标定后，S 门槛=15000，3冠2FMVP2MVP 这种"强但非王朝"的履历不应再是 S
  assert(getFinalGrade(top).grade !== 'S', `3冠2FMVP2MVP 级荣誉（${topScore} 分）→ 非 S（S 门槛 15000）`);

  // 历史名宿：3冠+1FMVP+1MVP+1DPOY+1二阵+6全明星+1AMVP，总得分 10000 → 应 C/D（非 S，杜绝无脑 S）
  const veteran = makeNba(8, [
    hon('第1赛季 NBA总冠军', 1), hon('第1赛季 NBA总决赛MVP', 1), hon('第1赛季 NBA全明星赛MVP', 1),
    hon('第2赛季 NBA常规赛MVP', 2), hon('第2赛季 NBA最佳防守球员', 2), hon('第2赛季 NBA最佳阵容二阵', 2),
    hon('第3赛季 NBA总冠军', 3), hon('第5赛季 NBA总冠军', 5),
  ].concat(
    [1, 2, 3, 4, 5, 6].map(s => hon(`第${s}赛季 NBA全明星`, s)),
  ));
  veteran.careerStats.totalPoints = 10000;
  veteran.careerStats.nbaSeasonsPlayed = 8;
  veteran.metaAttributes.fame = 60;
  const vetScore = calculateLegacyScore(veteran);
  assert(getFinalGrade(veteran).grade !== 'S', `轮换级荣誉（${vetScore} 分）→ 非 S（不再无脑 S）`);

  // GOAT 级：10冠+8FMVP+6MVP+4DPOY+14一阵+10一防+5得分王+4AMVP+18全明星+45000分 → S
  const goat = makeNba(20, [
    ...[1,2,3,4,5,6,7,8,9,10].map(s => hon(`第${s}赛季 NBA总冠军`, s)),
    ...[1,2,3,4,5,6,8,9].map(s => hon(`第${s}赛季 NBA总决赛MVP`, s)),
    ...[1,2,4,6,10,14].map(s => hon(`第${s}赛季 NBA常规赛MVP`, s)),
    ...[3,7,12,16].map(s => hon(`第${s}赛季 NBA最佳防守球员`, s)),
    ...[1,2,3,4,5,8,9,11,13,15].map(s => hon(`第${s}赛季 NBA最佳阵容一阵`, s)),
    ...[1,2,4,6,9,12,14,16,18,19].map(s => hon(`第${s}赛季 NBA最佳防守阵容`, s)),
    ...[3,7,11,15,18].map(s => hon(`第${s}赛季 NBA得分王`, s)),
    ...[2,5,9,13].map(s => hon(`第${s}赛季 NBA全明星赛MVP`, s)),
    ...Array.from({length:18},(_,i)=>hon(`第${i+1}赛季 NBA全明星`, i+1)),
  ]);
  goat.careerStats.totalPoints = 45000;
  goat.careerStats.nbaSeasonsPlayed = 20;
  goat.metaAttributes.fame = 100;
  goat.careerHistory = [{ ovr: 99 }] as any;
  const goatScore = calculateLegacyScore(goat);
  assert(getFinalGrade(goat).grade === 'S', `GOAT 级荣誉（${goatScore} 分）→ S（传奇巨星）`);
}

// ---------- ⑧ 美高彻底隔离文化分（录取） ----------
console.log('\n[⑧ 美高录取隔离文化分]');
{
  const usLow = makeNba(); usLow.ovr = 40; usLow.origin.region = 'usa';
  const lowOffers = generateCollegeOffers(usLow);
  assert(lowOffers.every(o => !o.admitByCultural), '美高 offer 全部不走文化通道（admitByCultural=false）');
  assert(lowOffers.length === 0, `美高 OVR40 → 0 offer（文化通道不再全院校兜底，OVR 也不够线）`);

  const usHigh = makeNba(); usHigh.ovr = 90; usHigh.origin.region = 'usa';
  const highOffers = generateCollegeOffers(usHigh);
  assert(highOffers.length >= 5, `美高 OVR90 → top 院校按 OVR 达线 offer（实际 ${highOffers.length}）`);
  assert(highOffers.every(o => !o.admitByCultural), '美高任何 OVR 都不走文化通道');
}

// ---------- ⑨ AMVP 绑定本季全明星 ----------
console.log('\n[⑨ AMVP 绑定本季全明星]');
{
  const ev = getEvent('nba_allstar_game_mvp');
  const pThis = makeNba(2, [{ title: '第2赛季 NBA全明星', league: 'NBA', season: 2 }]);
  assert(ev.condition!(pThis) === true, '本季入选全明星 → AMVP 事件 condition true');
  const pHist = makeNba(2, [{ title: '第1赛季 NBA全明星', league: 'NBA', season: 1 }]);
  assert(ev.condition!(pHist) === false, '仅历史赛季入选全明星（本季未进）→ condition false');
}

console.log(`\n=== BugfixCheck 通过 ${pass} / 失败 ${fail} ===`);
if (fail > 0) process.exit(1);
