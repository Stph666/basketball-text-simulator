// ========== 职业过渡公式（DECOUPLING 批2） ==========
// 原 gameStore.handleDraft 内联新秀工资公式与按顺位加名气，下沉为纯函数供模拟器可测。
import type { Player } from '../types';
import { clamp, randomNormal } from './random';

/** 新秀合同年薪（顺位越靠前越高，含随机噪声），返回税前年薪 */
export function calculateRookieSalary(position: number): number {
  const maxSalary = 12_000_000;
  const minSalary = 1_100_000;
  const salary = Math.round(
    maxSalary - (position - 1) / 59 * (maxSalary - minSalary) + randomNormal(0, 300_000),
  );
  return clamp(salary, minSalary, maxSalary);
}

/** 按选秀顺位加名气（高顺位光环） */
export function applyDraftFameBonus(player: Player, position: number): void {
  if (position <= 5) {
    player.metaAttributes.fame = clamp(player.metaAttributes.fame + 25, 0, 100);
  } else if (position <= 14) {
    player.metaAttributes.fame = clamp(player.metaAttributes.fame + 15, 0, 100);
  } else if (position <= 30) {
    player.metaAttributes.fame = clamp(player.metaAttributes.fame + 8, 0, 100);
  }
}
