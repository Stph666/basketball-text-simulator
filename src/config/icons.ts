// ======== 图标资源映射表 ========
// 所有静态图标放 public/assets/icons/，按类型分子目录：
//   teams/nba/      NBA 30 队 logo（已入库，snake_case.png）
//   teams/cba/      CBA 球队 logo（待补）
//   teams/euroleague/ 欧洲球队 logo（待补）
//   trophies/       奖杯 / 个人荣誉徽章（待补，暂用 emoji 占位）
//   leagues/        联赛 logo（待补）
//   players/        球员等级徽章 G.O.A.T./Superstar/Star（待补）
//
// 约定：路径统一小写 snake_case，无空格，扩展名 .png（透明背景）。
// 引用时只用文件名（不含扩展名），iconUrl() 自动拼完整路径。

export type IconKind = 'team' | 'trophy' | 'league' | 'badge';

/** 拼完整 URL（base 从 public 根开始，Vite 直接托管） */
export function iconUrl(kind: IconKind, file: string): string {
  return `/assets/icons/${kind === 'team' ? 'teams' : kind === 'trophy' ? 'trophies' : kind === 'league' ? 'leagues' : 'players'}/${file}.png`;
}

// ---- NBA 队名（中文）→ logo 文件名 + 主色 ----
// game-data 的 NBA_TEAMS 已含 id；logo 文件名用 id 一致，便于后续核对。
const NBA_LOGO: Record<string, { file: string; color: [string, string] }> = {
  '凯尔特人': { file: 'boston_celtics', color: ['#007a33', '#ba9656'] },
  '雷霆':     { file: 'oklahoma_city_thunder', color: ['#007ac1', '#ef3b24'] },
  '掘金':     { file: 'denver_nuggets', color: ['#0e2240', '#fec524'] },
  '独行侠':   { file: 'dallas_mavericks', color: ['#00538c', '#b8c4ca'] },
  '雄鹿':     { file: 'milwaukee_bucks', color: ['#00471b', '#eee1c6'] },
  '尼克斯':   { file: 'new_york_knicks', color: ['#f58426', '#006bb6'] },
  '森林狼':   { file: 'minnesota_timberwolves', color: ['#0c2340', '#236192'] },
  '灰熊':     { file: 'memphis_grizzlies', color: ['#5d76a9', '#f5b212'] },
  '湖人':     { file: 'los_angeles_lakers', color: ['#552583', '#fdb927'] },
  '勇士':     { file: 'golden_state_warriors', color: ['#1d428a', '#ffc72c'] },
  '太阳':     { file: 'phoenix_suns', color: ['#1d1160', '#e56020'] },
  '76人':     { file: 'philadelphia_76ers', color: ['#006bb6', '#ed174c'] },
  '骑士':     { file: 'cleveland_cavaliers', color: ['#860038', '#fdb927'] },
  '步行者':   { file: 'indiana_pacers', color: ['#fdbb30', '#002d62'] },
  '国王':     { file: 'sacramento_kings', color: ['#5a2d81', '#b497e7'] },
  '热火':     { file: 'miami_heat', color: ['#98002e', '#f9a01b'] },
  '魔术':     { file: 'orlando_magic', color: ['#0077c0', '#c4ced4'] },
  '火箭':     { file: 'houston_rockets', color: ['#ce1141', '#000000'] },
  '老鹰':     { file: 'atlanta_hawks', color: ['#e03a3e', '#c1d32f'] },
  '猛龙':     { file: 'toronto_raptors', color: ['#ce1141', '#b4975a'] },
  '马刺':     { file: 'san_antonio_spurs', color: ['#c4ced4', '#000000'] },
  '公牛':     { file: 'chicago_bulls', color: ['#ce1141', '#000000'] },
  '开拓者':   { file: 'portland_trail_blazers', color: ['#e03a3e', '#000000'] },
  '活塞':     { file: 'detroit_pistons', color: ['#c8102e', '#1d42ba'] },
  '爵士':     { file: 'utah_jazz', color: ['#002b5c', '#f9a01b'] },
  '黄蜂':     { file: 'charlotte_hornets', color: ['#1d1160', '#00788c'] },
  '篮网':     { file: 'brooklyn_nets', color: ['#ffffff', '#000000'] },
  '奇才':     { file: 'washington_wizards',  color: ['#002b5c', '#e31837'] },
  '快船':     { file: 'los_angeles_clippers', color: ['#1d428a', '#c8102e'] },
  '鹈鹕':     { file: 'new_orleans_pelicans', color: ['#0c2340', '#85714d'] },
};

/**
 * CBA 队徽映射（中文队名 → 文件名 + 双色主色，驱动卡片渐变）
 * 文件位于 public/assets/icons/teams/cba/<file>.png（统一 180px 透明画布）
 * 命名约定：file 字段使用当前冠名全称拼音（如 liaoning_bengang 而非 liaoning），
 *   便于直接对照官方最新冠名；中文 key 保持稳定（与 game-data CBA_TEAMS.name 一致）。
 */
export const CBA_LOGO: Record<string, { file: string; color: [string, string] }> = {
  '辽宁本钢':     { file: 'liaoning_bengang',           color: ['#1d4ed8', '#dc2626'] }, // 辽篮红蓝（辽宁本钢冠名）
  '广东宏远':     { file: 'guangdong_hongyuan',         color: ['#b91c1c', '#f59e0b'] }, // 华南虎红金
  '浙江稠州':     { file: 'zhejiang_chouzhou_jinzu',    color: ['#0f766e', '#22d3ee'] }, // 青绿（浙江稠州金租冠名）
  '新疆广汇':     { file: 'xinjiang_yilite',            color: ['#15803d', '#facc15'] }, // 绿金（新疆伊力特冠名）
  '浙江广厦':     { file: 'zhejiang_guangsha',          color: ['#7c3aed', '#a78bfa'] }, // 紫
  '上海久事':     { file: 'shanghai_jiushi',            color: ['#0e7490', '#22d3ee'] }, // 蓝青
  '北京首钢':     { file: 'beijing_shougang',           color: ['#dc2626', '#fca5a5'] }, // 首钢红
  '深圳新世纪':   { file: 'shenzhen_marco_polo',        color: ['#be123c', '#fb7185'] }, // 玫红（深圳马可波罗冠名）
  '青岛国信':     { file: 'qingdao_guoxin_haitian',     color: ['#0d9488', '#5eead4'] }, // 青（青岛国信海天冠名）
  '山西汾酒':     { file: 'shanxi_fenjiu',              color: ['#b91c1c', '#fbbf24'] }, // 汾酒红金
  '北京北控':     { file: 'beijing_konggu',             color: ['#1d4ed8', '#60a5fa'] }, // 蓝（北京控股冠名）
  '山东高速':     { file: 'shandong_gaosu',             color: ['#16a34a', '#86efac'] }, // 高速绿
  '吉林东北虎':   { file: 'jilin_jiutai_nongshang',     color: ['#b91c1c', '#fca5a5'] }, // 红（吉林九台农商行冠名）
  '天津先行者':   { file: 'tianjin_ronggang',           color: ['#0891b2', '#67e8f9'] }, // 蓝青（天津荣钢冠名）
  '南京同曦':     { file: 'nanjing_tongxi',             color: ['#dc2626', '#f87171'] }, // 红
  '福建浔兴':     { file: 'fujian_xunxing',             color: ['#be123c', '#fb7185'] }, // 浔兴红
  '广州龙狮':     { file: 'guangzhou_longshi',          color: ['#ea580c', '#fdba74'] }, // 橙
  '四川金强':     { file: 'sichuan_jinqiang',           color: ['#0a3a82', '#0a84ff'] }, // 丰谷蓝
  '宁波富邦':     { file: 'ningbo_fubang',              color: ['#0891b2', '#67e8f9'] }, // 蓝青
  '江苏肯帝亚':   { file: 'jiangsu_kendiya',            color: ['#dc2626', '#fca5a5'] }, // 红
};

// ---- 联赛 → logo 文件名（待补 png；暂用 emoji 占位） ----
export const LEAGUE_ICONS: Record<string, { file: string; emoji: string; label: string }> = {
  nba:        { file: 'nba',        emoji: '🏀', label: 'NBA' },
  euroleague: { file: 'euroleague', emoji: '🌍', label: '欧洲联赛' },
  cba:        { file: 'cba',        emoji: '🇨🇳', label: 'CBA' },
  college:    { file: 'college',    emoji: '🎓', label: '大学' },
  highSchool: { file: 'highschool', emoji: '🏫', label: '高中' },
};

// ---- 荣誉 → 图标（trophy 待补 png；暂用 emoji 占位） ----
// key 与 Retirement 成就列表文案对齐
export const TROPHY_ICONS: Record<string, { file: string; emoji: string }> = {
  championship:   { file: 'championship', emoji: '🏆' },
  fmvp:           { file: 'fmvp',         emoji: '🏆' },
  mvp:            { file: 'mvp',          emoji: '🥇' },
  amvp:           { file: 'amvp',         emoji: '⭐' },
  dpoy:           { file: 'dpoy',         emoji: '🛡️' },
  allNBAFirst:    { file: 'all_nba_first', emoji: '🌟' },
  allNBASecond:   { file: 'all_nba_second', emoji: '🌟' },
  allDefensive:   { file: 'all_defensive', emoji: '🛡️' },
  scoringTitle:   { file: 'scoring_title', emoji: '🔥' },
  allStar:        { file: 'allstar',      emoji: '⭐' },
};

// ---- 球员等级徽章（badge 待补 png；暂用文字/emoji） ----
export const PLAYER_BADGES: Record<number, { file: string; emoji: string; label: string }> = {
  1: { file: 'goat',        emoji: '👑', label: 'G.O.A.T.' },
  2: { file: 'superstar',   emoji: '⚡', label: '划时代超巨' },
  3: { file: 'star',        emoji: '✦',  label: '历史名宿' },
};

/**
 * 根据队名 + 联赛，返回可定位的 logo 信息。
 * 返回 null 表示没有已知 logo（组件会降级到首字母圆角块）。
 */
export function getTeamLogo(
  teamName: string,
  league: 'nba' | 'euroleague' | 'cba' | string,
): { file: string; color: [string, string] } | null {
  if (league === 'nba' || league === 'nbaRookie') {
    // 1) 精确匹配：截图显示队名可能是"印第安纳步行者"，也可能是"步行者"
    const direct = NBA_LOGO[teamName];
    if (direct) return { file: iconUrl('team', `nba/${direct.file}`), color: direct.color };
    // 2) 城市前缀去掉后再匹配（"印第安纳步行者" → endsWith('步行者')）
    for (const [shortName, info] of Object.entries(NBA_LOGO)) {
      if (shortName && teamName.endsWith(shortName)) {
        return { file: iconUrl('team', `nba/${info.file}`), color: info.color };
      }
    }
  }
  if (league === 'cba' || league === 'cbaRookie') {
    const direct = CBA_LOGO[teamName];
    if (direct) return { file: iconUrl('team', `cba/${direct.file}`), color: direct.color };
    for (const [shortName, info] of Object.entries(CBA_LOGO)) {
      if (shortName && teamName.endsWith(shortName)) {
        return { file: iconUrl('team', `cba/${info.file}`), color: info.color };
      }
    }
  }
  // 欧洲联赛 logo 待补；返回 null 让组件降级
  return null;
}

/** 联赛图标信息（找不到 png 时组件用 emoji 降级） */
export function getLeagueIcon(league: string): { file: string; emoji: string; label: string } {
  return LEAGUE_ICONS[league] ?? { file: '', emoji: '🏀', label: league };
}

/** 荣誉图标信息 */
export function getTrophyIcon(key: keyof typeof TROPHY_ICONS): { file: string; emoji: string } {
  return TROPHY_ICONS[key] ?? { file: '', emoji: '🏅' };
}

// ========== 中文荣誉 title → TROPHY_ICONS key 的归一化映射 ==========
/**
 * SummaryCard 荣誉奖杯网格用。把各种荣誉文案（"NBA 总冠军" / "CBA 常规赛 MVP" / "全明星" / "NCAA 总冠军" …）
 * 归一化到 TROPHY_ICONS 的 key（championship / fmvp / mvp / amvp / dpoy / allStar / allNBAFirst / allNBASecond / allDefensive / scoringTitle）。
 * 匹配优先级：先按完整子串精确归一（含联赛前缀/后缀），再按关键词模糊归一。
 */
export function matchHonorToTrophyKey(title: string): keyof typeof TROPHY_ICONS | null {
  const t = title.toLowerCase();
  // 总冠军
  if (t.includes('总冠军') || t.includes('nba champion') || t.includes('cba 总冠军') || t.includes('ncaa 总冠军')) return 'championship';
  // 总决赛 MVP
  if (t.includes('fmvp') || t.includes('总决赛 mvp') || t.includes('总决赛最有价值')) return 'fmvp';
  // 全明星赛 MVP / AMVP（必须先于"全明星"匹配）
  if (t.includes('amvp') || t.includes('全明星赛 mvp') || t.includes('全明星 mvp')) return 'amvp';
  // 常规赛 MVP（包含 DPOY 之外的"最有价值球员"）
  if (t.includes('mvp') && !t.includes('fmvp') && !t.includes('amvp') && !t.includes('防守')) return 'mvp';
  // 最佳防守球员 DPOY
  if (t.includes('dpoy') || t.includes('最佳防守球员') || t.includes('最佳防守奖')) return 'dpoy';
  // 得分王
  if (t.includes('得分王') || t.includes('scoring')) return 'scoringTitle';
  // 最佳阵容一/二阵
  if (t.includes('一阵') || t.includes('first team')) return 'allNBAFirst';
  if (t.includes('二阵') || t.includes('second team')) return 'allNBASecond';
  // 最佳防守阵容
  if (t.includes('防守阵容') || t.includes('defensive team')) return 'allDefensive';
  // 全明星（含"入选全明星"/"全明星首发"等）
  if (t.includes('全明星')) return 'allStar';
  return null;
}
