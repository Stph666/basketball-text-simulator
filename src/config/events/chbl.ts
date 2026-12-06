// 国内耐高 CHBL 连环赛制事件（Phase B · 仅 campus 校园线）。
// 本文件仅含事件数据，不含逻辑。
//
// 与美高封星事件的差异（关键）：
//   美高封星事件不查 comp 状态（淘汰也弹，D1 拍板"肯定能打"）；CHBL 是连环赛制，
//   总决赛事件 condition 必须查 comp 状态——只有 status==='active' && currentStageIndex===4
//   （活着进决赛）才弹，被淘汰则 condition false 不弹，实现"输一场剪枝淘汰"。
import type { GameEvent, Player } from '../../types';

export const CHBL_EVENTS: GameEvent[] = [
  {
    // 耐高全国总决赛：连环赛制最后一环，由预结算（advanceSeasonCompetitions）判定前 4 轮，
    // 全胜进决赛后由本事件 resolve 写回终态（champion / finalist）。
    id: 'chbl_finals',
    name: '耐高全国总决赛',
    description: '你一路过关斩将杀入耐高全国总决赛，站上了全国瞩目的舞台。这场比赛将决定你能否捧起耐高冠军奖杯，也牵动着所有高校球探与媒体的目光。',
    category: 'opportunity',
    rarity: 'epic',
    isGood: true,
    isGuaranteed: true,
    stage: ['highSchool'],
    region: 'china',
    gamePhase: 'chbl',
    weight: 1,
    minSeasonInStage: 1,
    condition: (p: Player) => {
      const comp = p.seasonCompetitions?.find(c => c.competitionId === 'chbl');
      return !!comp && comp.status === 'active' && comp.currentStageIndex === 4;
    },
    choices: [
      {
        text: '率队夺冠，捧起耐高全国总冠军',
        probability: 0.6,
        dynamicProb: (p: Player) => Math.min(0.92, Math.max(0.35, 0.5 + (p.ovr - 56) * 0.02)),
        effects: [
          { type: 'seasonCompetition', target: 'chbl', value: 'champion', feedback: '你率队问鼎耐高全国总决赛，捧起了那座传说中的奖杯。' },
          { type: 'honor', target: 'chblChampion', value: 1, feedback: '你率队问鼎耐高全国总决赛，捧起冠军奖杯，全国之巅写下了你的名字！' },
          { type: 'meta', target: 'fame', value: 28, feedback: '耐高总决赛全国直播，你的名字刷爆了各大高校球探与媒体的头条！' },
          { type: 'attr', target: 'shooting', value: 2, feedback: '大场面的投射历练让你的手感愈发稳定。' },
          { type: 'marketValue', target: 'marketValue', value: 25, feedback: '全国冠军的头衔让各大高校与俱乐部重新评估你的身价。' },
        ],
        failureEffects: [
          { type: 'seasonCompetition', target: 'chbl', value: 'finalist', feedback: '决赛之夜遗憾落败，但全国舞台已经记住了你。' },
          { type: 'meta', target: 'fame', value: 8, feedback: '决赛憾负，但全国直播的舞台已让你的名字被更多名校球探记住。' },
          { type: 'meta', target: 'morale', value: -2, feedback: '与冠军擦肩而过的遗憾让你有些失落。' },
        ],
      },
      {
        text: '虽败犹荣，用统治级个人数据封神',
        probability: 0.82,
        dynamicProb: (p: Player) => Math.min(0.95, Math.max(0.4, 0.82 + (p.ovr - 56) * 0.01)),
        effects: [
          { type: 'seasonCompetition', target: 'chbl', value: 'finalist', feedback: '决赛之夜遗憾落败，但全国舞台已经记住了你。' },
          { type: 'meta', target: 'fame', value: 12, feedback: '你打出统治级个人数据，虽球队无缘冠军，个人名号却响彻耐高赛场。' },
          { type: 'attr', target: 'finishing', value: 2, feedback: '顶级对抗下的终结能力肉眼可见地提升。' },
        ],
        failureEffects: [
          { type: 'seasonCompetition', target: 'chbl', value: 'finalist', feedback: '决赛之夜遗憾落败，但全国舞台已经记住了你。' },
          { type: 'meta', target: 'morale', value: -1, feedback: '球队止步，你的个人光芒稍被失利掩盖。' },
        ],
      },
    ],
  },
  {
    // 耐高全国全明星：全国 24 人荣誉（选拔性质，加权抽取）。要求"本季参加 CHBL 且打进八强"
    // （currentStageIndex>=3，含 final8 出局者与总决赛参与者）+ OVR≥60 + fame≥30，与连环赛制叙事一致。
    id: 'chbl_all_star',
    name: '耐高全国全明星',
    description: '耐高全国赛战至八强，全明星投票通道正式开启——全国 24 人的全明星名单将从八强选手中产生。你是否要全力争取这个闪耀全国的席位？',
    category: 'opportunity',
    rarity: 'rare',
    isGood: true,
    stage: ['highSchool'],
    region: 'china',
    gamePhase: 'chbl',
    weight: 2,
    condition: (p: Player) => {
      const comp = p.seasonCompetitions?.find(c => c.competitionId === 'chbl');
      return !!comp && comp.currentStageIndex >= 3 && p.ovr >= 60 && p.metaAttributes.fame >= 30;
    },
    choices: [
      {
        text: '高调造势，全力争取全明星席位',
        probability: 0.65,
        dynamicProb: (p: Player) => Math.min(0.92, Math.max(0.4, 0.5 + (p.ovr - 60) * 0.015 + (p.metaAttributes.fame - 30) * 0.004)),
        effects: [
          { type: 'honor', target: 'chblAllStar', value: 1, feedback: '全明星名单正式揭晓，你成功入选耐高全国全明星，跻身全国 24 人名单！' },
          { type: 'meta', target: 'fame', value: 15, feedback: '全明星身份让你的名字响彻耐高赛场，各大高校球探与媒体纷纷关注。' },
          { type: 'meta', target: 'morale', value: 4, feedback: '这份认可让你信心爆棚，竞技状态更上一层。' },
          { type: 'marketValue', target: 'marketValue', value: 10, feedback: '全明星身份让球探与俱乐部对你的期待值水涨船高。' },
        ],
        failureEffects: [
          { type: 'meta', target: 'morale', value: -1, feedback: '全明星名单揭晓，你遗憾落选，只能把不甘留给下个赛季。' },
        ],
      },
      {
        text: '低调专注球队，靠表现说话',
        probability: 0.8,
        dynamicProb: (p: Player) => Math.min(0.95, Math.max(0.5, 0.75 + (p.ovr - 60) * 0.01)),
        effects: [
          { type: 'honor', target: 'chblAllStar', value: 1, feedback: '你沉稳踏实的表现征服了投票官，成功入选耐高全国全明星。' },
          { type: 'meta', target: 'fame', value: 10, feedback: '全明星席位让你的知名度稳步攀升。' },
          { type: 'meta', target: 'morale', value: 2, feedback: '入选的认可让你保持良好心态。' },
          { type: 'marketValue', target: 'marketValue', value: 10, feedback: '全明星席位同样让你的市场价值稳步提升。' },
        ],
        failureEffects: [
          { type: 'meta', target: 'morale', value: -1, feedback: '全明星名单揭晓，你遗憾落选。' },
        ],
      },
    ],
  },
];
