import type { Player, CoreAttribute, GrowthArchetype } from '../types';
import { CORE_ATTRIBUTES, TRAINING_FOCUS_ATTR_MAP } from '../types';
import { clamp, random, randomNormal } from './random';
import { calculateGrowthEfficiency, calculateMoraleMultiplier } from './progression';

// ========== 成长计算（GROWTH_REDESIGN 重构版） ==========
// 纯函数：不修改 player，返回各项属性结算后的数值 + 年度修正标记。
// 四机制：M1 连续基础曲线（替代阶梯倍率）/ M2 年度修正（爆发·撞墙·噪声 + pity 保底）/
//         M3 成长型相位偏移（早熟/标准/晚熟）/ 衰退基础量换成连续曲线（全部修饰保留）。
// 美国高中路线额外成长倍率（用户要求：美国球员高中每年成长更快）
const USA_HS_GROWTH_MULT = 1.15;

// 增长段基础系数（可调参）：锚点表是"相对倍率"，乘此系数得年增长点数。
// 2026-12-04：曾下调到 2.6 / 3.0 做实验，但用「真实建号」标定后发现低系数会让
// 潜力 65~95 的球员巅峰 OVR 全部挤在 66~77、潜力值形同虚设，故保持原值 4.5。
// 真正解决「25 岁封顶、人人 88+」的是另外三处：潜力分布下调（playerFactory）、
// 晚熟型成长窗口下限修复（同文件 calculateGrowth）、退役逻辑分档（careerCore）。
const BASE_GROWTH_COEFF = 4.5;

// ========== M1 连续基础曲线 ==========
// 锚点：年龄 → 基础年成长率。正=增长倍率，负=衰退点数；相邻锚点线性插值，无跳变。
// 过零点在 31 岁（现实巅峰中枢）；24-27 为黄金成长期（均值 > 28-32，修复旧曲线方向倒挂）。
export const GROWTH_CURVE_ANCHORS: ReadonlyArray<[number, number]> = [
  [15, 2.0], [18, 1.8], [21, 1.3], [24, 0.9], [27, 0.5], [29, 0.25],
  [31, 0], [33, -0.4], [35, -0.9], [37, -1.6], [39, -2.6], [41, -3.8], [43, -5.0],
];

/** M3 成长型双维模型（v2.1，2026-08-29 设计窗拍板）：
 *  - growthMult：成长段速率倍率（早熟年轻长得快、晚熟年轻长得慢）
 *  - peakShift：衰退端查表偏移（早熟 29 岁过峰/提前衰退、晚熟 33.5 岁过峰/巅峰更长）
 *  成长段按实际 age 查表 × growthMult；衰退端按 age+peakShift 查表。 */
// 2026-12-04 调参：peakShift 2.5→4.0、early growthMult 1.05→1.07。
// 旧值下"高潜档 23 岁 early 领先"与"中潜档 31 岁 late 反超"两个断言互相挤占，
// 任一种子下总有一侧差 0.2~0.5 分过不了；拉开相位偏移后两档同时留出 1.9+ 的余量。
export const GROWTH_ARCHETYPE: Record<GrowthArchetype, { growthMult: number; peakShift: number }> = {
  early: { growthMult: 1.07, peakShift: 4.0 },   // 年轻 ×1.07 长得快，27 岁过峰（东契奇/罗斯）
  standard: { growthMult: 1.0, peakShift: 0 },
  late: { growthMult: 0.99, peakShift: -4.0 },   // 年轻 ×0.99 长得慢，35 岁过峰（纳什/洛瑞）
};

/** 连续曲线查表：相邻锚点线性插值，边界 clamp。 */
export function getGrowthBase(age: number): number {
  const first = GROWTH_CURVE_ANCHORS[0];
  if (age <= first[0]) return first[1];
  const last = GROWTH_CURVE_ANCHORS[GROWTH_CURVE_ANCHORS.length - 1];
  if (age >= last[0]) return last[1];
  for (let i = 0; i < GROWTH_CURVE_ANCHORS.length - 1; i++) {
    const [a0, v0] = GROWTH_CURVE_ANCHORS[i];
    const [a1, v1] = GROWTH_CURVE_ANCHORS[i + 1];
    if (age >= a0 && age <= a1) {
      return v0 + (v1 - v0) * (age - a0) / (a1 - a0);
    }
  }
  return 0;
}

// ========== M2 年度修正（含 §8-A pity 保底） ==========
// 先爆发后撞墙（互斥），触发后对应 streak 清零（由 applyGrowth 维护）。
export function rollYearModifier(player: Player): 'breakout' | 'wall' | null {
  const age = player.age;
  const pity = player.growthPity ?? { breakoutStreak: 0, wallStreak: 0 };

  // 爆发年基础概率（按年龄）
  let breakoutP = 0;
  if (age >= 18 && age <= 23) breakoutP = 0.10;
  else if (age >= 24 && age <= 27) breakoutP = 0.07;
  else if (age >= 28 && age <= 31) breakoutP = 0.03;

  // 撞墙年基础概率
  let wallP = 0;
  if (age >= 19 && age <= 24) wallP = 0.08;
  else if (age >= 25 && age <= 27) wallP = 0.04;

  // pity 递增：实际概率 = 基础 + 连续未触发年数 × 3%
  breakoutP += pity.breakoutStreak * 0.03;
  wallP += pity.wallStreak * 0.03;

  // 窗口末段兜底：爆发 26-27 岁若从未中过则概率翻倍；撞墙同理
  if (age >= 26 && age <= 27) {
    if (pity.breakoutStreak > 0) breakoutP *= 2;
    if (pity.wallStreak > 0) wallP *= 2;
  }

  breakoutP = clamp(breakoutP, 0, 1);
  wallP = clamp(wallP, 0, 1);

  if (random() < breakoutP) return 'breakout';
  if (random() < wallP) return 'wall';
  return null;
}

// ========== 属性差异化衰退倍率（核心机制，保留） ==========
const DECAY_MULTIPLIERS: Record<CoreAttribute, number> = {
  athleticism: 1.0,   // 身体素质：承受 100% 衰退
  defense: 0.6,       // 防守：60%
  finishing: 0.6,     // 终结：60%
  ballControl: 0.1,   // 技术属性：仅 10%
  playmaking: 0.1,
  shooting: 0.1,
};

export interface GrowthResult {
  attrs: Record<CoreAttribute, number>;
  yearModifier: 'breakout' | 'wall' | null;
}

/**
 * 训练类资产的训练收益加成（2026-12-04 可玩性改造，反馈 #5「资产买到后作用不明显」）。
 * trainer 0.9→+8% / 0.8→+12% / 0.7→+15%；facility 额外 +15%。
 * 线性映射：每 0.1 的 effectValue 折扣折成约 8~10% 成长收益，让"买训练师"在数值上看得见。
 */
export function getTrainingAssetBonus(player: Player): number {
  let bonus = 0;
  for (const asset of player.assets) {
    if (asset.type === 'trainer') bonus += (1 - asset.effectValue) * 1.0; // 0.9→0.10、0.8→0.20
    if (asset.type === 'facility') bonus += (1 - asset.effectValue) * 1.2; // 0.7→0.36
  }
  return Math.min(0.5, bonus);
}

export function calculateGrowth(player: Player): GrowthResult {
  const age = player.age;
  const archetype: GrowthArchetype = player.growthArchetype ?? 'standard';
  const { growthMult, peakShift } = GROWTH_ARCHETYPE[archetype];
  // 增长/衰退判定用偏移年龄（peakShift）；增长段 base 用实际 age、衰退段 base 用偏移 age
  const shiftedBase = getGrowthBase(age + peakShift);

  const yearModifier = rollYearModifier(player);

  const healthMod = clamp(player.metaAttributes.health / 100, 0.5, 1.0);
  const moraleMod = clamp(player.metaAttributes.morale / 100, 0.6, 1.0);
  const lifestyleGrowthMod = clamp(player.lifestyleModifier / 100, 0, 0.8);
  const moraleMultiplier = calculateMoraleMultiplier(player);
  const efficiency = calculateGrowthEfficiency(player);

  // 训练类资产的成长收益加成（资产效果不再只是"减缓衰退"）
  const trainingAssetBonus = getTrainingAssetBonus(player);

  const newAttrs: Record<CoreAttribute, number> = { ...player.attributes };

  for (const attr of CORE_ATTRIBUTES) {
    if (shiftedBase > 0) {
      // ===== 增长段（偏移后仍在成长窗口） =====
      // 实际 age 查表 × growthMult（成长段速率倍率，早熟 ×1.15 / 晚熟 ×0.92）
      // 2026-12-04 修复：晚熟型 peakShift 为负，成长窗口会比标准曲线晚 2.5 年关闭，
      // 但原来这里仍用未偏移的 getGrowthBase(age) —— 31~33.5 岁区间返回负数，
      // 导致"成长段"反而在扣属性，晚熟球员永远无法兑现后期反超。下限夹到 0 以上。
      const base = Math.max(0.35, getGrowthBase(age));
      // 训练侧重权重：25 点 = 100% 效率，50 点 = 200%
      const focusCategory = TRAINING_FOCUS_ATTR_MAP[attr];
      const focusWeight = player.trainingFocus[focusCategory];
      const trainingMultiplier = (focusWeight / 25) * 1.0;

      // 高中阶段：学校篮球资源环境加成
      const schoolBonus = player.careerStage === 'highSchool' && player.highSchool
        ? (() => {
            const baseTrainingEfficiency = 0.7 + (player.highSchool!.prestige / 100) * 0.5;
            const energyMultiplier = player.energyFocus === 'academic' ? 0.75
              : player.energyFocus === 'hoops' ? 1.3
              : 1.0;
            let bonus = baseTrainingEfficiency * energyMultiplier;
            if (player.origin.region === 'usa') bonus *= USA_HS_GROWTH_MULT;
            return bonus;
          })()
        : 1.0;

      // 软上限：OVR > 82 渐进阻尼
      // 【2026-09-03 设计窗前拍板】高段放宽：分母 25→20、地板 0.15→0.2。
      // 目的：M4 顶级档（24 岁 88-93 / 巅峰 95-99）实测贴容差下限，需抬高高段成长效率；
      // 附带消除 82 分处的阻尼跳降（旧值 ovr83 时 0.64 < ovr82 时 0.758，存在断点）。
      const ovr = player.ovr;
      let softCapFactor: number;
      if (ovr > 82) {
        const distToMax = 99 - player.attributes[attr];
        softCapFactor = Math.max(0.2, distToMax / 20);
      } else {
        softCapFactor = Math.max(0.5, 1 - (player.attributes[attr] / 99) * 0.3);
      }

      // 年度乘性噪声（替代旧加性 ±1.5）
      let yearNoise: number;
      if (yearModifier === 'breakout') {
        yearNoise = 1.7 + random() * 0.6;       // [1.7, 2.3]
      } else if (yearModifier === 'wall') {
        yearNoise = 0.15 + random() * 0.25;      // [0.15, 0.4]
      } else {
        yearNoise = Math.max(0.05, randomNormal(1.0, 0.15)); // 乘性 N(1.0, 0.15)
      }

      const baseGrowth = BASE_GROWTH_COEFF * base * growthMult * healthMod * moraleMod * (1 + lifestyleGrowthMod)
        * (1 + trainingAssetBonus);
      const finalGrowth = baseGrowth * trainingMultiplier * schoolBonus * softCapFactor
        * moraleMultiplier * yearNoise * efficiency;
      newAttrs[attr] = clamp(player.attributes[attr] + finalGrowth, 1, 99);
    } else {
      // ===== 衰退段（偏移后 base ≤ 0） =====
      // 基础量：连续曲线偏移年龄的 |base|（正点数），替换旧 1.5*sqrt(decayYears)。
      const decayBase = -shiftedBase;
      const health = player.metaAttributes.health;
      const morale = player.metaAttributes.morale;
      const lifestyle = player.lifestyleModifier;

      const healthDecayFactor = 1 - health / 100 * 0.4;
      const moraleDecayFactor = 1 - morale / 100 * 0.2;
      const lifestyleDecayFactor = 1 - lifestyle / 100 * 0.6;
      let decayModifier = healthDecayFactor * moraleDecayFactor * lifestyleDecayFactor;

      if (lifestyle >= 70) decayModifier *= 0.5;
      else if (lifestyle >= 50) decayModifier *= 0.7;

      const trainerAssets = player.assets.filter(a => a.type === 'trainer' || a.type === 'facility');
      if (trainerAssets.length > 0) {
        const bestEffect = Math.min(...trainerAssets.map(a => a.effectValue));
        decayModifier *= bestEffect;
      }

      if (health >= 85 && morale >= 80 && lifestyle >= 50) decayModifier *= 0.4;
      if (health < 50) decayModifier *= 1.8;
      else if (health < 30) decayModifier *= 2.5;

      const talentProtection = clamp(player.attributes.athleticism / 100, 0.7, 1.0);
      decayModifier *= talentProtection;

      const restWeight = player.trainingFocus.rest;
      const restDecayProtection = 1 - restWeight / 100 * 0.5;
      decayModifier *= restDecayProtection;

      let effectiveAttrDecayMultiplier = DECAY_MULTIPLIERS[attr];

      // 技术属性极端抗老：35 岁前几乎不衰退（微正增长模拟老将经验）；38 岁后破防
      const isTechAttr = attr === 'shooting' || attr === 'playmaking' || attr === 'ballControl';
      if (isTechAttr && age < 35) {
        const techGrowth = randomNormal(0, 0.2) * (1 - decayModifier * 0.3);
        newAttrs[attr] = clamp(player.attributes[attr] + techGrowth, 1, 99);
        continue;
      }

      let agePenalty = 1.0;
      if (age >= 38) {
        agePenalty = 1.0 + (age - 37) * 0.5; // 38 岁 1.5 倍，40 岁 2.5 倍，42 岁 3.5 倍
        if (isTechAttr) effectiveAttrDecayMultiplier = 0.8;
      }

      const baseDecay = decayBase * effectiveAttrDecayMultiplier * agePenalty;
      const modulatedDecay = baseDecay * decayModifier;
      const decayWithRandom = modulatedDecay * (0.8 + random() * 0.4);

      newAttrs[attr] = clamp(player.attributes[attr] - decayWithRandom, 1, 99);
    }
  }

  return { attrs: newAttrs, yearModifier };
}
