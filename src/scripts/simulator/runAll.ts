// ========== 回归总入口（DECOUPLING 批1-5） ==========
// 逐个跑所有无界面回归套件 + validate-events，任一失败则整体退出码非 0。
// 跑法：npm test（内部用 npx tsx 执行各套件）。
import { spawnSync } from 'node:child_process';

const SUITES = [
  'Phase2Check',
  'Phase3Check',
  'Phase4Check',
  'Phase4bCheck',
  'Phase5Check',
  'UsHsCheck',
  'SeasonCompetitionCheck',
  'A2CompetitionCheck',
  'ChblCheck',
  'PhaseCCheck',
  'BugfixCheck',
  'PlayerFactoryCheck',
  'GrowthCurveCheck',
  'HonorsCheck',
  'PotentialCapCheck',
  'AwardsCheck',
];

let failed = 0;
const run = (args: string[], label: string) => {
  // --no-install：tsx 已在 devDependencies，禁止 npx 动态安装（避免并发 npx 安装/清理的 transient 退出码误判）
  const r = spawnSync('npx', ['--no-install', 'tsx', ...args], { stdio: 'inherit', shell: true });
  if (r.status !== 0) {
    failed++;
    console.log(`\n❌ ${label} 失败（exit ${r.status}）`);
  }
};

for (const s of SUITES) {
  console.log(`\n========== ${s} ==========`);
  run([`src/scripts/simulator/${s}.ts`], s);
}

console.log('\n========== validate-events ==========');
run(['src/scripts/validate-events.ts'], 'validate-events');

console.log('\n========================================');
if (failed === 0) {
  console.log('✅ 全部回归套件通过');
} else {
  console.log(`❌ ${failed} 个套件失败`);
}
process.exit(failed === 0 ? 0 : 1);
