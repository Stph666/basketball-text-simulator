// ========== 生涯阶段 ==========
export type CareerStage =
  | 'highSchool'   // 高中
  | 'college'      // CUBA/NCAA
  | 'youth_2nd'    // CBA二队（16-19岁）
  | 'cba'          // CBA职业
  | 'draft'        // 选秀
  | 'nbaRookie'    // NBA新秀合同期
  | 'nba'          // NBA自由球员
  | 'euroleague'   // 欧洲联赛
  | 'freeAgent'    // 自由球员（落选/合同到期后未签约）
  | 'retired';     // 退役

export type DevelopmentRoute = 'campus' | 'youthTraining';

// ========== 出身地区 ==========
export type OriginRegion = 'china' | 'usa';

export interface Origin {
  id: string;
  name: string;
  desc: string;
  abilityBonus: number;   // 初始能力加成（1-5，按 ×1.6 换算成六维基础点数）
  wealthBonus: number;     // 财富加成（1 点 = 2.5 万元启动资金）
  connectionBonus: number; // 人脉加成（1 点 = 初始名气 +2、选秀口碑 +3、大学/球队接触面更广）
  region: OriginRegion;
}

// ========== 位置 ==========
export interface Position {
  id: string;
  name: string;
  icon: string;
  desc: string;
  offsets: Record<CoreAttribute, number>;
}

// ========== 核心属性（六维） ==========
export type CoreAttribute = 'shooting' | 'finishing' | 'athleticism' | 'ballControl' | 'defense' | 'playmaking';

export const CORE_ATTRIBUTES: CoreAttribute[] = ['shooting', 'finishing', 'athleticism', 'ballControl', 'defense', 'playmaking'];

export const CORE_ATTRIBUTE_NAMES: Record<CoreAttribute, string> = {
  shooting: '投射',
  finishing: '终结',
  athleticism: '运动',
  ballControl: '持球',
  defense: '防守',
  playmaking: '组织',
};

// ========== 元属性（名气/健康/士气/清白） ==========
export type MetaAttribute = 'fame' | 'health' | 'morale' | 'purity';

export const META_ATTRIBUTE_NAMES: Record<MetaAttribute, string> = {
  fame: '名气',
  health: '健康',
  morale: '士气',
  purity: '清白',
};

// ========== 训练侧重 ==========
export type TrainingFocusCategory = 'skills' | 'athleticism' | 'defense' | 'rest';

export const TRAINING_FOCUS_CATEGORIES: TrainingFocusCategory[] = ['skills', 'athleticism', 'defense', 'rest'];

export const TRAINING_FOCUS_NAMES: Record<TrainingFocusCategory, string> = {
  skills: '技巧',
  athleticism: '身体',
  defense: '防守',
  rest: '恢复',
};

/** 核心属性 → 训练侧重分类的映射 */
export const TRAINING_FOCUS_ATTR_MAP: Record<CoreAttribute, TrainingFocusCategory> = {
  shooting: 'skills',
  finishing: 'skills',
  ballControl: 'skills',
  playmaking: 'skills',
  athleticism: 'athleticism',
  defense: 'defense',
};

// ========== 身体建模 ==========
export interface BodyBuild {
  grade: string;       // S/A/B/C/D
  name: string;        // 建模名称，如"全能型控卫"
  description: string; // 评价
  effects: Partial<Record<CoreAttribute, number>>; // 对属性的影响
  /**
   * 建模对潜力的直接影响（2026-12-04 可玩性改造）：
   * 身高/臂展/体重综合分（totalScore）换算而来，S 级身形 +10 ~ D 级 -8。
   * 潜力 = 建模天赋 + 出身加成 + 篮球启蒙（street/academy）+ 少量随机项，
   * 让"天赋异禀 S 级"的建模评级真正兑现为成长上限。
   */
  potentialBonus: number;
  /** 建模综合分原始值（约 -1.5 ~ +1.5），UI 展示与调试用 */
  totalScore: number;
}

// ========== 家庭背景 ==========
export interface Family {
  id: string;
  name: string;
  desc: string;
  bonuses: Partial<Record<CoreAttribute, number>>;
  metaBonuses: Partial<Record<MetaAttribute, number>>;
  wealthBonus: number;
}

// ========== 高中 ==========
export interface HighSchool {
  id: string;
  name: string;
  desc: string;
  bonuses: Partial<Record<CoreAttribute, number>>;
  region: OriginRegion;
  prestige: number; // 综合声望 1-100
  baseAcademic?: number;  // 学术基础分（高考模拟）
  academicGrowth?: number; // 每赛季学术增长
}

// ========== 大学 ==========
export interface College {
  id: string;
  name: string;
  desc: string;
  bonuses: Partial<Record<CoreAttribute, number>>;
  region: OriginRegion;
  prestige: number;
  /** 录取难度梯队 1(最难)/2/3，缺省按 prestige 推导。用于录取门槛与排序，与综合星级 prestige 解耦 */
  admissionTier?: number;
  /** 文化通道门槛：文化分达到即录取（不卡 OVR）。缺省按 admissionTier 推导 */
  culturalReq?: number;
  /** OVR 篮球通道门槛：OVR 达到且文化分≥最低线即录取。缺省按 admissionTier 推导 */
  ovrReq?: number;
  /** OVR 通道的文化分最低线（毕业底线）。缺省 400 */
  culturalFloor?: number;
}

// ========== 美国高中招募 ==========
export type EliteEvent = 'mcdonalds' | 'hoopSummit' | 'jordanClassic';

/** 招募 Offer（比 CollegeOffer 多"收到时间 / 状态"） */
export interface ReceivedOffer {
  collegeId: string;
  receivedAt: number;                       // 收到时的 currentSeason
  status: 'pending' | 'verbal' | 'signed' | 'rejected';
}

/** 美国高中招募状态（仅美高路线使用，其他路线 undefined） */
export interface UsRecruitState {
  /** 当前星级 2-5；null = 未上榜/无星级（全美 800 名开外或高一未进榜） */
  starRating: 2 | 3 | 4 | 5 | null;
  /** 247Sports 综合排名（1-1200；未上榜为 null） */
  rank247: number | null;
  /** 历史最高星级（生涯回顾用） */
  peakStarRating: number;
  /** 已收到的 NCAA Offer 列表（滚动累积） */
  receivedOffers: ReceivedOffer[];
  /** 口头承诺 collegeId（可反悔） */
  verbalCommitment: string | null;
  /** 正式签约 collegeId（签约日后锁定） */
  signedCollegeId: string | null;
  /** 已入选的顶级赛事（麦当劳 / Hoop Summit / 乔丹经典赛） */
  eliteInvitations: EliteEvent[];
  /** 已解锁可评的最高星级（封星事件解锁）：2=默认到分即评档，3/4/5=已通过全美直播代表作解锁。
   *  非链式——任一高关注度比赛打出代表作即按"当时 OVR 档位"取 max 放开，可跳级（无星直评高星也成立）。 */
  unlockedStar?: 2 | 3 | 4 | 5;
}

// ========== NBA球队 ==========
export interface NBATeam {
  id: string;
  name: string;
  city: string;
  rating: number;        // 球队实力 60-99
  champOdds: number;     // 夺冠概率 0-1
  playStyle: string;     // 打法风格
  needs: string[];       // 需要的球员类型
}

// ========== CBA球队 ==========
export interface CbaTeam {
  id: string;
  name: string;
  city: string;
  rating: number;
  playStyle: string;
  needs: string[];
}

// ========== 欧洲联赛球队 ==========
export interface EuroleagueTeam {
  id: string;
  name: string;
  city: string;
  country: string;
  rating: number;
  playStyle: string;
  needs: string[];
}

// ========== 青训俱乐部 ==========
export interface YouthClub {
  id: string;
  name: string;
  parentClub: string; // 所属一线队
  desc: string;
  prestige: number; // 综合声望 1-100
  bonuses: Partial<Record<CoreAttribute, number>>;
}

// ========== 大学录取 ==========
export interface CollegeOffer {
  college: College;
  scholarship: boolean;   // 是否两通道都达标（真正尖子）
  tier: number;           // 院校梯队 1/2/3
  // 双通道录取门槛
  culturalReq: number;    // 文化通道：文化分达到即可录取（不看 OVR）
  ovrReq: number;         // 篮球(OVR)通道：OVR 达到即可录取
  culturalFloor: number;  // 走 OVR 通道时文化分只需达到的最低线（能毕业即可）
  // 该玩家实际走哪条通道被录（用于界面提示）
  admitByCultural: boolean;
  admitByOvr: boolean;
}

// ========== 合同 ==========
export interface Contract {
  teamId: string;
  teamName: string;
  length: number;          // 合同总年限
  remainingYears: number;  // 剩余年限
  salaryPerYear: number;   // 年薪
  guaranteed: boolean;     // 是否保障
  isRookie: boolean;       // 是否新秀合同
  hasBirdRights: boolean;  // 是否有鸟权
}

// ========== 资产（财富系统的持续维护成本 / 现金流载体） ==========
export type AssetType =
  | 'trainer'      // 训练师：减缓身体衰退
  | 'facility'     // 训练设施：减缓衰退 + 小幅属性成长
  | 'mansion'      // 豪宅：恢复士气
  | 'investment'   // 青训基金：名气加成
  | 'realestate'   // 房产投资组合：租金分红（可出售）
  | 'retirement'   // 退役规划基金：累计本金 + 年化，退役返还
  | 'luxury';      // 社交奢侈品：名气/士气增益

export interface Asset {
  id: string;
  name: string;
  desc: string;
  type: AssetType;
  upfrontCost: number;   // 初始购置费（元）
  annualCost: number;    // 每年维护费（元/年），可为 0
  effectValue: number;   // 通用效果数值（如 0.8 表示衰退减缓 20%；或豪宅士气、青训名气）
  // 新增字段（向后兼容，旧资产补默认值）
  dividend?: number;     // 年现金分红（元/年），真实返现到 wealth
  sellable?: boolean;    // 是否可出售（返还 70% 首付）
  // ===== 解锁条件（2026-12-04 可玩性改造，反馈 #4「购买没有门槛和阶段感」） =====
  /** 最早可购买的赛季数（生涯第 N 个赛季起）；缺省 0 = 开局可买 */
  unlockSeason?: number;
  /** 最低名气要求；缺省 0 = 无要求。让"先打出身价再买奢侈品"成为自然节奏 */
  unlockFame?: number;
  /** 最低生涯总薪资（元）；缺省 0 = 无要求。大件资产必须靠真实合同撑起来 */
  unlockCareerEarnings?: number;
  /** 购买后的永久加成说明（UI 展示用，数值由 type/effectValue 驱动） */
  perkDesc?: string;
}

// ========== 球队报价（全球自由市场） ==========
export interface TeamOffer {
  teamName: string;
  league: 'nba' | 'euroleague' | 'cba';
  salary: number;          // 年薪
  years: number;           // 合同年限
  role: string;            // 球队角色: 核心球员/首发主力/轮换球员/替补/板凳末端
}

// ========== 赛季记录 ==========
export interface SeasonRecord {
  season: number;
  age: number;
  stage: CareerStage;
  teamName: string;
  games: number;
  ppg: number;
  rpg: number;
  apg: number;
  spg: number;
  bpg: number;
  fgPct: number;
  threePct: number;
  ftPct: number;
  ovr: number;
  madePlayoffs: boolean;
}

// ========== 生涯统计 ==========
export interface CareerStats {
  totalGames: number;
  totalPoints: number;
  totalRebounds: number;
  totalAssists: number;
  totalSteals: number;
  totalBlocks: number;
  careerPPG: number;
  careerRPG: number;
  careerAPG: number;
  championships: number;
  allStarSelections: number;
  allNBAFirst: number;
  allNBASecond: number;
  allDefensive: number;
  mvpCount: number;
  fmvpCount: number;
  amvpCount: number;
  dpoyCount: number;
  scoringTitles: number;
  nbaSeasonsPlayed: number;
}

// ========== 荣誉条目 ==========
export interface HonorEntry {
  title: string;   // 如 "NBA常规赛MVP"
  league: string;  // 如 "NBA"
  season: number;  // 赛季编号
}

// ========== 事件 ==========
export type EventRarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary';
export type EventCategory = 'discipline' | 'match' | 'opportunity' | 'daily' | 'career';

/** 球员标签：用于事件池化过滤，取代繁琐的概率推算 */
export type PlayerTag = 'TAG_ROOKIE' | 'TAG_SUPERSTAR' | 'TAG_VETERAN' | 'TAG_INJURY_PRONE';

export interface EventEffect {
  type: 'attr' | 'meta' | 'wealth' | 'careerStage' | 'injury' | 'teamChange' | 'marketValue' | 'culturalScore' | 'lifestyleModifier' | 'playoff_boost' | 'potential' | 'honor' | 'usRecruit' | 'declareDraft' | 'eliteInvitation' | 'seasonCompetition' | 'storyFlag';
  target: string;
  value: number | string;
  probability?: number; // 0-1，概率触发
  /** 结算时向玩家解释属性变化的原因，如"极度的自律让你维持了手感" */
  feedback?: string;
}

export interface EventChoice {
  /** 选项文本（支持动态函数，基于当前 player 状态生成独立叙事反馈） */
  text: string | ((player: Player) => string);
  /** 选项效果（支持动态函数，基于当前 player 状态生成独立效果） */
  effects: EventEffect[] | ((player: Player) => EventEffect[]);
  probability?: number; // 此选项的默认成功概率（0-1），当 dynamicProb 未定义时使用
  requirements?: { attr: CoreAttribute; min: number }[]; // 选项是否可用的属性前置条件
  /** 失败时触发的负面或零收益效果（支持负数 value） */
  failureEffects?: EventEffect[];
  /** 选项是否显示的条件判断（运行时动态判定） */
  condition?: (player: Player) => boolean;
  /** 动态成功率计算公式（优先级高于 probability） */
  dynamicProb?: (player: Player) => number;
}

export interface GameEvent {
  id: string;
  name: string;
  description: string;
  category: EventCategory;
  rarity: EventRarity;
  isGood: boolean;
  stage: CareerStage[];
  /** 池化过滤：限定事件只在特定赛季阶段触发（常规赛/休赛期/季后赛） */
  gamePhase?: 'regular_season' | 'offseason' | 'playoffs' | 'hs_season' | 'hs_aau' | 'chbl';
  choices: EventChoice[];
  minAge?: number;
  maxAge?: number;
  minOvr?: number;
  maxOvr?: number;
  minSeasonInStage?: number; // 进入当前阶段至少第几年才能触发（用于分散事件）
  requireAttr?: { attr: CoreAttribute; min: number };
  weight?: number; // 触发权重
  region?: OriginRegion; // 事件限定地区
  maxTriggersPerCareer?: number; // 生涯最多触发次数，达到后从事件池中剔除
  /** 是否为阶段必发事件：满足条件时无条件追加到处理队列，不占用随机抽取配额 */
  isGuaranteed?: boolean;
  /** 事件级触发条件（基于玩家状态判定事件是否可触发，开销最高，在池化过滤中最后执行） */
  condition?: (player: Player) => boolean;
  /**
   * 事件链：本次事件结算后，把指定事件插入本赛季待处理队列的队尾。
   * 用于「后果事件」「后续发展」等叙事连贯场景（例如：受伤 → 康复训练 → 复出之战）。
   * 同一赛季内不重复插入；目标事件仍受 maxTriggersPerCareer 约束。
   */
  nextEventId?: string;
}

// ========== 赛季主体赛事（进程驱动） ==========
// 设计：赛季不再"凭空给数据"，而是玩家这一年就在征战某个赛事。
// 赛季数据/输赢产自赛事阶段机；阶段关键节点（出线/晋级/夺冠）用事件判定。
// 本期（Phase A1）先落地"数据模型 + 确定性调度"，阶段机/悬念/剪枝在 A2 扩展。

/** 赛事阶段标识（美高与国内共用一套枚举，按赛事前缀区分） */
export type CompetitionStageId =
  | 'state_quarter' | 'state_semi' | 'state_final'      // 美高·州锦标赛阶段链
  | 'aau_regional' | 'aau_final'                        // 美高·AAU 俱乐部联赛阶段链
  | 'chbl_base' | 'chbl_region' | 'chbl_playin' | 'chbl_final8' | 'chbl_champion'; // 国内·耐高 CHBL 阶段链（A2）

/** 本季主体赛事状态（挂在 player 上，记录"本季打什么赛事、打到第几阶段"） */
export interface SeasonCompetition {
  competitionId: string;          // 如 'hs_state_championship' | 'hs_aau_league'
  name: string;                   // 如 '州锦标赛' | 'AAU 俱乐部联赛'
  gamePhase: 'hs_season' | 'hs_aau' | 'chbl';
  region: OriginRegion;
  /** 本赛事的阶段链（按时间顺序） */
  stages: CompetitionStageId[];
  /** 本季已推进到的阶段索引（0 = 起点） */
  currentStageIndex: number;
  /** 本季赛事状态 */
  status: 'active' | 'eliminated' | 'finalist' | 'champion';
  /** 预模拟结果：悬殊层自动判定，不弹事件（A2 用，本期留空） */
  autoResolved?: Record<string, 'win' | 'lose'>;
  /** 逐阶段对手 OVR 基准（前 N-1 阶段自动判定用；不传则默认 50，保持美高原行为不变） */
  stageDifficulty?: number[];
  /** 对应赛季编号，便于 UI 区分"哪一季" */
  season: number;
}

/** 赛季主体赛事状态持有（加入 Player 交叉类型） */
interface PlayerSeasonCompetitionState {
  /** 本季主体赛事列表（赛季推进时由引擎设置；美高路线一季含冬·州锦标赛 + 夏·AAU 两个；非高中期为 undefined） */
  seasonCompetitions?: SeasonCompetition[];
}

// ========== 球员 ==========
// ========== Player 子类型（按关注点分组；通过交叉类型组合为 Player，字段仍保持顶层可访问，
// 故 events.ts / store / UI 无需任何改动 —— 这是步骤4的"渐进式分组"前提，不引入嵌套） ==========

/** 身份与背景信息（创建期确定，基本静态） */
interface PlayerIdentity {
  id: string;
  name: string;
  jerseyNumber: number;
  handedness: 'left' | 'right';
  position: string;
  origin: Origin;
  family: Family;
  // 篮球启蒙背景（分离自标签，用于叙事与成长修饰）
  background?: 'street' | 'academy';
}

/** 成长路径与阶段（高中 → 大学/青训 → 选秀…） */
interface PlayerProgression {
  highSchool: HighSchool | null;
  college: College | null;
  age: number;
  careerStage: CareerStage;
  // 发展路线
  developmentRoute: DevelopmentRoute | null;
  // 文化分 0-100
  culturalScore: number;
  // CBA青训队
  cbaTeam: CbaTeam | null;
  // 青训俱乐部（开局选择）
  youthClub: YouthClub | null;
  // 大学录取通知书
  collegeOffers: CollegeOffer[];
  // 美国高中招募状态（仅美高路线使用，其他路线 undefined）
  usRecruit?: UsRecruitState;
  // 生涯称号（如「五星高中生」「全美第一高中生」），去重累积，非赛季限定
  titles?: string[];
  // 是否声明参加选秀（One-and-Done），由 ncaa_early_declare 事件设置
  declaredForDraft?: boolean;
}

/** 能力属性（核心/元属性、身体数据、隐藏潜力、训练侧重） */
interface PlayerAttributesState {
  // 核心属性 0-99
  attributes: Record<CoreAttribute, number>;
  // 元属性 0-100
  metaAttributes: Record<MetaAttribute, number>;
  // 身体数据
  height: number;    // cm
  weight: number;    // kg
  wingspan: number;  // cm
  bodyBuild: BodyBuild;
  // 综合
  ovr: number;
  // 生涯巅峰能力值（隐藏，用于荣誉结算）
  peakOvr?: number;
  // 隐藏属性：巅峰年龄（基于运动能力计算）
  peakAge: number;
  // 天赋潜力 60-99（隐藏属性，不直接显示数值，仅通过评级展示）
  potential: number;
  /**
   * 通过日常训练累计提升的潜力点数（2026-12-04 可玩性改造）。
   * 上限 POTENTIAL_TRAINING_CAP（12），用于区分"练出来的上限"和"事件突破的上限"。
   */
  potentialGrown?: number;
  // 自律度 0-100（影响训练效果与衰退速率）
  discipline: number;
  // 商业价值 0-100（影响代言、合同报价等）
  marketability: number;
  // 生活方式修正值（通过健康饮食、瑜伽、睡眠等事件积累，0-100，越高衰退越慢）
  lifestyleModifier: number;
  // 全局体力 0-100（常规赛消耗、休赛期恢复、低体力显著提升伤病概率）
  stamina: number;
  // 训练侧重（四项权重总和 = 100）
  trainingFocus: Record<TrainingFocusCategory, number>;
  // 高中阶段精力分配
  energyFocus: 'academic' | 'balanced' | 'hoops';
  // 智能化标签（用于事件池化过滤）
  tags: PlayerTag[];
  // 成长型（隐藏）：早熟/标准/晚熟，创建时 roll，影响成长曲线相位与潜力（旧档缺省 standard）
  growthArchetype?: GrowthArchetype;
  // 成长保底（pity）：连续未触发爆发/撞墙的年数，触发后清零，跨赛季累积需持久化
  growthPity?: { breakoutStreak: number; wallStreak: number };
}

/** 生涯战绩与球队状态 */
interface PlayerCareerState {
  // 生涯
  teamName: string;
  collegeName: string;
  marketValue: number;
  careerStats: CareerStats;
  careerHistory: SeasonRecord[];
  achievements: string[];
  // 赛季荣誉（如 "第5赛季 NBA常规赛MVP"）
  honors: HonorEntry[];
  // 自由球员
  currentSeason: number;
  draftPosition: number | null;
  teamOffers: TeamOffer[];
  isFreeAgent: boolean;
  // 自由球员连续无报价赛季数（≥2 强制退役）
  freeAgentSeasons: number;
  // 当前自由球员周期是否已用过「刷新自由市场」（每个周期限 1 次）
  freeAgentRefreshUsed: boolean;
  // 游戏模式：career = 生涯模式, simulation = 王朝模拟模式
  mode: 'career' | 'simulation';
  // 季后赛微操 Buff（0-1），由季后赛事件触发，赛季结束后重置
  seasonPlayoffBoost: number;
  // 季后赛事件标记淘汰（命中后本赛季不分配总冠军荣誉）
  playoffEliminated?: boolean;
  // 本季是否进入季后赛（赛季内流水线计算，供事件相位 gamePhase 推导；跨赛季逻辑无关）
  madePlayoffs?: boolean;
  // 当前赛季相位（美高双轨：hs_season 冬季校队 / hs_aau 夏季 AAU；其他阶段沿用常规相位）。预留给 Phase 2 双相位事件池
  gamePhase?: 'regular_season' | 'offseason' | 'playoffs' | 'hs_season' | 'hs_aau';
  // 赛季反馈日志（成长倍率、软衰减等显性提示；advanceSeason 开头清空，防止脏数据残留）
  seasonFeedback: string[];
  // 上一年度成长修正标记（transient）：'breakout' 爆发年 / 'wall' 撞墙年 / null 常规；供联动事件 condition 读取
  lastYearModifier?: 'breakout' | 'wall' | null;
  /**
   * 跨赛季剧情旗标（2026-12-06 新增）。
   *
   * 动机：用户反馈「事件之间几乎没有关联，彼此之间没有任何联系」。
   * 在它之前，事件 A 的选择最多只能通过 `nextEventId` 在同一赛季内追加一个后续事件；
   * 一旦赛季结束，一切归零——三年前"把身体押给季后赛"这件事，三年后没有任何地方记得。
   *
   * 用法：
   *  - 事件选项里写 `{ type: 'storyFlag', target: 'late_body_remade', value: 1 }` 打旗标（value 会累加）；
   *  - 后续事件的 `condition: (p) => !!p.storyFlags?.late_body_remade` 读旗标，
   *    或 `condition: (p) => (p.storyFlags?.late_ring_chase ?? 0) >= 1` 读计数；
   *  - `storyFlags` 是纯对象（非 Map），可直接随存档 JSON 序列化，玩家状态会持久化。
   *
   * 命名约定：`late_*` = NBA 老将期；`injury_*` = 伤病线；`draft_*` = 选秀线。
   */
  storyFlags?: Record<string, number>;
  // 特殊生涯结局：'screw'=高中毕业双线不达标去打螺丝（直接终结）；'obscurity'=主动走体考单招去了野鸡大学、寂寂无名并直接终结；null/undefined=正常
  careerEnding?: 'screw' | 'obscurity' | null;
}

/** 财务线：合同与资产 */
interface PlayerFinances {
  wealth: number;
  /**
   * 生涯累计到账薪资（元，税后口径，仅统计合同薪水，不含分红/事件财富）。
   * 2026-12-04 新增：资产解锁门槛（unlockCareerEarnings）依赖它，
   * 让"买豪宅"必须靠真实合同撑起来，而不是靠事件随机掉钱。
   */
  careerEarnings: number;
  // 合同
  contract: Contract | null;
  hasBirdRights: boolean;
  // 资产（持续维护成本系统）
  assets: Asset[];
  // 退役规划基金（玩家主动投入，累计本金 + 年化收益，退役结算返还）
  retirementFund: number;
}

/** 伤病状态 */
interface PlayerInjuryState {
  // 伤病
  injuryStatus: string | null;
  injuryRecoveryWeeks: number;
}

/** 成长型：早熟 / 标准 / 晚熟（创建时隐藏 roll，退役时揭示） */
export type GrowthArchetype = 'early' | 'standard' | 'late';

/**
 * Player = 上述所有分组的组合（交叉类型）。
 * 字段保持顶层可访问 → `applyEventEffect` 中的 `player.height` / `player.wealth` 等直写全部不变，
 * events.ts 与运行时逻辑零改动。后续若要进一步切片，可逐步让 utils 签名接收子类型，而非一次性嵌套。
 */
export type Player =
  & PlayerIdentity
  & PlayerProgression
  & PlayerAttributesState
  & PlayerCareerState
  & PlayerFinances
  & PlayerInjuryState
  & PlayerSeasonCompetitionState;

// ========== 游戏配置 ==========
export interface GameConfig {
  startAge: number;
  attributeMax: number;
  attributeMin: number;
  ovrMax: number;
  // 各阶段年数
  highSchoolYears: number;
  collegeYears: number;
  cbaYouthYears: number;
  cbaYears: number;
  // 比赛场数
  highSchoolGames: number;
  collegeGames: number;
  cbaYouthGames: number;
  cbaGames: number;
  nbaGames: number;
  // 退役年龄范围
  retireMinAge: number;
  retireMaxAge: number;
  // 新秀合同
  rookieContractYears: number;
  // 每赛季事件数范围
  eventsPerYearMin: number;
  eventsPerYearMax: number;
  // 自由球员报价数
  freeAgentOfferCount: number;
  // 球队夺冠概率范围
  champOddsMin: number;
  champOddsMax: number;
}

// ========== 游戏状态 ==========
export type GameScreen = 'mainMenu' | 'characterCreation' | 'careerHub' | 'retirement' | 'archive' | 'summaryCard';

/** SummaryCard 的来源屏（决定顶部"← 返回"按钮跳哪里）。transient，不持久化。 */
export type SummaryCardFallback = 'retirement' | 'archive' | null;

export interface GameState {
  screen: GameScreen;
  player: Player | null;
  notification: string | null;
  activeEvent: GameEvent | null;
  yearEvents: GameEvent[];
  eventIndex: number;
  allEventsResolved: boolean;
  stageTransition: boolean;
  draftResult: { position: number; team: string; city: string } | null;
  showDraft: boolean;
  showFreeAgency: boolean;
  seasonJustCompleted: boolean;
  seasonResult: SeasonRecord | null;
  gameConfig: GameConfig;
  lastEventResult: {
    eventName: string;
    choiceText: string;
    success: boolean;
    effects: string[];
    /** 实际生效的效果数组（用于结算 UI 判定真实收益/损失） */
    appliedEffects: EventEffect[];
  } | null;
  // 大学录取
  showCollegeOffers: boolean;
  // 青训
  showCbaYouth: boolean;
  // 训练侧重（四项权重总和 = 100）
  trainingFocus: Record<TrainingFocusCategory, number>;
  // 新闻简报（赛季末生成，本地模板字符串）
  newsBriefing: string[];
  // 赛季荣誉弹窗（非空时弹出模态框展示本季荣誉）
  seasonHonorsPopup: string[] | null;
}

// ========== 生涯历史档案（一次完整模拟的快照） ==========
/**
 * 用于"生涯历史档案"功能：玩家每次完整结束生涯（正常退役 / 打螺丝 / 野鸡大学）
 * 时在 Retirement 页 mount 时自动追加一条，独立 localStorage 持久化。
 *
 * snapshot 是该次生涯结束时的 player 深拷贝（去掉含函数/循环引用的字段）。
 */
export type CareerEnding = 'normal' | 'screw' | 'obscurity';

export interface CareerArchiveEntry {
  /** 唯一 id：`${player.id}-${timestamp}`（用于幂等去重） */
  id: string;
  /** 入档时间戳（ms） */
  timestamp: number;
  /** 姓名 */
  name: string;
  /** 最高 OVR（snapshot.careerStats.peakOvr 或退役时 OVR 取 max） */
  peakOvr: number;
  /** 退役时 OVR */
  finalOvr: number;
  /** 年龄 */
  age: number;
  /** 总赛季数 */
  seasons: number;
  /** 效力过的俱乐部数（去重） */
  teamCount: number;
  /** 效力过的俱乐部名列表（去重，含联赛） */
  teams: { name: string; league: string }[];
  /** 称号/外号（来自 finalGrade.comment 短版或 fallback） */
  alias: string;
  /** 最终评价等级（如 'A+'） */
  evaluation: string;
  /** 结局分类 */
  ending: CareerEnding;
  /** 所属"第 N 世"（取当前归档长度 + 1） */
  era: number;
  /** 初始种子（用于复现） */
  seed: string;
  /** 完整 player 快照（深拷贝序列化版） */
  snapshot: string; // JSON.stringify(player)
}