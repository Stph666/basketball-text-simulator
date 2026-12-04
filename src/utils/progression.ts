import { random } from './random';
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
  if (player.discipline >= 80) {
    return 0.35 + random() * 0.05; // 35%-40%
  }

  return 0.10 + random() * 0.05; // 10%-15%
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
  const morale = player.metaAttributes.morale;
  player.metaAttributes.morale = Math.floor(morale + (50 - morale) * 0.15);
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
  const overshoot = calcOVR(player.attributes) - player.potential;
  if (overshoot < 0) return 1.0;
  for (const tier of EVENT_ATTR_DECAY_TIERS) {
    if (overshoot < tier.maxOvershoot) return tier.factor;
  }
  return 0.3; // 类型兜底，不可达
}