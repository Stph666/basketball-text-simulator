import type { CareerStage } from '../types';

/**
 * 事件成功率换算（2026-12-04 重写）
 *
 * 历史问题：旧版给所有选项统一 +0.10 的"隐藏乐观偏置"，并把结果夹到
 * [0.30, 0.99]。这带来两个后果：
 *   1. UI 显示 60%，实际判定 70% —— 显示与判定说谎（旧文件自己都写着
 *      "UI 显示值必须 = 实际判定值"，实现却违背了这条约束）；
 *   2. 下限 30% / 上限 99% 把高风险与低风险选项压缩到同一区间，
 *      玩家选择不同选项几乎不承担不同风险，"决策"失去重量。
 *
 * 现方案：显示即真值。成功率只做 [0,1] 归一化，不再注入任何偏置。
 * 如果想降低挫败感，请通过事件数据里的 probability 本身来调，而不是在
 * 判定层偷偷加码 —— 数据可见、可回归、可被玩家信任。
 */

/** 把 dynamicProb / probability 原始值转换为玩家实际成功率（显示值即真值） */
export function getEffectiveSuccessProb(rawProb: number, _careerStage: CareerStage): number {
  // 防护：非有限数（如漏写 return 的 undefined/NaN）回退到必成，避免随机永远失败
  if (typeof rawProb !== 'number' || !Number.isFinite(rawProb)) return 1;

  // 事件数据里存在 0~100 的百分比写法，这里统一到 0~1
  const normalized = rawProb > 1 ? rawProb / 100 : rawProb;
  return Math.max(0, Math.min(1, normalized));
}
