// ========== 荣誉 title 契约唯一事实源（DECOUPLING 批5） ==========
// player.honors 的 title 是自由字符串，写入方（careerEffects honor case / careerHonors.calculateSeasonAwards）
// 与消费方（careerOffers 录取加成 / Retirement 统计 / icons 奖杯映射）靠 title.includes 匹配，
// 改一处文案会静默炸其余消费方（N2）。统一收敛为常量表，写入与消费都引用这里。
export const HONOR_TITLES = {
  nbaChampion: 'NBA总冠军',
  nbaFmvp: 'NBA总决赛MVP',
  nbaMvp: 'NBA常规赛MVP',
  nbaAllStar: 'NBA全明星',
  nbaAmvp: 'NBA全明星赛MVP',
  nbaAllNBAFirst: 'NBA最佳阵容一阵',
  nbaAllNBASecond: 'NBA最佳阵容二阵',
  nbaAllDefensive: 'NBA最佳防守阵容',
  nbaDpoy: 'NBA最佳防守球员',
  nbaScoringTitle: 'NBA得分王',
  nbaAssistTitle: 'NBA助攻王',
  chblChampion: '耐高总冠军',
  chblAllStar: '耐高全明星',
  usStateChampion: '州锦标赛冠军',
  aauChampion: 'AAU 俱乐部联赛冠军',
  // ===== HONORS_EXPANSION v1.1（2026-08-30）：非 NBA 联赛荣誉，league 由 target 前缀推导 =====
  // 只进 player.honors 列表，不进 player.careerStats 计数器（① NBA 语义）。
  // CBA（league: 'CBA'）
  cbaChampion: 'CBA总冠军',
  cbaFmvp: 'CBA总决赛MVP',
  cbaMvp: 'CBA常规赛MVP',
  cbaAllStar: 'CBA全明星',
  cbaAmvp: 'CBA全明星赛MVP',
  cbaAllFirst: 'CBA最佳阵容一阵',
  cbaAllSecond: 'CBA最佳阵容二阵',
  cbaDpoy: 'CBA最佳防守球员',
  cbaScoringTitle: 'CBA得分王',
  cbaBestRookie: 'CBA最佳新锐',
  // 欧洲联赛（league: 'EuroLeague'）
  euroChampion: '欧洲联赛冠军',
  euroFmvp: '欧洲联赛Final Four MVP',
  euroMvp: '欧洲联赛常规赛MVP',
  euroAllFirst: '欧洲联赛最佳阵容一阵',
  euroDpoy: '欧洲联赛最佳防守球员',
  euroScoringTitle: '欧洲联赛得分王',
  // NCAA（league: 'NCAA'）
  ncaaChampion: 'NCAA总冠军',
  ncaaMop: 'NCAA最终四强MOP',
  ncaaPoty: 'NCAA年度最佳球员',
  ncaaAllAmerican: 'NCAA全美一阵',
  // CUBA（league: 'CUBA'）
  cubaChampion: 'CUBA总冠军',
  cubaFmvp: 'CUBA总决赛MVP',
  cubaAllStar: 'CUBA全明星',
} as const;

export type HonorTitleKey = keyof typeof HONOR_TITLES;
