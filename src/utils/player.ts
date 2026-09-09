// ============================================================
// 球员工具函数
// ============================================================

/**
 * 将天赋潜力数值转换为评级（降噪显示）
 * 90-99 → S, 82-89 → A, 74-81 → B, 66-73 → C, 60-65 → D
 */
export function getPotentialGrade(potential: number): string {
  if (potential >= 90) return 'S';
  if (potential >= 82) return 'A';
  if (potential >= 74) return 'B';
  if (potential >= 66) return 'C';
  return 'D';
}