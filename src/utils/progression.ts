import { clamp, random } from './random';
import type { Player } from '../types';
import { calcOVR } from '../config/game-data';

/**
 * 计算天赋墙（Diminishing Returns）递减效率。
 * 基于 potential - OVR 的差距和 discipline 判定增长效率。
 *
 * - gap > 10：正常增长（100% 效率）
 * - 5 < gap <= 10：线性插值 50%→100%
 * - 0 < gap <= 5：削减至 50%
 * - OVR >= potential（触及天花板）：
 *   - discipline >= 80：极致自律强行突破，35%-40%
 *   - discipline < 80：彻底停滞，10%-15%
 *
 * @returns 0-1 之间的效率乘数
 */
export function calculateGrowthEfficiency(player: Player): number {
  const gap = player.potential - player.ovr;

  if (gap > 10) {
    return 1.0;
  }

  if (gap > 5) {
    // 线性插值：gap=5→0.5, gap=10→1.0
    return 0.5 + ((gap - 5) / 5) * 0.5;
  }

  if (gap > 0) {
    return 0.5;
  }

  // OVR >= potential：触及天赋天花板
  // 2026-12-04 可玩性改造（反馈 #9「潜力被锁死、上限几乎没有提升空间」）：
  // 原来触顶后只剩 10%~15%，等于生涯提前结束；现在保留 45%~50%（高自律）/ 22%~28%，
  // 配合 growPotential() 的每年小幅上限提升，让"练到顶"变成"还能再挤一点"，
  // 而不是"到点就废"。玩家依然需要潜力突破事件才能大幅提高上限。
  if (player.discipline >= 80) {
    return 0.45 + random() * 0.05; // 45%-50%
  }

  return 0.22 + random() * 0.06; // 22%-28%
}

/**
 * 潜力自然成长（2026-12-04 可玩性改造，反馈 #9）。
 *
 * 旧版：潜力在出生时固定，整条生涯只在"潜力突破事件"里变过（而那三个事件几乎不触发），
 * 玩家感觉「70 潜力 = 一辈子 70」，练得再好也没用。
 *
 * 新版：每年结算时可以靠自己把上限往上顶一点，规则刻意做成"越自律越有效、越老越难"：
 *   - 基础概率 = 22% + 自律 × 0.5%（自律 60 → 52%，自律 90 → 67%）
 *   - 年龄惩罚：28 岁后每岁 -6 个百分点，34 岁后基本封口
 *   - 每次 +1，生涯累计上限 +12（`POTENTIAL_TRAINING_CAP`）
 *   - 已经贴着 99 或已经用满累计额度时不再增加
 * 这样"潜力 70 的苦练型球员"最理想能到 82，"潜力 85 + S 级建模"能摸到 95+，
 * 潜力仍有意义，但不再是出生即判决。
 */
export const POTENTIAL_TRAINING_CAP = 12;

export function growPotential(player: Player): number {
  const current = player.potential;
  if (current >= 99) return current;

  const gained = player.potentialGrown ?? 0;
  if (gained >= POTENTIAL_TRAINING_CAP) return current;

  // 年龄越大越难：28 岁后每岁 -6%
  const agePenalty = player.age <= 27 ? 0 : Math.min(0.95, (player.age - 27) * 0.06);
  // 训练重心：skills + athleticism 占比越高越容易涨（rest 多的人不涨）
  const trainWeight = (player.trainingFocus.skills + player.trainingFocus.athleticism) / 100;
  const baseChance = 0.22 + (player.discipline / 100) * 0.5 * (0.6 + trainWeight * 0.6);
  const chance = Math.max(0, baseChance - agePenalty);

  if (random() < chance) {
    player.potentialGrown = gained + 1;
    return Math.min(99, current + 1);
  }
  return current;
}

/**
 * 士气复利成长倍率（Soft Compound Effect）。
 * - morale >= 80：1.2 倍成长增益（高昂士气事半功倍）
 * - morale < 40：0.7 倍成长惩罚（低迷士气事倍功半）
 * - 其余：1.0（无修正）
 *
 * 注意：morale 的正确寻址路径为 player.metaAttributes.morale
 */
export function calculateMoraleMultiplier(player: Player): number {
  const morale = player.metaAttributes.morale;
  if (morale >= 80) return 1.2;
  if (morale < 40) return 0.7;
  return 1.0;
}

/**
 * 士气软衰减（Soft Decay / 均值引力）。
 * 让高士气不会无限通胀，低士气也不会永久深渊，但均保留累积优势。
 * 引力中心 50，强度 0.15：morale = floor(morale + (50 - morale) * 0.15)
 */
export function applyMoraleSoftDecay(player: Player): void {
  // 2026-12-04 可玩性改造（反馈 #13「士气加成不明显」）：
  // 旧版每季把士气硬拉回 50（引力 0.15），单次事件 +2~6 点一个赛季就被抹平，
  // 玩起来完全感觉不到。现在改成：
  //   1) 引力按「当前士气高低」分段——高士气掉得更慢（想维持住），低士气回升更快（不想让人长期躺平）；
  //   2) 引力整体减弱，让事件给的点数至少能撑 2~3 个赛季；
  //   3) 士气 ≥80 时额外有小幅自持（更衣室氛围好），≤30 时额外下坠（恶性循环）。
  const morale = player.metaAttributes.morale;
  const pull = morale > 70 ? 0.06 : morale > 45 ? 0.10 : 0.16;
  let next = morale + (50 - morale) * pull;
  if (morale >= 80) next += 1.2;
  if (morale <= 30) next -= 1.2;
  player.metaAttributes.morale = Math.floor(clamp(next, 0, 100));
}

/**
 * 事件 attr 软上限衰减系数（POTENTIAL_SOFT_CAP，2026-09-05 用户拍板 v2）。
 * - 潜力内（OVR < potential）：全额 1.0。
 * - 超限三段连续衰减：×0.8（<3）/ ×0.5（<5）/ ×0.3（≥5），**无硬封顶**。
 * 用户拍板理由：事件加点带来的 OVR 不多，主增长靠自然成长（已被天赋墙约束），
 * 过强的封顶会误伤事件体感。
 * 三个系数是调参旋钮（只调数值，不改分段结构），登记于 CONSTRAINTS。
 *
 * 注意：与 calculateGrowthEfficiency（天赋墙）**独立**——天赋墙在 gap>0 段有
 * 0.5~1.0 的部分衰减区，直接复用会误伤「潜力内全额」；故不复用不改造。
 * 负值 attr（惩罚/伤病）的豁免由调用方判断，本函数只负责正值衰减。
 */
export const EVENT_ATTR_DECAY_TIERS = [
  { maxOvershoot: 3, factor: 0.8 },
  { maxOvershoot: 5, factor: 0.5 },
  { maxOvershoot: Infinity, factor: 0.3 },
] as const;

export function getEventAttrCapFactor(player: Player): number {
  const overshoot = calcOVR(player.attributes, player.position) - player.potential;
  if (overshoot < 0) return 1.0;
  for (const tier of EVENT_ATTR_DECAY_TIERS) {
    if (overshoot < tier.maxOvershoot) return tier.factor;
  }
  return 0.3; // 类型兜底，不可达
}