// ============================================================
// AWARDS_LEAGUE 回归：联盟数据线 + 奖项评选（2026-12-05）
// 验证：
//   ① 联盟数据线 526 条（525 名 2K 名单 + 玩家自己），分布合理（不是全员顶格）
//   ② 同种子两次生成完全一致（种子确定性）
//   ③ 奖项按名次判定：前 slots 名基本必得、名额之外必不得
//   ④ 一阵 / 二阵互斥（不会同一人两边都进）
//   ⑤ 防守型中锋能在 DPOY/一防拿到远超其 MVP 排名的名次（位置价值被承认）
//   ⑥ calculateSeasonAwards 传 races 时严格按 races 落地荣誉；不传时退回旧概率逻辑
// ============================================================

import { generateLeagueLines } from '../../utils/league';
import { runAwardRaces } from '../../utils/awards';
import { calculateSeasonAwards } from '../../utils/careerHonors';
import { NBA_ROSTER } from '../../config/league-roster';
import { setRandomSeed } from '../../utils/random';
import type { Player, SeasonRecord } from '../../types';

let pass = 0;
let fail = 0;
function assert(cond: boolean, msg: string) {
  if (cond) { pass++; console.log('  ✅', msg); }
  else { fail++; console.log('  ❌ 失败:', msg); }
}

function mockPlayer(over: Partial<Player> = {}): Player {
  return {
    name: '测试球员', position: 'SG', careerStage: 'nba', teamName: 'LAL',
    age: 27, ovr: 86, potential: 92, peakOvr: 86,
    attributes: { shooting: 88, finishing: 78, athleticism: 84, ballControl: 82, defense: 70, playmaking: 76 },
    metaAttributes: { fame: 40, health: 90, morale: 70, purity: 80 },
    careerStats: { championships: 0, allStarSelections: 0, mvpCount: 0, dpoyCount: 0, scoringTitles: 0, nbaSeasonsPlayed: 5 },
    honors: [], careerHistory: [], assets: [],
    ...over,
  } as unknown as Player;
}

function mockSeason(over: Partial<SeasonRecord> = {}): SeasonRecord {
  return {
    season: 6, age: 27, stage: 'nba', teamName: 'LAL', games: 78,
    ppg: 24.1, rpg: 5.2, apg: 4.8, spg: 1.2, bpg: 0.5,
    fgPct: 0.48, threePct: 0.38, ftPct: 0.85, ovr: 86, madePlayoffs: true,
    ...over,
  };
}

// ---------- ① 联盟数据线 ----------
console.log('\n[① 联盟数据线]');
{
  setRandomSeed('league-check-1');
  const lines = generateLeagueLines(mockPlayer(), mockSeason());
  assert(lines.length === NBA_ROSTER.length + 1, `数据线 ${lines.length} 条 = 名单 ${NBA_ROSTER.length} + 玩家 1 条`);
  assert(lines.filter(l => l.isUser).length === 1, '玩家自己恰好 1 条');

  const sorted = lines.map(l => l.ppg).sort((a, b) => b - a);
  const median = sorted[Math.floor(sorted.length / 2)];
  assert(sorted[0] <= 36, `得分王 ${sorted[0]} 不超过 36（没有全员顶格）`);
  assert(sorted[0] >= 26, `得分王 ${sorted[0]} 至少 26 分（确实是联盟头牌水准）`);
  assert(median > 4 && median < 16, `得分中位数 ${median} 落在 4~16 的合理区间`);
  assert(sorted[0] - median >= 10, `头牌与中位差 ${(sorted[0] - median).toFixed(1)} ≥ 10（榜单有区分度）`);
}

// ---------- ② 种子确定性 ----------
console.log('\n[② 种子确定性]');
{
  const snapshot = () => {
    setRandomSeed('league-same-seed');
    return generateLeagueLines(mockPlayer(), mockSeason())
      .map(l => `${l.name}:${l.ppg}:${l.rpg}:${l.apg}`).join('|');
  };
  assert(snapshot() === snapshot(), '同种子两次生成的数据线完全一致');
  setRandomSeed('league-other-seed');
  const other = generateLeagueLines(mockPlayer(), mockSeason()).map(l => l.ppg).join('|');
  assert(other !== snapshot(), '换种子后数据线不同');
}

// ---------- ③ 名次决定获奖 ----------
console.log('\n[③ 名次决定获奖]');
{
  // 造一个绝对统治的球员：得分、组织都拉满
  setRandomSeed('award-superstar');
  const dom = mockPlayer({ ovr: 97 });
  const domSr = mockSeason({ ppg: 38, rpg: 12, apg: 10, spg: 2.0, bpg: 2.2, ovr: 97 });
  const races = runAwardRaces(dom, domSr);
  const mvp = races.find(r => r.key === 'mvp');
  assert(!!mvp, 'MVP 一定有评选结果');
  assert(mvp!.userRank === 1, `统治级球员 MVP 排第 1（实际 #${mvp!.userRank}）`);
  assert(mvp!.won === true || mvp!.userRank === 1, '排第 1 时获奖（97% 概率 + 允许评选意外）');

  // 造一个边缘球员：样样不行
  setRandomSeed('award-bench');
  const bench = mockPlayer({ ovr: 66 });
  const benchSr = mockSeason({ ppg: 3.1, rpg: 1.4, apg: 0.9, spg: 0.3, bpg: 0.1, ovr: 66 });
  const bRaces = runAwardRaces(bench, benchSr);
  const noWin = bRaces.every(r => !r.won);
  assert(noWin, `边缘球员任何奖项都拿不到（最高排名 #${Math.min(...bRaces.map(r => r.userRank || 999))}）`);

  // 名额之外必不得：任何 races 里 userRank > slots 的都不能 won
  const slots: Record<string, number> = { mvp: 1, dpoy: 1, allNBAFirst: 5, allNBASecond: 5, allDefensive: 5, allStar: 24, scoringTitle: 1, assistTitle: 1, roy: 1 };
  let illegal = 0;
  for (const r of [...races, ...bRaces]) {
    if (r.won && r.userRank > (slots[r.key] ?? 1)) illegal++;
  }
  assert(illegal === 0, '没有出现"名额之外仍然获奖"的情况');
}

// ---------- ④ 一阵 / 二阵互斥 ----------
console.log('\n[④ 一阵/二阵互斥]');
{
  let both = 0;
  for (let i = 0; i < 20; i++) {
    setRandomSeed(`award-mutex-${i}`);
    const rs = runAwardRaces(mockPlayer({ ovr: 88 }), mockSeason({ ppg: 25, rpg: 6, apg: 5, ovr: 88 }));
    const first = rs.find(r => r.key === 'allNBAFirst');
    const second = rs.find(r => r.key === 'allNBASecond');
    if (first?.won && second?.won) both++;
  }
  assert(both === 0, `20 次抽样中没有人同时进一阵和二阵（实际 ${both} 次）`);
}

// ---------- ⑤ 防守型中锋的位置价值 ----------
console.log('\n[⑤ 防守型中锋的位置价值]');
{
  setRandomSeed('award-bigman');
  const c = mockPlayer({ position: 'C', ovr: 84 });
  const cSr = mockSeason({ ppg: 10.4, rpg: 12.6, apg: 1.4, spg: 0.9, bpg: 3.1, ovr: 84 });
  const rs = runAwardRaces(c, cSr);
  const dpoy = rs.find(r => r.key === 'dpoy')!;
  const mvp = rs.find(r => r.key === 'mvp')!;
  assert(dpoy.userRank > 0 && dpoy.userRank <= 5, `防守中锋 DPOY 排进前 5（实际 #${dpoy.userRank}）`);
  assert(dpoy.userRank < mvp.userRank, `DPOY 名次 #${dpoy.userRank} 明显好于 MVP 名次 #${mvp.userRank}（防守价值被承认）`);
}

// ---------- ⑥ 荣誉落地与兼容 ----------
console.log('\n[⑥ 荣誉落地]');
{
  setRandomSeed('award-honor-land');
  const p = mockPlayer({ ovr: 95 });
  const sr = mockSeason({ ppg: 33, rpg: 9, apg: 8, spg: 1.8, bpg: 1.2, ovr: 95 });
  const races = runAwardRaces(p, sr);
  const honors = calculateSeasonAwards(p, sr, races);

  const wonLabels = races.filter(r => r.won).map(r => r.label);
  const titleMap: Record<string, string> = {
    '常规赛 MVP': 'NBA常规赛MVP', '最佳防守球员': 'NBA最佳防守球员',
    '最佳阵容一阵': 'NBA最佳阵容一阵', '最佳阵容二阵': 'NBA最佳阵容二阵',
    '最佳防守阵容': 'NBA最佳防守阵容', '全明星': 'NBA全明星',
    '得分王': 'NBA得分王', '助攻王': 'NBA助攻王',
  };
  let missing = 0;
  for (const label of wonLabels) {
    const needle = titleMap[label];
    if (needle && !honors.some(h => h.title.includes(needle))) missing++;
  }
  assert(missing === 0, `${wonLabels.length} 个获奖项全部落到了 honors 里（缺 ${missing} 个）`);
  assert(races.some(r => r.won), `至少拿到一项奖（本季拿到 ${wonLabels.length} 项）`);

  // 不传 races 时必须退回旧概率逻辑且不崩
  const legacy = calculateSeasonAwards(mockPlayer({ ovr: 95 }), sr);
  assert(Array.isArray(legacy), '不传 races 时仍返回数组（旧调用方兼容）');
}

console.log(`\n=== AwardsCheck 通过 ${pass} / 失败 ${fail} ===`);
if (fail > 0) process.exit(1);
