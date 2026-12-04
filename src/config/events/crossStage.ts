// 本文件由 config/events.ts 按阶段/路线拆分而来，仅含事件数据，不含逻辑。
import type { GameEvent, Player } from '../../types';
import { clamp } from '../../utils/random';

export const CROSS_STAGE_EVENTS: GameEvent[] = [
{
  id: 'shoe_endorsement',
  name: '大型球鞋代言',
  description: '全球知名运动品牌向你伸出橄榄枝，希望签下一份多年代言合同，并提供全球巡回宣传的机会。',
  category: 'career',
  rarity: 'rare',
  isGood: true,
  stage: ['nba', 'nbaRookie'],
  gamePhase: 'offseason',
  weight: 2,
  maxTriggersPerCareer: 1,
  isGuaranteed: true,
  condition: (p: Player) => {
    const fame = p.metaAttributes?.fame ?? 0;
    const ovr = p.ovr ?? 0;
    const marketability = p.marketability ?? 0;
    // 双轨门槛：具备全明星实力且（商业积累达标 或 竞技声望达到顶峰）
    const isCommercialPath = fame >= 75 && marketability >= 15;
    const isSuperstarPath = fame >= 88;
    return ovr >= 82 && (isCommercialPath || isSuperstarPath);
  },
  choices: [
    {
      text: '签下顶薪商业代言，开启全球巡回宣传',
      probability: 0.65,
      dynamicProb: (p: Player) => {
        const fame = p.metaAttributes?.fame ?? 60;
        const morale = p.metaAttributes?.morale ?? 50;
        const fameFactor = (fame - 75) * 0.01;
        const moraleFactor = (morale - 50) * 0.005;
        return clamp(0.65 + fameFactor + moraleFactor, 0.25, 0.95);
      },
      effects: [
        {
          type: 'wealth',
          target: 'wealth',
          value: 20,
          feedback: '全球巡回宣传大获成功！数百万球迷涌入现场，你的签名球鞋首发即售罄，成功构筑起顶级商业帝国！',
        },
        { type: 'meta', target: 'fame', value: 10, feedback: '你的名气随着这件事进一步水涨船高，路人缘更胜以往。' },
        { type: 'meta', target: 'marketability', value: 20, feedback: '你的商业价值与号召力得到了进一步认证。' },
        { type: 'meta', target: 'purity', value: -3, feedback: '频繁的场外牵扯让你的职业纯粹性打了折扣。' },
      ],
      failureEffects: [
        {
          type: 'meta',
          target: 'purity',
          value: -6,
          feedback: '过度的商业活动严重透支了你的精力与专注度，新赛季状态起伏不定，管理层对此颇有微词。',
        },
        { type: 'meta', target: 'morale', value: -4, feedback: '结果未能如愿，你的心态受到了明显打击。' },
      ],
    },
    {
      text: '签约联名战靴但削减商业活动，专注休赛期特训',
      probability: 0.85,
      dynamicProb: (p: Player) => {
        const purity = p.metaAttributes?.purity ?? 50;
        const purityFactor = (purity - 50) * 0.008;
        return clamp(0.80 + purityFactor, 0.40, 0.95);
      },
      effects: [
        {
          type: 'wealth',
          target: 'wealth',
          value: 10,
          feedback: '你选择了一份更平衡的合同：保留签名鞋收益的同时推掉商业通告，在球馆苦练中迎来了属性提升！',
        },
        { type: 'meta', target: 'purity', value: 4, feedback: '你始终保持着职业球员的纯粹与专注，形象干净。' },
        { type: 'attr', target: 'shooting', value: 1, feedback: '你在投射上的磨砺见到了成效，能力更上一层楼。' },
        { type: 'attr', target: 'athleticism', value: 1, feedback: '你在运动能力上的磨砺见到了成效，能力更上一层楼。' },
        { type: 'meta', target: 'fame', value: 5, feedback: '你的名气随着这件事进一步水涨船高，路人缘更胜以往。' },
        { type: 'meta', target: 'marketability', value: 10, feedback: '你的商业价值与号召力得到了进一步认证。' },
      ],
      failureEffects: [
        {
          type: 'meta',
          target: 'fame',
          value: -3,
          feedback: '品牌方对你拒绝出席核心宣传活动的态度感到失望，缩减了联名鞋的发售规模。',
        },
      ],
    },
  ],
},
{
    id: 'locker_room_conflict',
    name: '更衣室矛盾',
    description: '更衣室里火药味十足，两位核心球员因为球权分配问题爆发激烈争吵，整支球队的气氛骤然紧绷。',
    category: 'daily',
    rarity: 'uncommon',
    isGood: false,
    stage: ['nba', 'nbaRookie'],
    gamePhase: 'regular_season',
    weight: 1.2,
    minAge: 19,
    choices: [
      {
        text: '挺身而出公开调解，以身作则平息争端',
        probability: 0.60,
        dynamicProb: (p: Player) => {
          const playmaking = p.attributes?.playmaking ?? 70;
          const purity = p.metaAttributes?.purity ?? 50;
          const fame = p.metaAttributes?.fame ?? 50;
          const ovr = p.ovr ?? 70;
          // 显式属性与声望判定，替代外部不可靠的 TAG_SUPERSTAR
          const isSuperstar = ((ovr >= 85) || ((p.metaAttributes?.fame ?? 0) >= 80)) ? 0.15 : 0;
          
          const prob = 0.50 + (playmaking - 75) * 0.01 + (purity - 50) * 0.005 + (fame - 60) * 0.005 + isSuperstar;
          return clamp(prob, 0.20, 0.95);
        },
        effects: [
          { type: 'meta', target: 'morale', value: 8, feedback: '你的担当与公正赢得了全队的尊重，争吵双方各自退让一步，更衣室危机化险为夷！' },
          { type: 'attr', target: 'playmaking', value: 2, feedback: '你在组织上的磨砺见到了成效，能力更上一层楼。' },
          { type: 'meta', target: 'fame', value: 5, feedback: '你的名气随着这件事进一步水涨船高，路人缘更胜以往。' },
        ],
        failureEffects: [
          { type: 'meta', target: 'morale', value: -6, feedback: '调解未果反而引火烧身，老将和核心质疑你多管闲事，更衣室气氛跌至冰点。' },
          { type: 'meta', target: 'fame', value: -3, feedback: '这件事让你的公众口碑有所下滑，声量减弱。' },
        ],
      },
      {
        text: '明哲保身保持中立，把精力全部倾注在个人训练上',
        probability: 0.85,
        dynamicProb: (p: Player) => {
          const purity = p.metaAttributes?.purity ?? 50;
          return clamp(0.80 + (purity - 50) * 0.01, 0.40, 0.95);
        },
        effects: [
          { type: 'meta', target: 'purity', value: 5, feedback: '你没有卷入派系纷争，全身心沉浸在训练馆打磨技术，保持了极佳的竞技专注度。' },
          { type: 'attr', target: 'shooting', value: 1, feedback: '你在投射上的磨砺见到了成效，能力更上一层楼。' },
          { type: 'meta', target: 'morale', value: -3, feedback: '结果未能如愿，你的心态受到了明显打击。' },
        ],
        failureEffects: [
          { type: 'meta', target: 'morale', value: -6, feedback: '过于冷漠疏离的姿态让你在两边都不讨好，更衣室矛盾进一步蔓延并影响了场上化学反应。' },
          { type: 'meta', target: 'purity', value: -3, feedback: '频繁的场外牵扯让你的职业纯粹性打了折扣。' },
        ],
      },
    ],
  },
{
    id: 'offseason_discipline_test',
    name: '休赛期自律沉淀',
    description: '漫长的休赛期开始了，脱离了球队的日常管理，你是选择泡在球馆苦练，还是彻底放松享受生活？这直接决定了你新赛季的竞技状态。',
  category: 'career',
  rarity: 'uncommon',
  isGood: true,
  stage: ['nba', 'nbaRookie'],
  gamePhase: 'offseason',
  weight: 2,
  minAge: 20,
  isGuaranteed: true,
  maxTriggersPerCareer: 3,
  choices: [
      {
        text: '执行苦练计划，专注打磨球技与体能',
        probability: 1.0, // 必定成功
        effects: [
          { type: 'meta', target: 'purity', value: 4, feedback: '你在休赛期日复一日地挥汗如雨，自律与专注让你收获了实打实的球技蜕变！' },
          { type: 'meta', target: 'morale', value: 3, feedback: '良好的结果让你心情大好，竞技斗志愈发昂扬。' },
          { type: 'meta', target: 'health', value: -5, feedback: '高强度的休赛期训练消耗了你的部分体能储备。' }, // 合理的训练消耗
        ],
      },
      {
        text: '放纵享受假期，调整身心与享受生活',
        probability: 1.0, // 必定生效
        effects: [
          { type: 'meta', target: 'morale', value: 10, feedback: '无忧无虑的假期让你彻底扫清了身心疲惫，但疏于自律也让你的体能和球感有所下滑。' },
          { type: 'meta', target: 'health', value: 6, feedback: '你借此机会调整恢复了身体状态，机能回血。' },
          { type: 'meta', target: 'purity', value: -6, feedback: '频繁的场外牵扯让你的职业纯粹性打了折扣。' },
        ],
      },
    ],
  },
{
  id: 'local_brand_deal',
  name: '本地品牌合作',
  description: '一家本地连锁品牌希望邀请你成为代言人，虽然规模不大，但这将是你建立商业影响力、迈向顶级代言的第一步。',
  category: 'daily',
  rarity: 'uncommon',
  isGood: true,
  stage: ['nba', 'nbaRookie'],
  gamePhase: 'regular_season',
  weight: 2,
  maxTriggersPerCareer: 1,
  condition: (p: Player) => (p.ovr ?? 0) >= 75,
  choices: [
    {
      text: '接下代言，开启商业版图',
      probability: 0.85,
      dynamicProb: (p: Player) => {
        const fame = p.metaAttributes?.fame ?? 50;
        const prob = 0.80 + (fame - 50) * 0.004;
        return clamp(prob, 0.60, 0.95);
      },
      effects: [
        { type: 'wealth', target: 'wealth', value: 5, feedback: '本地品牌的广告牌迅速铺满了整座城市！你的商业价值初露锋芒，成功迈出建立个人商业版图的第一步。' },
        { type: 'meta', target: 'fame', value: 5, feedback: '你的名气随着这件事进一步水涨船高，路人缘更胜以往。' },
        { type: 'meta', target: 'marketability', value: 15, feedback: '你的商业价值与号召力得到了进一步认证。' },
        { type: 'meta', target: 'purity', value: -2, feedback: '频繁的场外牵扯让你的职业纯粹性打了折扣。' },
      ],
      failureEffects: [
        { type: 'meta', target: 'morale', value: -4, feedback: '拍摄通告严重占用了你的训练时间，且劣质的广告成片引来了球迷的调侃。' },
        { type: 'meta', target: 'purity', value: -4, feedback: '频繁的场外牵扯让你的职业纯粹性打了折扣。' },
      ],
    },
    {
      text: '婉拒邀请，保持专注与纯粹',
      probability: 1.0,
      effects: [
        { type: 'meta', target: 'purity', value: 4, feedback: '你礼貌谢绝了赞助商的邀约，将所有精力倾注在球场上，心无旁骛。' },
        { type: 'meta', target: 'morale', value: 2, feedback: '良好的结果让你心情大好，竞技斗志愈发昂扬。' },
      ],
    },
  ],
},
{
  id: 'media_grilling',
  name: '赛后媒体刁难',
  description: '球队近期战绩低迷，赛后新闻发布会上，记者不怀好意地追问：“你对主教练的战术安排是否有所不满？”全场镜头都对准了你。',
  category: 'daily',
  rarity: 'uncommon',
  isGood: false,
  stage: ['nba', 'nbaRookie'],
  gamePhase: 'regular_season',
  weight: 2,
  choices: [
    {
      text: '打圆场，公开力挺教练与团队',
      probability: 0.90,
      dynamicProb: (p: Player) => {
        const purity = p.metaAttributes?.purity ?? 50;
        const prob = 0.85 + (purity - 50) * 0.004;
        return clamp(prob, 0.70, 0.98);
      },
      effects: [
        { type: 'meta', target: 'purity', value: 4, feedback: '你得体地化解了记者的挑拨，公开发声支持团队。你的高情商与职业素养赢得了更衣室与教练组的信任。' },
        { type: 'meta', target: 'morale', value: 5, feedback: '良好的结果让你心情大好，竞技斗志愈发昂扬。' },
      ],
      failureEffects: [
        { type: 'meta', target: 'morale', value: -3, feedback: '你的回应略显生硬，媒体断章取义写出煽动性报道，更衣室气氛略微有些尴尬。' },
      ],
    },
    {
      text: '公开开炮，宣泄战术不满（巨星话语权博弈）',
      probability: 0.45,
      dynamicProb: (p: Player) => {
        const ovr = p.ovr ?? 70;
        const fame = p.metaAttributes?.fame ?? 50;
        // 实力与名气越高，开炮时逼宫成功的底气越足
        const powerFactor = (ovr - 75) * 0.015 + (fame - 60) * 0.01;
        return clamp(0.40 + powerFactor, 0.15, 0.85);
      },
      effects: [
        {
          type: 'meta',
          target: 'marketability',
          value: 8,
          feedback: '你言辞犀利地直指战术问题！由于你具备核心话语权，管理层连夜开会调整战术，黑红流量更是引爆全网讨论！',
        },
        { type: 'meta', target: 'fame', value: 6, feedback: '你的名气随着这件事进一步水涨船高，路人缘更胜以往。' },
        { type: 'meta', target: 'purity', value: -4, feedback: '频繁的场外牵扯让你的职业纯粹性打了折扣。' },
        { type: 'wealth', target: 'wealth', value: -1, feedback: '联盟公开炮轰让你收到了一笔罚款。' }, // 联盟公开炮轰常规罚款（1点）
      ],
      failureEffects: [
        {
          type: 'meta',
          target: 'morale',
          value: -10,
          feedback: '你的公开抱怨被视作更衣室毒瘤行为。不仅收到联盟罚单，主教练更是直接削减了你的出场时间。',
        },
        { type: 'meta', target: 'purity', value: -5, feedback: '频繁的场外牵扯让你的职业纯粹性打了折扣。' },
        { type: 'wealth', target: 'wealth', value: -1, feedback: '为此你付出了一定的经济代价（罚款/开销）。' },
      ],
    },
  ],
},
{
  id: 'veteran_mentorship',
  name: '老将的指导',
  description: '更衣室里的一位功勋老将主动找上你，表示愿意传授你联盟的生存法则和教科书上没有的防守与战术细节。',
  category: 'daily',
  rarity: 'uncommon',
  isGood: true,
  stage: ['nba', 'nbaRookie'],
  gamePhase: 'regular_season',
  weight: 2,
  maxTriggersPerCareer: 1,
  condition: (p: Player) => (p.age ?? 20) <= 23 || p.careerStage === 'nbaRookie',
  choices: [
    {
      text: '虚心请教，加练吸收老将经验',
      probability: 0.90,
      dynamicProb: (p: Player) => {
        const purity = p.metaAttributes?.purity ?? 50;
        const prob = 0.85 + (purity - 50) * 0.004;
        return clamp(prob, 0.70, 0.98);
      },
      effects: [
        {
          type: 'meta',
          target: 'purity',
          value: 4,
          feedback: '老将毫无保留地传授了经验。你的防守站位、传球视野与职业纪律性得到了全面打磨！',
        },
        { type: 'attr', target: 'defense', value: 1, feedback: '你在防守上的磨砺见到了成效，能力更上一层楼。' },
        { type: 'attr', target: 'playmaking', value: 1, feedback: '你在组织上的磨砺见到了成效，能力更上一层楼。' },
        { type: 'meta', target: 'morale', value: 3, feedback: '良好的结果让你心情大好，竞技斗志愈发昂扬。' },
      ],
      failureEffects: [
        {
          type: 'meta',
          target: 'morale',
          value: -3,
          feedback: '额外的加练让你感到身心俱疲，复杂的战术细节一时难以彻底消化。',
        },
      ],
    },
    {
      text: '坚持个人球风，用单挑向老将证明自己',
      probability: 0.45,
      dynamicProb: (p: Player) => {
        const ovr = p.ovr ?? 70;
        const athleticism = p.attributes?.athleticism ?? 60;
        const prob = 0.40 + (ovr - 75) * 0.01 + (athleticism - 65) * 0.005;
        return clamp(prob, 0.20, 0.80);
      },
      effects: [
        {
          type: 'attr',
          target: 'athleticism',
          value: 1,
          feedback: '你在队内训练赛中用爆炸的身体天赋和无解单挑打服了老将！你的傲气得到了全队的认可与尊重(欺负老将闹麻了）。',
        },
        { type: 'meta', target: 'fame', value: 4, feedback: '你的名气随着这件事进一步水涨船高，路人缘更胜以往。' },
        { type: 'meta', target: 'morale', value: 6, feedback: '良好的结果让你心情大好，竞技斗志愈发昂扬。' },
      ],
      failureEffects: [
        {
          type: 'meta',
          target: 'morale',
          value: -10,
          feedback: '老将在单挑中用丰富的经验给你好好上了一课。你的傲慢激怒了老队员，更衣室开始孤立你。',
        },
        { type: 'meta', target: 'purity', value: -4, feedback: '频繁的场外牵扯让你的职业纯粹性打了折扣。' },
      ],
    },
  ],
},
{
  id: 'allstar_weekend_dilemma',
  name: '全明星周末的抉择',
  description: '全明星周末来临，你受邀参加一场接一场的商业派对和品牌晚宴。但同时，你也清楚常规赛冲刺与季后赛临近，体能与专注度至关重要。',
  category: 'career',
  rarity: 'rare',
  isGood: true,
  stage: ['nba', 'nbaRookie'],
  gamePhase: 'regular_season',
  weight: 2,
  maxTriggersPerCareer: 1,
  condition: (p: Player) => {
    const fame = p.metaAttributes?.fame ?? 0;
    const ovr = p.ovr ?? 0;
    const marketability = p.marketability ?? 0;
    // 全明星级别门槛：具备全明星能力与声望，且有一定商业号召力
    return ovr >= 82 && fame >= 70 && marketability >= 15;
  },
  choices: [
    {
      text: '疯狂走穴，全面扩张商业版图',
      probability: 0.75,
      dynamicProb: (p: Player) => {
        const fame = p.metaAttributes?.fame ?? 50;
        const marketability = p.marketability ?? 20;
        const prob = 0.70 + (fame - 70) * 0.005 + (marketability - 20) * 0.005;
        return clamp(prob, 0.40, 0.95);
      },
      effects: [
        {
          type: 'wealth',
          target: 'wealth',
          value: 10,
          feedback: '你辗转于各大顶级品牌晚宴与名流派对，商业赞助接踵而至，但密集的应酬让你的体能储备出现下滑。',
        },
        { type: 'meta', target: 'marketability', value: 8, feedback: '你的商业价值与号召力得到了进一步认证。' },
        { type: 'meta', target: 'fame', value: 5, feedback: '你的名气随着这件事进一步水涨船高，路人缘更胜以往。' },
        { type: 'meta', target: 'purity', value: -4, feedback: '频繁的场外牵扯让你的职业纯粹性打了折扣。' },
        { type: 'attr', target: 'athleticism', value: -1, feedback: '这次波折让你的运动能力出现了波动，需要重新找状态。' },
      ],
      failureEffects: [
        {
          type: 'meta',
          target: 'purity',
          value: -6,
          feedback: '过度狂欢透支了你的精力，派对上的失态言行被八卦媒体曝光，引来了舆论和管理层的双重指责。',
        },
        { type: 'meta', target: 'morale', value: -6, feedback: '结果未能如愿，你的心态受到了明显打击。' },
        { type: 'attr', target: 'athleticism', value: -1, feedback: '这次波折让你的运动能力出现了波动，需要重新找状态。' },
      ],
    },
    {
      text: '闭门谢客，在训练馆专注备战冲刺',
      probability: 0.90,
      dynamicProb: (p: Player) => {
        const purity = p.metaAttributes?.purity ?? 50;
        const prob = 0.85 + (purity - 50) * 0.006;
        return clamp(prob, 0.65, 0.98);
      },
      effects: [
        {
          type: 'meta',
          target: 'purity',
          value: 6,
          feedback: '你婉拒了所有喧嚣邀约，在全明星假期埋头苦练。你的体能与专注度达到峰值，为季后赛做足了准备！',
        },
        { type: 'attr', target: 'athleticism', value: 1, feedback: '你在运动能力上的磨砺见到了成效，能力更上一层楼。' },
        { type: 'meta', target: 'morale', value: 4, feedback: '良好的结果让你心情大好，竞技斗志愈发昂扬。' },
        { type: 'meta', target: 'marketability', value: -2, feedback: '你的商业变现能力受到了一定影响。' },
      ],
      failureEffects: [
        {
          type: 'meta',
          target: 'fame',
          value: -3,
          feedback: '品牌方对你的拒不配合感到不满，媒体也借机批评你缺乏全明星娱乐精神与星味。',
        },
      ],
    },
  ],
},
{
  id: 'event_late_bloomer',
  // 事件链：本事件结算后，同赛季追加后续事件，让一次性剧情变成两段式。
  nextEventId: 'nba_allstar',
  name: '大器晚成',
  description: '一位著名的私人训练师找到了你，认为你身上仍有未被发掘的顶级潜能。他提出了一个为期半年的魔鬼特训计划，但警告这会极大透支你的身体储备。',
  category: 'career',
  rarity: 'legendary',
  isGood: true,
  stage: ['nba'],
  weight: 2.5,
  maxTriggersPerCareer: 1,
  condition: (p: Player) => {
    const age = p.age ?? 0;
    const ovr = p.ovr ?? 0;
    const potential = p.potential ?? 0;
    const purity = p.metaAttributes?.purity ?? 0;
    return age >= 26 && ovr >= 75 && ovr < 88 && potential < 90 && purity >= 60;
  },
  choices: [
    {
      text: '接受魔鬼特训，赌上身体博取潜能突破',
      probability: 0.50,
      dynamicProb: (p: Player) => {
        const purity = p.metaAttributes?.purity ?? 50;
        const health = p.metaAttributes?.health ?? 70;
        // 自律专注与健康底子越好，越能扛过高强度特训
        const purityFactor = (purity - 50) * 0.006;
        const healthFactor = (health - 70) * 0.005;
        return clamp(0.50 + purityFactor + healthFactor, 0.25, 0.85);
      },
      effects: [
        {
          type: 'potential',
          target: 'potential',
          value: 6,
          feedback: '你咬牙扛过了非人的魔鬼特训！技术短板被全面重构，原本定型的身体机能被再次激活，你的潜力天花板被大幅拔高！',
        },
        { type: 'meta', target: 'health', value: -12, feedback: '高强度的消耗与透支让你的身体机能出现下滑。' },
        { type: 'meta', target: 'purity', value: 4, feedback: '你始终保持着职业球员的纯粹与专注，形象干净。' },
        { type: 'meta', target: 'morale', value: 6, feedback: '良好的结果让你心情大好，竞技斗志愈发昂扬。' },
      ],
      failureEffects: [
        {
          type: 'meta',
          target: 'health',
          value: -18,
          feedback: '超负荷的极端训练彻底压垮了你的身体，旧伤复发且陷入严重疲劳，特训被迫提前叫停。',
        },
        { type: 'meta', target: 'morale', value: -10, feedback: '结果未能如愿，你的心态受到了明显打击。' },
        { type: 'meta', target: 'purity', value: -4, feedback: '频繁的场外牵扯让你的职业纯粹性打了折扣。' },
      ],
    },
    {
      text: '稳扎稳打，按科学节奏温和保养提升',
      probability: 0.90,
      dynamicProb: (p: Player) => {
        const purity = p.metaAttributes?.purity ?? 50;
        const prob = 0.85 + (purity - 50) * 0.005;
        return clamp(prob, 0.70, 0.98);
      },
      effects: [
        {
          type: 'potential',
          target: 'potential',
          value: 1,
          feedback: '你拒绝了拔苗助长的极端方案，通过科学的理疗与针对性打磨，稳步提升了技术细节与身体状态。',
        },
        { type: 'meta', target: 'purity', value: 5, feedback: '你始终保持着职业球员的纯粹与专注，形象干净。' },
        { type: 'meta', target: 'health', value: 4, feedback: '你借此机会调整恢复了身体状态，机能回血。' },
      ],
      failureEffects: [
        {
          type: 'meta',
          target: 'morale',
          value: -3,
          feedback: '保守的训练计划收效甚微，你隐约感到自己错失了一次蜕变的机会。',
        },
      ],
    },
  ],
},
{
  id: 'event_undrafted_miracle',
  name: '季后赛蜕变',
  description: '季后赛的聚光灯下，你打出了生涯代表作。全美媒体和名宿都在热议你是否已迈入超级巨星的门槛。面对扑面而来的赞誉与更高的期许，你有机会彻底打破外界预设的天花板！',
  category: 'career',
  rarity: 'legendary',
  isGood: true,
  stage: ['nba', 'nbaRookie'],
  gamePhase: 'playoffs',
  weight: 3.5, // 季后赛阶段轮次较少，权重设为 3.5 可稳定保证 2~3 次模拟触发一次
  maxTriggersPerCareer: 1,
  condition: (p: Player) => (p.potential ?? 0) < 93,
  choices: [
    {
      text: '“我就是为大场面而生！”——高调接管比赛，冲击超巨地位',
      probability: 0.50,
      dynamicProb: (p: Player) => {
        const morale = p.metaAttributes?.morale ?? 50;
        const purity = p.metaAttributes?.purity ?? 50;
        const ovr = p.ovr ?? 75;
        const prob = 0.50 + (morale - 50) * 0.005 + (purity - 50) * 0.005 + (ovr - 75) * 0.01;
        return clamp(prob, 0.25, 0.85);
      },
      effects: [
        {
          type: 'potential',
          target: 'potential',
          value: 7,
          feedback: '你在季后赛生死战中天神下凡，用统治级表现逆天改命！你的潜力得到了明显上升！',
        },
        { type: 'meta', target: 'fame', value: 20, feedback: '你的名气随着这件事进一步水涨船高，路人缘更胜以往。' },
        { type: 'meta', target: 'morale', value: 8, feedback: '良好的结果让你心情大好，竞技斗志愈发昂扬。' },
      ],
      failureEffects: [
        {
          type: 'meta',
          target: 'morale',
          value: -10,
          feedback: '急于在大场面证明自己让你频繁出现致命失误，媒体和球迷的口诛笔伐让你在重压之下心态受挫。',
        },
        { type: 'meta', target: 'purity', value: -5, feedback: '频繁的场外牵扯让你的职业纯粹性打了折扣。' },
      ],
    },
    {
      text: '屏蔽外界赞誉，用极致的职业自律沉淀打磨技术',
      probability: 0.85,
      dynamicProb: (p: Player) => {
        const purity = p.metaAttributes?.purity ?? 50;
        const prob = 0.80 + (purity - 50) * 0.008;
        return clamp(prob, 0.50, 0.95);
      },
      effects: [
        {
          type: 'potential',
          target: 'potential',
          value: 3,
          feedback: '你没有被季后赛的掌声冲昏头脑，冷静沉淀技术细节。联盟专业球探重新评估了你的上限，你的潜力稳步迈上全新台阶！',
        },
        { type: 'meta', target: 'purity', value: 6, feedback: '你始终保持着职业球员的纯粹与专注，形象干净。' },
        { type: 'meta', target: 'morale', value: 4, feedback: '良好的结果让你心情大好，竞技斗志愈发昂扬。' },
      ],
      failureEffects: [
        {
          type: 'meta',
          target: 'morale',
          value: -4,
          feedback: '过于谨小慎微让你在关键球处理上略显犹豫，外界依然将你视作天花板有限的体系球员。',
        },
      ],
    },
  ],
},
{
  id: 'cs_breakout_season',
  name: '生涯年轰动',
  description: '上赛季你打出了生涯迄今最亮眼的表现，媒体将那段爆发称为你的「生涯年」。如今聚光灯再次对准你，所有人都想知道：这是昙花一现，还是巨星之路的开端？',
  category: 'career',
  rarity: 'rare',
  isGood: true,
  stage: ['cba', 'nbaRookie', 'nba', 'euroleague'],
  gamePhase: 'offseason',
  weight: 2,
  maxTriggersPerCareer: 1,
  isGuaranteed: true,
  condition: (p: Player) => p.lastYearModifier === 'breakout',
  choices: [
    {
      text: '抓住热度，全力经营个人品牌与商业价值',
      probability: 0.80,
      effects: [
        { type: 'meta', target: 'fame', value: 10, feedback: '「生涯年」的热度被你充分放大，你的名字频繁登上热搜与封面，商业价值水涨船高。' },
        { type: 'meta', target: 'morale', value: 6, feedback: '外界的认可让你信心爆棚，训练更有干劲。' },
        { type: 'marketValue', target: 'marketValue', value: 25, feedback: '各大品牌纷纷递来合作邀约，你的市场身价看涨。' },
      ],
      failureEffects: [
        { type: 'meta', target: 'purity', value: -4, feedback: '过多的商业活动挤占了训练时间，外界开始质疑你是否把心思放在了篮球之外。' },
      ],
    },
    {
      text: '保持低调，把赞誉转化为训练场上的专注',
      probability: 0.90,
      effects: [
        { type: 'meta', target: 'discipline', value: 3, feedback: '你没有被聚光灯冲昏头脑，用更严苛的自律把「生涯年」沉淀为常态。' },
        { type: 'attr', target: 'athleticism', value: 1, feedback: '加练让你的身体状态进一步提升。' },
      ],
      failureEffects: [
        { type: 'meta', target: 'morale', value: -2, feedback: '错失曝光机会，你偶尔会怀疑自己是否太过保守。' },
      ],
    },
  ],
},
{
  id: 'cs_rookie_wall',
  name: '深夜谈话',
  description: '上赛季你撞上了职业生涯的「新秀墙」，进步异常艰难。深夜，球队的一位老教练约你坐下，聊起了他年轻时同样撞墙的经历。',
  category: 'career',
  rarity: 'uncommon',
  isGood: true,
  stage: ['cba', 'nbaRookie', 'nba', 'euroleague'],
  gamePhase: 'offseason',
  weight: 2,
  maxTriggersPerCareer: 1,
  isGuaranteed: true,
  condition: (p: Player) => p.lastYearModifier === 'wall',
  choices: [
    {
      text: '加练硬扛，用汗水凿开这堵墙',
      probability: 0.65,
      effects: [
        { type: 'meta', target: 'discipline', value: 3, feedback: '你把教练的话听进了心里，用近乎偏执的自律给自己加练，为下一季的成长积蓄了更坚实的底子。' },
        { type: 'attr', target: 'athleticism', value: 1, feedback: '额外的体能储备让你的身体状态更上层楼。' },
        { type: 'meta', target: 'health', value: -2, feedback: '高强度加练让身体出现轻微疲劳。' },
      ],
      failureEffects: [
        { type: 'meta', target: 'health', value: -6, feedback: '过度加练让你旧伤隐患隐隐作痛，反而拖累了身体。' },
        { type: 'meta', target: 'morale', value: -3, feedback: '努力却没有立刻看到回报，你一度陷入自我怀疑。' },
      ],
    },
    {
      text: '接纳调整，用休息和心态熬过去',
      probability: 0.85,
      effects: [
        { type: 'meta', target: 'morale', value: 5, feedback: '你接纳了这段低谷，心态重新放松，竞技状态也随之回暖。' },
        { type: 'meta', target: 'health', value: 2, feedback: '及时的休整让你的身体得到了恢复。' },
      ],
      failureEffects: [
        { type: 'meta', target: 'morale', value: -2, feedback: '短暂的放松没能完全驱散低谷的阴霾。' },
      ],
    },
  ],
},
];
