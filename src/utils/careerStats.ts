// ========== 生涯/资产聚合（DECOUPLING 批5 剩余：组件聚合下沉） ==========
// 原 AssetPanel（年维护费/年分红 reduce）与 Retirement（aggregateByStage / getUniqueTeamsWithStats）
// 的聚合逻辑下沉为纯函数，组件只渲染。
import type { SeasonRecord, CareerStage, Player, Asset } from '../types';

// ========== 资产聚合 ==========

/** 资产年维护费总和 */
export function sumAssetAnnualCost(assets: Asset[]): number {
  return assets.reduce((sum, a) => sum + a.annualCost, 0);
}

/** 资产年分红总和 */
export function sumAssetDividend(assets: Asset[]): number {
  return assets.reduce((sum, a) => sum + (a.dividend || 0), 0);
}

// ========== 联赛聚合 ==========

// 阶段 → 展示分组（合并同类；youth_2nd 归入 CBA）
const STAGE_GROUP: Record<CareerStage, string> = {
  highSchool: '高中',
  college: '大学',
  youth_2nd: 'CBA',
  cba: 'CBA',
  draft: '选秀',
  nbaRookie: 'NBA',
  nba: 'NBA',
  euroleague: '欧洲联赛',
  freeAgent: '自由球员',
  retired: '退役',
};

/** 联赛聚合条目（每个联赛独立统计 + 荣誉） */
export interface StageAgg {
  group: string;
  league: string;
  seasons: number;
  totalGames: number;
  ppg: number;
  rpg: number;
  apg: number;
  spg: number;
  bpg: number;
  totalPoints: number;
  totalRebounds: number;
  totalAssists: number;
  totalSteals: number;
  totalBlocks: number;
  championships: number;
  allStarSelections: number;
  mvpCount: number;
  fmvpCount: number;
  amvpCount: number;
  dpoyCount: number;
  allNBAFirst: number;
  allNBASecond: number;
  allDefensive: number;
  scoringTitles: number;
}

/** 聚合每个联赛的统计与荣誉（独立展示，不混合） */
export function aggregateByStage(player: Player): StageAgg[] {
  const groups: Record<string, StageAgg> = {};
  for (const sr of player.careerHistory as SeasonRecord[]) {
    const g = STAGE_GROUP[sr.stage] ?? '其他';
    if (!groups[g]) {
      groups[g] = {
        group: g,
        league: g,
        seasons: 0,
        totalGames: 0,
        ppg: 0, rpg: 0, apg: 0, spg: 0, bpg: 0,
        totalPoints: 0, totalRebounds: 0, totalAssists: 0, totalSteals: 0, totalBlocks: 0,
        championships: 0, allStarSelections: 0, mvpCount: 0, fmvpCount: 0, amvpCount: 0,
        dpoyCount: 0, allNBAFirst: 0, allNBASecond: 0, allDefensive: 0, scoringTitles: 0,
      };
    }
    const agg = groups[g];
    agg.seasons++;
    agg.totalGames += sr.games;
    agg.totalPoints += Math.round(sr.ppg * sr.games);
    agg.totalRebounds += Math.round(sr.rpg * sr.games);
    agg.totalAssists += Math.round(sr.apg * sr.games);
    agg.totalSteals += Math.round(sr.spg * sr.games);
    agg.totalBlocks += Math.round(sr.bpg * sr.games);
  }
  for (const h of player.honors as { title: string; league: string; season: number }[]) {
    const lgKey = h.league?.toLowerCase() ?? '';
    let g: string | undefined;
    if (lgKey === 'nba') g = 'NBA';
    else if (lgKey === 'cba') g = 'CBA';
    else if (lgKey === 'euroleague' || lgKey === 'europe') g = '欧洲联赛';
    else if (lgKey === 'college' || lgKey === 'cuba' || lgKey === 'ncaa') g = '大学';
    else if (lgKey === 'highschool' || lgKey === 'high school') g = '高中';
    else if (lgKey === 'chbl' || lgKey === 'hs-us') g = '高中';
    if (!g || !groups[g]) continue;
    const agg = groups[g];
    if (h.title.includes('常规赛MVP')) agg.mvpCount++;
    else if (h.title.includes('总决赛MVP')) agg.fmvpCount++;
    else if (h.title.includes('全明星MVP') || h.title.includes('AMVP')) agg.amvpCount++;
    else if (h.title.includes('总冠军') || h.title.includes('冠军')) agg.championships++;
    else if (h.title.includes('全明星') && !h.title.includes('MVP')) agg.allStarSelections++;
    else if (h.title.includes('最佳防守球员')) agg.dpoyCount++;
    else if (h.title.includes('最佳阵容一阵')) agg.allNBAFirst++;
    else if (h.title.includes('最佳阵容二阵')) agg.allNBASecond++;
    else if (h.title.includes('最佳防守阵容')) agg.allDefensive++;
    else if (h.title.includes('得分王')) agg.scoringTitles++;
  }
  for (const agg of Object.values(groups)) {
    if (agg.totalGames > 0) {
      agg.ppg = agg.totalPoints / agg.totalGames;
      agg.rpg = agg.totalRebounds / agg.totalGames;
      agg.apg = agg.totalAssists / agg.totalGames;
      agg.spg = agg.totalSteals / agg.totalGames;
      agg.bpg = agg.totalBlocks / agg.totalGames;
    }
  }
  const order = ['高中', '大学', 'CBA', '欧洲联赛', 'NBA', '选秀', '自由球员', '退役', '其他'];
  return Object.values(groups).sort((a, b) => {
    return (order.indexOf(a.group) === -1 ? 99 : order.indexOf(a.group)) -
           (order.indexOf(b.group) === -1 ? 99 : order.indexOf(b.group));
  });
}

// ========== 效力球队聚合 ==========

/** 职业阶段（2026-08-27 修复：高中/大学不算俱乐部，"效力过的球队"只统计职业球队） */
export const PRO_STAGES: CareerStage[] = ['nba', 'nbaRookie', 'cba', 'euroleague', 'youth_2nd'];

/** 效力球队条目（去重 + 累计数据） */
export interface TeamStat {
  teamName: string;
  stage: CareerStage;
  games: number;
  points: number;
  assists: number;
  rebounds: number;
  championships: number;
  seasons: number;
  ageRange: string;
  seasonNumbers: number[];
}

/** 提取去重的效力球队列表（按首次出场顺序）+ 累计数据 */
export function getUniqueTeamsWithStats(history: SeasonRecord[]): TeamStat[] {
  const seen = new Set<string>();
  const list: TeamStat[] = [];
  for (const sr of history) {
    if (!PRO_STAGES.includes(sr.stage)) continue;
    const key = sr.teamName;
    if (!key || key === '无') continue;
    if (seen.has(`${key}__${sr.stage}`)) continue;
    seen.add(`${key}__${sr.stage}`);
    const row = history.filter(s => s.teamName === key && s.stage === sr.stage);
    const games = row.reduce((a, s) => a + s.games, 0);
    const points = row.reduce((a, s) => a + s.ppg * s.games, 0);
    const assists = row.reduce((a, s) => a + s.apg * s.games, 0);
    const rebounds = row.reduce((a, s) => a + s.rpg * s.games, 0);
    const seasonNumbers = row.map(s => s.season);
    list.push({
      teamName: key,
      stage: sr.stage,
      games,
      points: Math.round(points),
      assists: Math.round(assists),
      rebounds: Math.round(rebounds),
      championships: 0, // 占位，由调用方用 honors 二次确认
      seasons: row.length,
      ageRange: row.length ? `${Math.min(...row.map(s => s.age))}-${Math.max(...row.map(s => s.age))} 岁` : '',
      seasonNumbers,
    });
  }
  return list;
}
