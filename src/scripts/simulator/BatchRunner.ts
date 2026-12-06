// ============================================================
// 批量模拟引擎（BatchRunner）
// 运行方式：
//   npx tsx src/scripts/simulator/BatchRunner.ts --iterations 1000 --agent minmax
//   npx tsx src/scripts/simulator/BatchRunner.ts --iterations 50 --agent selfdestruct --record-trajectory
//   npx tsx src/scripts/simulator/BatchRunner.ts --iterations 100 --agent random
// 产物归档：test-results/runs/<YYYY-MM-DD_HH-mm-ss>_<agent.name>/
// ============================================================

import * as fs from 'fs';
import * as path from 'path';
import type { Player, GameConfig, CoreAttribute, CareerStage } from '../../types';
import { CBA_TEAMS, calcOVR } from '../../config/game-data';
import { clamp, randomNormal } from '../../utils/random';
import { advanceSeasonCore, resolveEventCore, calculateDraftPosition } from '../../utils/careerCore';
import { calculateLegacyScore } from '../../utils/legacy';
import { createTestPlayer, getDefaultConfig } from './testData';
import { createAgent, type AgentStrategy } from './Agents';

// ========== CLI 参数解析 ==========
function parseArgs(): { iterations: number; agentName: string; recordTrajectory: boolean } {
  const args = process.argv.slice(2);
  let iterations = 100;
  let agentName = 'minmax';
  let recordTrajectory = false;

  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--iterations' && args[i + 1]) {
      iterations = parseInt(args[i + 1], 10);
    } else if (args[i] === '--agent' && args[i + 1]) {
      agentName = args[i + 1];
    } else if (args[i] === '--record-trajectory') {
      recordTrajectory = true;
    }
  }

  return { iterations, agentName, recordTrajectory };
}

// ========== 归档目录生成 ==========
function createRunArchiveDir(agentName: string): string {
  const now = new Date();
  const pad = (n: number): string => String(n).padStart(2, '0');
  const timestamp = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}_${pad(now.getHours())}-${pad(now.getMinutes())}-${pad(now.getSeconds())}`;
  const dirName = `${timestamp}_${agentName}`;
  const runDir = path.resolve(process.cwd(), 'test-results', 'runs', dirName);
  fs.mkdirSync(runDir, { recursive: true });
  const logsDir = path.join(runDir, 'logs');
  fs.mkdirSync(logsDir, { recursive: true });
  return runDir;
}

// ========== 玩家深克隆 ==========
function clonePlayer(p: Player): Player {
  return {
    ...p,
    attributes: { ...p.attributes },
    metaAttributes: { ...p.metaAttributes },
    careerStats: { ...p.careerStats },
    careerHistory: [...p.careerHistory],
    achievements: [...p.achievements],
    honors: [...p.honors],
    teamOffers: [...p.teamOffers],
    assets: [...p.assets],
    tags: [...p.tags],
    collegeOffers: [...p.collegeOffers],
    seasonFeedback: [...p.seasonFeedback],
    contract: p.contract ? { ...p.contract } : null,
  };
}

// ========== 阶段决策点自动处理 ==========
function autoAcceptCollege(p: Player): Player {
  if (p.collegeOffers.length === 0) return p;
  // 选第一所可录取的大学（双通道任一满足即可，稳定行为）
  const offer = p.collegeOffers.find(
    o => p.culturalScore >= o.culturalReq || (p.ovr >= o.ovrReq && p.culturalScore >= o.culturalFloor),
  ) || p.collegeOffers[0];
  const np = clonePlayer(p);
  np.college = offer.college;
  np.collegeName = offer.college.name;
  np.teamName = offer.college.name;
  np.careerStage = 'college';
  np.collegeOffers = [];
  for (const [attr, bonus] of Object.entries(offer.college.bonuses)) {
    if (bonus && np.attributes[attr as CoreAttribute] !== undefined) {
      np.attributes[attr as CoreAttribute] = clamp(np.attributes[attr as CoreAttribute] + bonus, 1, 99);
    }
  }
  np.ovr = calcOVR(np.attributes, np.position);
  if (offer.scholarship) np.wealth += 50000;
  return np;
}

function autoJoinYouthTeam(p: Player): Player {
  const team = CBA_TEAMS[Math.floor(Math.random() * CBA_TEAMS.length)];
  if (!team) return p;
  const np = clonePlayer(p);
  np.cbaTeam = team;
  np.teamName = `${team.name}二队`;
  np.careerStage = 'youth_2nd';
  np.attributes.athleticism = clamp(np.attributes.athleticism + 3, 1, 99);
  np.attributes.defense = clamp(np.attributes.defense + 2, 1, 99);
  np.attributes.finishing = clamp(np.attributes.finishing + 1, 1, 99);
  np.wealth += 30000;
  np.ovr = calcOVR(np.attributes, np.position);
  return np;
}

function autoResolveDraft(p: Player, config: GameConfig): Player {
  const np = clonePlayer(p);
  if (np.ovr < 55) {
    np.careerStage = 'freeAgent';
    np.currentSeason = 0;
    np.draftPosition = null;
    np.isFreeAgent = true;
    np.teamName = '';
    np.ovr = calcOVR(np.attributes, np.position);
    return np;
  }
  const draft = calculateDraftPosition(np);
  np.careerStage = 'nbaRookie';
  np.currentSeason = 0;
  np.draftPosition = draft.position;
  np.teamName = draft.team.name;
  np.isFreeAgent = false;
  const maxSalary = 12000000;
  const minSalary = 1100000;
  const salary = Math.round(
    maxSalary - (draft.position - 1) / 59 * (maxSalary - minSalary) + randomNormal(0, 300000),
  );
  np.contract = {
    teamId: draft.team.id, teamName: draft.team.name,
    length: config.rookieContractYears, remainingYears: config.rookieContractYears,
    salaryPerYear: clamp(salary, minSalary, maxSalary),
    guaranteed: true, isRookie: true, hasBirdRights: false,
  };
  np.wealth += np.contract.salaryPerYear;
  np.hasBirdRights = false;
  np.ovr = calcOVR(np.attributes, np.position);
  if (draft.position <= 5) np.metaAttributes.fame = clamp(np.metaAttributes.fame + 25, 0, 100);
  else if (draft.position <= 14) np.metaAttributes.fame = clamp(np.metaAttributes.fame + 15, 0, 100);
  else if (draft.position <= 30) np.metaAttributes.fame = clamp(np.metaAttributes.fame + 8, 0, 100);
  return np;
}

function autoAcceptOffer(p: Player): Player {
  if (p.teamOffers.length === 0) return p;
  // 选薪资最高的报价
  const offer = p.teamOffers.reduce((best, cur) => cur.salary > best.salary ? cur : best);
  const np = clonePlayer(p);
  np.freeAgentSeasons = 0;
  np.careerStage = offer.league as CareerStage;
  np.contract = {
    teamId: offer.teamName, teamName: offer.teamName,
    length: offer.years, remainingYears: offer.years,
    salaryPerYear: offer.salary, guaranteed: true, isRookie: false, hasBirdRights: false,
  };
  np.teamName = offer.teamName;
  np.isFreeAgent = false;
  np.teamOffers = [];
  np.wealth += offer.salary;
  np.hasBirdRights = false;
  np.ovr = calcOVR(np.attributes, np.position);
  return np;
}

// ========== 边界校验 ==========
function validatePlayerBounds(player: Player, iteration: number): void {
  const errors: string[] = [];

  // 核心属性：1-99
  for (const [key, val] of Object.entries(player.attributes)) {
    if (Number.isNaN(val) || val < 0 || val > 99) {
      errors.push(`属性越界: attributes.${key} = ${val}`);
    }
  }

  // 元属性：0-100
  for (const [key, val] of Object.entries(player.metaAttributes)) {
    if (Number.isNaN(val) || val < 0 || val > 100) {
      errors.push(`元属性越界: metaAttributes.${key} = ${val}`);
    }
  }

  // 顶层数值字段
  const numericChecks: Record<string, number> = {
    ovr: player.ovr,
    potential: player.potential,
    discipline: player.discipline,
    marketability: player.marketability,
    stamina: player.stamina,
    culturalScore: player.culturalScore,
    lifestyleModifier: player.lifestyleModifier,
    wealth: player.wealth,
    age: player.age,
  };

  for (const [key, val] of Object.entries(numericChecks)) {
    if (Number.isNaN(val)) {
      errors.push(`NaN: ${key}`);
    }
    if (val < 0 && key !== 'wealth') {
      errors.push(`负值: ${key} = ${val}`);
    }
    if ((key === 'ovr' || key === 'potential') && val > 99) {
      errors.push(`${key} 超过 99: ${val}`);
    }
  }

  if (errors.length > 0) {
    throw new Error(`[迭代 ${iteration}] 边界校验失败:\n  ${errors.join('\n  ')}`);
  }
}

// ========== 轨迹快照（阈值跨越检查） ==========
const TRAJECTORY_AGES = [20, 25, 30, 35, 40];

function checkTrajectoryCrossing(
  player: Player,
  snapshots: Map<number, string>,
): void {
  for (const targetAge of TRAJECTORY_AGES) {
    // 阈值跨越：年龄刚达到或越过目标年龄，且尚未记录
    if (player.age >= targetAge && !snapshots.has(targetAge)) {
      snapshots.set(targetAge, String(player.ovr));
    }
  }
}

// ========== 崩溃记录 ==========
interface CrashRecord {
  file: string;
  iteration: number;
  reason: string;
}

function writeCrashTrace(
  iteration: number,
  strategy: string,
  error: unknown,
  player: Player,
  eventSequence: string[],
  logsDir: string,
): string {
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const filename = `crash_trace_${timestamp}.json`;
  const filepath = path.join(logsDir, filename);

  const trace = {
    timestamp: new Date().toISOString(),
    iteration,
    strategy,
    reason: error instanceof Error ? error.message : String(error),
    errorStack: error instanceof Error ? error.stack : undefined,
    eventTriggerSequence: eventSequence,
    playerSnapshot: {
      name: player.name,
      age: player.age,
      careerStage: player.careerStage,
      currentSeason: player.currentSeason,
      ovr: player.ovr,
      potential: player.potential,
      attributes: { ...player.attributes },
      metaAttributes: { ...player.metaAttributes },
      discipline: player.discipline,
      marketability: player.marketability,
      stamina: player.stamina,
      wealth: player.wealth,
      injuryStatus: player.injuryStatus,
      injuryRecoveryWeeks: player.injuryRecoveryWeeks,
    },
  };

  fs.writeFileSync(filepath, JSON.stringify(trace, null, 2), 'utf-8');
  return filename;
}

// ========== CSV 转义 ==========
function csvEscape(val: string | number): string {
  const s = String(val);
  if (s.includes(',') || s.includes('"') || s.includes('\n')) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

// ========== 主函数 ==========
function main(): void {
  const { iterations, agentName, recordTrajectory } = parseArgs();
  const agent: AgentStrategy = createAgent(agentName);
  const config = getDefaultConfig();

  // 归档目录：test-results/runs/<YYYY-MM-DD_HH-mm-ss>_<agent.name>/
  const runDir = createRunArchiveDir(agent.name);
  const logsDir = path.join(runDir, 'logs');
  console.log(`[BatchRunner] 归档目录: ${runDir}`);

  console.log('============================================================');
  console.log(`  批量模拟启动 | 迭代: ${iterations} | 策略: ${agent.name} | 轨迹: ${recordTrajectory ? 'ON' : 'OFF'}`);
  console.log('============================================================');

  // 结果收集
  const csvRows: string[] = [];
  const csvHeaders = [
    'iteration', 'finalOvr', 'peakOvr', 'goatScore', 'wealth', 'finalAge',
    'careerStage', 'totalGames', 'totalPoints', 'honors',
    ...TRAJECTORY_AGES.map(a => `ovr_${a}`),
  ];
  csvRows.push(csvHeaders.join(','));

  // 事件覆盖率统计
  const evaluatedCount: Record<string, number> = {};
  const triggeredCount: Record<string, number> = {};

  // 崩溃记录
  const crashRecords: CrashRecord[] = [];

  // 成长覆盖率统计（GROWTH_REDESIGN §8-E）
  const growthCoverage = {
    breakoutCareers: 0,   // 生涯至少 1 次爆发年
    wallCareers: 0,       // 生涯至少 1 次撞墙年
    archetypeCounts: { early: 0, standard: 0, late: 0 } as Record<string, number>,
    longCareers: 0,       // 玩到 36+ 岁
  };

  // ========== 批量迭代 ==========
  for (let iter = 0; iter < iterations; iter++) {
    // ---- 绝对状态隔离：每次迭代首行重置 ----
    // 多路线覆盖（修 BatchRunner 结构性缺口）：三条路线均匀分流——
    //   0 = 中国校园（现有基线）/ 1 = 中国青训 / 2 = 美国校园→NCAA。
    // 此前 createTestPlayer 硬编码 china+campus，美高/NCAA/青训/CBA 四条路线机制性走不到。
    const routeIdx = iter % 3;
    let player =
      routeIdx === 0 ? createTestPlayer('campus', 'china')          // 中国校园（现有基线）
      : routeIdx === 1 ? createTestPlayer('youthTraining', 'china')  // 中国青训
      : createTestPlayer('campus', 'usa');                            // 美国校园→NCAA
    // 成长型隐藏 roll（对齐真实 playerFactory 的 20/60/20；测试床 createTestPlayer 缺省 standard）
    const growthRoll = Math.random();
    player.growthArchetype = growthRoll < 0.2 ? 'early' : growthRoll < 0.8 ? 'standard' : 'late';
    if (player.growthArchetype === 'early') player.potential = clamp(player.potential - 2, 60, 99);
    else if (player.growthArchetype === 'late') player.potential = clamp(player.potential + 1, 60, 99);
    let eventTriggerCounts: Record<string, number> = {};
    const eventSequence: string[] = [];
    const trajectorySnapshots = new Map<number, string>();
    let hadBreakout = false;
    let hadWall = false;

    try {
      let maxSeasons = 60;

      while (player.careerStage !== 'retired' && maxSeasons > 0) {
        // ---- 赛季生命周期挂载：训练权重注入 ----
        if (agent.getTrainingFocus) {
          player.trainingFocus = agent.getTrainingFocus(player);
        }

        // ---- 推进赛季（强制 silent） ----
        const result = advanceSeasonCore(player, config, eventTriggerCounts, true);
        player = result.player;

        // ---- 成长修正追踪 ----
        if (player.lastYearModifier === 'breakout') hadBreakout = true;
        if (player.lastYearModifier === 'wall') hadWall = true;

        // ---- 边界校验 ----
        validatePlayerBounds(player, iter);

        // ---- 轨迹快照 ----
        if (recordTrajectory) {
          checkTrajectoryCrossing(player, trajectorySnapshots);
        }

        // ---- 事件覆盖率：evaluatedCount ----
        for (const ev of result.yearEvents) {
          evaluatedCount[ev.id] = (evaluatedCount[ev.id] || 0) + 1;
        }

        // ---- 阶段决策点 ----
        if (result.showCollegeOffers) {
          player = autoAcceptCollege(player);
        } else if (result.showCbaYouth) {
          player = autoJoinYouthTeam(player);
        } else if (result.showDraft) {
          player = autoResolveDraft(player, config);
        } else if (result.showFreeAgency) {
          player = autoAcceptOffer(player);
        }

        // ---- 事件结算循环 ----
        let activeEvent = result.activeEvent;
        let yearEvents = result.yearEvents;
        let allEventsResolved = result.allEventsResolved;
        let eventIndex = result.eventIndex;

        while (!allEventsResolved && activeEvent) {
          // Agent 决策
          const choiceIdx = agent.chooseOption(activeEvent, player);
          if (choiceIdx < 0 || choiceIdx >= activeEvent.choices.length) break;

          // 事件覆盖率：triggeredCount（仅在实际执行时递增）
          triggeredCount[activeEvent.id] = (triggeredCount[activeEvent.id] || 0) + 1;
          eventSequence.push(activeEvent.id);

          const evRes = resolveEventCore(
            player, activeEvent, yearEvents, eventIndex, choiceIdx, eventTriggerCounts, true,
          );
          player = evRes.player;
          yearEvents = evRes.yearEvents;
          allEventsResolved = evRes.allEventsResolved;
          eventIndex = evRes.eventIndex;
          eventTriggerCounts = evRes.triggerCounts;

          // resolveEventCore 返回 activeEvent: null（设计为等待 UI 调 nextEvent）
          // 无头测试床需手动激活下一个事件
          if (!allEventsResolved && eventIndex < yearEvents.length) {
            activeEvent = yearEvents[eventIndex];
          } else {
            activeEvent = null;
          }

          // ---- 边界校验 ----
          validatePlayerBounds(player, iter);
        }

        maxSeasons--;
      }

      // ---- 收集 CSV 行 ----
      const goatScore = calculateLegacyScore(player);
      const row: (string | number)[] = [
        iter,
        player.ovr,
        player.peakOvr ?? 0,
        goatScore,
        player.wealth,
        player.age,
        player.careerStage,
        player.careerStats.totalGames,
        player.careerStats.totalPoints,
        player.honors.length,
      ];

      // 轨迹快照列：缺失填空字符串
      for (const age of TRAJECTORY_AGES) {
        row.push(trajectorySnapshots.get(age) ?? '');
      }

      csvRows.push(row.map(csvEscape).join(','));

      // ---- 成长覆盖率累计 ----
      if (hadBreakout) growthCoverage.breakoutCareers++;
      if (hadWall) growthCoverage.wallCareers++;
      const arch = player.growthArchetype ?? 'standard';
      growthCoverage.archetypeCounts[arch] = (growthCoverage.archetypeCounts[arch] || 0) + 1;
      if (player.age >= 36) growthCoverage.longCareers++;
    } catch (error) {
      const crashFile = writeCrashTrace(iter, agent.name, error, player, eventSequence, logsDir);
      crashRecords.push({
        file: crashFile,
        iteration: iter,
        reason: error instanceof Error ? error.message : String(error),
      });
      console.error(`[迭代 ${iter}] 崩溃 → ${crashFile}`);
    }

    // ---- 内存释放：显式解除引用 ----
    player = null as unknown as Player;

    // ---- 进度打印：每 100 次 ----
    if ((iter + 1) % 100 === 0 || iter === iterations - 1) {
      const crashCount = crashRecords.length;
      console.log(`[进度] ${iter + 1}/${iterations} 完成 | 崩溃: ${crashCount}`);
    }
  }

  // ========== 输出分析文件（统一写入归档目录） ==========

  // 1. CSV
  const csvPath = path.join(runDir, 'simulation_results.csv');
  fs.writeFileSync(csvPath, csvRows.join('\n'), 'utf-8');
  console.log(`\n[输出] CSV → ${csvPath}（${csvRows.length - 1} 条记录）`);

  // 2. event_coverage.json
  const coveragePath = path.join(runDir, 'event_coverage.json');
  const coverage = {
    evaluatedCount,
    triggeredCount,
    summary: {
      uniqueEventsEvaluated: Object.keys(evaluatedCount).length,
      uniqueEventsTriggered: Object.keys(triggeredCount).length,
      totalEvaluations: Object.values(evaluatedCount).reduce((a, b) => a + b, 0),
      totalTriggers: Object.values(triggeredCount).reduce((a, b) => a + b, 0),
    },
  };
  fs.writeFileSync(coveragePath, JSON.stringify(coverage, null, 2), 'utf-8');
  console.log(`[输出] 事件覆盖率 → ${coveragePath}（评估 ${coverage.summary.uniqueEventsEvaluated} 种, 触发 ${coverage.summary.uniqueEventsTriggered} 种）`);

  // 3. crash_summary.json（仅当有崩溃时）
  if (crashRecords.length > 0) {
    const summaryPath = path.join(logsDir, 'crash_summary.json');
    const summary = {
      totalCrashes: crashRecords.length,
      crashRate: `${(crashRecords.length / iterations * 100).toFixed(2)}%`,
      strategy: agent.name,
      iterations,
      crashes: crashRecords,
    };
    fs.writeFileSync(summaryPath, JSON.stringify(summary, null, 2), 'utf-8');
    console.log(`[输出] 崩溃汇总 → ${summaryPath}（${crashRecords.length} 次崩溃, 率 ${summary.crashRate}）`);
  } else {
    console.log('[输出] 无崩溃记录，跳过 crash_summary.json');
  }

  // 4. growth_coverage.json（GROWTH_REDESIGN §8-E）
  const growthPath = path.join(runDir, 'growth_coverage.json');
  const total = iterations;
  const growthSummary = {
    totalCareers: total,
    breakoutCoverage: `${(growthCoverage.breakoutCareers / total * 100).toFixed(1)}%`,
    wallCoverage: `${(growthCoverage.wallCareers / total * 100).toFixed(1)}%`,
    archetypeDistribution: {
      early: `${(growthCoverage.archetypeCounts.early / total * 100).toFixed(1)}%`,
      standard: `${(growthCoverage.archetypeCounts.standard / total * 100).toFixed(1)}%`,
      late: `${(growthCoverage.archetypeCounts.late / total * 100).toFixed(1)}%`,
    },
    longCareerRate: `${(growthCoverage.longCareers / total * 100).toFixed(1)}%`,
    linkedEventTriggers: {
      breakoutSeason: triggeredCount['cs_breakout_season'] || 0,
      rookieWall: triggeredCount['cs_rookie_wall'] || 0,
    },
  };
  fs.writeFileSync(growthPath, JSON.stringify(growthSummary, null, 2), 'utf-8');
  console.log(`[输出] 成长覆盖率 → ${growthPath}`);
  console.log(`  爆发年覆盖率 ${growthSummary.breakoutCoverage} | 撞墙年覆盖率 ${growthSummary.wallCoverage} | 成长型 ${growthSummary.archetypeDistribution.early}/${growthSummary.archetypeDistribution.standard}/${growthSummary.archetypeDistribution.late} | 36+岁生涯 ${growthSummary.longCareerRate}`);

  // ========== 最终摘要 ==========
  console.log('\n============================================================');
  console.log('  批量模拟完成');
  console.log(`  迭代: ${iterations} | 策略: ${agent.name} | 崩溃: ${crashRecords.length}`);
  console.log(`  事件覆盖率: ${coverage.summary.uniqueEventsTriggered}/${coverage.summary.uniqueEventsEvaluated} 种被触发`);
  console.log(`  归档: ${runDir}`);
  console.log('============================================================');
}

// ========== 启动 ==========
main();
