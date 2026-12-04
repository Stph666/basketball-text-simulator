// ========== 球员工厂（DECOUPLING 批2） ==========
// 原 gameStore.createPlayer 内联 225 行数值生成，且 CharacterCreation.previewAttrs/previewPotential
// 与实战公式平行漂移（预览缺美高 +5、潜力 clamp 写法不一）。全部下沉为纯函数：
//   - computeInitialAttributes：属性（含美高加成/家庭/高中/青训/身体建模），withRandom 控制随机扰动 → 预览用 false、实战用 true
//   - computePeakAge / computePotential：巅峰年龄、潜力
//   - createInitialPlayer：完整创建（纯函数 + 随机），store 只调它 + set
import type {
  Player, CoreAttribute, MetaAttribute, GrowthArchetype,
  Origin, Position, Family, HighSchool, YouthClub,
} from '../types';
import { CORE_ATTRIBUTES } from '../types';
import { GAME_CONFIG, getBodyBuild, calcOVR } from '../config/game-data';
import { clamp, createRandom, generateId, random, randomNormal } from './random';
import { createUsRecruit } from './usRecruit';

export interface CreatePlayerInput {
  name: string;
  jerseyNumber: number;
  handedness: 'left' | 'right';
  origin: Origin;
  position: Position;
  family: Family;
  highSchool: HighSchool | null;
  youthClub: YouthClub | null;
  height: number;
  weight: number;
  wingspan: number;
  developmentRoute: 'campus' | 'youthTraining';
  background: 'street' | 'academy';
  /** 建模页预 roll 的潜力 + 成长型（POTENTIAL_SOFT_CAP Q1）；传入则跳过内部 roll，预览=实际 */
  preset?: { potential: number; growthArchetype: GrowthArchetype };
  /** 本段生涯随机种子（2026-12-04 种子闭环）；由 store 播种后回填，仅用于存档与展示 */
  seed?: string;
}

/** 美国高中路线初始属性额外加成（美国球员起点更高） */
export const USA_HS_INITIAL_BONUS = 5;

/** 初始属性：确定性 base + 各加成，withRandom=false 时不含随机扰动（预览用） */
export function computeInitialAttributes(
  input: Pick<CreatePlayerInput, 'origin' | 'position' | 'family' | 'highSchool' | 'youthClub'>,
  bodyBuild: ReturnType<typeof getBodyBuild>,
  withRandom: boolean,
): Record<CoreAttribute, number> {
  const { origin, position, family, highSchool, youthClub } = input;
  const isUsaHs = origin.region === 'usa' && !!highSchool;
  const baseAttr = 22 + origin.abilityBonus + (isUsaHs ? USA_HS_INITIAL_BONUS : 0);

  const attributes = {} as Record<CoreAttribute, number>;
  for (const attr of CORE_ATTRIBUTES) {
    const posOffset = position.offsets[attr] || 0;
    const randomVar = withRandom ? randomNormal(0, 3) : 0;
    attributes[attr] = clamp(baseAttr + posOffset + randomVar, 18, 45);
  }
  // 家庭 / 高中 / 青训俱乐部 / 身体建模 四层加成
  for (const [attr, bonus] of Object.entries(family.bonuses)) {
    if (bonus && attributes[attr as CoreAttribute] !== undefined) {
      attributes[attr as CoreAttribute] = clamp(attributes[attr as CoreAttribute] + bonus, 18, 45);
    }
  }
  if (highSchool) {
    for (const [attr, bonus] of Object.entries(highSchool.bonuses)) {
      if (bonus && attributes[attr as CoreAttribute] !== undefined) {
        attributes[attr as CoreAttribute] = clamp(attributes[attr as CoreAttribute] + bonus, 18, 45);
      }
    }
  }
  if (youthClub) {
    for (const [attr, bonus] of Object.entries(youthClub.bonuses)) {
      if (bonus && attributes[attr as CoreAttribute] !== undefined) {
        attributes[attr as CoreAttribute] = clamp(attributes[attr as CoreAttribute] + bonus, 18, 45);
      }
    }
  }
  for (const [attr, bonus] of Object.entries(bodyBuild.effects)) {
    if (bonus && attributes[attr as CoreAttribute] !== undefined) {
      attributes[attr as CoreAttribute] = clamp(attributes[attr as CoreAttribute] + bonus, 18, 45);
    }
  }
  return attributes;
}

/** 巅峰年龄（基于运动能力初始值） */
export function computePeakAge(athleticism: number): number {
  if (athleticism >= 70) return 28 + Math.floor(random() * 5); // 28-32
  if (athleticism >= 50) return 26 + Math.floor(random() * 4); // 26-29
  return 24 + Math.floor(random() * 3); // 24-26
}

/** 潜力（篮球启蒙背景影响：street 冲上限、academy 求稳） */
export function computePotential(background: 'street' | 'academy', basePotential: number): number {
  return background === 'street'
    ? clamp(basePotential + 7, 60, 99)
    : clamp(basePotential - 3, 60, 99);
}

/** 潜力 + 成长型 roll（POTENTIAL_SOFT_CAP Q1）：封装创建时的随机项，供建模页「预览=实际」预 roll 复用。
 *  公式形态与 createInitialPlayer 原内联逻辑逐字一致，不动。 */
export function rollPotentialAndArchetype(
  background: 'street' | 'academy',
  rng: () => number = random,
): { potential: number; growthArchetype: GrowthArchetype } {
  // 2026-12-04 潜力分布下调：旧 base = 75~85（street +7 → 82~92），导致人人 88+ OVR、生涯同质化。
  // 新 base = 62~82（左偏三角分布：普通球员多、天才少），street +7 上限、academy -3 求稳。
  // 目标是「可选天才但多数是普通球员」，而不是开局就注定名人堂。
  const roll = rng();
  const basePotential = Math.floor(62 + Math.pow(roll, 1.6) * 20); // 62~81，偏向低段
  let potential = background === 'street'
    ? clamp(basePotential + 7, 60, 99)
    : clamp(basePotential - 3, 60, 99);
  // 成长型隐藏 roll（M3）：早熟 20% / 标准 60% / 晚熟 20%。潜力微调 early -2 / late +1。
  const growthRoll = rng();
  const growthArchetype: GrowthArchetype = growthRoll < 0.2 ? 'early' : growthRoll < 0.8 ? 'standard' : 'late';
  if (growthArchetype === 'early') {
    potential = clamp(potential - 2, 60, 99);
  } else if (growthArchetype === 'late') {
    potential = clamp(potential + 1, 60, 99);
  }
  return { potential, growthArchetype };
}

/**
 * 由种子确定性地算出「潜力 + 成长型」（2026-12-04 种子闭环收尾）。
 * 用独立的 PRNG 分支（`${seed}#potential`）而不是全局随机流，好处：
 *   1) 建模页预览潜力时不会消耗主随机流，全球随机序列不受影响；
 *   2) 同一种子必定得到同一潜力，预览=实际。
 */
export function rollPotentialFromSeed(
  seed: string,
  background: 'street' | 'academy',
): { potential: number; growthArchetype: GrowthArchetype } {
  return rollPotentialAndArchetype(background, createRandom(`${seed}#potential`));
}

/** 完整创建初始球员（纯函数，含随机项；store 只调它 + set） */
export function createInitialPlayer(input: CreatePlayerInput): Player {
  const {
    origin, position, family, highSchool, youthClub,
    name, jerseyNumber, handedness, height, weight, wingspan,
    developmentRoute, background,
  } = input;
  const isUsaHs = origin.region === 'usa' && !!highSchool;

  const bodyBuild = getBodyBuild(height, weight, wingspan, position.id);
  const attributes = computeInitialAttributes({ origin, position, family, highSchool, youthClub }, bodyBuild, true);
  const ovr = calcOVR(attributes);

  const metaAttributes: Record<MetaAttribute, number> = {
    fame: 10 + (family.metaBonuses.fame || 0),
    health: 90 + (family.metaBonuses.health || 0),
    morale: 65 + (family.metaBonuses.morale || 0),
    purity: 75 + (family.metaBonuses.purity || 0),
  };

  const wealth = 50000 + origin.wealthBonus * 10000 + family.wealthBonus * 10000;

  // 初始文化分：美高路线彻底隔离文化分机制（置 0）；国内绑定高中 baseAcademic
  const culturalScore = isUsaHs
    ? 0
    : clamp(highSchool?.baseAcademic ?? 500, 15, 700);

  const peakAge = computePeakAge(attributes.athleticism);

  // 潜力 + 成长型：preset 优先（建模页预 roll 传入，预览=实际），否则现场 roll
  const { potential, growthArchetype } = input.preset
    ? { potential: input.preset.potential, growthArchetype: input.preset.growthArchetype }
    : rollPotentialAndArchetype(background);

  // 纪律 + 士气：篮球启蒙背景的完整副作用（潜力 roll 之外的独立副作用，保留）
  let discipline = 50;
  let morale = metaAttributes.morale;
  if (background === 'street') {
    discipline = clamp(discipline - 10, 0, 100);
    attributes.athleticism = clamp(attributes.athleticism + 5, 1, 99);
  } else {
    discipline = clamp(discipline + 15, 0, 100);
    morale = clamp(morale + 10, 0, 100);
  }
  metaAttributes.morale = morale;

  const player: Player = {
    id: generateId(),
    name,
    jerseyNumber,
    handedness,
    position: position.id,
    origin,
    family,
    highSchool,
    college: null,
    age: GAME_CONFIG.startAge,
    careerStage: 'highSchool',
    developmentRoute,
    culturalScore,
    cbaTeam: null,
    youthClub: youthClub || null,
    collegeOffers: [],
    usRecruit: isUsaHs ? createUsRecruit() : undefined,
    titles: [],
    declaredForDraft: false,
    attributes,
    metaAttributes,
    height,
    weight,
    wingspan,
    bodyBuild,
    ovr,
    teamName: highSchool ? highSchool.name : (youthClub ? youthClub.name : '无'),
    collegeName: '',
    wealth,
    marketValue: 100000,
    careerStats: {
      totalGames: 0, totalPoints: 0, totalRebounds: 0, totalAssists: 0,
      totalSteals: 0, totalBlocks: 0, careerPPG: 0, careerRPG: 0, careerAPG: 0,
      championships: 0, allStarSelections: 0, allNBAFirst: 0, allNBASecond: 0,
      allDefensive: 0, mvpCount: 0, fmvpCount: 0, amvpCount: 0, dpoyCount: 0,
      scoringTitles: 0, nbaSeasonsPlayed: 0,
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
    peakAge,
    lifestyleModifier: 0,
    trainingFocus: { skills: 25, athleticism: 25, defense: 25, rest: 25 },
    energyFocus: 'balanced',
    honors: [],
    freeAgentSeasons: 0,
    freeAgentRefreshUsed: false,
    seasonPlayoffBoost: 0,
    mode: 'career',
    assets: [],
    retirementFund: 0,
    tags: [],
    discipline,
    marketability: 50,
    stamina: 100,
    potential,
    growthArchetype,
    peakOvr: 0,
    background,
    seasonFeedback: [],
  };

  return player;
}
