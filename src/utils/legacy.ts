import type { Player } from '../types';

/**
 * 严格联赛校验的荣誉计数：仅统计 league === 'nba'（兼容大小写）的荣誉
 * 杜绝 CBA / Euroleague 同名荣誉（如 CBA 总冠军、CBA 全明星）混入 NBA GOAT 积分
 */
function countNbaHonors(player: Player, keyword: string): number {
  return player.honors.filter(
    h => h.title.includes(keyword) && (h.league ?? '').toLowerCase() === 'nba'
  ).length;
}

/**
 * 计算球员历史地位积分（Legacy Score）
 * 使用无上限累加积分配方，赋予顶级荣誉极高权重
 * 所有荣誉积分项均基于 honors 数组 + 严格 league 校验推导，与 careerStats 计数器同步递增
 */
export function calculateLegacyScore(player: Player): number {
  const stats = player.careerStats;
  const history = player.careerHistory;

  // 巅峰 OVR
  const peakOvr = history.length > 0
    ? Math.max(...history.map(s => s.ovr))
    : 0;

  // 荣誉计数（严格 league === 'nba' 校验）
  const mvpCount = countNbaHonors(player, '常规赛MVP');
  const championships = countNbaHonors(player, '总冠军');
  const fmvpCount = countNbaHonors(player, '总决赛MVP');
  const amvpCount = countNbaHonors(player, '全明星赛MVP');
  const dpoyCount = countNbaHonors(player, '最佳防守球员');
  const allNBAFirstCount = countNbaHonors(player, '最佳阵容一阵');
  const allNBASecondCount = countNbaHonors(player, '最佳阵容二阵');
  const allDefensiveCount = countNbaHonors(player, '最佳防守阵容');
  const scoringTitleCount = countNbaHonors(player, '得分王');
  // 全明星需要排除"全明星赛 MVP"（用"NBA全明星"精确匹配，不含MVP字样）
  const allStarCount = player.honors.filter(
    h => h.title.includes('NBA全明星') && !h.title.includes('MVP') && (h.league ?? '').toLowerCase() === 'nba'
  ).length;

  let score = 0;

  // 总冠军和 FMVP 是最高荣誉（远大于其他）
  // FMVP = 1500分/次
  score += fmvpCount * 1500;
  // 总冠军 = 1200分/次
  score += championships * 1200;
  // MVP = 800分/次
  score += mvpCount * 800;
  // DPOY = 300分/次
  score += dpoyCount * 300;
  // 最佳阵容一阵 = 200分/次
  score += allNBAFirstCount * 200;
  // 最佳阵容二阵 = 120分/次
  score += allNBASecondCount * 120;
  // 最佳防守阵容 = 120分/次
  score += allDefensiveCount * 120;
  // 得分王 = 150分/次
  score += scoringTitleCount * 150;
  // 全明星赛 MVP = 80分/次
  score += amvpCount * 80;
  // 全明星 = 50分/次
  score += allStarCount * 50;

  // 生涯总得分 = (总得分 / 1000) * 50分
  score += (stats.totalPoints / 1000) * 50;

  // 巅峰能力值加成：若 peakOvr > 80，则计为 (peakOvr - 80) * 30
  if (peakOvr > 80) {
    score += (peakOvr - 80) * 30;
  }

  // 工龄加成 = NBA效力赛季数 * 20
  score += stats.nbaSeasonsPlayed * 20;

  // 名气资产化加成：名气是历史地位的重要组成（fame * 2）
  score += player.metaAttributes.fame * 2;

  return Math.round(score);
}

/**
 * 根据 legacyScore 判定球员 Tier
 * 精简为 3 个梯队
 */
export function getPlayerTier(score: number): number {
  if (score >= 9500) return 1;
  if (score >= 8000) return 2;
  if (score >= 6600) return 3;
  return 0; // 未上榜
}

export function getTierLabel(tier: number): string {
  const labels: Record<number, string> = {
    1: 'Tier 1 · 历史封神 (G.O.A.T. 总统山)',
    2: 'Tier 2 · 划时代超巨 (All-Time Greats)',
    3: 'Tier 3 · 历史名宿传奇 (Hall of Fame Elite)',
  };
  return labels[tier] || '未跻身历史前 30 名';
}

/**
 * 退役评价评级（严格绑定 legacyScore 阈值）
 * 同时读取隐藏属性 discipline 和 marketability 生成叙事性总结文案
 * 2026-08-27 修复：原 S 门槛 6600 太低（T3 历史地位 7000 分也 S），无区分度。
 * 新阈值对齐历史榜 Tier：S 需 ≥9500（历史 TOP15 / T1-T2 顶端）、A 对齐 T3 名宿段。
 * S 级 (传奇巨星) : legacyScore >= 9500
 * A 级 (历史名宿) : legacyScore >= 6600
 * B 级 (全明星球员): legacyScore >= 3000
 * C 级 (合格首发)   : legacyScore >= 1500
 * D 级 (边缘人)     : legacyScore < 1500
 */
export function getFinalGrade(player: Player): { grade: string; comment: string } {
  const legacyScore = calculateLegacyScore(player);

  let grade: string;
  let baseComment: string;

  if (legacyScore >= 9500) {
    grade = 'S';
    baseComment = '传奇巨星！你不仅统治了时代，更重新定义了这项运动，你的名字将永远镌刻在篮球历史上。';
  } else if (legacyScore >= 6600) {
    grade = 'A';
    baseComment = '历史名宿！你拥有一个足以载入史册的职业生涯，是联盟公认的传奇人物，退役后球衣必将高悬球馆上空。';
  } else if (legacyScore >= 3000) {
    grade = 'B';
    baseComment = '全明星球员！你拥有一个极其出色的职业生涯，是多支球队梦寐以求的建队核心，退役后球衣必将高悬球馆上空。';
  } else if (legacyScore >= 1500) {
    grade = 'C';
    baseComment = '合格首发！你在联盟中留下了自己的印记，赚到了丰厚的薪水，是个令人尊敬的职业球员。';
  } else {
    grade = 'D';
    baseComment = '边缘人。NBA的竞争太过残酷，但至少你曾站上过最高的舞台，这份经历已足够珍贵。';
  }

  // 隐藏属性叙事加成
  let comment = baseComment;
  if (player.discipline > 80) {
    comment += ' 你始终保持着苦行僧般的自律。';
  }
  if (player.marketability > 80) {
    comment += ' 你建立了庞大的商业帝国。';
  }

  return { grade, comment };
}

export function getGradeColor(grade: string): string {
  const colors: Record<string, string> = {
    S: '#ff6b35',
    A: '#fbbf24',
    B: '#a78bfa',
    C: '#00d4ff',
    D: '#64748b',
  };
  return colors[grade] || '#64748b';
}