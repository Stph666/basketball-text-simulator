// 本文件由 config/events.ts 按阶段/路线拆分而来，仅含事件数据，不含逻辑。
// 2026-08-30 二次拆分：新秀阶段事件 -> nbaRookie.ts；季后赛/总决赛主题事件 -> nbaPlayoff.ts。
// 本文件保留 NBA 常规赛 / 赛季中主题事件（全明星、MVP、交易、伤病、合同年、纪录、国家队、老将等）。
import type { GameEvent, Player } from '../../types';
import { clamp } from '../../utils/random';

export const NBA_EVENTS: GameEvent[] = [
{
  id: 'nba_allstar',
  name: '全明星',
  description: '你被球迷和教练投票选入NBA全明星赛！这是所有篮球运动员梦寐以求的荣誉。',
  category: 'career',
  rarity: 'rare',
  isGood: true,
  stage: ['nba'],
  weight: 1,
  minAge: 22,
  maxAge: 35,
  minOvr: 82,
  choices: [
    {
      text: '在全明星赛上火力全开，全力争夺MVP奖杯',
      probability: 0.60,
      dynamicProb: (p: Player) => {
        const score = ((p.attributes?.shooting ?? 50) + (p.attributes?.athleticism ?? 50)) / 2;
        return clamp(0.60 + (score - 60) * 0.015, 0.15, 0.95);
      },
      effects: [
        { type: 'honor', target: 'allstar', value: 1, feedback: '这件事对你产生了积极影响。' },
        { type: 'meta', target: 'fame', value: 30, feedback: '你在全明星赛上大放异彩，砍下全场最高分捧起MVP奖杯！全世界都记住了你的名字。' },
        { type: 'marketValue', target: 'marketValue', value: 15, feedback: '你的选秀/交易行情随之走高，身价看涨。' },
        { type: 'wealth', target: 'wealth', value: 20, feedback: '真金白银落袋，你的财务状况更加宽裕。' },
        { type: 'meta', target: 'morale', value: 8, feedback: '良好的结果让你心情大好，竞技斗志愈发昂扬。' },
      ],
      failureEffects: [
        { type: 'meta', target: 'health', value: -8, feedback: '你太想表现自己导致体能分配失衡，下半场彻底哑火，与MVP失之交臂且身体极度疲劳。' }
      ],
    },
    {
      text: '享受全明星周末，和顶级球星交流学习',
      probability: 0.80,
      dynamicProb: (p: Player) => {
        const score = p.attributes?.playmaking ?? 50;
        return clamp(0.80 + (score - 60) * 0.01, 0.30, 0.95);
      },
      effects: [
        { type: 'honor', target: 'allstar', value: 1, feedback: '这件事对你产生了积极影响。' },
        { type: 'meta', target: 'fame', value: 12, feedback: '你在全明星周末和多位超巨建立了联系，虚心请教了训练心得，受益匪浅。' },
        { type: 'meta', target: 'morale', value: 5, feedback: '良好的结果让你心情大好，竞技斗志愈发昂扬。' },
        { type: 'attr', target: 'playmaking', value: 2, feedback: '你在组织上的磨砺见到了成效，能力更上一层楼。' },
      ],
      failureEffects: [
        { type: 'meta', target: 'fame', value: -3, feedback: '你有些放不开，整个周末过得平平无奇，没有给媒体和球迷留下什么印象。' }
      ],
    },
  ],
},
{
  id: 'nba_mvp',
  // 事件链：本事件结算后，同赛季追加后续事件，让一次性剧情变成两段式。
  nextEventId: 'nba_record_chase',
  name: 'MVP候选',
  description: '赛季过半，你在MVP排行榜上位列前三，全美媒体都在讨论你是否能成为今年的MVP。',
  category: 'career',
  rarity: 'rare',
  isGood: true,
  stage: ['nba'],
  weight: 1,
  minAge: 24,
  maxAge: 33,
  // 2026-08-25 修复：原 minOvr:80 太低，80 OVR 仅是球队核心，离 MVP 级别还差得远。
  // MVP 是联盟门面级荣誉，门槛应贴近 NBA 现实（80~85 是一线明星，86~90 才是 MVP 候选）。
  // 调高到 88，匹配"位列前三"的全美讨论热度。
  minOvr: 88,
  choices: [
    {
      text: '赛季末全力冲刺，用个人表现争取MVP',
      // 2026-08-25 修复：原 0.75 基础 + OVR-80 系数 → 80 OVR 即给 75%，不合理。
      // 改为：88 OVR 时基础 45%（加 +0.10 偏置 → 55% 真实成功率），每超 1 点 +2.5%，95 OVR → ~62.5% 真实。
      // 让"争取 MVP"的高风险感回归，失败也合理。
      probability: 0.45,
      dynamicProb: (p: Player) => {
        const ovrFactor = ((p.ovr ?? 88) - 88) * 0.025;
        const playmakingFactor = ((p.attributes?.playmaking ?? 50) - 50) * 0.005;
        const moraleFactor = ((p.metaAttributes?.morale ?? 50) - 50) * 0.002;
        return clamp(0.45 + ovrFactor + playmakingFactor + moraleFactor, 0.20, 0.85);
      },
      effects: [
        // 2026-08-25 修复：原 effects 完全没有写 honor:mvp，成功了也不发奖杯。
        // 补一条 honor:mvp 写入，与 nba_championship honor:fmvp / nba_allstar_game_mvp honor:amvp 模式对齐。
        { type: 'honor', target: 'mvp', value: 1, feedback: 'NBA官方正式公布，你力压群雄荣膺常规赛最有价值球员（MVP）！奖杯入怀，这是对你整个赛季统治级表现的最大肯定。' },
        { type: 'meta', target: 'fame', value: 35, feedback: '你的名气随着这件事进一步水涨船高，路人缘更胜以往。' },
        { type: 'marketValue', target: 'marketValue', value: 20, feedback: '你的选秀/交易行情随之走高，身价看涨。' },
        { type: 'attr', target: 'playmaking', value: 3, feedback: '你在组织上的磨砺见到了成效，能力更上一层楼。' },
        { type: 'wealth', target: 'wealth', value: 25, feedback: '真金白银落袋，你的财务状况更加宽裕。' },
      ],
      failureEffects: [
        { type: 'meta', target: 'health', value: -12, feedback: '你在冲刺阶段透支了体能，身体状态跌入谷底，MVP也被竞争对手抢走。' }
      ],
    },
    {
      text: '保持平常心，以团队战绩为重，为季后赛蓄力',
      // 2026-08-25 同步调低："保持平常心"是稳妥选择，基础成功率应比硬刚 MVP 高但也别太高。
      probability: 0.65,
      dynamicProb: (p: Player) => {
        const purityFactor = ((p.metaAttributes?.purity ?? 50) - 50) * 0.008;
        const playmakingFactor = ((p.attributes?.playmaking ?? 50) - 50) * 0.008;
        return clamp(0.65 + purityFactor + playmakingFactor, 0.30, 0.90);
      },
      effects: [
        { type: 'meta', target: 'fame', value: 15, feedback: '虽然与MVP擦肩而过，但你展现出的领袖气质和团队精神让管理层坚信你是球队的未来。' },
        { type: 'attr', target: 'playmaking', value: 2, feedback: '你在组织上的磨砺见到了成效，能力更上一层楼。' },
        { type: 'meta', target: 'purity', value: 3, feedback: '你始终保持着职业球员的纯粹与专注，形象干净。' },
        { type: 'meta', target: 'morale', value: 5, feedback: '良好的结果让你心情大好，竞技斗志愈发昂扬。' },
      ],
      failureEffects: [
        { type: 'meta', target: 'fame', value: -5, feedback: '你过于保守的打法被媒体解读为缺乏赢家心态，MVP评选中你的名次反而下滑了。' }
      ],
    },
  ],
},
{
  id: 'nba_trade_deadline',
  name: '交易截止日',
  description: '交易截止日临近，球队战绩不佳，管理层暗示可能将你交易。流言蜚语已经影响了更衣室氛围，你决定先稳住自己的状态。',
  category: 'career',
  rarity: 'rare',
  isGood: false,
  stage: ['nbaRookie', 'nba'],
  weight: 1,
  minAge: 22,
  maxAge: 35,
  choices: [
    {
      text: '屏蔽流言，把精力全部投入到训练中提升自己',
      effects: [
        { type: 'attr', target: 'shooting', value: 2, feedback: '你把自己关在训练馆里，用汗水回应质疑。交易截止日之后，你的效率明显提升了。' },
        { type: 'meta', target: 'discipline', value: 5, feedback: '你在过程中磨炼了纪律性，更加职业自律。' },
        { type: 'meta', target: 'fame', value: 3, feedback: '你的名气随着这件事进一步水涨船高，路人缘更胜以往。' },
      ],
      probability: 0.80,
      failureEffects: [
        { type: 'meta', target: 'morale', value: -3, feedback: '你越想集中精力，流言越在脑海里挥之不去。一整周的训练都心不在焉。' }
      ],
    },
    {
      text: '心理受到影响，训练中开始摆烂划水',
      effects: [
        { type: 'attr', target: 'shooting', value: -2, feedback: '你的消极态度被媒体捕捉到了。更衣室里开始有人议论你。' },
        { type: 'meta', target: 'discipline', value: -5, feedback: '松散的应对让你的纪律评分受损。' },
        { type: 'meta', target: 'morale', value: -5, feedback: '结果未能如愿，你的心态受到了明显打击。' },
        { type: 'meta', target: 'fame', value: -3, feedback: '这件事让你的公众口碑有所下滑，声量减弱。' },
      ],
      probability: 0.50,
      failureEffects: [
        { type: 'meta', target: 'fame', value: -5, feedback: '连摆烂都摆不明白。管理层觉得你连职业态度都有问题了。' }
      ],
    },
  ],
},
{
    id: 'nba_major_injury',
    name: '重大伤病',
    description: '在一次快攻上篮中，你落地时膝盖严重扭伤，MRI结果显示前交叉韧带撕裂，赛季报销。',
    category: 'career',
    rarity: 'rare',
    isGood: false,
    stage: ['nba'],
    weight: 1,
    minAge: 24,
    maxAge: 34,
    // 2026-08-27 修复：原事件无任何门槛（仅年龄 24-34），career 槽位每两年抽中一次，触发过频。
    // 1) 绑定健康值：健康低于 60（身体亮红灯）才可能触发，健康球员不再无端受伤；
    // 2) 生涯最多 2 次：ACL 撕裂是生涯级伤病，杜绝每两年一次的反复刷屏。
    maxTriggersPerCareer: 2,
    condition: (p: Player) => (p.metaAttributes?.health ?? 100) < 60,
    choices: [
      {
        text: '接受常规手术，按部就班进行系统康复',
        probability: 0.80,
        effects: [
          { type: 'injury', target: 'acl', value: 10, feedback: '手术非常成功。你在漫长的康复期中展现出了极强的自律，虽然爆发力不可避免地下滑，但你已做好了重返赛场的准备。' },
          { type: 'attr', target: 'athleticism', value: -5, feedback: '这次波折让你的运动能力出现了波动，需要重新找状态。' },
          { type: 'wealth', target: 'wealth', value: -5, feedback: '你支付了常规手术与康复期的医疗费用。' },
          { type: 'meta', target: 'morale', value: -8, feedback: '漫长的康复期让你情绪低落，但你正在学着与伤情共处。' },
          { type: 'marketValue', target: 'marketValue', value: -15, feedback: '你的行情受到了冲击，市场估值回落。' },
        ],
        failureEffects: [
          { type: 'injury', target: 'acl', value: 14, feedback: '康复过程中出现了韧带水肿与炎症反复，复出时间被迫大幅延后，身体机能受损程度超出了预期。' },
          { type: 'attr', target: 'athleticism', value: -5, feedback: '这次波折让你的运动能力出现了波动，需要重新找状态。' },
          { type: 'wealth', target: 'wealth', value: -5, feedback: '你支付了常规手术与康复期的医疗费用。' },
          { type: 'meta', target: 'morale', value: -10, feedback: '结果未能如愿，你的心态受到了明显打击。' },
          { type: 'marketValue', target: 'marketValue', value: -20, feedback: '你的行情受到了冲击，市场估值回落。' },
        ],
      },
      {
        text: '重金聘请顶级私人医疗团队，尝试前沿创新康复疗法',
        probability: 0.55,
        effects: [
          { type: 'injury', target: 'acl', value: 7, feedback: '高昂的医疗投入收到了奇效！前沿再生疗法加速了韧带愈合与肌力恢复，你的身体素质得到了最大程度的保全。' },
          { type: 'attr', target: 'athleticism', value: -4, feedback: '这次波折让你的运动能力出现了波动，需要重新找状态。' },
          { type: 'wealth', target: 'wealth', value: -50, feedback: '你为顶级医疗团队与前沿疗法付出了高昂的费用。' },
          { type: 'meta', target: 'morale', value: -3, feedback: '全程贴心的医疗陪护让你保持了积极心态，康复过程比预期顺利。' },
        ],
        failureEffects: [
          { type: 'injury', target: 'acl', value: 10, feedback: '前沿创新疗法并未带来预想中的奇迹，巨额开销打了水漂，你最终不得不回归常规康复流程。' },
          { type: 'attr', target: 'athleticism', value: -5, feedback: '这次波折让你的运动能力出现了波动，需要重新找状态。' },
          { type: 'wealth', target: 'wealth', value: -50, feedback: '巨额的医疗开销已经付出，但并未换来预期的康复效果。' },
          { type: 'meta', target: 'morale', value: -8, feedback: '结果未能如愿，你的心态受到了明显打击。' },
          { type: 'marketValue', target: 'marketValue', value: -15, feedback: '你的行情受到了冲击，市场估值回落。' },
        ],
      },
    ],
  },
{
    id: 'nba_contract_year',
    name: '合同年',
    description: '这是你的合同年，赛季结束后你将成为自由球员。各大媒体与球探都在密切关注你本赛季的赛场表现。',
    category: 'career',
    rarity: 'uncommon',
    isGood: true,
    stage: ['nba'],
    weight: 1,
    minAge: 24,
    maxAge: 34,
    minOvr: 65,
    // 严格绑定：仅当合同存在且剩余年限为 1 年时触发
    condition: (p: Player) => {
      const yearsLeft = p.contract?.remainingYears ;
      return yearsLeft === 1;
    },
    choices: [
      {
        text: '全力以赴掌控球权，打出职业生涯代表作',
        probability: 0.70,
        dynamicProb: (p: Player) => {
          const ovr = p.ovr ?? 70;
          return clamp(0.70 + (ovr - 75) * 0.015, 0.25, 0.95);
        },
        effects: [
          { type: 'wealth', target: 'wealth', value: 50, feedback: '你在合同年打出了现象级的巨星表现，休赛期多支球队为你奉上顶薪报价，你顺利签下超级大合同！' },
          { type: 'meta', target: 'fame', value: 18, feedback: '你的名气随着这件事进一步水涨船高，路人缘更胜以往。' },
          { type: 'attr', target: 'shooting', value: 2, feedback: '你在投射上的磨砺见到了成效，能力更上一层楼。' },
          { type: 'meta', target: 'morale', value: 5, feedback: '良好的结果让你心情大好，竞技斗志愈发昂扬。' },
        ],
        failureEffects: [
          { type: 'wealth', target: 'wealth', value: 15, feedback: '你过分沉迷于个人单打，不仅进攻效率大幅下滑，还破坏了球队化学反应，休赛期的报价远未达到你的预期。' },
          { type: 'meta', target: 'fame', value: -5, feedback: '这件事让你的公众口碑有所下滑，声量减弱。' },
          { type: 'meta', target: 'morale', value: -6, feedback: '结果未能如愿，你的心态受到了明显打击。' },
        ],
      },
      {
        text: '稳扎稳打，专注团队执行并保护身体健康',
        probability: 0.85,
        effects: [
          { type: 'wealth', target: 'wealth', value: 25, feedback: '你用极其扎实高效的团队表现和全勤的出勤率证明了自己的即战力，收获了一份体面且稳定的长约。' },
          { type: 'meta', target: 'discipline', value: 2, feedback: '你在过程中磨炼了纪律性，更加职业自律。' },
          { type: 'meta', target: 'fame', value: 5, feedback: '你的名气随着这件事进一步水涨船高，路人缘更胜以往。' },
        ],
        failureEffects: [
          { type: 'wealth', target: 'wealth', value: 10, feedback: '过于保守平淡的数据让你在自由市场上缺乏议价权，最终只拿到了一份低于市场行情的短期过渡合同。' },
          { type: 'meta', target: 'morale', value: -3, feedback: '结果未能如愿，你的心态受到了明显打击。' },
        ],
      },
    ],
  },
{
    id: 'nba_record_chase',
    name: '追逐纪录',
    description: '你距离一项队史纪录只差一步之遥（连续得分上双场次）。接下来的比赛，全队都在为你创造历史。',
    category: 'career',
    rarity: 'rare',
    isGood: true,
    stage: ['nba'],
    weight: 1,
    minAge: 25,
    maxAge: 36,
    minOvr: 75,
    choices: [
      {
        text: '专注追纪录，在进攻端坚决果断开火',
        probability: 0.50,
        // 动态概率：以投射与总评为基准，基准线调整为 85
        dynamicProb: (p: Player) => {
          const shooting = p.attributes?.shooting ?? 80;
          const ovr = p.ovr ?? 80;
          return clamp(0.70 + (shooting - 85) * 0.015 + (ovr - 85) * 0.01, 0.20, 0.95);
        },
        effects: [
          { type: 'meta', target: 'fame', value: 15, feedback: '你在主场球迷的山呼海啸中接连命中投篮，成功刷新队史纪录！赛后全队将比赛用球郑重赠予你留念。' },
          { type: 'attr', target: 'shooting', value: 2, feedback: '你在投射上的磨砺见到了成效，能力更上一层楼。' },
          { type: 'meta', target: 'morale', value: 6, feedback: '良好的结果让你心情大好，竞技斗志愈发昂扬。' },
        ],
        failureEffects: [
          { type: 'meta', target: 'morale', value: -5, feedback: '对手针对你的进攻习惯展开强硬合围，你手感冰凉未能上双，连续得分纪录遗憾在此定格。' },
          { type: 'meta', target: 'fame', value: -2, feedback: '这件事让你的公众口碑有所下滑，声量减弱。' },
        ],
      },
      {
        text: '不刻意追求纪录，以球队赢球和战术执行为先',
        probability: 0.85,
        effects: [
          { type: 'meta', target: 'discipline', value: 3, feedback: '你摒弃个人数据，连续用传球和防守带动全队收获大胜，你的领袖格局赢得了更衣室与媒体的一致赞誉。' },
          { type: 'attr', target: 'playmaking', value: 2, feedback: '你在组织上的磨砺见到了成效，能力更上一层楼。' },
          { type: 'attr', target: 'teamwork', value: 2, feedback: '你在团队意识上的磨砺见到了成效，能力更上一层楼。' },
          { type: 'meta', target: 'fame', value: 6, feedback: '你的名气随着这件事进一步水涨船高，路人缘更胜以往。' },
          { type: 'meta', target: 'morale', value: 4, feedback: '良好的结果让你心情大好，竞技斗志愈发昂扬。' },
        ],
        failureEffects: [
          { type: 'meta', target: 'morale', value: -3, feedback: '尽管你展现了无私的团队姿态，但球队整体手感低迷输掉比赛，赛后外界也为你错失里程碑感到惋惜。' },
        ],
      },
    ],
  },
{
    id: 'nba_allstar_snub',
    name: '全明星落选',
    description: '全明星名单公布，你意外落选了。球迷在社交媒体上炸开了锅，都说你是最大的遗珠。',
    category: 'career',
    rarity: 'uncommon',
    isGood: false,
    stage: ['nbaRookie', 'nba'],
    weight: 1,
    minAge: 22,
    maxAge: 34,
    minOvr: 65,
    // 落选事件仅在"本赛季自动全明星必不成立"时触发（ovr<82 且 ppg<22），
    // 与 nba_allstar(入选, minOvr:82) 形成清晰分工，彻底避免两者重叠，
    // 也保证触发落选事件时赛季末不会又自动发全明星（描述与结果一致）。
    condition: (p: Player) => {
      const ovr = p.ovr ?? 70;
      const lastSeason = p.careerHistory?.[p.careerHistory.length - 1];
      const ppg = lastSeason?.ppg ?? 0;
      return ovr < 82 && ppg < 22;
    },
    choices: [
      {
        text: '把落选当动力，在赛场上用表现打脸投票者',
        probability: 0.75,
        effects: [
          { type: 'attr', target: 'shooting', value: 2, feedback: '落选的怒火化为了你在球馆苦练的动力。全明星周末后的首战你狂砍高分接管比赛，用无懈可击的表现让所有争议烟消云散！' },
          { type: 'attr', target: 'athleticism', value: 2, feedback: '你在运动能力上的磨砺见到了成效，能力更上一层楼。' },
          { type: 'meta', target: 'fame', value: 10, feedback: '你的名气随着这件事进一步水涨船高，路人缘更胜以往。' },
          { type: 'meta', target: 'morale', value: 5, feedback: '良好的结果让你心情大好，竞技斗志愈发昂扬。' },
        ],
        failureEffects: [
          { type: 'meta', target: 'health', value: -10, feedback: '你在训练馆疯狂加练试图证明自己，但过度负荷导致体能严重透支，体力大幅下降。' },
          { type: 'meta', target: 'morale', value: -4, feedback: '结果未能如愿，你的心态受到了明显打击。' },
        ],
      },
      {
        text: '公开发声表达不满，炮轰评选机制存在偏见',
        probability: 0.50,
        effects: [
          { type: 'attr', target: 'shooting', value: 2, feedback: '你把炮轰的怒火转化成了每天多投 300 个三分。' },
          { type: 'meta', target: 'fame', value: 12, feedback: '你的硬刚言论引爆了全美社媒讨论，多位名宿与大批球迷站出来为你鸣不平，声浪的暴涨反而让你成了最具话题度的球星。' },
          { type: 'meta', target: 'discipline', value: -2, feedback: '松散的应对让你的纪律评分受损。' },
          { type: 'meta', target: 'morale', value: 4, feedback: '良好的结果让你心情大好，竞技斗志愈发昂扬。' },
        ],
        failureEffects: [
          { type: 'meta', target: 'fame', value: -8, feedback: '公开炮轰被媒体批评为“输不起”且缺乏职业风度，你不仅吃到了联盟的公开罚单，路人缘也受到严重影响。' },
          { type: 'meta', target: 'discipline', value: -4, feedback: '松散的应对让你的纪律评分受损。' },
          { type: 'meta', target: 'morale', value: -6, feedback: '结果未能如愿，你的心态受到了明显打击。' },
        ],
      },
    ],
  },
{
    id: 'nba_olympics_call',
    name: '奥运会征召',
    description: '国家队正式向你发出征召通知，邀请你代表国家出战奥运会！这是站上世界最高荣誉殿堂的机会，但也意味着休赛期将彻底无法休整。',
    category: 'career',
    rarity: 'rare',
    isGood: true,
    stage: ['nba'],
    weight: 0.8,
    minAge: 22,
    maxAge: 35,
    minOvr: 74,
    choices: [
      {
        text: '接受征召出战，在世界大赛舞台上全力拼搏',
        probability: 0.70,
        // 动态概率：FIBA 国际大赛对抗强度高，考量总评与战术素养，基准线设为 78
        dynamicProb: (p: Player) => {
          const ovr = p.ovr ?? 74;
          return clamp(0.70 + (ovr - 78) * 0.015, 0.25, 0.95);
        },
        effects: [
          { type: 'meta', target: 'fame', value: 30, feedback: '你在奥运会赛场上大放异彩，多次在关键战中挺身而出带领国家队创造历史，全网掀起爱国狂潮，你的国际影响力暴涨！' },
          { type: 'meta', target: 'morale', value: 10, feedback: '良好的结果让你心情大好，竞技斗志愈发昂扬。' },
          { type: 'attr', target: 'teamwork', value: 2, feedback: '你在团队意识上的磨砺见到了成效，能力更上一层楼。' },
          { type: 'attr', target: 'playmaking', value: 1, feedback: '你在组织上的磨砺见到了成效，能力更上一层楼。' },
          { type: 'meta', target: 'health', value: -10, feedback: '高强度的消耗与透支让你的身体机能出现下滑。' },
        ],
        failureEffects: [
          { type: 'meta', target: 'health', value: -15, feedback: 'FIBA 严苛的身体对抗与密集的赛程让你极度疲惫，在强敌合围下未能打出预期表现，身体还积累了不小的暗伤。' },
          { type: 'meta', target: 'morale', value: -5, feedback: '结果未能如愿，你的心态受到了明显打击。' },
          { type: 'meta', target: 'fame', value: -5, feedback: '这件事让你的公众口碑有所下滑，声量减弱。' },
        ],
      },
      {
        text: '以身体恢复为由婉拒征召，专注休赛期身体调养',
        // 纯决策路线：以牺牲公众声望换取身体状态恢复，采用固定概率
        probability: 0.60,
        effects: [
          { type: 'meta', target: 'health', value: 15, feedback: '虽然外界对你的缺席有些许议论，但经过完整的系统休整与康复训练，你的身体机能达到了近年来的最佳状态。' },
          { type: 'meta', target: 'fame', value: -10, feedback: '这件事让你的公众口碑有所下滑，声量减弱。' },
          { type: 'meta', target: 'discipline', value: 2, feedback: '你在过程中磨炼了纪律性，更加职业自律。' },
        ],
        failureEffects: [
          { type: 'meta', target: 'fame', value: -18, feedback: '缺席国家队引发了广泛的舆论风暴，媒体与球迷的口诛笔伐让你面临巨大的舆论压力。' },
          { type: 'meta', target: 'morale', value: -8, feedback: '结果未能如愿，你的心态受到了明显打击。' },
          { type: 'meta', target: 'health', value: 10, feedback: '你借此机会调整恢复了身体状态，机能回血。' },
        ],
      },
    ],
  },
{
    id: 'nba_veteran_moment',
    name: '老将的抉择',
    description: '征战联盟多年，身体机能已不再处于巅峰，更衣室里的年轻球员开始向你请教经验。',
    category: 'career',
    rarity: 'uncommon',
    isGood: true,
    stage: ['nba'],
    weight: 0.5,
    minAge: 37,
    maxAge: 37, // 锁死在 37 岁，确保生涯期间最多只能触发一次
    minOvr: 65,
    choices: [
      {
        text: '开始注意减少额外的消耗，专注指导年轻球员',
        probability: 0.85,
        effects: [
          { type: 'attr', target: 'teamwork', value: 3, feedback: '你将多年征战的经验倾囊相授，成为了年轻球员信赖的导师，赢得了全队的极高尊重。' },
          { type: 'meta', target: 'discipline', value: 2, feedback: '你在过程中磨炼了纪律性，更加职业自律。' },
          { type: 'meta', target: 'fame', value: 5, feedback: '你的名气随着这件事进一步水涨船高，路人缘更胜以往。' },
        ],
        failureEffects: [
          { type: 'meta', target: 'morale', value: -3, feedback: '角色的转变让你一时难以适应，看着场上飞天遁地的年轻人，你难免感到一丝落寞。' }
        ],
      },
      {
        text: '保持高强度特训，尽可能延长赛场竞技状态',
        probability: 0.70,
        effects: [
          { type: 'attr', target: 'teamwork', value: 2, feedback: '你开始真正把经验交给年轻人，也更懂得如何在体系里打球。' },
          { type: 'meta', target: 'morale', value: 5, feedback: '你在训练馆里付出了比年轻人加倍的汗水，用极度自律的职业态度维持着赛场竞争力。' },
          { type: 'meta', target: 'fame', value: 8, feedback: '你的名气随着这件事进一步水涨船高，路人缘更胜以往。' },
        ],
        failureEffects: [
          { type: 'meta', target: 'health', value: -10, feedback: '超负荷的加练让你的身体不堪重负，体能透支严重。' },
          { type: 'meta', target: 'morale', value: -4, feedback: '结果未能如愿，你的心态受到了明显打击。' },
        ],
      },
    ],
  },
{
    id: 'nba_allstar_game_mvp',
    name: '全明星赛 MVP 冲击',
    description: '全明星周末正赛即将打响，作为联盟的招牌球星，你受邀出战。这场比赛胜负无关紧要，但 AMVP 奖杯的诱惑让所有人跃跃欲试。',
    category: 'career',
    rarity: 'rare',
    isGood: true,
    stage: ['nba', 'nbaRookie'],
    weight: 1,
    minOvr: 85,
    minAge: 21,
    // 2026-08-27 修复：原查"历史任意赛季进过全明星"太宽 → 本季没进全明星也触发冲击 AMVP，
    // 导致"没进全明星却拿 AMVP"。改为要求本季入选全明星（自动结算/事件发的全明星 season=当前季）。
    condition: (p: Player) => (p.honors ?? []).some(
      (h: any) => h.title.includes('全明星') && h.league === 'NBA' && !h.title.includes('MVP') && h.season === p.currentSeason
    ),
    choices: [
      {
        text: '全力争胜，冲击 AMVP',
        probability: 0.55,
        // 动态概率：ovr 越高越稳
        dynamicProb: (p: Player) => {
          const ovr = p.ovr ?? 85;
          return clamp(0.60 + (ovr - 85) * 0.015, 0.35, 0.95);
        },
        effects: [
          { type: 'meta', target: 'fame', value: 25, feedback: '你在全明星正赛上砍下 30+ 表演，捧起 AMVP 奖杯！全场起立为你欢呼。' },
          { type: 'honor', target: 'amvp', value: 1, feedback: 'AMVP 奖杯正式入账，你的荣誉墙上再添一座奖杯。' },
          { type: 'meta', target: 'morale', value: 6, feedback: '捧起奖杯的喜悦让你状态火热，球迷们对你的新赛季充满期待。' },
        ],
        failureEffects: [
          { type: 'meta', target: 'fame', value: 5, feedback: '你虽然没拿到 AMVP，但精彩表演也赢得了观众们的阵阵掌声。' },
          { type: 'meta', target: 'morale', value: -2, feedback: '你有些不甘，下一次全明星赛一定要把奖杯捧回来。' },
        ],
      },
      {
        text: '轻松参与，享受表演',
        probability: 0.70,
        effects: [
          { type: 'marketValue', target: 'marketValue', value: 20, feedback: '全明星周末的曝光让你的商业估值顺势上了一个台阶。' },
          { type: 'meta', target: 'fame', value: 8, feedback: '你用娱乐精神奉献了一场欢乐的全明星赛。' },
          { type: 'meta', target: 'morale', value: 4, feedback: '与球星同场让你身心放松，状态恢复了不少。' },
        ],
      },
    ],
  },
// {触发者: 总经理的两份名单 | 冲突: 要求以我为核心建队 vs 把决定权交还管理层 | 时机: 赛季中期的摊牌饭局}
{
  id: 'nba_mgmt_future_talk',
  name: '两份名单',
  description: '总经理约你吃饭，主菜上来前他从包里抽出两张纸推过来：一张是几位老将的续约报价，一张是三个年轻资产的名字。"球队往哪走，"他说，"我想先听听你的想法。"',
  category: 'opportunity',
  rarity: 'uncommon',
  isGood: true,
  stage: ['nba'],
  weight: 1,
  minAge: 26,
  minOvr: 80,
  minSeasonInStage: 3,
  // NBA 阶段 opportunity 槽此前长期为 0 事件，本事件作为首批候选独占该槽配额，
  // 实测触发频率畸高（300 迭代 3419 次 ≈ 每生涯 11 次）。"与总经理摊牌"属稀缺剧情，
  // 限生涯 2 次。后续批次补齐 opportunity 后配额由多个事件分摊，可视情况放宽。
  maxTriggersPerCareer: 2,
  choices: [
    {
      text: '把话挑明：以我为核心补强，我要的是争冠阵容',
      dynamicProb: (p: Player) => {
        const fame = p.metaAttributes?.fame ?? 70;
        return clamp(0.52 + (fame - 80) * 0.010, 0.22, 0.88);
      },
      effects: [
        { type: 'meta', target: 'fame', value: 16, feedback: '这顿饭的录音第二天就出现在了播客里。你成了"敢跟管理层拍桌子的人"，球迷在球馆外举着印有你名字的牌子。' },
        { type: 'meta', target: 'morale', value: 6, feedback: '把憋了两年的话说出来，你发现胸口那块石头原来一直在。' },
        { type: 'marketValue', target: 'marketValue', value: 25, feedback: '敢于表态的核心球员，在交易市场上的分量反而更重了。' },
      ],
      failureEffects: [
        { type: 'meta', target: 'morale', value: -6, feedback: '总经理笑着把两张纸收了回去，此后再没主动约过你。交易截止日前，球队只做了一笔小修小补。' },
        { type: 'meta', target: 'discipline', value: -2, feedback: '"球员不该插手建队"这句话，被匿名人士放给了记者。' },
      ],
    },
    {
      text: '把决定权交回去，只说一句"我哪儿都不去"',
      dynamicProb: (p: Player) => {
        const discipline = p.discipline ?? 60;
        return clamp(0.84 + (discipline - 80) * 0.008, 0.55, 0.96);
      },
      effects: [
        { type: 'marketValue', target: 'marketValue', value: 15, feedback: '管理层的信任让外界开始把你当成球队的长期资产。' },
        { type: 'meta', target: 'discipline', value: 5, feedback: '总经理愣了一下，然后很认真地记下了这句话。三个月后，球队续约了两位老将——你没有被交易。' },
        { type: 'meta', target: 'morale', value: 4, feedback: '你选择了不伸手，反而拿到了更稳的位置。这在联盟里是稀缺品。' },
        { type: 'meta', target: 'marketability', value: 5, feedback: '"忠诚"在这个时代是奢侈品，赞助商比球迷更清楚它的价格。' },
      ],
      failureEffects: [
        { type: 'meta', target: 'fame', value: -3, feedback: '有人把这解读为"缺乏野心"。你的名字从交易榜单上消失了，也从争冠讨论里消失了。' },
      ],
    },
  ],
},
// {触发者: 全明星选人环节的最后一个名额 | 冲突: 给话题与人情 vs 给更衣室与队友 | 时机: 全明星周末选人现场}
{
  id: 'nba_allstar_captain_draft',
  name: '最后一顺位',
  description: '你是全明星队长。选人环节只剩最后一个名额，名单上摆着两个名字：一位战绩垫底但人气极高的老将，和一个这赛季给你挡了无数次拆的队友。镜头全部对准你。',
  category: 'opportunity',
  rarity: 'rare',
  isGood: true,
  stage: ['nba'],
  weight: 1,
  minAge: 24,
  minOvr: 85,
  maxTriggersPerCareer: 2,
  // 逻辑前提：当过全明星才可能当队长。查历史任意赛季的全明星荣誉（不含 AMVP/MVP 字样），
  // 不卡当前赛季——放宽命中面，避免事件因门槛过窄长期不触发。
  condition: (p: Player) => (p.honors ?? []).some(
    (h: any) => h.title.includes('全明星') && h.league === 'NBA' && !h.title.includes('MVP')
  ),
  choices: [
    {
      text: '选那位老将——这是他最后一次机会了',
      dynamicProb: (p: Player) => {
        const fame = p.metaAttributes?.fame ?? 70;
        return clamp(0.58 + (fame - 80) * 0.010, 0.28, 0.90);
      },
      effects: [
        { type: 'marketValue', target: 'marketValue', value: 25, feedback: '队长身份带来的曝光，直接写进了你的商业估值。' },
        { type: 'meta', target: 'fame', value: 20, feedback: '话音刚落，演播室炸了。老将在镜头前红了眼眶，这条视频二十四小时播放量破亿——而你是按下播放键的人。' },
        { type: 'meta', target: 'morale', value: 5, feedback: '正赛暂停时他抱着球过来跟你说了句谢谢，你说这话应该由你说。' },
        { type: 'meta', target: 'marketability', value: 6, feedback: '"有人情味"成了你商业形象的新标签，几个国民品牌的接洽接踵而至。' },
      ],
      failureEffects: [
        { type: 'meta', target: 'fame', value: -4, feedback: '有人翻出你与他上赛季的冲突，说这是"精心的公关表演"。温情只维持了一个晚上。' },
        { type: 'meta', target: 'morale', value: -3, feedback: '你队友在赛后采访里说了句"我理解"，这三个字比骂你还难受。' },
      ],
    },
    {
      text: '选队友——那些没人看见的挡拆该被看见',
      dynamicProb: (p: Player) => {
        const playmaking = p.attributes?.playmaking ?? 80;
        return clamp(0.74 + (playmaking - 80) * 0.010, 0.42, 0.94);
      },
      effects: [
        { type: 'meta', target: 'morale', value: 6, feedback: '你念出名字的瞬间，替补席那头他整个人弹了起来。回更衣室的路上一句话没说，但拍你后背的那一下很重。' },
        { type: 'meta', target: 'discipline', value: 3, feedback: '"他选了自己人"——这种评价在更衣室里比任何数据都值钱。' },
        { type: 'attr', target: 'playmaking', value: 2, feedback: '那届全明星你刷了生涯最高的助攻数，传球这件事你越做越顺。' },
      ],
      failureEffects: [
        { type: 'meta', target: 'fame', value: -3, feedback: '舆论说你"任人唯亲"，队友在全明星赛上发挥平平，这句批评就更响了。' },
        { type: 'meta', target: 'morale', value: -2, feedback: '他大概感觉到了压力，整场都在犹豫要不要出手。' },
      ],
    },
  ],
},
// {触发者: 联盟新设的季中锦标赛决赛 | 冲突: 真刀真枪争奖金荣誉 vs 为季后赛留力 | 时机: 十二月的决赛周}
{
  id: 'nba_cup_knockout',
  // 事件链：本事件结算后，同赛季追加后续事件，让一次性剧情变成两段式。
  nextEventId: 'nba_franchise_record_night',
  name: '十二月的一座奖杯',
  description: '联盟新设的季中锦标赛打到了决赛。夺冠每人能拿一笔相当可观的奖金，奖杯也真金白银地摆在场地中央——可距离季后赛还有整整五个月，教练组内部对要不要真拼存在分歧。',
  category: 'opportunity',
  rarity: 'rare',
  isGood: true,
  stage: ['nba'],
  weight: 1,
  minOvr: 76,
  minSeasonInStage: 2,
  // 季中锦标赛每年一届，但打进决赛属稀缺剧情，限生涯 2 次。
  maxTriggersPerCareer: 2,
  choices: [
    {
      text: '真打。冠军就是冠军，管它几月份',
      dynamicProb: (p: Player) => {
        const health = p.metaAttributes?.health ?? 80;
        return clamp(0.56 + (health - 80) * 0.012, 0.25, 0.90);
      },
      effects: [
        { type: 'meta', target: 'fame', value: 22, feedback: '你带着全队从第二节就把比赛打花了。终场哨响，你把奖杯举过头顶的那一帧，成了联盟这赛季最出圈的画面之一。' },
        { type: 'wealth', target: 'wealth', value: 300, feedback: '冠军奖金到账那天，你盯着手机银行看了很久——这是你第一次因为"赢了一场比赛"直接拿到钱。' },
        { type: 'meta', target: 'morale', value: 8, feedback: '更衣室里开香槟的动静比季后赛还大。十二月的一座奖杯，把整支球队的底色点亮了。' },
        { type: 'marketValue', target: 'marketValue', value: 30, feedback: '"能赢球的球员"这个标签，第一次被贴在了十二月的比赛上。' },
      ],
      failureEffects: [
        { type: 'meta', target: 'health', value: -6, feedback: '决赛你拼到抽筋，赛后核磁显示轻度拉伤。十二月的代价，往往要到来年三月才结算。' },
        { type: 'meta', target: 'stamina', value: -4, feedback: '接下来两个月你的出场时间被迫削减，教练嘴上没说，排兵布阵上说了。' },
        { type: 'meta', target: 'morale', value: -4, feedback: '最后三分钟那两个罚球没进，你回看了不下二十遍。' },
      ],
    },
    {
      text: '走流程，把体能留给四月',
      dynamicProb: (p: Player) => {
        const discipline = p.discipline ?? 60;
        return clamp(0.82 + (discipline - 80) * 0.008, 0.50, 0.95);
      },
      effects: [
        { type: 'meta', target: 'health', value: 6, feedback: '你按常规轮换打完，输赢没有波澜。一月的体能报告是全队最漂亮的一份。' },
        { type: 'meta', target: 'discipline', value: 4, feedback: '能在摆着奖杯的场地里收着打，需要的自律比硬拼更多。' },
        { type: 'meta', target: 'morale', value: 2, feedback: '教练在战术会上点了你的名字，说这是"成熟球员的选择"。' },
      ],
      failureEffects: [
        { type: 'meta', target: 'fame', value: -4, feedback: '镜头拍到你在场边裹着毛巾神情平淡，"十二月的比赛不值得出汗"成了那天的热搜标题。' },
        { type: 'meta', target: 'morale', value: -2, feedback: '几个年轻队友在更衣室里欲言又止，你知道他们想问什么。' },
      ],
    },
  ],
},
// {触发者: 挂在球馆顶棚的队史纪录 | 冲突: 再要两分钟冲纪录 vs 接受换下把身体留给季后赛 | 时机: 常规赛末段某场早早领先的夜晚}
{
  id: 'nba_franchise_record_night',
  name: '还差四分',
  description: '你还差四分就能破掉这项保持了二十多年的队史单场得分纪录。比分已经领先二十开外，第四节还剩五分钟，教练朝记录台的方向举了举手——他要换你下去。',
  category: 'opportunity',
  rarity: 'rare',
  isGood: true,
  stage: ['nba'],
  weight: 1,
  minOvr: 82,
  // §1.3：队史纪录需要在这支球队待够年头，目标年对齐入行第 4 年，不可留空。
  minSeasonInStage: 4,
  maxTriggersPerCareer: 2,
  choices: [
    {
      text: '朝教练喊话：再给我两分钟',
      dynamicProb: (p: Player) => {
        const fame = p.metaAttributes?.fame ?? 75;
        return clamp(0.52 + (fame - 80) * 0.010, 0.22, 0.88);
      },
      effects: [
        { type: 'meta', target: 'fame', value: 25, feedback: '你在两分钟里拿到五分，纪录作古。全场两万人站着喊你的名字，替补席冲上来把你摁住——那块顶棚上的名牌，从此换了一个姓。' },
        { type: 'wealth', target: 'wealth', value: 20, feedback: '俱乐部为这次破纪录设了奖金，钱不多，但那是正式打到卡里的一笔。' },
        { type: 'meta', target: 'morale', value: 6, feedback: '你在赛后采访里说"这个纪录我看了十年"。第二天这句话被印在了当地报纸的头版。' },
      ],
      failureEffects: [
        { type: 'meta', target: 'fame', value: -4, feedback: '两分钟里你三次出手全部打铁，教练板着脸把你换了下来。全场的期待变成了尴尬的安静。' },
        { type: 'meta', target: 'morale', value: -4, feedback: '你用毛巾盖着头坐回板凳。"还差四分"这四个字在脑子里转了一整晚。' },
        { type: 'meta', target: 'health', value: -3, feedback: '为了赶那两分钟你拼得太急，下场时小腿有点发紧。' },
      ],
    },
    {
      text: '把纪录留给下赛季，直接走回替补席',
      dynamicProb: (p: Player) => {
        const discipline = p.discipline ?? 75;
        return clamp(0.78 + (discipline - 80) * 0.009, 0.45, 0.94);
      },
      effects: [
        { type: 'meta', target: 'health', value: 5, feedback: '你比计划中多歇了整整一节。那晚回更衣室，你是全队唯一一个冰敷时间减半的人。' },
        { type: 'meta', target: 'discipline', value: 3, feedback: '能对着挂在头顶的纪录说不，这种克制比破纪录更稀有——教练在更衣室里只说了这一句。' },
        { type: 'meta', target: 'morale', value: 3, feedback: '季后赛第一轮你的出场时间是全队最高，那时候没人再提那四分。' },
      ],
      failureEffects: [
        { type: 'meta', target: 'fame', value: -3, feedback: '有专栏写你"缺乏杀手本能"，配图是你走向替补席的背影。' },
      ],
    },
  ],
},
// {触发者: 一篇逐条清算你荣誉的专栏 | 冲突: 公开立 flag 当动力 vs 不接话茬专注当下 | 时机: 生涯后期某个赛季的常规赛}
{
  id: 'nba_hof_discussion',
  name: '差一口气的清单',
  description: '一篇专栏刷了屏：它把你的职业生涯逐条摊开——入选次数、数据累积、冠军数量，最后一行结论写着"差一口气"。训练结束后，记者把话筒举到了你面前。',
  category: 'opportunity',
  rarity: 'rare',
  isGood: true,
  stage: ['nba'],
  weight: 1,
  minAge: 31,
  minOvr: 80,
  // §1.3：名人堂讨论属生涯后期，目标年必须对齐 minAge（31−21≈9），留空会被瞄准第 1 年而几乎抽不到。
  minSeasonInStage: 9,
  maxTriggersPerCareer: 2,
  choices: [
    {
      text: '接下话筒：我的履历还没写完',
      dynamicProb: (p: Player) => {
        const fame = p.metaAttributes?.fame ?? 75;
        return clamp(0.50 + (fame - 80) * 0.010, 0.20, 0.86);
      },
      effects: [
        { type: 'meta', target: 'fame', value: 18, feedback: '"我的履历还没写完"——这句话在二十四小时内被转发了上百万次。有人说是豪言，有人说是不服，但所有人都记住了。' },
        { type: 'meta', target: 'morale', value: 6, feedback: '把话说出去的那一刻，你发现自己确实还没打算认。' },
        { type: 'marketValue', target: 'marketValue', value: 30, feedback: '一个有故事、有话题的生涯末期老将，商业价值反而进入了一个新的区间。' },
      ],
      failureEffects: [
        { type: 'meta', target: 'fame', value: -5, feedback: '那篇专栏的作者第二天写了续篇，标题是"嘴硬"。你的豪言被剪成了十五秒的循环动图。' },
        { type: 'meta', target: 'morale', value: -4, feedback: '接下来五场你的命中率跌到生涯低谷，那句"还没写完"成了每场比赛的背景音。' },
      ],
    },
    {
      text: '把话筒推开：这些等退役以后再说',
      dynamicProb: (p: Player) => {
        const discipline = p.discipline ?? 75;
        return clamp(0.80 + (discipline - 80) * 0.008, 0.48, 0.95);
      },
      effects: [
        { type: 'wealth', target: 'wealth', value: 30, feedback: '名人堂话题带来的关注度，让一份纪念版代言顺利签下。' },
        { type: 'meta', target: 'discipline', value: 4, feedback: '你没接那个话茬。更衣室里的年轻球员后来跟人说，那一推比任何演讲都更像老将。' },
        { type: 'meta', target: 'morale', value: 3, feedback: '你把注意力整块搬回了训练馆。赛季结束时，那篇专栏没人再提了。' },
      ],
      failureEffects: [
        { type: 'meta', target: 'fame', value: -2, feedback: '你的沉默被解读为"默认了差距"，评论区里那句"差一口气"被反复引用。' },
      ],
    },
  ],
},
];
