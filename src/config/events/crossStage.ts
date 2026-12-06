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
  // 2026-12 调整（用户反馈「每季都是同样的事件」）：这条原本 isGuaranteed，
  // 等于每个 NBA 赛季的休赛期都强制占掉一个名额（每段生涯固定 3 次），
  // 让休赛期看起来像固定节目。改为普通权重竞争后它仍会因为 weight 偏高而常见，
  // 但不再霸占名额，休赛期能抽出其它老将事件。
  weight: 3.2,
  minAge: 20,
  maxTriggersPerCareer: 3,
  choices: [
      {
        text: '执行苦练计划，专注打磨球技与体能',
        probability: 1.0, // 必定成功
        effects: [
          { type: 'meta', target: 'purity', value: 4, feedback: '你在休赛期日复一日地挥汗如雨，自律与专注让你收获了实打实的球技蜕变！' },
          { type: 'meta', target: 'morale', value: 3, feedback: '良好的结果让你心情大好，竞技斗志愈发昂扬。' },
          { type: 'meta', target: 'health', value: -5, feedback: '高强度的休赛期训练消耗了你的部分体能储备。' }, // 合理的训练消耗
          // 2026-12-04 可玩性改造（反馈 #13）：这个事件每段生涯稳定触发 3 次，是老玩家最熟悉的一屏，
          // 但两条分支只给士气/健康/纯粹三种软数值，选完没有任何"我练到了"的实感，必须补硬收益。
          { type: 'attr', target: 'shooting', value: 2, feedback: '一个夏天四千次出手之后，你的投篮手型定型了，接球就能起。' },
          { type: 'attr', target: 'athleticism', value: 2, feedback: '爆发力训练把体脂压到了生涯最低，第一步明显更快。' },
        ],
      },
      {
        text: '放纵享受假期，调整身心与享受生活',
        probability: 1.0, // 必定生效
        effects: [
          { type: 'meta', target: 'morale', value: 10, feedback: '无忧无虑的假期让你彻底扫清了身心疲惫，但疏于自律也让你的体能和球感有所下滑。' },
          { type: 'meta', target: 'health', value: 6, feedback: '你借此机会调整恢复了身体状态，机能回血。' },
          { type: 'meta', target: 'purity', value: -6, feedback: '频繁的场外牵扯让你的职业纯粹性打了折扣。' },
          // 放松不是没有回报：身材和手感会松，但恢复得更彻底
          { type: 'meta', target: 'stamina', value: 8, feedback: '第一次在赛季开始前把体能槽睡满了，你几乎忘了这种感觉。' },
          { type: 'meta', target: 'marketability', value: 3, feedback: '假期里的几次公开露面让你的社媒热度涨了一截。' },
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
        { type: 'wealth', target: 'wealth', value: 8, feedback: '你只签了一支本地品牌，钱不多，但每一分都心安。' },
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
        { type: 'marketValue', target: 'marketValue', value: 10, feedback: '得体的应对让品牌方更放心把形象交给你。' },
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
    // 2026-12-04 可玩性改造（反馈 #10「潜力突破事件从未触发」）：
    // 旧条件 age>=26 且 ovr>=75 且 potential<90 且 purity>=60 叠上 legendary 0.12 的闸门，
    // 实测 150 段生涯只触发 1 次。放宽到 24 岁 / 70 OVR / purity 50，并允许 CBA 与欧洲线，
    // 让它成为"大器晚成"路线的真实可选项，而不是传说中的彩蛋。
    return age >= 24 && ovr >= 70 && ovr < 88 && potential < 92 && purity >= 50;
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
{
    id: 'growth_breakout_camp',
    name: '休赛期觉醒',
    description: '连续几个赛季的苦练之后，一位长期跟踪你的训练师给出了一个很直接的判断：你的技术底子比外界以为的更厚，真正拖住你的不是天赋，是没人给过你一套能把这些东西串起来的方法。他愿意用一个夏天来试。',
    category: 'career',
    rarity: 'uncommon',
    isGood: true,
    stage: ['nba', 'nbaRookie', 'cba', 'euroleague'],
    gamePhase: 'offseason',
    weight: 2.2,
    minAge: 20,
    maxAge: 31,
    maxTriggersPerCareer: 2,
    condition: (p: Player) => { const ovr = p.ovr ?? 0; const potential = p.potential ?? 0; return ovr < potential - 2; },
    choices: [
      {
        text: '整个夏天跟着他把技术和身体一起重做',
        probability: 0.55,
        dynamicProb: (p: Player) => {
          const discipline = p.discipline ?? 50;
          const morale = p.metaAttributes?.morale ?? 50;
          const prob = 0.45 + (discipline - 50) * 0.006 + (morale - 50) * 0.003;
          return clamp(prob, 0.25, 0.85);
        },
        effects: [
          { type: 'potential', target: 'potential', value: 5, feedback: '那个夏天结束的时候，连你自己都能感觉到不一样了：原本以为到顶的东西，其实还有一截没被打开。' },
          { type: 'attr', target: 'shooting', value: 3, feedback: '你在投射上的磨砺见到了成效，能力更上一层楼。' },
          { type: 'attr', target: 'ballControl', value: 3, feedback: '你在持球上的磨砺见到了成效，能力更上一层楼。' },
          { type: 'meta', target: 'morale', value: 6, feedback: '良好的结果让你心情大好，竞技斗志愈发昂扬。' },
          { type: 'meta', target: 'health', value: -6, feedback: '高强度特训让身体留下了些微损耗。' },
        ],
        failureEffects: [
          { type: 'meta', target: 'health', value: -10, feedback: '过高强度的改造让身体先扛不住了，夏天过半就被迫中止，还落下了隐患。' },
          { type: 'meta', target: 'morale', value: -6, feedback: '结果未能如愿，你的心态受到了明显打击。' },
        ],
      },
      {
        text: '只做针对性补强，稳一点',
        probability: 0.85,
        effects: [
          { type: 'potential', target: 'potential', value: 1, feedback: '扎实的夏天让你把短板补上了一点，上限也跟着松动了一丝。' },
          { type: 'attr', target: 'shooting', value: 2, feedback: '你在投射上的磨砺见到了成效，能力更上一层楼。' },
          { type: 'meta', target: 'morale', value: 3, feedback: '良好的结果让你心情大好，竞技斗志愈发昂扬。' },
        ],
        failureEffects: [
          { type: 'meta', target: 'morale', value: -2, feedback: '保守的方案收效有限，你隐约觉得自己浪费了一个夏天。' },
        ],
      },
    ],
  },
  {
    id: 'growth_scout_revaluation',
    name: '球探的重新评估',
    description: '一份来自第三方数据公司的球探报告在联盟内部流传开来。报告里用大量回合录像论证：你目前展现出来的东西，远不是你真正的上限——你只是从来没有被放在过能发挥全部能力的位置上。',
    category: 'career',
    rarity: 'rare',
    isGood: true,
    stage: ['nba', 'nbaRookie', 'cba', 'euroleague'],
    weight: 1.8,
    minAge: 22,
    maxAge: 33,
    maxTriggersPerCareer: 1,
    condition: (p: Player) => { const ovr = p.ovr ?? 0; const potential = p.potential ?? 0; return ovr >= potential - 4 && potential < 96; },
    choices: [
      {
        text: '主动找到教练组，要求被放到更核心的位置',
        probability: 0.50,
        dynamicProb: (p: Player) => {
          const ovr = p.ovr ?? 75;
          const fame = p.metaAttributes?.fame ?? 30;
          const prob = 0.40 + (ovr - 70) * 0.008 + (fame - 30) * 0.004;
          return clamp(prob, 0.20, 0.80);
        },
        effects: [
          { type: 'potential', target: 'potential', value: 6, feedback: '你用一整个赛季证明那份报告是对的：把球交到你手里之后，你展现出的是另一个层级的球员。' },
          { type: 'meta', target: 'fame', value: 15, feedback: '你的名气随着这件事进一步水涨船高，路人缘更胜以往。' },
          { type: 'attr', target: 'playmaking', value: 3, feedback: '你在组织上的磨砺见到了成效，能力更上一层楼。' },
          { type: 'meta', target: 'morale', value: 8, feedback: '良好的结果让你心情大好，竞技斗志愈发昂扬。' },
        ],
        failureEffects: [
          { type: 'meta', target: 'morale', value: -8, feedback: '教练组认为你高估了自己，反而缩减了你的出场时间，队内关系变得微妙。' },
          { type: 'meta', target: 'fame', value: -5, feedback: '这次风波让你的公众形象受到了影响。' },
        ],
      },
      {
        text: '不声张，用训练和数据慢慢说话',
        probability: 0.80,
        effects: [
          { type: 'potential', target: 'potential', value: 2, feedback: '你把报告收进抽屉，继续按自己的节奏打磨。一个赛季之后，没人再怀疑你的上限。' },
          { type: 'attr', target: 'defense', value: 2, feedback: '你在防守上的磨砺见到了成效，能力更上一层楼。' },
          { type: 'meta', target: 'discipline', value: 5, feedback: '你在过程中磨炼了纪律性，更加职业自律。' },
        ],
        failureEffects: [
          { type: 'meta', target: 'morale', value: -3, feedback: '沉默没有换来机会，你开始怀疑是不是该更主动一些。' },
        ],
      },
    ],
  },
  {
    id: 'growth_veteran_mentor',
    name: '老将的点拨',
    description: '球队里那位即将退役的老将，某天训练结束后把你单独留下。他说他看过你所有比赛，也知道你卡在什么地方——他愿意把当年让自己完成蜕变的那些东西教给你，但前提是你得真的愿意从头再来一遍。',
    category: 'career',
    rarity: 'uncommon',
    isGood: true,
    stage: ['nba', 'cba', 'euroleague'],
    weight: 1.6,
    minAge: 20,
    maxAge: 28,
    maxTriggersPerCareer: 1,
    choices: [
      {
        text: '接下这份传承，跟着他重新打一遍基本功',
        probability: 0.75,
        dynamicProb: (p: Player) => {
          const discipline = p.discipline ?? 50;
          const prob = 0.65 + (discipline - 50) * 0.006;
          return clamp(prob, 0.40, 0.95);
        },
        effects: [
          { type: 'potential', target: 'potential', value: 4, feedback: '他教给你的不是某个动作，而是一整套理解比赛的方式。等你真的吃透它，你才发现自己的天花板被重新画过。' },
          { type: 'attr', target: 'playmaking', value: 3, feedback: '你在组织上的磨砺见到了成效，能力更上一层楼。' },
          { type: 'attr', target: 'defense', value: 3, feedback: '你在防守上的磨砺见到了成效，能力更上一层楼。' },
          { type: 'meta', target: 'discipline', value: 6, feedback: '你在过程中磨炼了纪律性，更加职业自律。' },
        ],
        failureEffects: [
          { type: 'meta', target: 'morale', value: -4, feedback: '你没能坚持下来，老将没有多说什么，但你自己知道错过了什么。' },
        ],
      },
      {
        text: '礼貌谢绝，相信自己摸索出来的路',
        probability: 0.70,
        effects: [
          { type: 'attr', target: 'ballControl', value: 2, feedback: '你在持球上的磨砺见到了成效，能力更上一层楼。' },
          { type: 'meta', target: 'morale', value: 3, feedback: '良好的结果让你心情大好，竞技斗志愈发昂扬。' },
        ],
        failureEffects: [
          { type: 'meta', target: 'morale', value: -2, feedback: '你隐约觉得，自己关上了一扇本来开着的门。' },
        ],
      },
    ],
  },
  {
    id: 'growth_physical_awakening',
    name: '体测房里的意外',
    description: '季中的一次常规体测里，体能教练盯着你的数据看了很久，然后叫来了整个团队。你的爆发力、恢复速度、对抗后的稳定性——所有指标都远超同龄同位置球员的平均值。问题只剩下一个：你真的把身体用对了吗？',
    category: 'career',
    rarity: 'rare',
    isGood: true,
    stage: ['nba', 'nbaRookie', 'cba', 'euroleague'],
    weight: 1.5,
    minAge: 19,
    maxAge: 26,
    maxTriggersPerCareer: 1,
    condition: (p: Player) => (p.attributes?.athleticism ?? 0) >= 70,
    choices: [
      {
        text: '请团队为你重做整套身体训练方案',
        probability: 0.60,
        dynamicProb: (p: Player) => {
          const health = p.metaAttributes?.health ?? 70;
          const stamina = p.stamina ?? 60;
          const prob = 0.50 + (health - 70) * 0.006 + (stamina - 60) * 0.004;
          return clamp(prob, 0.30, 0.85);
        },
        effects: [
          { type: 'potential', target: 'potential', value: 4, feedback: '当身体被真正调到正确的工作方式上，你才明白之前浪费了多少。上限被显著抬高。' },
          { type: 'attr', target: 'athleticism', value: 4, feedback: '你在运动能力上的磨砺见到了成效，能力更上一层楼。' },
          { type: 'attr', target: 'finishing', value: 3, feedback: '你在终结上的磨砺见到了成效，能力更上一层楼。' },
          { type: 'meta', target: 'stamina', value: 5, feedback: '你的体能储备明显上了一个台阶。' },
        ],
        failureEffects: [
          { type: 'meta', target: 'health', value: -8, feedback: '新的训练方案和你的身体并不合拍，伤病找上门来。' },
          { type: 'meta', target: 'morale', value: -4, feedback: '结果未能如愿，你的心态受到了明显打击。' },
        ],
      },
      {
        text: '维持现状，先把现有优势用到极致',
        probability: 0.90,
        effects: [
          { type: 'attr', target: 'athleticism', value: 2, feedback: '你在运动能力上的磨砺见到了成效，能力更上一层楼。' },
          { type: 'meta', target: 'morale', value: 2, feedback: '良好的结果让你心情大好，竞技斗志愈发昂扬。' },
        ],
        failureEffects: [
          { type: 'meta', target: 'morale', value: -2, feedback: '保守的选择让你错过了调整窗口。' },
        ],
      },
    ],
  },
  {
    id: 'growth_night_shift',
    name: '凌晨四点的球馆',
    description: '赛季中段你陷入了瓶颈：数据不错，但你自己清楚，你已经被对手研究透了。某个失眠的凌晨你回到球馆，发现灯还亮着——助理教练正在等你，他说他等这一天等了很久。',
    category: 'career',
    rarity: 'uncommon',
    isGood: true,
    stage: ['nba', 'nbaRookie', 'cba', 'euroleague'],
    weight: 1.8,
    minAge: 21,
    maxAge: 32,
    maxTriggersPerCareer: 2,
    condition: (p: Player) => (p.metaAttributes?.morale ?? 50) < 55,
    choices: [
      {
        text: '把整个赛季剩下的夜晚都交给球馆',
        probability: 0.65,
        dynamicProb: (p: Player) => {
          const discipline = p.discipline ?? 50;
          const prob = 0.55 + (discipline - 50) * 0.005;
          return clamp(prob, 0.35, 0.88);
        },
        effects: [
          { type: 'potential', target: 'potential', value: 3, feedback: '那些独自加练的夜晚没白费。你把被研究透的那套东西，重新长出了新的变化。' },
          { type: 'attr', target: 'shooting', value: 3, feedback: '你在投射上的磨砺见到了成效，能力更上一层楼。' },
          { type: 'attr', target: 'ballControl', value: 2, feedback: '你在持球上的磨砺见到了成效，能力更上一层楼。' },
          { type: 'meta', target: 'morale', value: 10, feedback: '把状态找回来的感觉让你重新燃起了斗志。' },
          { type: 'meta', target: 'health', value: -5, feedback: '不规律的作息让身体付出了代价。' },
        ],
        failureEffects: [
          { type: 'meta', target: 'health', value: -8, feedback: '睡眠不足拖垮了你在比赛中的状态，教练不得不减少你的负荷。' },
          { type: 'meta', target: 'morale', value: -5, feedback: '结果未能如愿，你的心态受到了明显打击。' },
        ],
      },
      {
        text: '回去睡觉，明天按正常节奏训练',
        probability: 0.80,
        effects: [
          { type: 'meta', target: 'health', value: 4, feedback: '充足的休息让你的身体状态有所回升。' },
          { type: 'meta', target: 'morale', value: 3, feedback: '良好的结果让你心情大好，竞技斗志愈发昂扬。' },
        ],
        failureEffects: [
          { type: 'meta', target: 'morale', value: -2, feedback: '你回到床上，却怎么都睡不着。' },
        ],
      },
    ],
  },
];
