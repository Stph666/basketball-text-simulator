// ========== 展示工具：金额格式化 ==========
// DECOUPLING 批1：formatWealth 原在 gameStore / CareerHub 各写一份（且货币符号不一致），
// 统一收敛到这里：¥ 前缀 + 万/亿 单位（符合项目中文语境与 regional 惯例）。
export function formatWealth(wealth: number): string {
  if (wealth >= 100_000_000) return `¥${(wealth / 100_000_000).toFixed(2)}亿`;
  if (wealth >= 10_000) return `¥${(wealth / 10_000).toFixed(0)}万`;
  return `¥${wealth}`;
}
