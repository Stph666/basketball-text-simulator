// ============================================================
// 无头测试床数据供给：提供可复现的测试球员与默认配置
// ============================================================

import type { Player, GameConfig, CoreAttribute, MetaAttribute, DevelopmentRoute, OriginRegion } from '../../types';
import { CORE_ATTRIBUTES } from '../../types';
import {
  GAME_CONFIG, ORIGINS, POSITIONS, FAMILIES, HIGH_SCHOOLS_CN,
  getBodyBuild, calcOVR,
} from '../../config/game-data';
import { clamp, generateId } from '../../utils/random';
import { createUsRecruit } from '../../utils/usRecruit';

/**
 * 创建一名可复现的测试球员。
 * 默认「辽宁 / 控球后卫 / 普通家庭 / 清华附中 / 校园路线」，保证既有调用方（validate-events 与大多数套件）
 * 不传参时行为完全不变、基线零影响。
 * @param route 培养路线（campus 校园 / youthTraining 青训），默认 campus
 * @param region 出身地区（china / usa），默认 china
 */
export function createTestPlayer(
  route: DevelopmentRoute = 'campus',
  region: OriginRegion = 'china',
): Player {
  const origin = ORIGINS.find(o => o.region === region) ?? ORIGINS[0];  // 默认辽宁（china）
  const position = POSITIONS[0];      // PG
  const family = FAMILIES[1];         // 普通家庭
  const highSchool = HIGH_SCHOOLS_CN[0]; // 清华附中
  const height = 190;
  const weight = 82;
  const wingspan = 195;

  const attributes = {} as Record<CoreAttribute, number>;
  for (const attr of CORE_ATTRIBUTES) {
    const posOffset = position.offsets[attr] || 0;
    const familyBonus = family.bonuses[attr] || 0;
    const schoolBonus = highSchool.bonuses[attr] || 0;
    attributes[attr] = clamp(
      30 + origin.abilityBonus + posOffset + familyBonus + schoolBonus,
      28, 55,
    );
  }

  const bodyBuild = getBodyBuild(height, weight, wingspan, position.id);
  for (const [attr, bonus] of Object.entries(bodyBuild.effects)) {
    if (bonus) {
      attributes[attr as CoreAttribute] = clamp(attributes[attr as CoreAttribute] + bonus, 28, 55);
    }
  }

  const ovr = calcOVR(attributes, position.id);

  const metaAttributes: Record<MetaAttribute, number> = {
    fame: 25 + (family.metaBonuses.fame || 0),
    health: 95 + (family.metaBonuses.health || 0),
    morale: 75 + (family.metaBonuses.morale || 0),
    purity: 75 + (family.metaBonuses.purity || 0),
  };

  return {
    id: generateId(),
    name: '模拟测试球员',
    jerseyNumber: 23,
    handedness: 'right',
    position: position.id,
    origin,
    family,
    highSchool,
    college: null,
    age: GAME_CONFIG.startAge,
    careerStage: 'highSchool',
    developmentRoute: route,
    // 真实游戏逻辑（gameStore.ts）中文化分初始值 = 所选高中的 baseAcademic（清华附中=600），
    // 而非固定低值。此前硬编码 40 导致测试球员永远达不到大学录取线、生涯卡在高中，
    // 模拟器因此只能触发高中事件。此处与 store 保持一致。
    culturalScore: clamp(highSchool.baseAcademic ?? 500, 15, 700),
    cbaTeam: null,
    youthClub: null,
    collegeOffers: [],
    attributes,
    metaAttributes,
    height,
    weight,
    wingspan,
    bodyBuild,
    ovr,
    teamName: highSchool.name,
    collegeName: '',
    wealth: 50000,
    careerEarnings: 0,
    retirementFund: 0,
    marketValue: 100000,
    careerStats: {
      totalGames: 0,
      totalPoints: 0,
      totalRebounds: 0,
      totalAssists: 0,
      totalSteals: 0,
      totalBlocks: 0,
      careerPPG: 0,
      careerRPG: 0,
      careerAPG: 0,
      championships: 0,
      allStarSelections: 0,
      allNBAFirst: 0,
      allNBASecond: 0,
      allDefensive: 0,
      mvpCount: 0,
      fmvpCount: 0,
      amvpCount: 0,
      dpoyCount: 0,
      scoringTitles: 0,
      nbaSeasonsPlayed: 0,
    },
    careerHistory: [],
    achievements: [],
    contract: null,
    hasBirdRights: false,
    currentSeason: 0,
    draftPosition: null,
    teamOffers: [],
    isFreeAgent: false,
    injuryStatus: null,
    injuryRecoveryWeeks: 0,
    peakAge: 28,
    lifestyleModifier: 0,
    trainingFocus: { skills: 25, athleticism: 25, defense: 25, rest: 25 },
    energyFocus: 'balanced',
    honors: [],
    freeAgentSeasons: 0,
    freeAgentRefreshUsed: false,
    mode: 'career',
    seasonPlayoffBoost: 0,
    assets: [],
    tags: [],
    discipline: 70,
    marketability: 50,
    stamina: 100,
    potential: 90,
    peakOvr: 0,
    background: 'street',
    // 美国路线：初始化招募状态（对齐 playerFactory.ts:165 的 isUsaHs 判定）。
    // 缺失时 updateHsRating / updateReceivedOffers 会因 usRecruit 守卫直接 return，
    // starRating 与 receivedOffers 恒空 → 招募 4 个 + 封星/顶级邀请赛 5 个事件在测试床永不触发。
    usRecruit: region === 'usa' ? createUsRecruit() : undefined,
    seasonFeedback: [],
  };
}

/** 返回默认游戏配置（深拷贝，避免测试床污染全局常量）。 */
export function getDefaultConfig(): GameConfig {
  return { ...GAME_CONFIG };
}
