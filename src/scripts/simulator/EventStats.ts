// ========== 事件库统计探针（只读工具，非回归套件） ==========
//
// 用途（对应 EVENT_FACTORY.md 两处硬性要求）：
//   §3   「派发任务前必须手工统计目标格的 category 分布」——校验器只报「某格 0 事件」，
//        检不出比例失衡（nba.ts 曾 10 个事件清一色 career 却只报出 opportunity 一条空洞）。
//   §8-4b「验收时逐条核触发次数，新事件与同格同 category 的既有事件一起看」——派发前先用
//        本脚本看清同槽有哪些事件、各自的 minSeasonInStage 是否撞车（见 §1.4）。
//
// 跑法：npx tsx src/scripts/simulator/EventStats.ts
//       npx tsx src/scripts/simulator/EventStats.ts --stage nba      （只看目标格）
//       npx tsx src/scripts/simulator/EventStats.ts --stage nba --verbose
//
// ⚠️ 本脚本无断言，只读统计，**不要**加进 runAll.ts 的 SUITES 数组——
//    SUITES 是断言套件（退出码非 0 即判定失败），加进去会污染 npm test 语义。
// ==================================================================

import { EVENT_LIBRARY } from '../../config/events';

// ---- 参数解析 ----
function parseArgs(): { stage: string | null; verbose: boolean } {
  const args = process.argv.slice(2);
  let stage: string | null = null;
  let verbose = false;
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--stage' && args[i + 1]) {
      stage = args[i + 1];
      i++;
    } else if (args[i] === '--verbose') {
      verbose = true;
    }
  }
  return { stage, verbose };
}

interface Row {
  id: string;
  name: string;
  category: string;
  stage: string;
  minSeasonInStage: string;
  maxTriggers: string;
  minAge: string;
  minOvr: string;
}

const { stage: stageFilter, verbose } = parseArgs();

// ---- 过滤 ----
const rows: Row[] = [];
for (const ev of EVENT_LIBRARY) {
  const stages = ev.stage.map(s => String(s));
  if (stageFilter && !stages.includes(stageFilter)) continue;
  rows.push({
    id: ev.id,
    name: ev.name,
    category: ev.category,
    stage: stages.join('|'),
    minSeasonInStage: ev.minSeasonInStage === undefined ? '-' : String(ev.minSeasonInStage),
    // 注意用 === undefined 判断，不能用 ?? —— maxTriggersPerCareer 为 0 时 ?? 会取到数字 0，
    // 后续 padStart 会抛 "is not a function"。
    maxTriggers: ev.maxTriggersPerCareer === undefined ? '-' : String(ev.maxTriggersPerCareer),
    minAge: ev.minAge === undefined ? '-' : String(ev.minAge),
    minOvr: ev.minOvr === undefined ? '-' : String(ev.minOvr),
  });
}

const scope = stageFilter ? `stage=${stageFilter}` : '全库';
console.log('='.repeat(72));
console.log(`  事件库统计探针 | 范围: ${scope} | 事件数: ${rows.length} / 全库 ${EVENT_LIBRARY.length}`);
console.log('='.repeat(72));
console.log('  ⚠ 口径：本脚本按事件自身的 stage 字段统计，跨阶段事件（stage 含多个值）会被计入');
console.log('    每一个相关 stage。这与 EVENT_FACTORY §3 矩阵的「文件归属」口径不同——');
console.log('    §3 里一个跨阶段事件只算在它所在的文件那一行。两边数字对不上是正常现象，');
console.log('    分析同槽竞争时以本脚本为准（因为它反映真实抽取范围）。');

if (rows.length === 0) {
  console.log(`\n⚠ 没有 stage 为 "${stageFilter}" 的事件，请检查拼写。`);
  process.exit(0);
}

// ---- 1. category 分布（这是派发前最该看的一项）----
const byCat: Record<string, number> = {};
for (const r of rows) byCat[r.category] = (byCat[r.category] || 0) + 1;
console.log('\n【1】category 分布');
const catTotal = rows.length;
for (const [cat, n] of Object.entries(byCat).sort((a, b) => b[1] - a[1])) {
  const pct = ((n / catTotal) * 100).toFixed(1);
  const bar = '█'.repeat(Math.round(n / catTotal * 30));
  console.log(`  ${cat.padEnd(12)} ${String(n).padStart(3)}  ${pct.padStart(5)}%  ${bar}`);
}
console.log('  目标配比参考：daily 40% / match 20% / opportunity 20% / discipline 10% / career 10%');

// ---- 2. 逐事件清单（带 minSeasonInStage，用于排查 §1.4 的 targetYear 撞车）----
console.log(`\n【2】逐事件清单（按 category → minSeasonInStage 排序）`);
console.log(`  ${'category'.padEnd(12)} ${'SIS'.padStart(3)} ${'maxT'.padStart(4)} ${'age'.padStart(4)} ${'ovr'.padStart(4)}  id`);
console.log('  ' + '-'.repeat(66));
const catOrder: Record<string, number> = { career: 0, match: 1, opportunity: 2, daily: 3, discipline: 4 };
rows.sort((a, b) => {
  const co = (catOrder[a.category] ?? 9) - (catOrder[b.category] ?? 9);
  if (co !== 0) return co;
  const sa = a.minSeasonInStage === '-' ? -1 : Number(a.minSeasonInStage);
  const sb = b.minSeasonInStage === '-' ? -1 : Number(b.minSeasonInStage);
  if (sa !== sb) return sa - sb;
  return a.id.localeCompare(b.id);
});
for (const r of rows) {
  console.log(`  ${r.category.padEnd(12)} ${r.minSeasonInStage.padStart(3)} ${r.maxTriggers.padStart(4)} ${r.minAge.padStart(4)} ${r.minOvr.padStart(4)}  ${r.id}`);
}

// ---- 3. 同槽 targetYear 撞车检查（§1.4 规则 4）——这是最容易踩且代价最大的坑 ----
console.log('\n【3】同 category 内 minSeasonInStage 撞车检查（§1.4 规则 4）');
console.log('  规则：同格同 category 的两事件若 minSeasonInStage 相同，weightedPick 给它们的');
console.log('        权重公式逐项相同，只有 randomFactor(0.5~1.5) 能区分 → 长期对半分食。');
let conflicts = 0;
for (const [cat, n] of Object.entries(byCat)) {
  if (n < 2) continue;
  const inCat = rows.filter(r => r.category === cat);
  const bySis: Record<string, Row[]> = {};
  for (const r of inCat) {
    if (r.minSeasonInStage === '-') continue;
    (bySis[r.minSeasonInStage] = bySis[r.minSeasonInStage] || []).push(r);
  }
  for (const [sis, list] of Object.entries(bySis)) {
    if (list.length >= 2) {
      conflicts++;
      console.log(`  ⚠ [${cat}] minSeasonInStage=${sis} 撞车 ×${list.length}：${list.map(r => r.id).join('、')}`);
    }
  }
}
if (conflicts === 0) {
  console.log('  ✓ 未发现撞车');
} else {
  console.log(`  共 ${conflicts} 组撞车。注意：若两事件本就分属不同 stage（本脚本按 stage 过滤后可再确认），`);
  console.log('  实际不会同槽竞争，需结合 stage 列人工判断。');
}

// ---- 4. verbose：完整信息 ----
if (verbose) {
  console.log('\n【4】完整字段明细');
  for (const r of rows) {
    console.log(`  ${r.id}\n      名称=${r.name} | stage=${r.stage} | category=${r.category}`);
  }
}

console.log('\n' + '='.repeat(72));
console.log('  派发前请核对：① category 比例是否失衡 ② 目标格同槽是否已有事件');
console.log('  ③ 新事件的 minSeasonInStage 是否与同槽既有事件撞车');
console.log('='.repeat(72));
