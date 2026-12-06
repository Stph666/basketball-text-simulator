// ============================================================
// HONORS_EXPANSION 回归：荣誉常量扩表（B1）+ C1 映射修复
// 验证：
//   1. HONOR_TITLES 含 23 个新 key（CBA 10 + 欧洲 6 + NCAA 4 + CUBA 3）
//   2. 每个新 target 经 applyEventEffect 写入 honors：title/league/season 正确 + 去重
//   3. 非 NBA 荣誉不污染 player.careerStats 计数器（①）
//   4. aggregateByStage（②）归组正确：chbl/hs-us→高中、cba→CBA、cuba/ncaa→大学
// 运行：npm test（含本套件）
// ============================================================

import { HONOR_TITLES } from '../../config/honors';
import { applyEventEffect } from '../../utils/careerEffects';
import { calculateSeasonAwards } from '../../utils/careerHonors';
import { aggregateByStage } from '../../utils/careerStats';
import { createTestPlayer } from './testData';
import { setRandomSeed } from '../../utils/random';

let pass = 0;
let fail = 0;
function assert(cond: boolean, msg: string) {
  if (cond) { pass++; console.log('  ✅', msg); }
  else { fail++; console.log('  ❌ 失败:', msg); }
}

// ---------- ① 23 个新 key 存在 ----------
console.log('\n[① 常量扩表]');
{
  const newKeys: Array<[string, string]> = [
    ['cbaChampion', 'CBA总冠军'], ['cbaFmvp', 'CBA总决赛MVP'], ['cbaMvp', 'CBA常规赛MVP'],
    ['cbaAllStar', 'CBA全明星'], ['cbaAmvp', 'CBA全明星赛MVP'], ['cbaAllFirst', 'CBA最佳阵容一阵'],
    ['cbaAllSecond', 'CBA最佳阵容二阵'], ['cbaDpoy', 'CBA最佳防守球员'], ['cbaScoringTitle', 'CBA得分王'],
    ['cbaBestRookie', 'CBA最佳新锐'],
    ['euroChampion', '欧洲联赛冠军'], ['euroFmvp', '欧洲联赛Final Four MVP'], ['euroMvp', '欧洲联赛常规赛MVP'],
    ['euroAllFirst', '欧洲联赛最佳阵容一阵'], ['euroDpoy', '欧洲联赛最佳防守球员'], ['euroScoringTitle', '欧洲联赛得分王'],
    ['ncaaChampion', 'NCAA总冠军'], ['ncaaMop', 'NCAA最终四强MOP'], ['ncaaPoty', 'NCAA年度最佳球员'],
    ['ncaaAllAmerican', 'NCAA全美一阵'],
    ['cubaChampion', 'CUBA总冠军'], ['cubaFmvp', 'CUBA总决赛MVP'], ['cubaAllStar', 'CUBA全明星'],
  ];
  assert(newKeys.length === 23, `新 key 共 ${newKeys.length} 个（=23）`);
  let allPresent = true;
  for (const [key, title] of newKeys) {
    if ((HONOR_TITLES as Record<string, string>)[key] !== title) { allPresent = false; console.log('    缺失/不符:', key); }
  }
  assert(allPresent, '23 个新 key 均存在于 HONOR_TITLES 且 title 正确');
}

// ---------- ② 写入正确 + 去重 ----------
console.log('\n[② honor 写入与去重]');
{
  const EXPECT_LEAGUE: Record<string, string> = {
    cbaChampion: 'CBA', cbaFmvp: 'CBA', cbaMvp: 'CBA', cbaAllStar: 'CBA', cbaAmvp: 'CBA',
    cbaAllFirst: 'CBA', cbaAllSecond: 'CBA', cbaDpoy: 'CBA', cbaScoringTitle: 'CBA', cbaBestRookie: 'CBA',
    euroChampion: 'EuroLeague', euroFmvp: 'EuroLeague', euroMvp: 'EuroLeague',
    euroAllFirst: 'EuroLeague', euroDpoy: 'EuroLeague', euroScoringTitle: 'EuroLeague',
    ncaaChampion: 'NCAA', ncaaMop: 'NCAA', ncaaPoty: 'NCAA', ncaaAllAmerican: 'NCAA',
    cubaChampion: 'CUBA', cubaFmvp: 'CUBA', cubaAllStar: 'CUBA',
  };
  let allOk = true;
  for (const [key] of Object.entries(EXPECT_LEAGUE)) {
    const p = createTestPlayer();
    p.currentSeason = 3;
    const before = p.honors.length;
    applyEventEffect(p, { type: 'honor', target: key, value: 1 });
    if (p.honors.length !== before + 1) { allOk = false; console.log(`    ${key} 未写入 honors`); continue; }
    const h = p.honors[p.honors.length - 1];
    const title = (HONOR_TITLES as Record<string, string>)[key];
    if (!h.title.includes(title) || h.league !== EXPECT_LEAGUE[key] || h.season !== 3) {
      allOk = false; console.log(`    ${key} title/league/season 不符: ${JSON.stringify(h)}`);
    }
    // 去重：再 apply 一次不重复
    applyEventEffect(p, { type: 'honor', target: key, value: 1 });
    if (p.honors.length !== before + 1) { allOk = false; console.log(`    ${key} 去重失败`); }
  }
  assert(allOk, '23 个新 target 写入 honors 的 title/league/season 正确且去重');
}

// ---------- ③ ①计数器不被污染 ----------
console.log('\n[③ careerStats 计数器不被污染]');
{
  const p = createTestPlayer();
  p.currentSeason = 3;
  const snap = { ...p.careerStats };
  applyEventEffect(p, { type: 'honor', target: 'cbaChampion', value: 1 });
  applyEventEffect(p, { type: 'honor', target: 'cbaMvp', value: 1 });
  applyEventEffect(p, { type: 'honor', target: 'euroChampion', value: 1 });
  const unchanged = (Object.keys(snap) as Array<keyof typeof snap>).every(k => snap[k] === p.careerStats[k]);
  assert(unchanged, '非 NBA 荣誉不写 player.careerStats 各计数器（① NBA 语义保持）');
  // 对照：NBA champion 应 ++championships
  const p2 = createTestPlayer();
  p2.currentSeason = 3;
  applyEventEffect(p2, { type: 'honor', target: 'champion', value: 1 });
  assert(p2.careerStats.championships === 1, 'NBA champion 仍 ++①（对照成立）');
}

// ---------- ④ ②归组正确 ----------
console.log('\n[④ aggregateByStage 归组]');
{
  const p = createTestPlayer();
  p.careerHistory = [
    { season: 1, age: 16, stage: 'highSchool', teamName: '清华附中', games: 10, ppg: 10, rpg: 3, apg: 2, spg: 1, bpg: 0, fgPct: 0.5, threePct: 0.4, ftPct: 0.8, ovr: 55, madePlayoffs: false },
    { season: 2, age: 20, stage: 'college', teamName: '某大学', games: 20, ppg: 12, rpg: 4, apg: 3, spg: 1, bpg: 0, fgPct: 0.5, threePct: 0.4, ftPct: 0.8, ovr: 60, madePlayoffs: false },
    { season: 3, age: 24, stage: 'cba', teamName: '辽宁', games: 30, ppg: 15, rpg: 5, apg: 4, spg: 1, bpg: 0, fgPct: 0.5, threePct: 0.4, ftPct: 0.8, ovr: 70, madePlayoffs: true },
  ];
  p.honors = [
    { title: '第1赛季 耐高总冠军', league: 'CHBL', season: 1 },
    { title: '第1赛季 州锦标赛冠军', league: 'HS-US', season: 1 },
    { title: '第3赛季 CBA总冠军', league: 'CBA', season: 3 },
    { title: '第2赛季 CUBA总冠军', league: 'CUBA', season: 2 },
    { title: '第2赛季 NCAA总冠军', league: 'NCAA', season: 2 },
  ];
  const aggs = aggregateByStage(p);
  const byGroup: Record<string, number> = {};
  for (const a of aggs) byGroup[a.group] = a.championships;
  assert((byGroup['高中'] ?? 0) === 2, `chbl/hs-us 归「高中」组（冠军 ${byGroup['高中']} = 2）`);
  assert((byGroup['CBA'] ?? 0) === 1, `cba 归「CBA」组（冠军 ${byGroup['CBA']} = 1）`);
  assert((byGroup['大学'] ?? 0) === 2, `cuba/ncaa 归「大学」组（冠军 ${byGroup['大学']} = 2）`);
}

// ---------- ⑤ 4 个 NBA key 名分支（表驱动补齐，此前静默不落地） ----------
console.log('\n[⑤ 4 个 NBA key 名分支]');
{
  const cases: Array<[string, string, string | null]> = [
    ['nbaAllNBAFirst', 'NBA最佳阵容一阵', 'allNBAFirst'],
    ['nbaDpoy', 'NBA最佳防守球员', 'dpoyCount'],
    ['nbaScoringTitle', 'NBA得分王', 'scoringTitles'],
    ['nbaAssistTitle', 'NBA助攻王', null],
  ];
  const CNT = ['championships','allStarSelections','allNBAFirst','allNBASecond','allDefensive','mvpCount','fmvpCount','amvpCount','dpoyCount','scoringTitles'];
  let allOk = true;
  for (const [target, title, counter] of cases) {
    const p = createTestPlayer();
    p.currentSeason = 3;
    applyEventEffect(p, { type: 'honor', target, value: 1 });
    if (p.honors.length !== 1) { allOk = false; console.log(`    ${target} 未写入`); continue; }
    const h = p.honors[0];
    if (h.title !== `第3赛季 ${title}` || h.league !== 'NBA' || h.season !== 3) { allOk = false; console.log(`    ${target} title/league/season 不符`); }
    if (counter) {
      if ((p.careerStats as unknown as Record<string, number>)[counter] !== 1) { allOk = false; console.log(`    ${target} 计数器 ${counter} 应为 1`); }
    } else if (!CNT.every(k => (p.careerStats as unknown as Record<string, number>)[k] === 0)) {
      allOk = false; console.log(`    ${target}（助攻王）不应 ++ 任一计数器`);
    }
    applyEventEffect(p, { type: 'honor', target, value: 1 });
    if (p.honors.length !== 1) { allOk = false; console.log(`    ${target} 去重失败`); }
  }
  assert(allOk, '4 个 NBA key 名分支：title/league/season 正确 + 计数器正确 + 去重');
}

// ---------- ⑥ H1 结算去重：事件先授予 → 结算不再重复 ----------
console.log('\n[⑥ H1 结算去重]');
{
  const p = createTestPlayer();
  p.careerStage = 'nba';
  p.currentSeason = 3;
  p.ovr = 90;
  p.attributes.defense = 90;
  // 事件侧先授予一阵
  applyEventEffect(p, { type: 'honor', target: 'nbaAllNBAFirst', value: 1 });
  // 结算（mock Math.random 让判定成立）
  setRandomSeed('honors-deterministic');
  const sr = { season: 3, age: 24, stage: 'nba' as const, teamName: 'Mock', games: 82, ppg: 30, rpg: 5, apg: 10, spg: 1.5, bpg: 1.5, fgPct: 0.5, threePct: 0.4, ftPct: 0.8, ovr: 90, madePlayoffs: true };
  const seasonHonors = calculateSeasonAwards(p, sr);
  setRandomSeed(null);
  p.honors = [...p.honors, ...seasonHonors];
  const first = p.honors.filter(h => h.title.includes('最佳阵容一阵'));
  assert(first.length === 1 && p.careerStats.allNBAFirst === 1, `H1 去重：事件授予一阵后结算不重复（honors ${first.length} 条 + allNBAFirst ${p.careerStats.allNBAFirst}）`);
}

console.log(`\n=== HonorsCheck 通过 ${pass} / 失败 ${fail} ===`);
if (fail > 0) process.exit(1);
