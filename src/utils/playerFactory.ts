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
  /**
   * 建号模式（2026-12-04 经典模式）：
   * · 'custom'（默认）= 自建：用身高/臂展/体重/出身算出属性与潜力；
   * · 'classic'       = 抽卡：属性与潜力来自抽到的球员卡，其余（出身/家庭/路线）仍走同一套规则。
   */
  buildMode?: 'custom' | 'classic';
  /** 经典模式抽到的六维（buildMode==='classic' 时必须传） */
  classicAttributes?: Record<CoreAttribute, number>;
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
  // 2026-12-04 出身接线（反馈 #1/#2「出身选择之后差异几乎感知不到」）：
  // 旧版 abilityBonus 直接加 1-5 分，随后每一层加成都被 clamp(18,45) 反复截断，
  // 实测 8 个出身开局 OVR 只差 1-2 点，玩家完全感觉不到自己选了什么。
  // 现在三处同时放大，把"出身"变成真正的开局分水岭：
  //   1) abilityBonus × 3.0（1→3、5→15），六维基础差异拉开；
  //   2) 家庭/高中/青训/建模四层加成 × 1.5，避免小加成被随机噪声吃掉；
  //   3) 属性上限从 45 提到 60，让高天赋出身不会被 clamp 削平。
  const ORIGIN_ATTR_SCALE = 3.0;
  const LAYER_BONUS_SCALE = 1.5;
  const INITIAL_ATTR_CAP = 60;
  const baseAttr = 20 + origin.abilityBonus * ORIGIN_ATTR_SCALE + (isUsaHs ? USA_HS_INITIAL_BONUS : 0);

  const attributes = {} as Record<CoreAttribute, number>;
  for (const attr of CORE_ATTRIBUTES) {
    const posOffset = position.offsets[attr] || 0;
    const randomVar = withRandom ? randomNormal(0, 3) : 0;
    attributes[attr] = clamp(baseAttr + posOffset + randomVar, 18, INITIAL_ATTR_CAP);
  }
  // 家庭 / 高中 / 青训俱乐部 / 身体建模 四层加成
  // 四层加成统一 × LAYER_BONUS_SCALE（1.5）：原来 family 的 +2、高中的 +1 在一堆随机浮点里
  // 几乎不可见，现在放大成至少 3 分，配合上限 60 能真实体现在 OVR 上。
  const applyLayer = (bonuses: Record<string, number> | undefined) => {
    if (!bonuses) return;
    for (const [attr, bonus] of Object.entries(bonuses)) {
      if (bonus && attributes[attr as CoreAttribute] !== undefined) {
        attributes[attr as CoreAttribute] = clamp(
          attributes[attr as CoreAttribute] + bonus * LAYER_BONUS_SCALE,
          18, INITIAL_ATTR_CAP,
        );
      }
    }
  };
  applyLayer(family.bonuses as Record<string, number>);
  applyLayer(highSchool?.bonuses as Record<string, number> | undefined);
  applyLayer(youthClub?.bonuses as Record<string, number> | undefined);
  applyLayer(bodyBuild.effects as Record<string, number>);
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

/**
 * 由「建模天赋 + 出身 + 篮球启蒙」确定潜力上限（2026-12-04 可玩性改造，反馈 #6/#7/#8）。
 *
 * 改造前：潜力来自 `Math.floor(62 + random^1.6 * 20)` —— 纯随机、与身高臂展体重毫无关系，
 * 于是「天赋异禀 S 级」的身形和「D 级」身形潜力一模一样，随机重摇还可能把 70 多摇成 50 多。
 *
 * 现在：潜力是完全确定的，玩家在建模页看到的数字就是入行后的上限：
 *   基础 68 + 建模潜力(S +10 ~ D -8) + 出身能力(1~5 点 ×1.5) + 启蒙(street +7 / academy -3)
 * 范围约 60~93，S 级身形 + 顶级出身 + street 才可能摸到 90+。
 */
export function computePotentialFromBuild(
  background: 'street' | 'academy',
  bodyBuild: ReturnType<typeof getBodyBuild>,
  origin: Origin,
): number {
  const base = 68 + bodyBuild.potentialBonus + origin.abilityBonus * 1.5;
  return background === 'street'
    ? clamp(Math.round(base + 7), 60, 99)
    : clamp(Math.round(base - 3), 60, 99);
}

/** 滚动成长型：早熟 20% / 标准 60% / 晚熟 20%（只影响成长曲线形状，不再偷偷改潜力） */
export function rollGrowthArchetype(rng: () => number = random): GrowthArchetype {
  const roll = rng();
  return roll < 0.2 ? 'early' : roll < 0.8 ? 'standard' : 'late';
}

/** 潜力 + 成长型（2026-12-04）：潜力确定，成长型随机。供建模页「预览=实际」预 roll 复用。 */
export function rollPotentialAndArchetype(
  background: 'street' | 'academy',
  bodyBuild: ReturnType<typeof getBodyBuild>,
  origin: Origin,
  rng: () => number = random,
): { potential: number; growthArchetype: GrowthArchetype } {
  return {
    potential: computePotentialFromBuild(background, bodyBuild, origin),
    growthArchetype: rollGrowthArchetype(rng),
  };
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
  bodyBuild: ReturnType<typeof getBodyBuild>,
  origin: Origin,
): { potential: number; growthArchetype: GrowthArchetype } {
  return rollPotentialAndArchetype(background, bodyBuild, origin, createRandom(`${seed}#potential`));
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
  // 经典模式：属性完全来自抽卡结果（抽到什么就是什么），不叠出身/家庭加成，
  // 否则"抽卡"会被家底抹平，两种模式就没有区别了。出身仍影响财富、名气、文化分。
  const attributes = input.buildMode === 'classic' && input.classicAttributes
    ? { ...input.classicAttributes }
    : computeInitialAttributes({ origin, position, family, highSchool, youthClub }, bodyBuild, true);
  const ovr = calcOVR(attributes, position.id);

  const metaAttributes: Record<MetaAttribute, number> = {
    // 2026-12-04 出身接线：connectionBonus（人脉）此前是死属性——只在创建页显示，零处参与计算。
    // 现在换算成初始名气（1 点人脉 = 2 名气）与初始商业价值，直接决定选秀口碑与早期报价。
    fame: 10 + (family.metaBonuses.fame || 0) + origin.connectionBonus * 2,
    health: 90 + (family.metaBonuses.health || 0),
    morale: 65 + (family.metaBonuses.morale || 0),
    purity: 75 + (family.metaBonuses.purity || 0),
  };

  // 2026-12-04 出身接线：初始财富此前是 5 万上下（CBA 首份合同就百万级），前期毫无存在感。
  // 现在 1 点财富加成 = 2.5 万，殷实家庭（+10）开局 30 万，能立刻买基础训练师或垫付第一年生活开销。
  const wealth = 50000 + origin.wealthBonus * 25000 + family.wealthBonus * 10000;

  // 初始文化分：美高路线彻底隔离文化分机制（置 0）；国内绑定高中 baseAcademic
  const culturalScore = isUsaHs
    ? 0
    : clamp(highSchool?.baseAcademic ?? 500, 15, 700);

  const peakAge = computePeakAge(attributes.athleticism);

  // 潜力 + 成长型（2026-12-04 可玩性改造）：潜力由建模 + 出身 + 启蒙确定，不再随机；
  // preset 仍优先（建模页预 roll 传入，预览=实际）
  const { potential, growthArchetype } = input.preset
    ? { potential: input.preset.potential, growthArchetype: input.preset.growthArchetype }
    : rollPotentialAndArchetype(background, bodyBuild, origin);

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
    careerEarnings: 0,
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
