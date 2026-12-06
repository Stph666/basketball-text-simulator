// ============================================================
// 成长落带诊断探针（E1 临时工具）
// 用途：复现纯成长管线（不走 advanceSeasonCore，排除事件/选秀/合同干扰），
//       逐年打印 OVR、天赋墙效率、年度修正，定位「低潜档 OVR 远超 potential」的根因。
// 结论产出后本文件可删除或转正为诊断套件。
// 跑法：npx tsx src/scripts/simulator/GrowthProbe.ts [potential] [--samples N]
// ============================================================

import type { Player, CoreAttribute, CareerStage } from '../../types';
import { CORE_ATTRIBUTES } from '../../types';
import { calcOVR, CBA_TEAMS } from '../../config/game-data';
import { calculateGrowth, getGrowthBase } from '../../utils/growth';
import { calculateGrowthEfficiency } from '../../utils/progression';
import { advanceSeasonCore, resolveEventCore, calculateDraftPosition } from '../../utils/careerCore';
import { createTestPlayer, getDefaultConfig } from './testData';
import { createAgent } from './Agents';

function mean(arr: number[]): number {
  return arr.reduce((a, b) => a + b, 0) / arr.length;
}

/** 单条纯成长轨迹：15 岁起逐年跑到 toAge，返回每年的诊断行 */
function runTrace(potential: number, toAge: number) {
  const p: Player = createTestPlayer();
  p.potential = potential;
  p.growthArchetype = 'standard';
  p.growthPity = { breakoutStreak: 0, wallStreak: 0 };
  const rows: Array<{ age: number; ovr: number; attrMean: number; eff: number; base: number; mod: string }> = [];
  let hadBreakout = false;
  let hadWall = false;

  for (let age = p.age; age <= toAge; age++) {
    p.age = age;
    // 高中阶段保留 highSchool 与 careerStage（复现 schoolBonus）；19 岁起转职业
    if (age >= 19) {
      p.careerStage = 'nba';
      p.highSchool = null;
    }
    const eff = calculateGrowthEfficiency(p);
    const base = getGrowthBase(age);
    const { attrs, yearModifier } = calculateGrowth(p);
    if (yearModifier === 'breakout') hadBreakout = true;
    if (yearModifier === 'wall') hadWall = true;
    p.attributes = attrs;
    p.ovr = calcOVR(p.attributes, p.position);
    rows.push({
      age,
      ovr: p.ovr,
      attrMean: Number(mean(CORE_ATTRIBUTES.map(a => p.attributes[a])).toFixed(1)),
      eff: Number(eff.toFixed(2)),
      base: Number(base.toFixed(2)),
      mod: yearModifier ?? '-',
    });
    // pity 维护（对齐 applyGrowth 语义）
    const pity: { breakoutStreak: number; wallStreak: number } =
      p.growthPity ?? { breakoutStreak: 0, wallStreak: 0 };
    if (yearModifier === 'breakout') pity.breakoutStreak = 0; else pity.breakoutStreak++;
    if (yearModifier === 'wall') pity.wallStreak = 0; else pity.wallStreak++;
    p.growthPity = pity;
  }
  return { rows, hadBreakout, hadWall, startOvr: rows[0].ovr };
}

function parseArgs(): { potentials: number[]; samples: number } {
  const args = process.argv.slice(2);
  const samplesIdx = args.indexOf('--samples');
  const samples = samplesIdx >= 0 && args[samplesIdx + 1] ? parseInt(args[samplesIdx + 1], 10) : 1;
  const positional = args.filter((a, i) => !a.startsWith('--') && (i === 0 || !args[i - 1].startsWith('--')));
  const potentials = positional.length ? positional.map(Number).filter(n => !isNaN(n)) : [70, 80, 88, 96];
  return { potentials, samples };
}

// ========== 完整管线跑法（对比「结算事件 vs 跳过事件」） ==========
// 目的：定量分离「成长曲线贡献」与「事件/赛事属性奖励贡献」。
function cloneP(p: Player): Player { return JSON.parse(JSON.stringify(p)); }

function autoAcceptCollege(p: Player): Player {
  if (p.collegeOffers.length === 0) return p;
  const offer = p.collegeOffers.find(
    o => p.culturalScore >= o.culturalReq || (p.ovr >= o.ovrReq && p.culturalScore >= o.culturalFloor),
  ) || p.collegeOffers[0];
  const np = cloneP(p);
  np.college = offer.college;
  np.collegeName = offer.college.name;
  np.teamName = offer.college.name;
  np.careerStage = 'college';
  np.collegeOffers = [];
  for (const [attr, bonus] of Object.entries(offer.college.bonuses)) {
    if (bonus && np.attributes[attr as CoreAttribute] !== undefined) {
      np.attributes[attr as CoreAttribute] = Math.min(99, np.attributes[attr as CoreAttribute] + bonus);
    }
  }
  np.ovr = calcOVR(np.attributes, np.position);
  if (offer.scholarship) np.wealth += 50000;
  return np;
}

function autoJoinYouthTeam(p: Player): Player {
  const team = CBA_TEAMS[Math.floor(Math.random() * CBA_TEAMS.length)];
  if (!team) return p;
  const np = cloneP(p);
  np.cbaTeam = team;
  np.teamName = `${team.name}二队`;
  np.careerStage = 'youth_2nd';
  np.attributes.athleticism = Math.min(99, np.attributes.athleticism + 3);
  np.attributes.defense = Math.min(99, np.attributes.defense + 2);
  np.attributes.finishing = Math.min(99, np.attributes.finishing + 1);
  np.wealth += 30000;
  np.ovr = calcOVR(np.attributes, np.position);
  return np;
}

function autoResolveDraft(p: Player): Player {
  const np = cloneP(p);
  if (np.ovr < 55) {
    np.careerStage = 'freeAgent';
    np.currentSeason = 0;
    np.draftPosition = null;
    np.isFreeAgent = true;
    np.teamName = '';
    np.ovr = calcOVR(np.attributes, np.position);
    return np;
  }
  // 与 GrowthBandCheck 对齐：走真实选秀公式（事件条件可能依赖 draftPosition）
  const draft = calculateDraftPosition(np);
  np.careerStage = 'nbaRookie';
  np.currentSeason = 0;
  np.draftPosition = draft.position;
  np.teamName = draft.team.name;
  np.isFreeAgent = false;
  np.ovr = calcOVR(np.attributes, np.position);
  return np;
}

function autoAcceptOffer(p: Player): Player {
  if (p.teamOffers.length === 0) return p;
  const offer = p.teamOffers.reduce((best, cur) => cur.salary > best.salary ? cur : best);
  const np = cloneP(p);
  np.freeAgentSeasons = 0;
  np.careerStage = offer.league as CareerStage;
  np.teamName = offer.teamName;
  np.isFreeAgent = false;
  np.teamOffers = [];
  np.ovr = calcOVR(np.attributes, np.position);
  return np;
}

function runPipelineCareer(potential: number, resolveEvents: boolean) {
  let player = createTestPlayer();
  player.potential = potential;
  player.growthArchetype = 'standard';
  const agent = createAgent('minmax');
  const config = getDefaultConfig();
  let eventTriggerCounts: Record<string, number> = {};
  const result = { ovr24: null as number | null, ovr27: null as number | null, ovr31: null as number | null };
  let maxSeasons = 60;
  while (player.careerStage !== 'retired' && maxSeasons > 0) {
    if (agent.getTrainingFocus) player.trainingFocus = agent.getTrainingFocus(player);
    const r = advanceSeasonCore(player, config, eventTriggerCounts, true);
    player = r.player;
    if (player.age === 24) result.ovr24 = player.ovr;
    if (player.age === 27) result.ovr27 = player.ovr;
    if (player.age === 31) result.ovr31 = player.ovr;
    if (r.showCollegeOffers) player = autoAcceptCollege(player);
    else if (r.showCbaYouth) player = autoJoinYouthTeam(player);
    else if (r.showDraft) player = autoResolveDraft(player);
    else if (r.showFreeAgency) player = autoAcceptOffer(player);

    if (resolveEvents) {
      let activeEvent = r.activeEvent;
      let yearEvents = r.yearEvents;
      let allEventsResolved = r.allEventsResolved;
      let eventIndex = r.eventIndex;
      while (!allEventsResolved && activeEvent) {
        const choiceIdx = agent.chooseOption(activeEvent, player);
        if (choiceIdx < 0 || choiceIdx >= activeEvent.choices.length) break;
        const evRes = resolveEventCore(player, activeEvent, yearEvents, eventIndex, choiceIdx, eventTriggerCounts, true);
        player = evRes.player;
        yearEvents = evRes.yearEvents;
        allEventsResolved = evRes.allEventsResolved;
        eventIndex = evRes.eventIndex;
        eventTriggerCounts = evRes.triggerCounts;
        if (!allEventsResolved && eventIndex < yearEvents.length) activeEvent = yearEvents[eventIndex];
        else activeEvent = null;
      }
    }
    maxSeasons--;
  }
  return result;
}

function medianN(arr: number[]): number {
  if (arr.length === 0) return NaN;
  const s = [...arr].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

function percentile(arr: number[], p: number): number {
  if (arr.length === 0) return NaN;
  const s = [...arr].sort((a, b) => a - b);
  const idx = (p / 100) * (s.length - 1);
  const lo = Math.floor(idx), hi = Math.ceil(idx);
  if (lo === hi) return s[lo];
  return s[lo] + (s[hi] - s[lo]) * (idx - lo);
}

/** A/B 对比：同一 potential 下「跳过事件」与「结算事件」的中位 OVR 差 = 事件系统贡献 */
function runAB(potential: number, n: number) {
  const skip = { o24: [] as number[], o27: [] as number[], o31: [] as number[] };
  const withEv = { o24: [] as number[], o27: [] as number[], o31: [] as number[] };
  for (let i = 0; i < n; i++) {
    const a = runPipelineCareer(potential, false);
    if (a.ovr24 != null) skip.o24.push(a.ovr24);
    if (a.ovr27 != null) skip.o27.push(a.ovr27);
    if (a.ovr31 != null) skip.o31.push(a.ovr31);
    const b = runPipelineCareer(potential, true);
    if (b.ovr24 != null) withEv.o24.push(b.ovr24);
    if (b.ovr27 != null) withEv.o27.push(b.ovr27);
    if (b.ovr31 != null) withEv.o31.push(b.ovr31);
  }
  console.log(`\n---------- potential = ${potential}（各 ${n} 生涯，minmax 训练侧重） ----------`);
  const row = (label: string, sk: number[], we: number[]) => {
    const ms = medianN(sk), mw = medianN(we);
    const delta = (isNaN(ms) || isNaN(mw)) ? NaN : mw - ms;
    console.log(`${label}  跳过事件 ${isNaN(ms) ? '-' : ms.toFixed(1)}  →  结算事件 ${isNaN(mw) ? '-' : mw.toFixed(1)}   事件贡献 ${isNaN(delta) ? '-' : (delta >= 0 ? '+' : '') + delta.toFixed(1)}`);
  };
  row('24 岁', skip.o24, withEv.o24);
  row('27 岁', skip.o27, withEv.o27);
  row('31 岁', skip.o31, withEv.o31);
}

const { potentials, samples } = parseArgs();

// --ab 模式：A/B 对比（跳过事件 vs 结算事件）
if (process.argv.includes('--ab')) {
  const n = samples;
  console.log(`\n=== A/B 对比：事件系统对 OVR 的贡献量（每档 ${n} 生涯） ===`);
  for (const pot of potentials) runAB(pot, n);
  console.log('\n（诊断探针，不做断言）');
  process.exit(0);
}

// --cap 模式：软上限验收断言（POTENTIAL_SOFT_CAP Q7：中位 ≤ +3 / P95 ≤ +6）
if (process.argv.includes('--cap')) {
  const n = samples;
  console.log(`\n=== 软上限验收（每档 ${n} 生涯，含事件完整管线） ===`);
  let pass = 0, fail = 0;
  for (const pot of potentials) {
    const overshoots: number[] = [];
    for (let i = 0; i < n; i++) {
      const r = runPipelineCareer(pot, true);
      for (const ovr of [r.ovr24, r.ovr27, r.ovr31]) {
        if (ovr != null) overshoots.push(ovr - pot);
      }
    }
    if (overshoots.length === 0) { console.log(`pot ${pot}: 无有效样本`); continue; }
    const med = medianN(overshoots);
    const p95 = percentile(overshoots, 95);
    const okMed = med <= 3, okP95 = p95 <= 6;
    console.log(`pot ${pot}: 中位 overshoot ${med.toFixed(1)}（≤3 ${okMed ? '✅' : '❌'}） P95 ${p95.toFixed(1)}（≤6 ${okP95 ? '✅' : '❌'}）`);
    if (okMed) pass++; else fail++;
    if (okP95) pass++; else fail++;
  }
  console.log(`\n=== 软上限验收 通过 ${pass} / 失败 ${fail} ===`);
  process.exit(fail === 0 ? 0 : 1);
}

console.log(`\n=== 成长落带诊断探针（每档 ${samples} 次采样） ===`);
console.log('目标带：低潜(70) 24岁 68-74 / 中潜(80) 76-82 / 高潜(88) 84-89 / 顶级(96) 88-93\n');

for (const pot of potentials) {
  console.log(`\n---------- potential = ${pot} ----------`);
  if (samples === 1) {
    const { rows, hadBreakout, hadWall } = runTrace(pot, 31);
    console.log('年龄  OVR  属性均值  天赋墙效率  base   年度修正');
    for (const r of rows) {
      console.log(
        `${String(r.age).padStart(3)}  ${String(r.ovr).padStart(3)}  ${String(r.attrMean).padStart(6)}  ` +
        `${String(r.eff).padStart(8)}  ${String(r.base).padStart(5)}  ${r.mod}`,
      );
    }
    console.log(`爆发年: ${hadBreakout} | 撞墙年: ${hadWall}`);
  } else {
    // 多次采样，输出关键年龄的 OVR 中位数与撞墙点统计
    const byAge = new Map<number, number[]>();
    const wallHitAges: number[] = [];
    for (let i = 0; i < samples; i++) {
      const { rows } = runTrace(pot, 35);
      for (const r of rows) {
        if (!byAge.has(r.age)) byAge.set(r.age, []);
        byAge.get(r.age)!.push(r.ovr);
      }
      const hit = rows.find(r => r.ovr >= pot);
      if (hit) wallHitAges.push(hit.age);
    }
    const median = (arr: number[]) => {
      const s = [...arr].sort((a, b) => a - b);
      const m = Math.floor(s.length / 2);
      return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
    };
    const line = [18, 20, 22, 24, 27, 31, 35]
      .map(a => {
        const arr = byAge.get(a);
        return arr ? `${a}岁:${median(arr)}` : `${a}岁:-`;
      })
      .join('  ');
    const wallMed = wallHitAges.length ? median(wallHitAges) : null;
    console.log(`OVR 中位轨迹 → ${line}`);
    console.log(`首次触到 potential(${pot}) 的年龄中位：${wallMed ?? '从未触及'}（样本 ${wallHitAges.length}/${samples}）`);
    console.log(`35 岁 OVR 中位：${byAge.has(35) ? median(byAge.get(35)!) : '-'}｜超出 potential ${byAge.has(35) ? (median(byAge.get(35)!) - pot).toFixed(1) : '-'} 点`);
  }
}
console.log('\n（诊断探针，不做断言）');
