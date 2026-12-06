// 本文件由 college.ts 按地区拆分而来，仅含美国大学（NCAA）事件数据，不含逻辑。
// 拆分（EF 拆分批）+ EF9 NCAA P1 第 1 批 +5 + NCAA P1 第 2 批 +4（纯增量）。
import type { GameEvent, Player } from '../../types';
import { clamp } from '../../utils/random';

export const COLLEGE_US_EVENTS: GameEvent[] = [
{
    id: 'ncaa_march_madness',
    name: '疯狂三月',
    description: '疯狂三月来了！全美都在关注NCAA锦标赛，你的球队作为高顺位种子进入了64强。',
    category: 'match',
    rarity: 'uncommon',
    isGood: true,
    stage: ['college'],
    region: 'usa',
    weight: 1,
    minAge: 18,
    maxAge: 22,
    minOvr: 45,
    choices: [
      {
        text: '在疯狂三月中全力以赴，每球必争',
        probability: 0.55,
        // 动态概率：NCAA 锦标赛基准线 65，高强度对抗下的爆发博弈
        dynamicProb: (p: Player) => {
          const ovr = p.ovr ?? 45;
          return clamp(0.45 + (ovr - 65) * 0.015, 0.15, 0.85);
        },
        effects: [
          { type: 'meta', target: 'fame', value: 22, feedback: '你在疯狂三月的舞台上天神下凡，率队一路过关斩将！全美媒体疯狂头条报道你的名字，选秀行情暴涨。' },
          { type: 'marketValue', target: 'marketValue', value: 18, feedback: '你的选秀/交易行情随之走高，身价看涨。' },
          { type: 'attr', target: 'playmaking', value: 3, feedback: '你在组织上的磨砺见到了成效，能力更上一层楼。' },
          { type: 'attr', target: 'shooting', value: 2, feedback: '你在投射上的磨砺见到了成效，能力更上一层楼。' },
        ],
        failureEffects: [
          { type: 'meta', target: 'fame', value: -5, feedback: '面对疯狂三月窒息的防守强度，你背负巨大压力发挥失常，球队遗憾止步首轮，球探对你在大场面的抗压能力产生了质疑。' },
          { type: 'meta', target: 'morale', value: -4 }
        ],
      },
      {
        text: '稳扎稳打，执行教练的战术安排',
        probability: 0.70,
        // 动态概率：团队稳健路线，NCAA 基准线 65，保底 35% 成功率
        dynamicProb: (p: Player) => {
          const ovr = p.ovr ?? 45;
          return clamp(0.55 + (ovr - 65) * 0.012, 0.35, 0.90);
        },
        effects: [
          { type: 'meta', target: 'fame', value: 8, feedback: '你的名气随着这件事进一步水涨船高，路人缘更胜以往。' },
          { type: 'attr', target: 'teamwork', value: 2, feedback: '你用极其成熟老练的团队打法帮助球队稳步前进，教练组对你在高压战术执行中的大局观赞不绝口。' },
          { type: 'attr', target: 'defense', value: 1, feedback: '你在防守上的磨砺见到了成效，能力更上一层楼。' },
          { type: 'marketValue', target: 'marketValue', value: 5, feedback: '你的选秀/交易行情随之走高，身价看涨。' },
        ],
        failureEffects: [
          { type: 'meta', target: 'fame', value: -2, feedback: '球队虽然赢球，但你略显平庸的数据未能吸引到足够的镁光灯，全美声量增长略显乏力。' }
        ],
      },
    ],
  },
{
    id: 'ncaa_combine_invite',
    name: 'Draft Combine邀请',
    description: '你收到了NBA选秀联合试训的正式邀请，这是所有新秀展示自己能力的最高舞台。',
    category: 'career',
    rarity: 'rare',
    isGood: true,
    stage: ['college'],
    region: 'usa',
    weight: 1,
    minAge: 20,
    maxAge: 22,
    minOvr: 55,
    choices: [
      {
        text: '在Combine中全力以赴，每个项目都拼尽全力',
        probability: 0.50,
        // 动态概率：联合试训门槛极高，基准线设为 70
        dynamicProb: (p: Player) => {
          const ovr = p.ovr ?? 50;
          return clamp(0.80 + (ovr - 70) * 0.012, 0.30, 0.98);
        },
        effects: [
          { type: 'marketValue', target: 'marketValue', value: 25, feedback: '你在联合试训的体测和对抗赛中震惊四座！各项身体天赋数据打破纪录，各大NBA球队管理层对你垂涎三尺。' },
          { type: 'meta', target: 'fame', value: 20, feedback: '你的名气随着这件事进一步水涨船高，路人缘更胜以往。' },
          { type: 'attr', target: 'athleticism', value: 2, feedback: '你在运动能力上的磨砺见到了成效，能力更上一层楼。' },
        ],
        failureEffects: [
          { type: 'marketValue', target: 'marketValue', value: -5, feedback: '高强度的连轴转体测让你略显疲态，个别核心动态天赋数据未达预期，让观战的NBA球探们微微摇头。' },
          { type: 'meta', target: 'morale', value: -3 }
        ],
      },
      {
        text: '选择性参加项目，保护身体避免受伤',
        probability: 0.70,
        // 动态概率：保守路线，基准线 70，保底 20%
        dynamicProb: (p: Player) => {
          const ovr = p.ovr ?? 50;
          return clamp(0.20 + (ovr - 70) * 0.008, 0.10, 0.50);
        },
        effects: [
          { type: 'marketValue', target: 'marketValue', value: 8, feedback: '你明智地规避了可能受伤的无氧高压项目，顺位稳中有升，展现出了超越年龄的成熟职业素养。' },
          { type: 'meta', target: 'fame', value: 5, feedback: '你的名气随着这件事进一步水涨船高，路人缘更胜以往。' },
          { type: 'meta', target: 'discipline', value: 1, feedback: '你在过程中磨炼了纪律性，更加职业自律。' },
        ],
        failureEffects: [
          { type: 'marketValue', target: 'marketValue', value: -4, feedback: '过分保守的选择让外界质疑你是否存在不可告人的缺陷，部分挑剔的球队选择将你从前排心仪名单中划除。' }
        ],
      },
    ],
  },
  {
    // Phase 4：One-and-Done 提前参选事件（仅美国路线）。
    // 触发前置：四星或五星 + OVR>66 + 尚未宣布参选（Q4 拍板门槛）。
    // 选“宣布参选”→ 置 declaredForDraft=true，随后 STAGE_TRANSITION_RULES 在大学 1-3 年内允许转入 draft。
    id: 'ncaa_early_declare',
    name: 'NBA 选秀前的抉择',
    description: '你的表现已经点燃了 NBA 球探的激情——多家媒体将你列为明年首轮热门。经纪团队递来了提前参选方案：跳过剩余大学赛季，直接冲击 NBA 选秀。',
    category: 'career',
    rarity: 'epic',
    isGood: true,
    stage: ['college'],
    region: 'usa',
    gamePhase: 'regular_season',
    weight: 1,
    minAge: 19,
    maxAge: 21,
    minSeasonInStage: 1,
    condition: (p: Player) => {
      const peak = p.usRecruit?.peakStarRating ?? 0;
      return p.origin.region === 'usa' && !p.declaredForDraft && (peak === 4 || peak === 5) && p.ovr > 66;
    },
    choices: [
      {
        text: '宣布参加 NBA 选秀，走 One-and-Done 路线',
        probability: 1,
        effects: [
          { type: 'declareDraft', target: 'draft', value: 1, feedback: '你正式宣布参加 NBA 选秀！聚光灯从 NCAA 转向了麦迪逊广场花园——是时候去更大的舞台了。' },
        ],
      },
      {
        text: '再打磨一年，大二继续征战 NCAA',
        probability: 1,
        effects: [
          { type: 'attr', target: 'shooting', value: 2, feedback: '留在学校的那一年，你把投篮练成了招牌。' },
          { type: 'meta', target: 'fame', value: 3, feedback: '你决定留校继续征战 NCAA，打磨技术的同时让球探更坚定地记住你。' },
        ],
      },
    ],
  },
{
    // {主题三要素：微观经济学期中考 / 考试与三连客撞期、随队考还是缓考 / 二月期中周}
    id: 'ncaa_midterm_road_trip',
    name: '期中周的客场大巴',
    description: '微观经济学把期中考定在周三上午——那天你们要飞去客场打背靠背的第一场。学术助理把两份表格推到你面前：随队考试申请，或者缓考申请。大巴今晚八点发车，你自己挑。',
    category: 'daily',
    rarity: 'common',
    isGood: false,
    stage: ['college'],
    region: 'usa',
    weight: 1,
    minAge: 19,
    maxAge: 22,
    maxTriggersPerCareer: 1,
    choices: [
      {
        text: '签随队考试：大巴上刷完提纲，落地考试当晚照常首发',
        probability: 0.55,
        // 动态概率：连轴转看球商与自律。大学基准线设为 60。
        dynamicProb: (p: Player) => {
          const score = (p.attributes?.playmaking ?? 50) * 0.5 + (p.discipline ?? 50) * 0.5;
          return clamp(0.55 + (score - 60) * 0.012, 0.20, 0.92);
        },
        effects: [
          { type: 'attr', target: 'playmaking', value: 2, feedback: '飞机落地前刷完最后一章，那晚你的脑子反而比平时清醒——看了三季的挡拆录像，突然就明白弱侧该怎么跑了。' },
          { type: 'meta', target: 'discipline', value: 4, feedback: '教授在卷子角落批了句「bus warrior」，62分。递还卷子时他顿了一下，在背面顺手画了张战术板。' },
          { type: 'meta', target: 'fame', value: 6, feedback: '跟队记者把「在飞机上考期中」写进了专栏，配图是你摊在小桌板上的卷子。' },
        ],
        failureEffects: [
          { type: 'meta', target: 'health', value: -4, feedback: '落地考完试只睡了四个钟头。背靠背第二场你的腿灌了沙，第四节两次折返都没跟上去。' },
          { type: 'meta', target: 'morale', value: -2, feedback: '59分，差一分。回程大巴上你盯着窗外翻提纲，一个字也看不进去。' },
        ],
      },
      {
        text: '签缓考申请：先打完三连客，期末周前补考',
        probability: 0.75,
        // 动态概率：专心打球看手感与自律。大学基准线设为 60。
        dynamicProb: (p: Player) => {
          const score = (p.attributes?.shooting ?? 50) * 0.6 + (p.discipline ?? 50) * 0.4;
          return clamp(0.75 + (score - 60) * 0.010, 0.40, 0.95);
        },
        effects: [
          { type: 'attr', target: 'shooting', value: 2, feedback: '不用在飞机上分心，三连客你的真实命中率是56%。第三场赛后，球探席那本笔记本往后翻了一页。' },
          { type: 'meta', target: 'morale', value: 3, feedback: '回程大巴放比赛回放，你靠着车窗睡了一路——三个星期以来睡得最沉的一觉。' },
          { type: 'meta', target: 'fame', value: 5, feedback: '「客场先生」的名号在本地论坛传开了：三场客场，场均二十一分。' },
        ],
        failureEffects: [
          { type: 'meta', target: 'discipline', value: -3, feedback: '缓考被排进期末周，和另一门挤在同一个两天。教授邮件的末尾是：「下次自己提前规划。」' },
          { type: 'meta', target: 'morale', value: -2, feedback: '第二场客场你十三投三中。回酒店的路上你一直在想，是不是把太多事堆到了一块儿。' },
        ],
      },
    ],
  },
{
    // {主题三要素：同位置五星新生 / 首发轮换之争 / 秋季训练营第一周}
    id: 'ncaa_freshman_star_rival',
    name: '更衣柜对面的新球鞋',
    description: '媒体日，你更衣柜对面多了一个名字——今年全美排名前五的新生，打的正是你的位置。他的装备箱还没拆完，三双崭新的球鞋码得整整齐齐。教练在白板前站了很久，把首发名单那一栏擦了，又没写。',
    category: 'daily',
    rarity: 'common',
    isGood: false,
    stage: ['college'],
    region: 'usa',
    weight: 1,
    minAge: 19,
    maxAge: 22,
    minSeasonInStage: 1,
    maxTriggersPerCareer: 1,
    choices: [
      {
        text: '训练营加练对抗，把首发抢回来',
        probability: 0.50,
        // 动态概率：正面抢位看防守与运动能力。大学基准线设为 60。
        dynamicProb: (p: Player) => {
          const score = (p.attributes?.defense ?? 50) * 0.5 + (p.attributes?.athleticism ?? 50) * 0.5;
          return clamp(0.50 + (score - 60) * 0.015, 0.15, 0.92);
        },
        effects: [
          { type: 'attr', target: 'defense', value: 2, feedback: '连着五天加练一对一，他每个试探步都被你逼到了边线。媒体日结束，教练把你的名字重新写回了白板第一行。' },
          { type: 'meta', target: 'fame', value: 6, feedback: '校园版开季前瞻的头条就是这场队内竞争：「老兵没打算让位。」' },
          { type: 'meta', target: 'morale', value: 2, feedback: '赢下首发那天，你在更衣柜前坐了十分钟才去洗澡——这五天加练的每一组折返都值了。' },
        ],
        failureEffects: [
          { type: 'meta', target: 'morale', value: -3, feedback: '红蓝对抗赛他在你头上拿了18分。第二天白板上，你的名字挪到了第二行。' },
          { type: 'meta', target: 'fame', value: -2, feedback: '解说在直播里说「这孩子的天赋藏不住」，镜头扫过替补席，在你身上停了半秒。' },
        ],
      },
      {
        text: '带他看录像，把首发之争变成传帮带',
        probability: 0.80,
        // 动态概率：以老带新看球商与心态。大学基准线设为 60。
        dynamicProb: (p: Player) => {
          const score = (p.attributes?.playmaking ?? 50) * 0.5 + (p.metaAttributes?.morale ?? 50) * 0.5;
          return clamp(0.80 + (score - 60) * 0.010, 0.40, 0.95);
        },
        effects: [
          { type: 'attr', target: 'playmaking', value: 2, feedback: '给新人讲挡拆的十种变化，讲第二遍的时候你自己先通了——原来你一直只打其中两种。' },
          { type: 'meta', target: 'discipline', value: 3, feedback: '教练把你们俩的录像课排进了每周日程。他在笔记里写：愿意教人的老将，比只会抢的老将值钱。' },
          { type: 'meta', target: 'fame', value: 5, feedback: '开季首战你们俩同场19分钟，互相喂出6次助攻。跟队记者的标题是「这对后场不像第一次搭档」。' },
        ],
        failureEffects: [
          { type: 'meta', target: 'fame', value: -4, feedback: '你把半季的录像讲给他听，两周后他进了首发。解说词是：「新人的成熟速度惊人。」' },
          { type: 'meta', target: 'morale', value: -2, feedback: '他礼貌地道了谢，抱走了那盘录像。你在剪辑室坐到熄灯，不知道教的那些算不算喂了对手。' },
        ],
      },
    ],
  },
{
    // {主题三要素：球衣退役的名宿校友 / 更衣室夜谈与传承 / 主场两连败当晚}
    id: 'ncaa_alumni_visit',
    name: '退役球衣的主人',
    description: '主场两连败，更衣室没人说话。器械间的门开了——球馆横梁上那件退役球衣的主人走了进来，队史得分王。他没去找教练，径直坐到你旁边的长椅上，指了指大屏幕上还没关的比分：「我在这块地板上输过四十场。想聊聊？」',
    category: 'daily',
    rarity: 'common',
    isGood: true,
    stage: ['college'],
    region: 'usa',
    weight: 1,
    minAge: 19,
    maxAge: 22,
    maxTriggersPerCareer: 1,
    choices: [
      {
        text: '留下来听他讲那件球衣的事',
        probability: 0.70,
        // 动态概率：夜谈有没有收获看球商与心态。大学基准线设为 60。
        dynamicProb: (p: Player) => {
          const score = (p.attributes?.playmaking ?? 50) * 0.6 + (p.metaAttributes?.morale ?? 50) * 0.4;
          return clamp(0.70 + (score - 60) * 0.012, 0.30, 0.94);
        },
        effects: [
          { type: 'attr', target: 'playmaking', value: 2, feedback: '聊了一晚上挡拆时机。他说「别数防守人的脚，数队友的」——下一场你送出九次助攻，六个是这么传的。' },
          { type: 'meta', target: 'morale', value: 3, feedback: '走之前他把两连败总结成一句话：「输球不可怕，可怕的是输得没数。」那晚你睡了这周唯一一个好觉。' },
          { type: 'meta', target: 'fame', value: 5, feedback: '有工作人员拍下你们坐在长椅上的背影发到官推，配文只有一个词：「传承」。' },
        ],
        failureEffects: [
          { type: 'meta', target: 'morale', value: -2, feedback: '他讲的那些你一句也没敢接——你才打了两年首发。散场合了张影，照片里你的笑比输球还勉强。' },
          { type: 'meta', target: 'fame', value: -2, feedback: '官推发的合影底下，热评第一是「他还配不上跟名宿同框」。你把手机扣在了柜子上。' },
        ],
      },
      {
        text: '把剪辑好的自己的录像带过去请教',
        probability: 0.60,
        // 动态概率：带着问题去请教看手感与自律。大学基准线设为 60。
        dynamicProb: (p: Player) => {
          const score = (p.attributes?.shooting ?? 50) * 0.6 + (p.discipline ?? 50) * 0.4;
          return clamp(0.60 + (score - 60) * 0.012, 0.25, 0.93);
        },
        effects: [
          { type: 'attr', target: 'shooting', value: 2, feedback: '他把你的出手看了三遍，指着屏幕：「接球前那半步垫步，省掉。」照改之后，你的接球跳投快了半拍。' },
          { type: 'meta', target: 'discipline', value: 3, feedback: '他留下一句话：「把剪辑当作业交，我每两周看一次。」你真的一次没断。' },
          { type: 'meta', target: 'fame', value: 5, feedback: '名宿在校友日采访里点名了你：「那孩子带着自己的录像本来找我，这很少见。」' },
        ],
        failureEffects: [
          { type: 'meta', target: 'morale', value: -3, feedback: '他快进了大半，只挑出两个回合：「你的问题不在投篮，在选位。」剩下的时间他都在跟助教聊别的事。' },
          { type: 'meta', target: 'fame', value: -2, feedback: '第二天训练馆里传遍了「名宿没看上他」的版本，比你剪辑的录像传得快多了。' },
        ],
      },
    ],
  },
{
    // {主题三要素：分区锦标赛决赛 / 气泡区球队赢球进疯三输球赛季报销 / 三月分区决赛夜}
    id: 'ncaa_conference_ticket_war',
    name: '最后一张门票',
    description: '分区锦标赛决赛。你们整个赛季都在气泡区边缘——今晚赢了，自动晋级疯狂三月；输了，就只能明天守着直播看别人念名单。球馆座无虚席，球探席临时加了两排椅子。',
    category: 'match',
    rarity: 'uncommon',
    isGood: true,
    stage: ['college'],
    region: 'usa',
    weight: 1,
    minAge: 19,
    maxAge: 22,
    minOvr: 50,
    maxTriggersPerCareer: 1,
    choices: [
      {
        text: '末节把球权要过来，自己终结这场比赛',
        probability: 0.50,
        // 动态概率：接管比赛看终结硬度与运动能力。大学基准线设为 60。
        dynamicProb: (p: Player) => {
          const score = (p.attributes?.finishing ?? 50) * 0.5 + (p.attributes?.athleticism ?? 50) * 0.5;
          return clamp(0.50 + (score - 60) * 0.015, 0.15, 0.92);
        },
        effects: [
          { type: 'attr', target: 'finishing', value: 3, feedback: '末节你连拿14分，最后两分钟三次冲击篮筐全部打进。终场哨响时，解说把你的名字都喊劈了。' },
          { type: 'meta', target: 'fame', value: 15, feedback: '「bubble burst」——当晚全美的集锦都在放你的第四节。你剪寸头的照片登上了疯三前瞻的封面。' },
          { type: 'marketValue', target: 'marketValue', value: 15, feedback: '球探席散场时，有三个人特意绕到更衣室门口，跟助教要了你的电话。' },
        ],
        failureEffects: [
          { type: 'meta', target: 'fame', value: -6, feedback: '最后那记强攻被帽出界，你们输了四分。赛后采访的话筒递过来，你说了半句就停住了。' },
          { type: 'meta', target: 'morale', value: -5, feedback: '更衣室没人换衣服。大巴发动的时候，还有队友穿着球衣坐在位置上。' },
          { type: 'marketValue', target: 'marketValue', value: -6, feedback: '球探报告更新了一行：「关键时刻决策存疑。」两家原本约好面谈的球队取消了行程。' },
        ],
      },
      {
        text: '执行战术，让球在关键回合找到最合理的人',
        probability: 0.65,
        // 动态概率：体系打法看组织与防守。大学基准线设为 60。
        dynamicProb: (p: Player) => {
          const score = (p.attributes?.playmaking ?? 50) * 0.5 + (p.attributes?.defense ?? 50) * 0.5;
          return clamp(0.65 + (score - 60) * 0.010, 0.30, 0.95);
        },
        effects: [
          { type: 'attr', target: 'playmaking', value: 3, feedback: '最后五分钟你送出四次助攻、零失误，教练画的三套战术你一个字不错地带到了场上。' },
          { type: 'meta', target: 'fame', value: 8, feedback: '「赢球的正确方式」上了本地台的旗舰节目——镜头里你没得分，但你站上罚球线时全场都在喊你的名字。' },
          { type: 'marketValue', target: 'marketValue', value: 10, feedback: '一位NBA球探在报告里写：「大学赢球体系里最值得信任的那类控卫。」' },
        ],
        failureEffects: [
          { type: 'meta', target: 'fame', value: -3, feedback: '战术最后没打成——你要的那记回传被断了。解说委婉地说「执行得不够坚决」。' },
          { type: 'meta', target: 'morale', value: -3, feedback: '赛后教练把战术板摔进了柜子。你反复回想那个回合：是不是该自己来。' },
        ],
      },
    ],
  },
{
    // {主题三要素：本地汉堡连锁 NIL 营销团队 / 小额代言合同与赛季专注的取舍 / 一月常规赛中段}
    id: 'ncaa_nil_deal',
    name: '灯箱上的笑脸',
    description: '本地汉堡连锁的营销总监在训练馆外等了你二十分钟。NIL 合同摊在副驾驶座上：三支本地广告、一组门店灯箱照片，钱不多，但那是你的名字第一次能直接换成钱。「周五前要答复，孩子。练球归练球，这是生意。」',
    category: 'opportunity',
    rarity: 'uncommon',
    isGood: true,
    stage: ['college'],
    region: 'usa',
    weight: 1,
    minAge: 19,
    maxAge: 22,
    minOvr: 50,
    maxTriggersPerCareer: 1,
    choices: [
      {
        text: '签下合同，把笑脸印上门店灯箱',
        probability: 0.60,
        // 动态概率：代言效果看名气与曝光度。大学基准线设为 60。
        dynamicProb: (p: Player) => {
          const score = (p.metaAttributes?.fame ?? 30) * 0.6 + (p.metaAttributes?.morale ?? 50) * 0.4;
          return clamp(0.60 + (score - 60) * 0.012, 0.15, 0.92);
        },
        effects: [
          { type: 'wealth', target: 'wealth', value: 8, feedback: '钱打进了账户。不多，但你在灯箱前站了十分钟，拍了张照发给妈妈。' },
          { type: 'meta', target: 'fame', value: 12, feedback: '广告在本地台黄金档轮播，门店推出「球星套餐」。客场都有人举着灯箱照找你签名。' },
          { type: 'marketValue', target: 'marketValue', value: 12, feedback: '品牌方的物料里第一次印上了你的名字和大学，经纪公司把这页裁下来存了档。' },
          { type: 'attr', target: 'shooting', value: 1, feedback: '拍摄占了三个训练日下午——但场馆只留给你一个人。你把广告里那个接球跳投，练了两百遍。' },
        ],
        failureEffects: [
          { type: 'meta', target: 'fame', value: -5, feedback: '广告播出当晚，你的口音成了本地论坛的梗图。门店经理委婉地说，这个月销量「没什么变化」。' },
          { type: 'meta', target: 'morale', value: -3, feedback: '队友在更衣室学你广告里的台词。没什么恶意，但你听着脸上发烧。' },
          { type: 'marketValue', target: 'marketValue', value: -4, feedback: '一位球探被问到这条广告时笑了：「先把球打好，孩子。」' },
        ],
      },
      {
        text: '婉拒，把整个赛季押在球场上',
        probability: 0.70,
        // 动态概率：用表现回应看手感与自律。大学基准线设为 60。
        dynamicProb: (p: Player) => {
          const score = (p.attributes?.shooting ?? 50) * 0.5 + (p.discipline ?? 50) * 0.5;
          return clamp(0.70 + (score - 60) * 0.010, 0.35, 0.95);
        },
        effects: [
          { type: 'attr', target: 'shooting', value: 3, feedback: '婉拒的那个周五，你加练到熄灯。接下来的六场比赛，你的三分从31%爬到了45%。' },
          { type: 'meta', target: 'discipline', value: 4, feedback: '教练听说了这件事，没表扬你，只是把你的名字加进了每天早六点的投篮小组——那组里全是想进NBA的人。' },
          { type: 'marketValue', target: 'marketValue', value: 12, feedback: '「拒绝代言专注赛季」成了跟队报道里的一句注脚。球探报告里，它出现在「性格」那一栏。' },
        ],
        failureEffects: [
          { type: 'marketValue', target: 'marketValue', value: -5, feedback: '婉拒后的那波比赛你手感冰凉。没人再提那份合同，也没人再提你。' },
          { type: 'meta', target: 'morale', value: -3, feedback: '经纪团队收起合同时没说什么。两周后，队里另一个新生签了同一家的单子。' },
        ],
      },
    ],
  },
{
    // {主题三要素：主教练本人被 NBA 挖角 / 教练去留未定时要不要公开站队 / 一月分区客场之旅途中}
    id: 'ncaa_coach_nba_rumor',
    name: '录像课上的空椅子',
    description: '客场更衣室的电视放着明晚对手的集锦，本地台的直播却在中场休息时提了一句：有 NBA 球队想挖走你们的主教练去当首席助教。助教把明天的战术板擦了又写。教练迟到了七分钟，进门时手里还攥着没挂断的手机。全队都在看你怎么反应。',
    category: 'daily',
    rarity: 'uncommon',
    isGood: false,
    stage: ['college'],
    region: 'usa',
    weight: 1,
    minAge: 19,
    maxAge: 22,
    minOvr: 45,
    maxTriggersPerCareer: 1,
    choices: [
      {
        text: '赛后采访里公开表态：我们为他打球',
        probability: 0.55,
        // 动态概率：公开站队看更衣室分量与心态。大学基准线设为 60。
        dynamicProb: (p: Player) => {
          const score = (p.metaAttributes?.fame ?? 30) * 0.5 + (p.metaAttributes?.morale ?? 50) * 0.5;
          return clamp(0.55 + (score - 60) * 0.012, 0.20, 0.92);
        },
        effects: [
          { type: 'attr', target: 'playmaking', value: 2, feedback: '更衣室那几天没人先开口，是你先开的。月末的队内会议上，队友落位前开始习惯先看一眼你的位置。' },
          { type: 'meta', target: 'fame', value: 8, feedback: '"球员公开挽留主帅"的片段被剪进了全国早间节目。你那句"我们为他打球"成了那一周的大学篮球热词。' },
          { type: 'meta', target: 'morale', value: 4, feedback: '教练把你单独留下来，只说了一句"这话我记着"。第二天首发名单上，你的位置没动。' },
        ],
        failureEffects: [
          { type: 'meta', target: 'morale', value: -4, feedback: '采访播出的第三天，教练去了那支 NBA 球队。新帅到任的第一堂训练课，带过来的助教名单里没有一个人认识你。' },
          { type: 'meta', target: 'fame', value: -3, feedback: '你在全国节目上替一个已经走掉的人说话。本地论坛开始管你叫"前任留下的人"。' },
        ],
      },
      {
        text: '不掺和，把录像课和训练照常做完',
        probability: 0.75,
        // 动态概率：稳住自己看自律与防守执行。大学基准线设为 60。
        dynamicProb: (p: Player) => {
          const score = (p.discipline ?? 50) * 0.5 + (p.attributes?.defense ?? 50) * 0.5;
          return clamp(0.75 + (score - 60) * 0.010, 0.40, 0.95);
        },
        effects: [
          { type: 'attr', target: 'defense', value: 2, feedback: '传闻闹得最凶那一周，你每天多留半小时看对手的挡拆起手式。月末三场，你的对位人场均只拿到九分。' },
          { type: 'meta', target: 'discipline', value: 4, feedback: '助教接管训练的第一天，全队只有你提前二十分钟到场。他在本子上写了点什么，没给你看。' },
          { type: 'meta', target: 'morale', value: 2, feedback: '教练走没走还没定，但你已经把下个月的训练计划贴在柜门内侧，一格一格填满了。' },
        ],
        failureEffects: [
          { type: 'meta', target: 'morale', value: -3, feedback: '教练留了下来。他没提那次采访，但录像课上开始更多地点别人的名字起来回答问题。' },
          { type: 'meta', target: 'fame', value: -2, feedback: '你什么都没说，也就什么都没被记住。赛季总结那篇长文里，你的名字只在数据表里出现过一次。' },
        ],
      },
    ],
  },
{
    // {主题三要素：高中时期的老助教（如今在另一所学校） / 进转学 portal 换出场时间 vs 留校守住已打下的位置 / 赛季结束后 portal 开启的头三十天}
    id: 'ncaa_transfer_portal',
    name: '凌晨发来的定位',
    description: '赛季结束第三天，转学 portal 开了。凌晨一点，你高中时的助理教练发来一条定位——他去年去了另一所学校，那边的先发后卫刚宣布参选。"这里空出来三十二分钟，"语音里背景是球馆的回声，"但周五之前我得给人家回话。"',
    category: 'daily',
    rarity: 'rare',
    isGood: true,
    stage: ['college'],
    region: 'usa',
    weight: 1,
    minAge: 19,
    maxAge: 22,
    minOvr: 45,
    minSeasonInStage: 2,
    maxTriggersPerCareer: 1,
    choices: [
      {
        text: '把名字放进 portal，去接那三十二分钟',
        probability: 0.50,
        // 动态概率：换校兑现出场时间看终结与运动能力。大学基准线设为 60。
        dynamicProb: (p: Player) => {
          const score = (p.attributes?.finishing ?? 50) * 0.5 + (p.attributes?.athleticism ?? 50) * 0.5;
          return clamp(0.50 + (score - 60) * 0.015, 0.15, 0.92);
        },
        effects: [
          { type: 'attr', target: 'finishing', value: 2, feedback: '新体系给你留的那条突破路线，你一个赛季走了两百多遍。到二月，你的篮下命中率是百分之六十一。' },
          { type: 'meta', target: 'fame', value: 14, feedback: '办完手续那天就有三家媒体写了长文。赛季揭幕夜，你穿着新球衣走上地板的照片登在了封面。' },
          { type: 'marketValue', target: 'marketValue', value: 14, feedback: '球探开始出现在你的每一个主场。出场时间换来的数据，是大学篮球里最硬的通行证。' },
        ],
        failureEffects: [
          { type: 'meta', target: 'morale', value: -5, feedback: '新队友在更衣室里客气得过分。三个月过去，你还是那个"转学来的"，球到了你手里也只停一秒就被要回去。' },
          { type: 'meta', target: 'fame', value: -5, feedback: '揭幕战你打了十一分钟，三次出手全丢。看台上有人举着牌子，上面写着"还是回去吧"。' },
          { type: 'marketValue', target: 'marketValue', value: -6, feedback: '球探报告里多了一行：「转学后化学反应存疑，建议再观察一年。」' },
        ],
      },
      {
        text: '留校，把这一年已经打下来的位置守住',
        probability: 0.75,
        // 动态概率：留校补短板看手感与自律。大学基准线设为 60。
        dynamicProb: (p: Player) => {
          const score = (p.attributes?.shooting ?? 50) * 0.5 + (p.discipline ?? 50) * 0.5;
          return clamp(0.75 + (score - 60) * 0.010, 0.40, 0.95);
        },
        effects: [
          { type: 'attr', target: 'shooting', value: 2, feedback: '留下来的那个夏天，你把上赛季投丢的三百多个球剪成一条片子，一遍遍看到能背下每个回合的秒数。' },
          { type: 'meta', target: 'discipline', value: 4, feedback: '教练把你的名字写进了每周投篮小组的名单——那组里只有三个人，全是他打算一直用的。' },
          { type: 'marketValue', target: 'marketValue', value: 10, feedback: '球探报告里"稳定性"那一栏被圈了一下。有位经理在采访里说，他们喜欢在一个地方待得住的球员。' },
        ],
        failureEffects: [
          { type: 'meta', target: 'morale', value: -3, feedback: '你没走，但教练组从 portal 里签了两个老生。十一月，你的出场时间掉了六分钟。' },
          { type: 'meta', target: 'fame', value: -3, feedback: '留校的消息没人报道。新赛季的前瞻长文里，你的名字从第一页挪到了第三页。' },
        ],
      },
    ],
  },
{
    // {主题三要素：主教练与球队 NBA 球探联络人（三方闭门会议） / 行情崩盘后的救市路径：跑遍各队单独试训 vs 撤回名字回校补一年 / 选秀撤回截止日前一周}
    id: 'ncaa_draft_stock_meeting',
    name: '模拟选秀上的第二个名字',
    description: '办公室白板上并排贴着三份模拟选秀。三周前你的名字还在乐透区中间，今天最新那份里你在次轮四十位——后面跟着一个括号：待观察。主教练关上门，球探联络人把一叠各队的试训邀请推到你面前："接下来三周跑完这十一家，或者今天把名字撤回来。你自己挑。"',
    category: 'opportunity',
    rarity: 'rare',
    isGood: false,
    stage: ['college'],
    region: 'usa',
    weight: 1,
    minAge: 19,
    maxAge: 22,
    minOvr: 50,
    minSeasonInStage: 2,
    maxTriggersPerCareer: 1,
    choices: [
      {
        text: '保留名字，三周跑完十一家球队的单独试训',
        probability: 0.50,
        // 动态概率：连轴试训看身体天赋与自律。大学基准线设为 60。
        dynamicProb: (p: Player) => {
          const score = (p.attributes?.athleticism ?? 50) * 0.6 + (p.discipline ?? 50) * 0.4;
          return clamp(0.50 + (score - 60) * 0.015, 0.15, 0.90);
        },
        effects: [
          { type: 'attr', target: 'athleticism', value: 3, feedback: '十一家试训，十一次折返跑和垂直起跳。第三周在芝加哥测出的助跑弹跳，比你联合试训那天高了七厘米。' },
          { type: 'marketValue', target: 'marketValue', value: 25, feedback: '最后一家试训结束的那个下午，一位总经理给你的经纪人打了电话。你的名字重新回到了首轮讨论里。' },
          { type: 'meta', target: 'fame', value: 10, feedback: '"三周十一队"被写成了选秀前的专栏故事，标题是《他把自己重新推销了一遍》。' },
        ],
        failureEffects: [
          { type: 'meta', target: 'health', value: -5, feedback: '第十九天，你在第四家的试训里拉伤了股四头肌。剩下七家，你只能坐着看完别人跑你本来要跑的项目。' },
          { type: 'meta', target: 'morale', value: -5, feedback: '撤回截止日那天，你的名字还在次轮。你坐在那家球馆的看台最后一排，把手机关了三个小时。' },
          { type: 'marketValue', target: 'marketValue', value: -10, feedback: '球探报告更新了一行：「连轴转试训导致状态与身体同时下滑，风险评级上调。」' },
        ],
      },
      {
        text: '撤回名字，回校把球探圈出来的那两项短板补一年',
        probability: 0.75,
        // 动态概率：沉住气补短板看手感与自律。大学基准线设为 60。
        dynamicProb: (p: Player) => {
          const score = (p.attributes?.shooting ?? 50) * 0.6 + (p.discipline ?? 50) * 0.4;
          return clamp(0.75 + (score - 60) * 0.010, 0.40, 0.95);
        },
        effects: [
          { type: 'attr', target: 'shooting', value: 3, feedback: '球探圈出的第一项就是投射。回校那一年你每天投进四百个接球跳投，赛季末三分命中率停在41%。' },
          { type: 'meta', target: 'discipline', value: 4, feedback: '你把那三份模拟选秀打印出来贴在训练馆的柜门上。每天八点到，每晚最后一个走，一整年没断过。' },
          { type: 'marketValue', target: 'marketValue', value: 12, feedback: '第二年你的名字重新回到模拟选秀，位置比崩盘之前还高六位。有人把这段写成"沉住气"的样本。' },
        ],
        failureEffects: [
          { type: 'meta', target: 'fame', value: -5, feedback: '撤回名字的消息当天就传开了。有人把它解读成"他自己知道不够格"。' },
          { type: 'meta', target: 'morale', value: -4, feedback: '留校那年球队战绩更差，你的数据也没涨多少。三份模拟选秀还贴在柜门上，纸边已经卷了。' },
        ],
      },
    ],
  },
{
    // {主题三要素：助理教练（在酒店走廊撞见你） / 宵禁违纪的处罚：全队面前认下 vs 私下求情按队规处理 / 分区客场早场比赛前夜}
    id: 'ncaa_curfew_violation',
    name: '凌晨一点的走廊地毯',
    description: '分区客场，球队住进城郊那家铺厚地毯的酒店。教练组把宵禁定在十一点——明早十点开球，是这赛季唯一的早场。十点四十，你高中队友发来定位，他开了两个小时车来看你，人已经站在酒店大堂。你下去待了十九分钟。回房时，助理教练端着一桶冰站在你门口。',
    category: 'discipline',
    rarity: 'common',
    isGood: false,
    stage: ['college'],
    region: 'usa',
    weight: 1,
    minAge: 19,
    maxAge: 22,
    minOvr: 45,
    maxTriggersPerCareer: 1,
    choices: [
      {
        text: '第二天早会当着全队认下来，处罚照单全收',
        probability: 0.50,
        // 动态概率：当众认罚看自律与心态。大学基准线设为 60。
        dynamicProb: (p: Player) => {
          const score = (p.discipline ?? 50) * 0.6 + (p.metaAttributes?.morale ?? 50) * 0.4;
          return clamp(0.50 + (score - 60) * 0.015, 0.15, 0.92);
        },
        effects: [
          { type: 'attr', target: 'defense', value: 3, feedback: '助教罚你跟着他练了一周一对一滑步，每天四十分钟。第二个月，你的对位防守数据是全队最好的一份。' },
          { type: 'meta', target: 'discipline', value: 5, feedback: '你站起来那一刻更衣室安静了十秒。主教练没说话，把罚款单折了两折放进了口袋。' },
          { type: 'meta', target: 'morale', value: 2, feedback: '散会后有两个老生过来拍你的肩。其中一个说，去年他干过一样的事，没敢站起来。' },
        ],
        failureEffects: [
          { type: 'meta', target: 'morale', value: -5, feedback: '你站起来了，早场也没让你上。四十分钟里你穿着训练服坐在板凳最末端，全场一万两千人，解说念了三次首发名单。' },
          { type: 'meta', target: 'fame', value: -4, feedback: '早场转播的镜头扫过替补席，在你身上停了两秒。赛后通稿里，你的缺席是唯一的疑问。' },
        ],
      },
      {
        text: '敲开主教练的房门说明情况，请求按队规私下处理',
        probability: 0.75,
        // 动态概率：私下沟通看自律与心态。大学基准线设为 60。
        dynamicProb: (p: Player) => {
          const score = (p.discipline ?? 50) * 0.5 + (p.metaAttributes?.morale ?? 50) * 0.5;
          return clamp(0.75 + (score - 60) * 0.010, 0.35, 0.95);
        },
        effects: [
          { type: 'attr', target: 'shooting', value: 2, feedback: '处罚是连着十天早上六点的罚球线加练，每天五百个。第二个月你的罚球命中率从68%涨到了84%。' },
          { type: 'meta', target: 'discipline', value: 3, feedback: '他听完只问了一句"几点回的房"，然后在本子上记了个时间。之后每次客场，他都会看一眼你的房门。' },
          { type: 'meta', target: 'morale', value: 2, feedback: '早场你打了二十九分钟，走下场时助教递过来一瓶水，什么也没提。' },
        ],
        failureEffects: [
          { type: 'meta', target: 'discipline', value: -4, feedback: '主教练把门关上了。第二天全队早会，助教念宵禁记录，你的名字在第二个。' },
          { type: 'meta', target: 'fame', value: -3, feedback: '那之后队里传开一个说法：出了事，你会去找教练谈条件。' },
        ],
      },
    ],
  },
];
