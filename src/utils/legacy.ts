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
  // 2026-12-04 计分重标定：旧配方下每多打一年都稳定 +50（总得分）+20（工龄）+少量荣誉，
  // 42 个赛季的老将天然碾压单季巨星，"生涯长度"权重压过了"巅峰高度"。
  // 新配方与 NBA_LEGENDS_LEADERBOARD 对齐（乔丹 19800 / 保罗 6600 量级），并按百分位设计档位。
  // FMVP = 600分/次
  score += fmvpCount * 600;
  // 总冠军 = 400分/次
  score += championships * 400;
  // MVP = 500分/次
  score += mvpCount * 500;
  // DPOY = 180分/次
  score += dpoyCount * 180;
  // 最佳阵容一阵 = 120分/次
  score += allNBAFirstCount * 120;
  // 最佳阵容二阵 = 70分/次
  score += allNBASecondCount * 70;
  // 最佳防守阵容 = 60分/次
  score += allDefensiveCount * 60;
  // 得分王 = 100分/次
  score += scoringTitleCount * 100;
  // 全明星赛 MVP = 60分/次
  score += amvpCount * 60;
  // 全明星 = 40分/次
  score += allStarCount * 40;

  // 生涯总得分 = (总得分 / 1000) * 30分
  score += (stats.totalPoints / 1000) * 30;

  // 巅峰能力值加成：若 peakOvr > 80，则计为 (peakOvr - 80) * 60（巅峰高度权重翻倍）
  if (peakOvr > 80) {
    score += (peakOvr - 80) * 60;
  }

  // 工龄加成 = NBA效力赛季数 * 12
  score += stats.nbaSeasonsPlayed * 12;

  // 名气资产化加成：名气是历史地位的重要组成（fame * 1.5）
  score += player.metaAttributes.fame * 1.5;

  // 2026-12-04 可玩性改造（反馈 #5）：个人篮球学院是"长期目标"型资产，
  // perkDesc 承诺「退役时传奇评分 +800」，此前只写在文案里，这里补上结算。
  if (player.assets.some(a => a.id === 'legacy_academy')) {
    score += 800;
  }

  return Math.round(score);
}

/**
 * 根据 legacyScore 判定球员 Tier
 * 精简为 3 个梯队
 */
export function getPlayerTier(score: number): number {
  // 该函数与 NBA_LEGENDS_LEADERBOARD 绑定（T1 起点 9500 = 乔丹/詹姆斯量级，
  // T2 起点 8000 = 巴克利档，T3 起点 6600 = 历史前 30 门槛），2026-12-04 复核后维持原值。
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
 * 2026-12-04 二次重定：成长/事件系统重做后，用「真实建号 + 完整赛季循环」跑了 120 段生涯标定
 * （潜力均值 78、峰值 71~92、平均 18 个 NBA 赛季），得分分布为
 * p10 693 / p25 950 / p50 2104 / p75 4798 / p90 8572 / p97 12646 / max 18962。
 * 按分位重新划线：S≈TOP4%、A≈TOP15%、B≈TOP40%、C≈TOP72%，其余为 D。
 * S 级 (传奇巨星) : legacyScore >= 11000
 * A 级 (历史名宿) : legacyScore >= 6600（= 历史前 30 上榜门槛，与榜单 Tier 3 对齐）
 * B 级 (全明星球员): legacyScore >= 2500
 * C 级 (合格首发)   : legacyScore >= 700
 * D 级 (边缘人)     : legacyScore < 1000
 */
export function getFinalGrade(player: Player): { grade: string; comment: string } {
  const legacyScore = calculateLegacyScore(player);

  let grade: string;
  let baseComment: string;

  if (legacyScore >= 11000) {
    grade = 'S';
    baseComment = '传奇巨星！你不仅统治了时代，更重新定义了这项运动，你的名字将永远镌刻在篮球历史上。';
  } else if (legacyScore >= 6600) {
    grade = 'A';
    baseComment = '历史名宿！你拥有一个足以载入史册的职业生涯，是联盟公认的传奇人物，退役后球衣必将高悬球馆上空。';
  } else if (legacyScore >= 2500) {
    grade = 'B';
    baseComment = '全明星球员！你拥有一个极其出色的职业生涯，是多支球队梦寐以求的建队核心，退役后球衣必将高悬球馆上空。';
  } else if (legacyScore >= 700) {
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