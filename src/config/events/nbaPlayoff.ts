// 本文件由 config/events/nba.ts 按阶段/主题拆分而来，仅含 NBA 季后赛 / 总决赛主题事件数据，不含逻辑。
import type { GameEvent, Player } from '../../types';
import { clamp } from '../../utils/random';

export const NBA_PLAYOFF_EVENTS: GameEvent[] = [
{
    id: 'nba_championship',
    // 事件链：本事件结算后，同赛季追加后续事件，让一次性剧情变成两段式。
    nextEventId: 'nba_hof_discussion',
    name: '总决赛决战：奥布莱恩杯',
    description: '经历了常规赛与季后赛的残酷厮杀，你所在的球队杀入了总决赛抢七大战！距离奥布莱恩杯仅剩最后48分钟。',
    category: 'match',
    rarity: 'rare',
    isGood: true,
    stage: ['nba'],
    weight: 0.5,
    minAge: 22,
    maxAge: 36,
    // 2026-08-25 修复：原 minOvr:76 太低，连二线角色球员都进触发池，剧情错配。提到 80。
    minOvr: 80,
    // 2026-08-25 修复：原事件无 gamePhase 限制，导致常规赛季也会被抽中。
    // 限定只在季后赛阶段进事件池，匹配"总决赛抢七"的剧情。
    gamePhase: 'playoffs',
    // 2026-08-25 修复：原事件无生涯触发次数上限，每个达到条件的赛季都会反复触发，
    // 用户反映"触发频率过高"。限定生涯最多 2 次总决赛决战，避免一赛季 1-2 次的刷屏。
    maxTriggersPerCareer: 2,
    minSeasonInStage: 2,
    choices: [
      {
        text: '以超级巨星之姿扛起球队，主宰生死战（冲击 FMVP 与总冠军）',
        // 2026-08-25 修复：原 condition ovr >= 90 太苛刻，普通玩家（80~88 OVR）永远看不到这个选项。
        // 调到 85，让"准超巨"也能挑战 FMVP（虽然高概率失败）。
        // dynamicProb 同步重平衡：85 OVR 起步 = 0.40 基础（+0.10 偏置 → 50% 真实），
        // 每超 1 点 +2.5%，95 OVR → ~0.65（实际 75%）；shooting 影响保持原系数。
        probability: 0.40,
        condition: (p: Player) => (p.ovr ?? 0) >= 85,
        dynamicProb: (p: Player) => {
          const ovr = p.ovr ?? 85;
          const shooting = p.attributes?.shooting ?? 85;
          return clamp(0.40 + (ovr - 85) * 0.025 + (shooting - 85) * 0.01, 0.15, 0.90);
        },
        effects: [
          { type: 'honor', target: 'champion', value: 1, feedback: '终场哨响！你在抢七大战轰下40+大号两双并命中绝杀，率队登顶世界之巅，全票当选总决赛最有价值球员（FMVP）！' },
          { type: 'honor', target: 'fmvp', value: 1, feedback: '这件事对你产生了积极影响。' },
          { type: 'meta', target: 'fame', value: 40, feedback: '你的名气随着这件事进一步水涨船高，路人缘更胜以往。' },
          { type: 'attr', target: 'playmaking', value: 3, feedback: '你在组织上的磨砺见到了成效，能力更上一层楼。' },
          { type: 'wealth', target: 'wealth', value: 30, feedback: '真金白银落袋，你的财务状况更加宽裕。' },
          { type: 'meta', target: 'morale', value: 10, feedback: '良好的结果让你心情大好，竞技斗志愈发昂扬。' },
        ],
        failureEffects: [
          // 统一注入淘汰标记，阻断本赛季夺冠结算
          { type: 'meta', target: 'playoffEliminated', value: 1, feedback: '面对对手窒息的包夹防守，你在关键时刻连续投篮偏出，球队在抢七大战遗憾饮恨，痛失总冠军。' },
          { type: 'meta', target: 'morale', value: -10, feedback: '结果未能如愿，你的心态受到了明显打击。' },
          { type: 'meta', target: 'fame', value: -5, feedback: '这件事让你的公众口碑有所下滑，声量减弱。' },
        ],
      },
      {
        text: '坚决执行战术，做好防守与拼抢，充当最可靠的冠军拼图',
        // 2026-08-25 修复：用户反馈"UI 显示 80-90% 但实际失败 >50%"，怀疑概率基数偏低。
        // 原 0.70 基础 → 改 0.82；OVR 系数从 0.012 → 0.018；defense 系数从 0.005 → 0.008；
        // 下限从 0.30 → 0.60（避免高风险选项下探到 40% 那种"明显骗人"区间）。
        // 80 OVR + 75 defense: 0.82 + 4*0.018 + 0 = 0.892 → +0.10 偏置 = 0.99 → 显示 99% 实际 99%。
        // 76 OVR + 70 defense（最低门槛附近）: 0.82 + 0 + (-5)*0.008 = 0.78 → +0.10 = 0.88 → 88% 实际。
        probability: 0.82,
        dynamicProb: (p: Player) => {
          const ovr = p.ovr ?? 80;
          const defense = p.attributes?.defense ?? 75;
          return clamp(0.82 + (ovr - 80) * 0.018 + (defense - 75) * 0.008, 0.60, 0.95);
        },
        effects: [
          { type: 'honor', target: 'champion', value: 1, feedback: '你在防守端拼下关键篮板并封盖对手绝杀！全队众志成城捧起奥布莱恩杯，你终于拿到了梦寐以求的总冠军戒指！' },
          { type: 'meta', target: 'fame', value: 20, feedback: '你的名气随着这件事进一步水涨船高，路人缘更胜以往。' },
          { type: 'meta', target: 'morale', value: 8, feedback: '良好的结果让你心情大好，竞技斗志愈发昂扬。' },
          { type: 'wealth', target: 'wealth', value: 15, feedback: '真金白银落袋，你的财务状况更加宽裕。' },
          { type: 'attr', target: 'teamwork', value: 2, feedback: '你在团队意识上的磨砺见到了成效，能力更上一层楼。' },
        ],
        failureEffects: [
          // 统一注入淘汰标记，阻断本赛季夺冠结算
          { type: 'meta', target: 'playoffEliminated', value: 1, feedback: '尽管你在防守端拼尽全力，但全队进攻端哑火，最终眼睁睁看着对手在主场捧起总冠军奖杯。' },
          { type: 'meta', target: 'morale', value: -6, feedback: '结果未能如愿，你的心态受到了明显打击。' },
          { type: 'meta', target: 'fame', value: -3, feedback: '这件事让你的公众口碑有所下滑，声量减弱。' },
        ],
      },
    ],
  },
{
    id: 'nba_playoff_hero',
    name: '季后赛关键球',
    description: '季后赛第二轮第7场，最后10秒球队落后2分，球在你手中，全场观众都站了起来。',
    category: 'match',
    rarity: 'rare',
    isGood: true,
    stage: ['nba'],
    weight: 1,
    minAge: 23,
    maxAge: 34,
    minOvr: 80,
    choices: [
      {
        text: '挺身而出，承担最后一投',
        probability: 0.50,
        dynamicProb: (p: Player) => {
          // 设计：基准线 shooting/finishing = 85 时概率恰好 50%；高于 85 越高概率越大，低于 85 越低。
          const shooting = p.attributes?.shooting ?? 85;
          const finishing = p.attributes?.finishing ?? p.attributes?.finishing ?? 85;
          return clamp(0.50 + (shooting - 85) * 0.015 + (finishing - 85) * 0.01, 0.10, 0.90);
        },
        effects: [
          { type: 'meta', target: 'fame', value: 35, feedback: '压哨绝杀！球在篮筐上颠了两下后空心入网，你用一记冷血跳投率队挺进分区决赛，整个球馆陷入沸腾！' },
          { type: 'attr', target: 'shooting', value: 2, feedback: '你在投射上的磨砺见到了成效，能力更上一层楼。' },
          { type: 'attr', target: 'playmaking', value: 2, feedback: '你在组织上的磨砺见到了成效，能力更上一层楼。' },
          { type: 'meta', target: 'morale', value: 8, feedback: '良好的结果让你心情大好，竞技斗志愈发昂扬。' },
        ],
        failureEffects: [
          // 统一注入淘汰标记，阻断本季后续夺冠判定
          { type: 'meta', target: 'playoffEliminated', value: 1, feedback: '绝杀球弹框而出，终场红灯亮起，球队在抢七大战中遗憾被淘汰，本赛季的争冠征程就此戛然而止。' },
          { type: 'meta', target: 'morale', value: -10, feedback: '结果未能如愿，你的心态受到了明显打击。' },
          { type: 'meta', target: 'fame', value: -5, feedback: '这件事让你的公众口碑有所下滑，声量减弱。' },
        ],
      },
      {
        text: '吸引防守后传给空位队友',
        probability: 0.60,
        dynamicProb: (p: Player) => {
          const playmaking = p.attributes?.playmaking ?? 75;
          const teamwork = p.attributes?.playmaking ?? 75;
          return clamp(0.60 + (playmaking - 80) * 0.015 + (teamwork - 80) * 0.01, 0.25, 0.90);
        },
        effects: [
          { type: 'attr', target: 'teamwork', value: 3, feedback: '你在遭遇双人包夹的瞬间送出绝妙击地分球，空位队友压哨命中！极致的团队信任帮助球队挺进下一轮！' },
          { type: 'attr', target: 'playmaking', value: 2, feedback: '你在组织上的磨砺见到了成效，能力更上一层楼。' },
          { type: 'meta', target: 'fame', value: 15, feedback: '你的名气随着这件事进一步水涨船高，路人缘更胜以往。' },
          { type: 'meta', target: 'morale', value: 5, feedback: '良好的结果让你心情大好，竞技斗志愈发昂扬。' },
        ],
        failureEffects: [
          // 统一注入淘汰标记，阻断本季后续夺冠判定
          { type: 'meta', target: 'playoffEliminated', value: 1, feedback: '队友在绝佳空位下的三分出手偏出，球队在生死战中遗憾出局，彻底无缘后续的季后赛争冠之路。' },
          { type: 'meta', target: 'morale', value: -8, feedback: '结果未能如愿，你的心态受到了明显打击。' },
          { type: 'meta', target: 'fame', value: -3, feedback: '这件事让你的公众口碑有所下滑，声量减弱。' },
        ],
      },
    ],
  },
{
    id: 'playoff_finals_defense',
    name: '总决赛天王山防守',
    description: '总决赛天王山之战最后两分钟，你被指派领防对方头号得分手。这是一次直接决定总冠军归属的致命防守回合。',
    category: 'match',
    rarity: 'epic',
    isGood: true,
    stage: ['nba'],
    weight: 0.8,
    minAge: 22,
    minOvr: 80,
    maxTriggersPerCareer: 1,
    choices: [
      {
        text: '贴身紧逼全力硬锁，用身体对抗封死出手空间',
        probability: 0.50,
        // 基准设计：defense/ovr 都=80（对齐事件 minOvr=80）时 = 50%；高于 80 越高概率越大，低于 80 越低；
        // defense 每超 80 一点 +0.02（80→100 段 +0.40），ovr 每超 80 一点 +0.01（80→100 段 +0.20）；
        // 封顶 0.90，下限 0.15。代入示例：defense=80, ovr=80 → 50%；defense=90, ovr=90 → 70%。
        dynamicProb: (p: Player) => {
          const defense = p.attributes?.defense ?? 80;
          const ovr = p.ovr ?? 80;
          return clamp(0.50 + (defense - 80) * 0.02 + (ovr - 80) * 0.01, 0.15, 0.90);
        },
        effects: [
          { type: 'attr', target: 'defense', value: 2, feedback: '你在窒息般的对抗中完成了致命抢断！反击快攻暴扣杀死比赛，赢下天王山的你们一鼓作气夺得本赛季总冠军！' },
          { type: 'honor', target: 'champion', value: 1, feedback: '这件事对你产生了积极影响。' },
          { type: 'meta', target: 'fame', value: 25, feedback: '你的名气随着这件事进一步水涨船高，路人缘更胜以往。' },
          { type: 'meta', target: 'morale', value: 8, feedback: '良好的结果让你心情大好，竞技斗志愈发昂扬。' },
        ],
        failureEffects: [
          // 锁定淘汰/丢冠状态：写入淘汰标记，彻底阻断本赛季总冠军结算
          { type: 'meta', target: 'playoffEliminated', value: 1, feedback: '紧逼过猛被对方造犯规打成 2+1，球队痛失天王山后士气溃散，最终大比分落败，遗憾错失总冠军。' },
          { type: 'meta', target: 'morale', value: -8, feedback: '结果未能如愿，你的心态受到了明显打击。' },
          { type: 'meta', target: 'fame', value: -5, feedback: '这件事让你的公众口碑有所下滑，声量减弱。' },
          { type: 'meta', target: 'health', value: -10, feedback: '高强度的消耗与透支让你的身体机能出现下滑。' },
        ],
      },
      {
        text: '沉着卡位保持身位，呼叫中锋筑起协防铁闸',
        probability: 0.70,
        dynamicProb: (p: Player) => {
          const teamwork = p.attributes?.playmaking ?? 75;
          const defense = p.attributes?.defense ?? 80;
          return clamp(0.75 + (teamwork - 80) * 0.015 + (defense - 85) * 0.01, 0.35, 0.95);
        },
        effects: [
          { type: 'meta', target: 'discipline', value: 3, feedback: '极高纪律性的身位卡位逼迫对手强投打铁，全队稳稳收下天王山并在随后客场登顶，加冕总冠军！' },
          { type: 'honor', target: 'champion', value: 1, feedback: '这件事对你产生了积极影响。' },
          { type: 'attr', target: 'teamwork', value: 2, feedback: '你在团队意识上的磨砺见到了成效，能力更上一层楼。' },
          { type: 'attr', target: 'defense', value: 1, feedback: '你在防守上的磨砺见到了成效，能力更上一层楼。' },
          { type: 'meta', target: 'fame', value: 15, feedback: '你的名气随着这件事进一步水涨船高，路人缘更胜以往。' },
          { type: 'meta', target: 'morale', value: 6, feedback: '良好的结果让你心情大好，竞技斗志愈发昂扬。' },
        ],
        failureEffects: [
          // 锁定淘汰/丢冠状态：写入淘汰标记，彻底阻断本赛季总冠军结算
          { type: 'meta', target: 'playoffEliminated', value: 1, feedback: '尽管防守体系没有失位，但对方球星迎着严密干扰依然投进绝杀球，球队输掉系列赛无缘总冠军。' },
          { type: 'meta', target: 'morale', value: -6, feedback: '结果未能如愿，你的心态受到了明显打击。' },
        ],
      },
    ],
  },
// {触发者: 常规赛战绩远逊于你们的对手 | 冲突: 主动请缨锁死对方核心 vs 按原部署稳扎稳打 | 时机: 首轮 0-2 落后回到主场的背水一战}
{
  id: 'nba_playoff_upset',
  // 事件链：本事件结算后，同赛季追加后续事件，让一次性剧情变成两段式。
  nextEventId: 'nba_playoff_hero',
  name: '常规赛第一的第三场',
  description: '你们是常规赛战绩第一，对手是最后一张门票挤进来的第八种子。可两个客场打完，比分是 0 比 2。回到主场的更衣室里没人说话，所有人都在等有人先开口。',
  category: 'match',
  rarity: 'rare',
  isGood: false,
  stage: ['nba'],
  gamePhase: 'playoffs',
  weight: 1,
  minOvr: 80,
  // §1.3：能打到季后赛需入行第 2 年起，目标年显式对齐，不可留空。
  minSeasonInStage: 2,
  maxTriggersPerCareer: 2,
  choices: [
    {
      text: '主动请缨：对方那个核心，今晚我来盯',
      dynamicProb: (p: Player) => {
        const defense = p.attributes?.defense ?? 78;
        const ovr = p.ovr ?? 80;
        return clamp(0.48 + (defense - 80) * 0.018 + (ovr - 82) * 0.010, 0.15, 0.88);
      },
      effects: [
        { type: 'attr', target: 'defense', value: 2, feedback: '你缠了他一整晚，第三节那段连续三个回合的贴防把他的节奏彻底搅乱。赛后技术统计上，他下半场七投一中。' },
        { type: 'meta', target: 'fame', value: 20, feedback: '系列赛回到主场后连扳三场完成逆转，"常规赛第一差点被黑八"成了这轮季后赛最大的话题，而你站在话题正中间。' },
        { type: 'meta', target: 'morale', value: 7, feedback: '抢七终场哨响时你仰头吼了一声——那口气终于吐出来了。' },
      ],
      failureEffects: [
        // 锁定淘汰状态：0-3 在 NBA 历史上从未翻盘，直接写入淘汰标记
        { type: 'meta', target: 'playoffEliminated', value: 1, feedback: '你犯规麻烦缠身，第三节就领到第四次，只能坐在板凳上看着球队被 0 比 3 横扫出局。' },
        { type: 'meta', target: 'morale', value: -5, feedback: '你把战术板砸了个角，然后一个人坐了很久。' },
        { type: 'meta', target: 'fame', value: -5, feedback: '"自不量力"四个字跟着你的名字上了一整周的热搜。' },
        { type: 'meta', target: 'stamina', value: -4, feedback: '那晚的消耗比想象中大，腿到休赛期才慢慢缓过来。' },
      ],
    },
    {
      text: '按原部署打，先把这一场拿下来再说',
      dynamicProb: (p: Player) => {
        const playmaking = p.attributes?.playmaking ?? 78;
        const discipline = p.discipline ?? 75;
        return clamp(0.70 + (playmaking - 80) * 0.012 + (discipline - 80) * 0.008, 0.35, 0.93);
      },
      effects: [
        { type: 'meta', target: 'fame', value: 10, feedback: '你们按部就班地赢下了第三场，把系列赛带回正轨。解说员说这是"老练"，你更愿意叫它"没慌"。' },
        { type: 'attr', target: 'playmaking', value: 1, feedback: '你那晚送出了系列赛最高的助攻数，把球分到了最该去的地方。' },
        { type: 'meta', target: 'morale', value: 5, feedback: '更衣室里终于有人开始说笑了。0 比 2 不是死刑，但得有人先证明这一点。' },
        { type: 'meta', target: 'discipline', value: 3, feedback: '在最慌的时候还能执行战术，这是季后赛最值钱的东西。' },
      ],
      failureEffects: [
        // 锁定淘汰状态：0-3 在 NBA 历史上从未翻盘，直接写入淘汰标记
        { type: 'meta', target: 'playoffEliminated', value: 1, feedback: '战术执行得不算差，但对方那个核心今晚谁也拦不住。0 比 3，赛季以一种所有人都没想到的方式结束了。' },
        { type: 'meta', target: 'morale', value: -4, feedback: '你洗完澡坐在更衣柜前，很久没换衣服。' },
        { type: 'meta', target: 'fame', value: -2, feedback: '"常规赛第一被黑八"——这个标签会跟着这支球队很久。' },
      ],
    },
  ],
},
];
