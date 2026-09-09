// ========== 训练侧重工具（DECOUPLING 批1） ==========
// 原「训练侧重总和=100」校验在 gameStore.updateTrainingFocus 与 CareerHub.TrainingFocusModal
// 各写一份 reduce，收敛为共享纯函数。
import type { TrainingFocusCategory } from '../types';

/** 训练侧重四项总和 */
export function sumTrainingFocus(focus: Record<TrainingFocusCategory, number>): number {
  return Object.values(focus).reduce((a, b) => a + b, 0);
}

/** 训练侧重是否满足总和=100（可保存） */
export function isTrainingFocusValid(focus: Record<TrainingFocusCategory, number>): boolean {
  return sumTrainingFocus(focus) === 100;
}
