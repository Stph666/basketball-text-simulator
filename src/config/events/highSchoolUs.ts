// 本文件由 highSchool.ts 按地区拆分而来，仅含美国高中事件数据，不含逻辑。
// 纯搬运（EF 拆分批）：事件内容与原文件逐字节一致。
// 注：hs_coach_wrath 虽无 hs_us_ 前缀但 region:'usa'，归美国边。
import type { GameEvent, Player } from '../../types';
import { clamp } from '../../utils/random';
import { GAME_CONFIG } from '../../config/game-data';

/** 美国高中路线：是否为「高三（senior）/ 当年毕业、尚未升大学」——即美高最后一个赛季（advance 后 currentSeason 已达 highSchoolYears）。
 *  对应现实：麦当劳全明星 / 乔丹经典赛 / Nike Hoop Summit 美国队均严格限定美国高三在读高中生，未进入大学。
 *  注：事件抽选发生在 runSeasonPipeline 内 currentSeason++ 之后，故高三那年抽选时 currentSeason === GAME_CONFIG.highSchoolYears。 */
const isUsHighSchoolSenior = (p: Player): boolean =>
  p.careerStage === 'highSchool' && p.currentSeason >= GAME_CONFIG.highSchoolYears;

export const HIGH_SCHOOL_US_EVENTS: GameEvent[] = [
{
    id: 'hs_us_espn_rank',
    name: 'ESPN排名更新',
    description: 'ESPN发布了最新一期全国高中生篮球排名，你的名字出现在了榜单上。',
    category: 'daily',
    rarity: 'uncommon',
    isGood: true,
    stage: ['highSchool'],
    region: 'usa',
    gamePhase: 'hs_season',
    weight: 1,
    minAge: 16,
    maxAge: 18,
    minOvr: 40,
    choices: [
      {
        text: '借机在社交媒体上疯狂造势，频繁参加全美精英训练营以冲击“五星高中生”',
        probability: 0.50, // 独立成功率：高风险、极高名气回报
        effects: [
          // 移除 draftStock，将全美曝光度转化为极高的 fame
          { type: 'meta', target: 'fame', value: 25, feedback: '你深谙全美篮球圈的流量密码，你的实战Mixtape在网上疯传，各大NCAA名校的主帅都把你加入了特别关注名单！' },
          { type: 'meta', target: 'morale', value: 5, feedback: '良好的结果让你心情大好，竞技斗志愈发昂扬。' },
          { type: 'attr', target: 'athleticism', value: 2, feedback: '你在运动能力上的磨砺见到了成效，能力更上一层楼。' },
        ],
        failureEffects: [
          // 失败惩罚：沉迷流量的反噬
          { type: 'meta', target: 'discipline', value: -5, feedback: '你花在社交媒体和商业走秀上的时间太多了。你在场上显得专注度不足，让部分传统派的大学教练对你的职业态度产生了质疑。' },
          { type: 'meta', target: 'stamina', value: -3 }
        ],
      },
      {
        text: '屏蔽外界喧嚣，关掉手机，一头扎进训练馆打磨核心技术',
        probability: 0.80, // 独立成功率：路线更为稳健
        effects: [
          { type: 'meta', target: 'discipline', value: 6, feedback: '球探和媒体对你极其成熟的心智大加赞赏，你证明了自己不仅有天赋，更有着可怕的“曼巴精神”。' },
          { type: 'meta', target: 'fame', value: 5, feedback: '你的名气随着这件事进一步水涨船高，路人缘更胜以往。' },
          { type: 'attr', target: 'shooting', value: 2, feedback: '你在投射上的磨砺见到了成效，能力更上一层楼。' },
          { type: 'attr', target: 'playmaking', value: 2, feedback: '你在组织上的磨砺见到了成效，能力更上一层楼。' },
        ],
        failureEffects: [
          // 失败惩罚：流量时代的无奈
          { type: 'meta', target: 'fame', value: -5, feedback: '在这个流量至上的时代，你过于低调的作风让你在ESPN下一期榜单中被几个打球更花哨的网红球员挤了下去。' }
        ],
      },
    ],
  },
{
    id: 'hs_us_mcdonalds',
    name: '麦当劳全明星赛',
    description: '你收到了麦当劳全美高中全明星赛的邀请函，这是全美高中生篮球的最高荣誉之一。',
    category: 'daily',
    rarity: 'rare',
    isGood: true,
    stage: ['highSchool'],
    region: 'usa',
    gamePhase: 'hs_season',
    weight: 1,
    minAge: 17,
    maxAge: 18,
    minOvr: 60,
    // 麦当劳全明星：全美高中最高荣誉之一，仅五星（starRating===5）可入选。
    // 现实严格限定：美国高三在读生（senior）、当年毕业、尚未上大学 → 额外要求 isUsHighSchoolSenior（currentSeason>=highSchoolYears）。
    // 美国路线玩家已封顶 5★，不再评星，重在大幅奖励属性/名声；失败无大惩罚。
    condition: (p: Player) => {
      const u = p.usRecruit;
      return !!u && (u.starRating ?? 0) >= 5 && isUsHighSchoolSenior(p);
    },
    choices: [
      {
        text: '疯狂要球抢攻，球风华丽，力争斩获全明星赛MVP',
        probability: 0.55,
        // 动态概率：追求劲爆表演，极度依赖投射与运动能力（对应超远三分与惊天隔扣）。高中基准线设为 50。
        dynamicProb: (p: Player) => {
          const score = (p.attributes?.shooting ?? 40) * 0.5 + (p.attributes?.athleticism ?? 40) * 0.5;
          return clamp(0.55 + (score - 50) * 0.012, 0.15, 0.95);
        },
        effects: [
          { type: 'eliteInvitation', target: 'mcdonalds', value: 0, feedback: '你正式入选麦当劳全美高中全明星赛，名字登上全美篮球版面。' },
          { type: 'meta', target: 'fame', value: 38, feedback: '你用几记离谱的超远三分和惊天隔扣引爆了全场，成功捧起MVP奖杯，全美的大学主帅都在为你疯狂！' },
          { type: 'attr', target: 'shooting', value: 3, feedback: '你在投射上的磨砺见到了成效，能力更上一层楼。' },
          { type: 'attr', target: 'athleticism', value: 3, feedback: '你在运动能力上的磨砺见到了成效，能力更上一层楼。' },
          { type: 'meta', target: 'morale', value: 6, feedback: '良好的结果让你心情大好，竞技斗志愈发昂扬。' },
        ],
        failureEffects: [
          { type: 'eliteInvitation', target: 'mcdonalds', value: 0, feedback: '你入选了麦当劳全美高中全明星赛，虽未夺MVP但已是一份殊荣。' },
          { type: 'meta', target: 'morale', value: -2, feedback: '在这种全是天才的比赛里，你有些水土不服，但入选本身已是实力的证明。' }
        ],
      },
      {
        text: '充当球队大脑，穿针引线，为其他五星高中生送出精妙助攻',
        probability: 0.80,
        // 动态概率：控场大师打法，依赖组织和团队意识。体系打法保底下限较高。高中基准线设为 50。
        dynamicProb: (p: Player) => {
          const score = (p.attributes?.playmaking ?? 40) * 0.6 + (p.attributes?.playmaking ?? 40) * 0.4;
          return clamp(0.80 + (score - 50) * 0.01, 0.40, 0.95);
        },
        effects: [
          { type: 'eliteInvitation', target: 'mcdonalds', value: 0, feedback: '你正式入选麦当劳全美高中全明星赛，名字登上全美篮球版面。' },
          { type: 'meta', target: 'fame', value: 15, feedback: '你全场送出了十几次助攻，让身边的天才们打得无比舒服。各大名校教练都认为你是最完美的建队基石。' },
          { type: 'attr', target: 'playmaking', value: 3, feedback: '你在组织上的磨砺见到了成效，能力更上一层楼。' },
          { type: 'attr', target: 'teamwork', value: 3, feedback: '你在团队意识上的磨砺见到了成效，能力更上一层楼。' },
          { type: 'meta', target: 'discipline', value: 4, feedback: '你在过程中磨炼了纪律性，更加职业自律。' },
        ],
        failureEffects: [
          { type: 'eliteInvitation', target: 'mcdonalds', value: 0, feedback: '你入选了麦当劳全美高中全明星赛，但表现未达预期。' },
          { type: 'meta', target: 'fame', value: -4, feedback: '在这个充满天赋和表演欲的秀场里，你打得实在太无私了。赛后集锦的镜头全给了那些扣将，你几乎沦为了背景板。' }
        ],
      },
    ],
  },
{
    id: 'hs_coach_wrath',
    name: '教练的怒火',
    description: '高中主教练对你在场上频繁出现的街球花哨动作忍无可忍，在暂停时当着全队面怒斥你破坏战术纪律。',
    category: 'career',
    rarity: 'rare',
    isGood: false,
    stage: ['highSchool'],
    region: 'usa',
    gamePhase: 'hs_season',
    weight: 2,
    maxTriggersPerCareer: 1,
    condition: (p: Player) => p?.background === 'street',
    choices: [
      {
        text: '低头认错，收敛球风服从战术纪律',
        probability: 0.80,
        effects: [
          { type: 'meta', target: 'purity', value: 6, feedback: '你压下火气服从了教练安排。规范的战术跑位让你的比赛阅读能力显著提升！' },
          { type: 'attr', target: 'playmaking', value: 2, feedback: '你在组织上的磨砺见到了成效，能力更上一层楼。' },
          { type: 'meta', target: 'morale', value: 2, feedback: '良好的结果让你心情大好，竞技斗志愈发昂扬。' },
        ],
        failureEffects: [
          { type: 'meta', target: 'morale', value: -5, feedback: '强行压抑天性让你在场上无所适从，攻防两端频频犹豫脱节。' },
        ],
      },
      {
        text: '坚持自我，相信自己的野性天赋属于更高舞台',
        probability: 0.65,
        effects: [
          {
            type: 'potential',
            target: 'potential',
            value: 6,
            feedback: '【潜力大幅突破！】你在场上用令人瞠目结舌的单打连续得分！未被规训的野性天赋引爆全场，打破了外界原有认知，潜力天花板 +6！',
          },
          { type: 'attr', target: 'athleticism', value: 2, feedback: '你在运动能力上的磨砺见到了成效，能力更上一层楼。' },
          { type: 'meta', target: 'fame', value: 5, feedback: '你的名气随着这件事进一步水涨船高，路人缘更胜以往。' },
          { type: 'meta', target: 'morale', value: 6, feedback: '良好的结果让你心情大好，竞技斗志愈发昂扬。' },
          { type: 'meta', target: 'purity', value: -3, feedback: '频繁的场外牵扯让你的职业纯粹性打了折扣。' },
        ],
        failureEffects: [
          {
            type: 'meta',
            target: 'morale',
            value: -10,
            feedback: '你被直接换下贬为替补并坐满整场板凳。没有战术掩护的单打独斗让你屡屡受挫，队内地位受损。',
          },
          { type: 'meta', target: 'purity', value: -5, feedback: '频繁的场外牵扯让你的职业纯粹性打了折扣。' },
        ],
      },
    ],
  },
  {
    id: 'hs_us_hoop_summit',
    name: 'Nike Hoop Summit',
    description: '你收到了 Nike Hoop Summit 的邀请——这是美国队与国际队对抗的顶级舞台，全球球探都会到场考察。',
    category: 'daily',
    rarity: 'rare',
    isGood: true,
    stage: ['highSchool'],
    region: 'usa',
    gamePhase: 'hs_season',
    weight: 1,
    minAge: 17,
    maxAge: 18,
    minOvr: 60,
    // Nike Hoop Summit：美国队 12 人，仅五星（starRating===5）美国高三高中生可入选（现实严格限定：美国高三、尚未上大学）。
    // 世界队 12 人（联动中国球员，后续工作）：不要求是高中生，仅卡年龄 ≤ 19 岁（region==='china' && age<=19，不卡 currentSeason/grade）。本期仅落地美国路线。
    // 美国路线玩家已封顶 5★，不再评星，重在大幅奖励属性/名声；失败无大惩罚。
    condition: (p: Player) => {
      const u = p.usRecruit;
      return !!u && (u.starRating ?? 0) >= 5 && isUsHighSchoolSenior(p);
    },
    choices: [
      {
        text: '对位国际顶级新星，用统治级表现证明自己',
        probability: 0.60,
        dynamicProb: (p: Player) => {
          const score = (p.attributes?.athleticism ?? 40) * 0.5 + (p.attributes?.shooting ?? 40) * 0.5;
          return clamp(0.60 + (score - 50) * 0.012, 0.20, 0.95);
        },
        effects: [
          { type: 'eliteInvitation', target: 'hoopSummit', value: 0, feedback: '你入选 Nike Hoop Summit 美国队阵容，登上国际篮球视野。' },
          { type: 'meta', target: 'fame', value: 32, feedback: '你在国际队头号新星头上砍下高分，全美直播的解说员惊呼"下一个登陆NBA的天才就是他"！' },
          { type: 'attr', target: 'athleticism', value: 3, feedback: '你在运动能力上的磨砺见到了成效，能力更上一层楼。' },
          { type: 'attr', target: 'shooting', value: 3, feedback: '你在投射上的磨砺见到了成效，能力更上一层楼。' },
          { type: 'meta', target: 'morale', value: 5, feedback: '国际舞台的胜利让你信心爆棚。' },
        ],
        failureEffects: [
          { type: 'eliteInvitation', target: 'hoopSummit', value: 0, feedback: '你入选了 Nike Hoop Summit 美国队，虽未完全压制对手，但入选已是殊荣。' },
          { type: 'meta', target: 'morale', value: -2, feedback: '面对国际球员强硬的对抗你略显不适应，但赛后评价依然正面。' },
        ],
      },
      {
        text: '用全面身手带动全队，展现五星基石的统治力',
        probability: 0.80,
        dynamicProb: (p: Player) => {
          const score = (p.attributes?.playmaking ?? 40) * 0.5 + (p.attributes?.playmaking ?? 40) * 0.5;
          return clamp(0.80 + (score - 50) * 0.01, 0.40, 0.95);
        },
        effects: [
          { type: 'eliteInvitation', target: 'hoopSummit', value: 0, feedback: '你入选 Nike Hoop Summit 美国队阵容，登上国际篮球视野。' },
          { type: 'meta', target: 'fame', value: 22, feedback: '你用攻防一体的表现带领美国队赢下胜利，球探们盛赞你的全面性。' },
          { type: 'attr', target: 'playmaking', value: 3, feedback: '你在组织上的磨砺见到了成效，能力更上一层楼。' },
          { type: 'attr', target: 'defense', value: 2, feedback: '顶级对抗中你的防守硬度肉眼可见地提升。' },
          { type: 'attr', target: 'teamwork', value: 2, feedback: '团队意识更成熟了。' },
        ],
        failureEffects: [
          { type: 'eliteInvitation', target: 'hoopSummit', value: 0, feedback: '你入选了 Nike Hoop Summit 美国队，但表现未达预期。' },
          { type: 'meta', target: 'fame', value: -3, feedback: '整场稍显平淡，没能在这场国际对决中留下深刻印记。' },
        ],
      },
    ],
  },
  {
    id: 'hs_us_jordan_classic',
    name: '乔丹经典赛',
    description: '你收到了乔丹经典赛的邀请函——这是全美仅限最顶尖高中生的终极舞台，由迈克尔·乔丹本人背书。',
    category: 'daily',
    rarity: 'epic',
    isGood: true,
    stage: ['highSchool'],
    region: 'usa',
    gamePhase: 'hs_season',
    weight: 1,
    minAge: 17,
    maxAge: 18,
    minOvr: 60,
    // 乔丹经典赛：全美仅限最顶尖高中生——五星，或高顺位四星（游戏内 starRating>=4 即可触发）。
    // 现实严格限定：美国高三毕业生（senior）、未进入大学 → 额外要求 isUsHighSchoolSenior。
    // 奖励比麦当劳/耐克峰会稍少，但额外再给一次评星机会（unlockStar，让 4★+OVR≥68 的玩家冲顶 5★）。
    condition: (p: Player) => {
      const u = p.usRecruit;
      return !!u && (u.starRating ?? 0) >= 4 && isUsHighSchoolSenior(p);
    },
    choices: [
      {
        text: '在乔丹注视下打出封神之战，锁定全美第一',
        probability: 0.55,
        dynamicProb: (p: Player) => {
          const score = (p.attributes?.shooting ?? 40) * 0.5 + (p.attributes?.playmaking ?? 40) * 0.5;
          return clamp(0.55 + (score - 50) * 0.014, 0.20, 0.96);
        },
        effects: [
          { type: 'eliteInvitation', target: 'jordanClassic', value: 0, feedback: '你入选乔丹经典赛，站上了高中生篮球的终极舞台。' },
          { type: 'usRecruit', target: 'unlockStar', value: 0, feedback: '在这场顶级对决中你的真实水准被彻底认可——247Sports 将你的星级按此刻能力重新评定，随实力自由浮动！' },
          { type: 'meta', target: 'fame', value: 28, feedback: '乔丹本人赛后与你击掌，称你是"天生属于大场面的人"。你的名字登顶全美所有高中生榜单头条！' },
          { type: 'attr', target: 'shooting', value: 3, feedback: '你在投射上的磨砺见到了成效，能力更上一层楼。' },
          { type: 'attr', target: 'playmaking', value: 2, feedback: '你在组织上的磨砺见到了成效，能力更上一层楼。' },
          { type: 'meta', target: 'morale', value: 6, feedback: '这种级别的认可让你信心爆棚，竞技状态肉眼可见地跃升。' },
        ],
        failureEffects: [
          { type: 'eliteInvitation', target: 'jordanClassic', value: 0, feedback: '你入选了乔丹经典赛，但未能在这场顶级对决中脱颖而出。' },
          { type: 'meta', target: 'fame', value: -3, feedback: '在如此耀眼的舞台上稍显黯淡，部分选秀报告下调了对你的预期。' },
        ],
      },
      {
        // 2026-08-27 修复：原仅 1 个选项（违反 EVENT_SPEC 双路线模板），补稳健路线。
        text: '稳扎稳打，展现扎实基本功与团队配合',
        probability: 0.8,
        dynamicProb: (p: Player) => {
          const score = (p.attributes?.shooting ?? 40) * 0.4 + (p.attributes?.playmaking ?? 40) * 0.3 + (p.attributes?.defense ?? 40) * 0.3;
          return clamp(0.8 + (score - 50) * 0.006, 0.4, 0.95);
        },
        effects: [
          { type: 'eliteInvitation', target: 'jordanClassic', value: 0, feedback: '你用教科书般的表现证明自己配得上乔丹经典赛的舞台。' },
          { type: 'meta', target: 'fame', value: 12, feedback: '稳重的发挥同样让球探们对你高看一眼。' },
          { type: 'attr', target: 'defense', value: 2, feedback: '顶级对决中的防守对抗让你的防守端更硬了。' },
          { type: 'meta', target: 'morale', value: 3, feedback: '在这座舞台上站稳脚跟让你信心更足。' },
        ],
        failureEffects: [
          { type: 'meta', target: 'fame', value: -2, feedback: '你发挥中规中矩，在这场顶级对决中稍显平淡。' },
        ],
      },
    ],
  },
  {
    // 封星事件（不贴星标）：州锦标赛总决赛——每年冬天全美各州最硬核的高中篮球决赛，ESPN 全程直播。
    // 这是"肯定能打"的比赛，打出代表作即按当时 OVR 档位解锁 3/4/5★（可跳级）。统一门槛 OVR≥56；unlockedStar<5 守门。
    // 与麦当劳/Hoop Summit/乔丹经典赛的 eliteInvitations 荣誉线分开，互不冲突。
    id: 'hs_us_state_championship',
    name: '州锦标赛总决赛',
    description: '州锦标赛总决赛是全美各州每年冬天最硬核的高中篮球决战，ESPN 全程直播。你站上这座全州瞩目的舞台——只要打出代表作，全州的球探与大学教练都会记住你的名字，你的星级评级也将就此激活。',
    category: 'opportunity',
    rarity: 'epic',
    isGood: true,
    isGuaranteed: true,
    stage: ['highSchool'],
    region: 'usa',
    gamePhase: 'hs_season',
    weight: 1,
    minAge: 16,
    maxAge: 18,
    minOvr: 56,
    minSeasonInStage: 1,
    condition: (p: Player) => {
      const u = p.usRecruit;
      return !!u && p.ovr >= 56 && (u.unlockedStar ?? 2) < 5;
    },
    choices: [
      {
        text: '率队夺冠并当选决赛 MOP（最杰出球员）',
        probability: 0.6,
        dynamicProb: (p: Player) => Math.min(0.92, Math.max(0.35, 0.5 + (p.ovr - 56) * 0.02)),
        effects: [
          { type: 'usRecruit', target: 'unlockStar', value: 0, feedback: '你在州锦标赛决赛里连续暴力美学暴扣加上关键绝杀，毫无悬念当选 MOP！247Sports 评级官将你列入全国榜单——你的星级就此按此刻真实水准评定，随实力自由浮动！' },
          { type: 'meta', target: 'fame', value: 28, feedback: '全州直播镜头追着你跑，你的名字登上了本州所有篮球版面的头条！' },
          { type: 'attr', target: 'shooting', value: 2, feedback: '大场面让你的投射信心暴涨。' },
          { type: 'marketValue', target: 'marketValue', value: 20, feedback: '球鞋品牌的代表已经在看台物色你。' },
          { type: 'seasonCompetition', target: 'hs_state_championship', value: 'champion', feedback: '州锦标赛冠军奖杯被你们高高举起，全州的头条都写满了你的名字。' },
          { type: 'honor', target: 'usStateChampion', value: 1, feedback: '你率队夺得州锦标赛冠军，全州篮球版面的头条都留给了你。' },
        ],
        failureEffects: [
          { type: 'meta', target: 'fame', value: 8, feedback: '决赛里稍显紧张，球队遗憾落败，但全州直播仍让你的名字被更多人记住。封星还需更高舞台。' },
          { type: 'seasonCompetition', target: 'hs_state_championship', value: 'finalist', feedback: '州决赛折戟，但你已经站上了全州最高舞台。' },
        ],
      },
      {
        text: '团队止步，但用统治级个人数据证明自己',
        probability: 0.82,
        dynamicProb: (p: Player) => Math.min(0.95, Math.max(0.4, 0.82 + (p.ovr - 56) * 0.01)),
        effects: [
          { type: 'usRecruit', target: 'unlockStar', value: 0, feedback: '你用统治级的攻防表现打满全场，虽球队止步，但球探记住了你！247Sports 评级官将你列入全国榜单——你的星级就此按此刻真实水准评定！' },
          { type: 'meta', target: 'fame', value: 18, feedback: '教练们欣赏你的坚韧，私下交流着你的名字。' },
          { type: 'attr', target: 'defense', value: 2, feedback: '顶级对抗中你的防守硬度肉眼可见地提升。' },
          { type: 'attr', target: 'rebounding', value: 2, feedback: '卡位意识更成熟了。' },
          { type: 'seasonCompetition', target: 'hs_state_championship', value: 'finalist', feedback: '州决赛折戟，但你已经站上了全州最高舞台。' },
        ],
        failureEffects: [
          { type: 'meta', target: 'morale', value: -2, feedback: '球队没能赢下这场硬仗，你的个人光芒稍被掩盖。' },
        ],
      },
    ],
  },
  // {触发者:升学指导顾问 / 冲突:NCAA核心课程学分 vs 训练与比赛 / 时机:高二}
  {
    id: 'hs_us_ncaa_eligibility',
    name: '学术资格警告',
    description: '升学指导顾问把你叫进办公室，摊开一张 NCAA 学术资格认证表——你的核心课程学分刚好卡在及格线上下。再缺几次课，明年就没有打 NCAA 的资格。',
    category: 'discipline',
    rarity: 'uncommon',
    isGood: true,
    stage: ['highSchool'],
    region: 'usa',
    gamePhase: 'hs_season',
    weight: 1,
    minAge: 16,
    maxAge: 18,
    minSeasonInStage: 2,
    choices: [
      {
        text: '篮球优先，学业到学期末再想办法补',
        dynamicProb: (p: Player) => clamp(0.30 + (p.discipline - 50) * 0.010, 0.15, 0.80),
        effects: [
          { type: 'meta', target: 'fame', value: 12, feedback: '你在场上依旧光芒四射，大学教练们的兴趣丝毫未减，没人当场追问你的成绩单。' },
          { type: 'attr', target: 'athleticism', value: 2, feedback: '高强度的比赛节奏把你的身体对抗又推上一个台阶。' },
        ],
        failureEffects: [
          { type: 'meta', target: 'discipline', value: -6, feedback: '补考和临时抱佛脚拖垮了训练质量，顾问在走廊上摇头的样子你至今记得。' },
          { type: 'meta', target: 'morale', value: -3, feedback: 'NCAA 寄来的黄单提醒你：课堂和球场一样会淘汰人。' },
        ],
      },
      {
        text: '收敛训练时间，先把核心课程学分补回来',
        dynamicProb: (p: Player) => clamp(0.75 + (p.discipline - 50) * 0.006, 0.55, 0.95),
        effects: [
          { type: 'attr', target: 'shooting', value: 1, feedback: '你把等待资格结果的时间全砸在了投篮机上。' },
          { type: 'meta', target: 'discipline', value: 5, feedback: '你把每周三个晚上留给了课本，顾问说你交上来的作业是这批球员里最整齐的一份。' },
          { type: 'meta', target: 'fame', value: 4, feedback: '有人把你的一周时间表发到了网上，评论区说这才是真正想打大学球的样子。' },
        ],
        failureEffects: [
          { type: 'meta', target: 'morale', value: -4, feedback: '少练的那几个星期让手感明显发涩，分区赛上你投丢了两个大空位。' },
        ],
      },
    ],
  },
  // {触发者:母亲 / 冲突:堆积如山的招募信如何处理（期待 vs 压力） / 时机:排名上榜后}
  {
    id: 'hs_us_recruit_mail',
    name: '餐桌上的第四十七封信',
    description: '你妈把一摞信倒在家里的餐桌上——这是这个月的第四十七封大学招募信。她问你打算怎么回，而你连其中一半学校在哪一个州都说不清。',
    category: 'daily',
    rarity: 'uncommon',
    isGood: true,
    stage: ['highSchool'],
    region: 'usa',
    gamePhase: 'hs_season',
    weight: 1,
    minAge: 16,
    maxAge: 18,
    minSeasonInStage: 2,
    minOvr: 45,
    choices: [
      {
        text: '只盯着那几所篮球名校，其余一律不看',
        dynamicProb: (p: Player) => clamp(0.45 + (p.ovr - 55) * 0.010, 0.20, 0.88),
        effects: [
          { type: 'meta', target: 'fame', value: 8, feedback: '你公开表示只考虑那几所传统强队，这话被体育媒体反复转载——有人说你狂，也有人说你清醒。' },
          { type: 'marketValue', target: 'marketValue', value: 12, feedback: '敢挑学校的球员总是更容易被记住，几家本地品牌开始打听你的名字。' },
        ],
        failureEffects: [
          { type: 'meta', target: 'morale', value: -4, feedback: '几所中游学校撤回了兴趣，你妈把那叠退回的信收进抽屉，从那以后没再提过。' },
          { type: 'meta', target: 'discipline', value: -3, feedback: '挑学校耗费的精力远超预期，训练时你开始走神。' },
        ],
      },
      {
        text: '每一封都认真看完，和家人一起列清单',
        dynamicProb: (p: Player) => clamp(0.80 + (p.metaAttributes.morale - 60) * 0.005, 0.60, 0.95),
        effects: [
          { type: 'marketValue', target: 'marketValue', value: 5, feedback: '球探开始把你的名字写进观察名单，身价水涨船高。' },
          { type: 'meta', target: 'discipline', value: 4, feedback: '你在餐桌上摊开地图，把每所学校的距离、专业和上场时间都列了一遍——你妈说这是她第一次见你这么认真。' },
          { type: 'meta', target: 'morale', value: 3, feedback: '清单越列越短，心里的石头也一块块落了地。' },
        ],
        failureEffects: [
          { type: 'meta', target: 'fame', value: -3, feedback: '你在信堆里泡得太久，错过了几场关键的夏季联赛，名字从几个榜单上悄悄掉了下去。' },
        ],
      },
    ],
  },
  // {触发者:私人训练师 / 冲突:学校战术体系 vs 私人训练师的个人技术打磨 / 时机:赛季中}
  {
    id: 'hs_us_private_trainer',
    name: '两个训练计划',
    description: '一位带过几位 NBA 球员的私人训练师主动找到你，愿意每周单独带你两次。但你的高中教练认为，球队的战术体系才是你现阶段最该学的东西。',
    category: 'daily',
    rarity: 'uncommon',
    isGood: true,
    stage: ['highSchool'],
    region: 'usa',
    gamePhase: 'hs_season',
    weight: 1,
    minAge: 16,
    maxAge: 18,
    minSeasonInStage: 3,
    minOvr: 50,
    choices: [
      {
        text: '跟着私人训练师加练个人技术',
        dynamicProb: (p: Player) => clamp(0.50 + (p.attributes.shooting - 50) * 0.010, 0.25, 0.88),
        effects: [
          { type: 'attr', target: 'shooting', value: 3, feedback: '训练师把你的出手点抬高了三公分，现在你的跳投几乎没人干扰得到。' },
          { type: 'attr', target: 'ballControl', value: 2, feedback: '那些花掉你整个夏天的运球训练终于有了回报。' },
          { type: 'meta', target: 'fame', value: 6, feedback: '有人把你的训练片段传到网上，配文是"这孩子的脚步不像高中生"。' },
        ],
        failureEffects: [
          { type: 'meta', target: 'morale', value: -4, feedback: '教练把你摁在板凳上整整一节，理由是"球队战术不是给一个人画的"。' },
          { type: 'meta', target: 'discipline', value: -3, feedback: '两套训练计划互相拉扯，两边的进度都打了折扣。' },
        ],
      },
      {
        text: '以学校体系和战术执行为主',
        dynamicProb: (p: Player) => clamp(0.78 + (p.metaAttributes.morale - 60) * 0.006, 0.60, 0.94),
        effects: [
          { type: 'attr', target: 'playmaking', value: 2, feedback: '你把整个赛季泡在战术板上，现在你知道队友会在什么位置出现。' },
          { type: 'meta', target: 'discipline', value: 4, feedback: '教练把你的执行力当成了全队样板，队友开始跟着你的节奏跑位。' },
          { type: 'meta', target: 'morale', value: 3, feedback: '赢球和每个人都有关系——这种感觉比任何集锦都踏实。' },
        ],
        failureEffects: [
          { type: 'meta', target: 'morale', value: -3, feedback: '那位训练师转去邻州带了另一个孩子，你在视频里看到他的脚步进步神速。' },
          { type: 'meta', target: 'fame', value: -3, feedback: '少了那些炫技片段，你的名字在网上安静了不少。' },
        ],
      },
    ],
  },
  // {触发者:AAU教练 / 冲突:留本校 vs 转学篮球预科学校 / 时机:高三前}
  {
    id: 'hs_us_prep_school',
    name: '预科学校的资料',
    description: '你的 AAU 教练私下递给你一份篮球预科学校的资料：全国直播的赛程，每场场边都坐着几十位大学教练。代价是转学、住校，离开这支你从初二一起打到现在的队伍。',
    category: 'career',
    rarity: 'rare',
    isGood: true,
    stage: ['highSchool'],
    region: 'usa',
    gamePhase: 'hs_season',
    weight: 1,
    minAge: 17,
    maxAge: 18,
    minSeasonInStage: 3,
    minOvr: 58,
    maxTriggersPerCareer: 1,
    choices: [
      {
        text: '转学去预科学校，赌一个更大的舞台',
        dynamicProb: (p: Player) => clamp(0.45 + (p.ovr - 58) * 0.012, 0.20, 0.85),
        effects: [
          { type: 'meta', target: 'fame', value: 18, feedback: '预科学校的全国直播赛程让你一夜之间成了 recruiting 版块的常客，每场场边都站着一排大学教练。' },
          { type: 'marketValue', target: 'marketValue', value: 20, feedback: '曝光度带来实打实的关注，几家装备品牌开始联系你的家人。' },
          { type: 'attr', target: 'athleticism', value: 2, feedback: '队内训练强度远超你从前的高中，身体对抗每天都在逼你升级。' },
        ],
        failureEffects: [
          { type: 'meta', target: 'morale', value: -6, feedback: '你在新球队的替补席上坐了两个月，深夜的宿舍里你开始怀疑自己是不是离开了本该留下的地方。' },
          { type: 'meta', target: 'discipline', value: -4, feedback: '远离家之后没人再叫你起床，几次迟到让教练组对你的态度变了。' },
        ],
      },
      {
        text: '留在母校，和这帮人打完最后一年',
        dynamicProb: (p: Player) => clamp(0.80 + (p.metaAttributes.morale - 60) * 0.005, 0.62, 0.95),
        effects: [
          { type: 'meta', target: 'discipline', value: 5, feedback: '你在家乡球馆打完了最后一年，看台上坐着从初二起就来看你球的邻居。' },
          { type: 'meta', target: 'morale', value: 5, feedback: '队友把队长袖标交给你那天，更衣室里闹得比夺冠还凶。' },
          { type: 'attr', target: 'playmaking', value: 2, feedback: '作为球队唯一的焦点，你被迫学会了怎么让身边的人变得更好。' },
        ],
        failureEffects: [
          { type: 'meta', target: 'fame', value: -6, feedback: '预科学校的同龄人在这个赛季打出了全美级别的表现，榜单上你的名字被他们挤到了后面。' },
          { type: 'marketValue', target: 'marketValue', value: -8, feedback: '少了全国直播的曝光，几家原本有意向的品牌悄悄撤回了接触。' },
        ],
      },
    ],
  },
];
