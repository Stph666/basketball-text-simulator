// ============================================================
// Phase 3 回归检查（无头）：验证 NCAA 招募流程
//  - 招募事件已注册（hs_recruit_* 共 4 个）
//  - 'usRecruit' 效果：口头承诺 / 反悔 通过真实事件结算链路（resolveEventCore）落地
//  - 滚动 Offer 管线正常、中国路线无污染
// 运行：npx tsx src/scripts/simulator/Phase3Check.ts
// ============================================================
import type { Player } from '../../types';
import { ORIGINS, HIGH_SCHOOLS_US } from '../../config/game-data';
import { runSeasonPipeline, resolveEventCore } from '../../utils/careerCore';
import { EVENT_LIBRARY } from '../../config/events';
import { createTestPlayer } from './testData';
import { createUsRecruit } from '../../utils/usRecruit';
import { setRandomSeed } from '../../utils/random';

function buildUsaPlayer(): Player {
  const p = createTestPlayer();
  p.origin = ORIGINS.find(o => o.region === 'usa')!;
  p.highSchool = HIGH_SCHOOLS_US[0];
  p.usRecruit = createUsRecruit();
  p.teamName = p.highSchool.name;
  return p;
}

console.log('========== Phase 3 美国高中招募流程回归 ==========');

// 0) 事件库注册检查
const recruitEvents = EVENT_LIBRARY.filter(e => e.id.startsWith('hs_recruit_'));
console.log(`招募事件已注册：${recruitEvents.map(e => e.id).join(', ')}（期望 4 个）`);

// 1) 单元：口头承诺 / 反悔（走真实事件结算链路 resolveEventCore）
let usa = buildUsaPlayer();
// 模拟高三末已收 3 份 Offer（含 tier1 蓝血），当前未承诺
usa.currentSeason = 2;
usa.usRecruit!.receivedOffers = [
  { collegeId: 'col_general_us', receivedAt: 2, status: 'pending' },
  { collegeId: 'col_kentucky', receivedAt: 2, status: 'pending' },
  { collegeId: 'col_ucla', receivedAt: 2, status: 'pending' },
];

// 强制事件判定为成功，保证确定性回归
// 2026-12-04：事件判定已切到种子 PRNG（utils/random 的 random()），
// 覆盖 Math.random 不再生效，改用固定种子。
setRandomSeed('phase3-deterministic');

const verbalEvent = EVENT_LIBRARY.find(e => e.id === 'hs_recruit_verbal_commit')!;
usa = resolveEventCore(usa, verbalEvent, [], 0, 0, {}, false).player;
const committedId = usa.usRecruit!.verbalCommitment;
const verbalOk =
  committedId != null &&
  usa.usRecruit!.receivedOffers.find(o => o.collegeId === committedId)?.status === 'verbal';
console.log(`[口头承诺] verbalCommitment=${committedId} | 各 Offer 状态=${JSON.stringify(usa.usRecruit!.receivedOffers.map(o => o.status))}`);

const decommitEvent = EVENT_LIBRARY.find(e => e.id === 'hs_recruit_decommit')!;
usa = resolveEventCore(usa, decommitEvent, [], 0, 0, {}, false).player;
const decommitOk =
  usa.usRecruit!.verbalCommitment === null &&
  usa.usRecruit!.receivedOffers.every(o => o.status === 'pending');
console.log(`[反悔]     verbalCommitment=${usa.usRecruit!.verbalCommitment} | 各 Offer 状态=${JSON.stringify(usa.usRecruit!.receivedOffers.map(o => o.status))}`);

setRandomSeed(null);

// 2) 管线：跑 3 季，验证滚动 Offer 累积 + 中国路线无污染
let usa2 = buildUsaPlayer();
for (let i = 0; i < 3; i++) {
  const res = runSeasonPipeline(usa2);
  usa2 = res.player;
}
console.log(`[管线·美高] 3 季后 Offers=${usa2.usRecruit!.receivedOffers.length} | starRating=${usa2.usRecruit!.starRating}（封顶2★预期）`);

let cn = createTestPlayer();
for (let i = 0; i < 2; i++) {
  const res = runSeasonPipeline(cn);
  cn = res.player;
}
console.log(`[管线·中国] usRecruit=${cn.usRecruit ?? 'undefined'}（应为 undefined）`);

// 3) 断言
const ok =
  recruitEvents.length === 4 &&
  verbalOk &&
  decommitOk &&
  usa2.usRecruit!.receivedOffers.length >= 1 &&
  cn.usRecruit === undefined;

console.log(`\n回归结论：${ok ? '✅ 通过' : '❌ 失败'}`);
if (!ok) process.exit(1);
