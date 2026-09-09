// ============================================================
// Phase 2 验证：美高美国路线双相位抽事件（hs_season + hs_aau）
// 注意：游戏前端走 advanceSeasonCore（内部调 runSeasonPipeline 推进 + 事件抽选），故此处用它验证。
// 运行：npx tsx src/scripts/simulator/Phase2Check.ts
// ============================================================
import type { Player } from '../../types';
import { ORIGINS, HIGH_SCHOOLS_US } from '../../config/game-data';
import { EVENT_LIBRARY } from '../../config/events';
import { advanceSeasonCore } from '../../utils/careerCore';
import { createTestPlayer, getDefaultConfig } from './testData';
import { createUsRecruit } from '../../utils/usRecruit';

const config = getDefaultConfig();

function buildUsaPlayer(): Player {
  const p = createTestPlayer();
  p.origin = ORIGINS.find(o => o.region === 'usa')!;
  p.highSchool = HIGH_SCHOOLS_US[0];
  p.usRecruit = createUsRecruit();
  p.teamName = p.highSchool.name;
  return p;
}

console.log('========== Phase 2：美高双相位事件抽取 ==========');
const libAau = EVENT_LIBRARY.filter(e => e.gamePhase === 'hs_aau');
console.log(`[库] 总事件=${EVENT_LIBRARY.length} | AAU事件=${libAau.length} => ${libAau.map(e => e.id).join(', ')}`);

let usa = buildUsaPlayer();
let aauCount = 0;
let seasonCount = 0;
for (let i = 0; i < 4; i++) {
  const res = advanceSeasonCore(usa, config, {});
  usa = res.player;
  const evs: any[] = (res as any).yearEvents ?? [];
  aauCount += evs.filter(e => e.gamePhase === 'hs_aau').length;
  seasonCount += evs.filter(e => e.gamePhase === 'hs_season').length;
  console.log(
    `第${i + 1}季 | 年龄${usa.age} OVR=${usa.ovr} season=${usa.currentSeason}` +
    ` | 抽到=${evs.length} | ` + evs.map(e => `${e.id}(${e.gamePhase ?? '无'})`).join(', '),
  );
}
console.log(`\n[断言] 4 季累计：AAU相位=${aauCount} 校队相位=${seasonCount}`);
console.log(aauCount > 0 ? '✅ Phase 2 双相位接入通过' : '❌ 未抽到 AAU 事件');
