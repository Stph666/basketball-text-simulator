// ============================================================
// 美国高中路线回归检查（无头）：验证 usRecruit 评级 / 排名 / 滚动 Offer / 称号
// 运行：npx tsx src/scripts/simulator/UsHsCheck.ts
// ============================================================
import type { Player } from '../../types';
import { ORIGINS, HIGH_SCHOOLS_US } from '../../config/game-data';
import { runSeasonPipeline } from '../../utils/careerCore';
import { createTestPlayer } from './testData';
import { createUsRecruit } from '../../utils/usRecruit';

function buildUsaPlayer(): Player {
  const p = createTestPlayer();
  p.origin = ORIGINS.find(o => o.region === 'usa')!;
  p.highSchool = HIGH_SCHOOLS_US[0];   // Montverde
  p.usRecruit = createUsRecruit();
  p.teamName = p.highSchool.name;
  return p;
}

console.log('========== 美国高中路线回归 ==========');

// 1) 美国路线：跑 3 个高中赛季，观察评级/排名/Offer/称号
let usa = buildUsaPlayer();
console.log(`初始 OVR=${usa.ovr} | 出身=${usa.origin.name} | 高中=${usa.highSchool?.name} | usRecruit 已初始化=${!!usa.usRecruit}`);
for (let i = 0; i < 3; i++) {
  const res = runSeasonPipeline(usa);
  usa = res.player;
  const r = usa.usRecruit!;
  console.log(
    `第${i + 1}季后 | 年龄${usa.age} OVR=${usa.ovr}` +
    ` | 星=${r.starRating} rank247=${r.rank247} peak=${r.peakStarRating}` +
    ` | Offers=${r.receivedOffers.map(o => o.collegeId).join(',') || '无'}` +
    ` | titles=${JSON.stringify(usa.titles)}`,
  );
}

// 2) 中国路线对照：usRecruit 必须为 undefined，评级逻辑不应触发
let cn = createTestPlayer();
for (let i = 0; i < 2; i++) {
  const res = runSeasonPipeline(cn);
  cn = res.player;
}
console.log(`\n中国路线对照 | usRecruit=${cn.usRecruit ?? 'undefined'}（应为 undefined）`);

// 3) 断言（星级为纯 OVR 门槛；3/4/5★ 需封星事件解锁 unlockedStar，默认未触发时封顶 2★。封星事件随机触发由 Phase4bCheck 严格验证，此处仅验证基础回归不崩溃 + 中国对照 + Offer 滚动）
const r = usa.usRecruit!;
const ok =
  r.peakStarRating >= 2 &&                                       // 评级系统正常工作（至少 2★）
  (r.unlockedStar === 2 ? r.starRating === 2 : true) &&          // 未触发封星事件时封顶 2★；已解锁则随 OVR 浮动
  r.receivedOffers.length >= 1 &&                                // 高二起收到滚动 Offer
  cn.usRecruit === undefined;
console.log(`[断言] starRating=${r.starRating} peak=${r.peakStarRating} offers=${r.receivedOffers.length} 中国usRecruit=${cn.usRecruit ?? 'undefined'}`);
console.log(`\n回归结论：${ok ? '✅ 通过' : '❌ 失败'}`);
if (!ok) process.exit(1);
