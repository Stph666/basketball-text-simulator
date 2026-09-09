import type { CareerStage } from '../types';

/**
 * 事件成功率的"乐观偏置"工具（2026-08-24 用户反馈后引入）
 *
 * 设计目标：娱乐向游戏，全局降低玩家挫败感，但不过分。
 *   - UI 显示 50% → 实际约 60%（10 把 6 把成功，加 ~10% 偏置）
 *   - UI 显示 95% → 实际约 99%（几乎必成，保留 1% 现实警告）
 *   - UI 显示 30% → 实际约 40%（高风险选项保留戏剧张力）
 *
 * 偏置统一为 +0.10（所有阶段一致），避免游戏过于简单导致很快玩腻。
 *
 * 关键约束：UI 显示值必须 = 实际判定值（即玩家看到的概率就是真实成功率）。
 * 任何一处偏离都会造成"明明 95% 还失败"的认知撕裂。
 */

export const OPTIMISM_BIAS_NBA = 0.10;       // NBA 阶段偏置（统一 +0.10）
export const OPTIMISM_BIAS_YOUTH = 0.10;     // 青年阶段偏置（与 NBA 一致，避免过易）
export const EFFECTIVE_SUCCESS_MIN = 0.30;   // 下限：高风险选项保留 30% 失败张力
export const EFFECTIVE_SUCCESS_MAX = 0.99;   // 上限：几乎必成（1% 现实警告）

const NON_NBA_STAGES: CareerStage[] = ['highSchool', 'college', 'youth_2nd'];

/** 把 dynamicProb / probability 原始值转换为玩家实际成功率 */
export function getEffectiveSuccessProb(rawProb: number, careerStage: CareerStage): number {
  // 防护：非有限数（如漏写 return 的 undefined/NaN）回退到必成，避免随机永远失败
  if (typeof rawProb !== 'number' || !Number.isFinite(rawProb)) return 1;

  const prob = Math.max(0, Math.min(1, rawProb));
  const bias = NON_NBA_STAGES.includes(careerStage) ? OPTIMISM_BIAS_YOUTH : OPTIMISM_BIAS_NBA;
  return Math.max(
    EFFECTIVE_SUCCESS_MIN,
    Math.min(EFFECTIVE_SUCCESS_MAX, prob + bias)
  );
}