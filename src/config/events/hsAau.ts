// 美国高中 AAU 夏季赛事事件池（gamePhase='hs_aau'）。
// 仅美国高中路线在夏季相位抽取；事件给属性/曝光/商业价值波动，并间接影响滚动 Offer 与评级候选。
// 本文件含 AAU 夏季事件池；封星事件（hs_aau_rising_star）在此解锁 unlockedStar，与 eliteInvitations 顶级赛事荣誉线分开。
import type { GameEvent, Player } from '../../types';

export const HS_AAU_EVENTS: GameEvent[] = [
  {
    id: 'hs_aau_eybl_opener',
    name: 'Nike EYBL 分站赛首秀',
    description: '全美最顶尖的业余联赛 EYBL 开打，各路球探与大学教练齐聚场边。你的首秀表现将决定初期口碑。',
    category: 'match',
    rarity: 'uncommon',
    isGood: true,
    stage: ['highSchool'],
    region: 'usa',
    gamePhase: 'hs_aau',
    weight: 1,
    minAge: 15,
    maxAge: 18,
    minOvr: 40,
    minSeasonInStage: 1,
    choices: [
      {
        text: '果断出手，用爆发力冲击篮筐点燃全场',
        probability: 0.6,
        dynamicProb: (p: Player) => {
          const score = (p.attributes?.athleticism ?? 40) * 0.5 + (p.attributes?.finishing ?? 40) * 0.5;
          return Math.min(0.95, Math.max(0.2, 0.6 + (score - 50) * 0.01));
        },
        effects: [
          { type: 'meta', target: 'fame', value: 12, feedback: '一记势大力沉的暴扣登上集锦头条，球探记住了你的名字！' },
          { type: 'attr', target: 'finishing', value: 2, feedback: '高强度对抗让你的终结更稳了。' },
        ],
        failureEffects: [
          { type: 'meta', target: 'fame', value: -3, feedback: '首秀略显生涩，几次失误让你暂时淹没在人海里。' },
        ],
      },
      {
        text: '沉稳组织，用节奏串联起整支球队',
        probability: 0.78,
        dynamicProb: (p: Player) => {
          const score = (p.attributes?.playmaking ?? 40) * 0.5 + (p.discipline ?? 40) * 0.5;
          return Math.min(0.95, Math.max(0.3, 0.78 + (score - 50) * 0.008));
        },
        effects: [
          { type: 'attr', target: 'playmaking', value: 2, feedback: '你的大局观在实战中又精进了。' },
          { type: 'attr', target: 'teamwork', value: 2, feedback: '团队配合能力得到了历练。' },
          { type: 'meta', target: 'fame', value: 6, feedback: '稳定的发挥让大学球探把你记进了笔记本。' },
        ],
        failureEffects: [
          { type: 'meta', target: 'discipline', value: -2, feedback: '节奏没带起来，教练皱了皱眉。' },
        ],
      },
    ],
  },
  {
    id: 'hs_aau_peach_jam',
    name: 'Peach Jam 决赛圈',
    description: 'AAU 最高舞台 Peach Jam，杜克、肯塔基的教练就坐在场边。这里是全美顶级新星证明自己的地方。',
    category: 'match',
    rarity: 'epic',
    isGood: true,
    stage: ['highSchool'],
    region: 'usa',
    gamePhase: 'hs_aau',
    weight: 1,
    minAge: 16,
    maxAge: 18,
    minOvr: 56,
    minSeasonInStage: 2,
    choices: [
      {
        text: '迎着防守强投关键球，做决定比赛的人',
        probability: 0.55,
        dynamicProb: (p: Player) => {
          const score = (p.attributes?.shooting ?? 40) * 0.5 + (p.attributes?.shooting ?? 40) * 0.5;
          return Math.min(0.9, Math.max(0.2, 0.55 + (score - 50) * 0.012));
        },
        effects: [
          { type: 'meta', target: 'fame', value: 22, feedback: '绝杀！你成了 Peach Jam 最被热议的名字，ESPN 反复播放你的镜头。' },
          { type: 'attr', target: 'shooting', value: 3, feedback: '大场面让你的投射信心暴涨。' },
          { type: 'marketValue', target: 'marketValue', value: 20, feedback: '球鞋品牌的代表已经在看台物色你。' },
        ],
        failureEffects: [
          { type: 'meta', target: 'fame', value: -4, feedback: '关键球偏出，聚光灯下的失误格外刺眼。' },
        ],
      },
      {
        text: '专注防守与篮板，用蓝领表现赢得尊重',
        probability: 0.8,
        dynamicProb: (p: Player) => {
          const score = (p.attributes?.defense ?? 40) * 0.5 + (p.attributes?.defense ?? 40) * 0.5;
          return Math.min(0.95, Math.max(0.4, 0.8 + (score - 50) * 0.008));
        },
        effects: [
          { type: 'attr', target: 'defense', value: 3, feedback: '顶级对抗中你的防守硬度肉眼可见地提升。' },
          { type: 'attr', target: 'rebounding', value: 2, feedback: '卡位意识更成熟了。' },
          { type: 'meta', target: 'fame', value: 10, feedback: '教练们欣赏你的坚韧，私下交流着你的名字。' },
        ],
        failureEffects: [
          // stamina 不是 CoreAttribute 也不在 attrMap 中，写 'attr' 会被静默跳过；
          // 它是 Player 顶层字段，由 careerEffects.ts 的 meta 分支处理，必须用 'meta'。
          { type: 'meta', target: 'stamina', value: -1, feedback: '高强度消耗让你有些透支。' },
        ],
      },
    ],
  },
  {
    id: 'hs_aau_mixtape',
    name: '实战集锦 viral',
    description: '你的一记背后运球过人后折叠上篮的视频在社交平台疯传，评论区都在问"这小子是谁"。',
    category: 'daily',
    rarity: 'rare',
    isGood: true,
    stage: ['highSchool'],
    region: 'usa',
    gamePhase: 'hs_aau',
    weight: 1,
    minAge: 15,
    maxAge: 18,
    minSeasonInStage: 1,
    choices: [
      {
        text: '乘势开通个人频道，持续输出高光内容',
        probability: 0.75,
        effects: [
          { type: 'meta', target: 'fame', value: 18, feedback: '粉丝数一夜暴涨，你成了小有名气的网红球员。' },
          { type: 'marketValue', target: 'marketValue', value: 10, feedback: '商业价值随流量水涨船高。' },
        ],
        failureEffects: [
          { type: 'meta', target: 'discipline', value: -3, feedback: '过度经营账号挤占了训练时间，教练不太高兴。' },
        ],
      },
      {
        text: '保持低调，把流量转化为训练动力',
        probability: 0.85,
        effects: [
          { type: 'meta', target: 'fame', value: 8, feedback: '视频带来的热度让你更有自信。' },
          { type: 'attr', target: 'ballControl', value: 2, feedback: '那段运球成了你加练的模板。' },
        ],
        failureEffects: [
          { type: 'meta', target: 'fame', value: -1, feedback: '热度来得快去得也快，没留下什么。' },
        ],
      },
    ],
  },
  {
    id: 'hs_aau_coach_watch',
    name: 'NCAA 名帅现场考察',
    description: '一位挂着知名大学校徽的教练专程来看你的比赛，旁边还坐着他的招募主管。',
    category: 'opportunity',
    rarity: 'rare',
    isGood: true,
    stage: ['highSchool'],
    region: 'usa',
    gamePhase: 'hs_aau',
    weight: 1,
    minAge: 16,
    maxAge: 18,
    minOvr: 50,
    minSeasonInStage: 1,
    choices: [
      {
        text: '打出身价，用全面表现征服他',
        probability: 0.7,
        dynamicProb: (p: Player) => {
          const score = (p.attributes?.finishing ?? 40) * 0.4 + (p.attributes?.playmaking ?? 40) * 0.3 + (p.attributes?.defense ?? 40) * 0.3;
          return Math.min(0.95, Math.max(0.35, 0.7 + (score - 50) * 0.008));
        },
        effects: [
          { type: 'meta', target: 'fame', value: 14, feedback: '赛后教练主动找你聊了几句，这显然是兴趣的信号。' },
          { type: 'attr', target: 'basketballIQ', value: 2, feedback: '被高水平战术要求逼出了球场智商。' },
        ],
        failureEffects: [
          { type: 'meta', target: 'fame', value: -2, feedback: '表现平平，教练礼貌性鼓了鼓掌就走了。' },
        ],
      },
      {
        // 2026-08-27 修复：原事件仅 1 个选项（违反 EVENT_SPEC 双路线模板），补稳健路线。
        text: '稳扎稳打，用团队意识和防守硬度打动他',
        probability: 0.85,
        dynamicProb: (p: Player) => {
          const score = (p.attributes?.defense ?? 40) * 0.5 + (p.attributes?.playmaking ?? 40) * 0.5;
          return Math.min(0.95, Math.max(0.4, 0.85 + (score - 50) * 0.006));
        },
        effects: [
          { type: 'meta', target: 'fame', value: 8, feedback: '教练对你扎实的基本功与团队防守印象深刻，在你的技术报告上做了重点标注。' },
          { type: 'attr', target: 'defense', value: 1, feedback: '被高水平对抗逼出了防守端的存在感。' },
          { type: 'meta', target: 'morale', value: 3, feedback: '得到名校教练的认可让你更有底气。' },
        ],
        failureEffects: [
          { type: 'meta', target: 'fame', value: -1, feedback: '教练走时没有过多表示，机会可能还要等下一场。' },
        ],
      },
    ],
  },
  {
    id: 'hs_aau_shoe_deal',
    name: '球鞋品牌抛来橄榄枝',
    description: 'Nike / Adidas / Under Armour 的青年市场部门盯上了你，想签下你做地区代言人。',
    category: 'opportunity',
    rarity: 'epic',
    isGood: true,
    stage: ['highSchool'],
    region: 'usa',
    gamePhase: 'hs_aau',
    weight: 1,
    minAge: 16,
    maxAge: 18,
    minOvr: 58,
    minSeasonInStage: 2,
    choices: [
      {
        text: '接下代言，提前感受职业待遇',
        probability: 0.8,
        effects: [
          { type: 'wealth', target: 'wealth', value: 30, feedback: '一笔不小的代言费到账，你的生活品质肉眼可见地提升。' },
          { type: 'marketValue', target: 'marketValue', value: 15, feedback: '品牌背书让你的市场号召力更上一层。' },
          { type: 'meta', target: 'fame', value: 10, feedback: '穿着定制战靴出场，你看起来已经像个职业球员。' },
        ],
        failureEffects: [
          { type: 'meta', target: 'discipline', value: -2, feedback: '商业活动挤占了太多训练，状态有些松懈。' },
        ],
      },
      {
        // 2026-08-27 修复：原仅 1 个选项（违反 EVENT_SPEC 双路线模板），补稳健路线。
        text: '暂缓签约，先专注赛场打出名堂',
        probability: 0.9,
        effects: [
          { type: 'wealth', target: 'wealth', value: 2, feedback: '你只收了能收的部分，账户里多了第一笔像样的钱。' },
          { type: 'meta', target: 'fame', value: 4, feedback: '你礼貌婉拒了品牌方的邀请，专心备战。这份淡定反而让品牌方对你评价更高。' },
          { type: 'meta', target: 'purity', value: 2, feedback: '你保持着职业球员的纯粹与专注，形象干净。' },
        ],
        failureEffects: [
          { type: 'meta', target: 'morale', value: -1, feedback: '婉拒代言让你错过了一笔收入，但你把目光放回了球场。' },
        ],
      },
    ],
  },
  {
    // 封星事件（不贴星标）：AAU 俱乐部联赛全国总决赛，全美直播、球探云集，打出代表作即按"当时 OVR 档位"解锁 3/4/5★（可跳级）。
    // 这是"肯定能打"的夏季赛事。统一门槛 OVR≥56（达三星标准即给评星机会）；unlockedStar<5 守门（封顶后停弹，非分档）。
    id: 'hs_aau_rising_star',
    name: 'AAU 俱乐部联赛总决赛',
    description: '你随俱乐部一路杀进 Nike EYBL / 各品牌 AAU 俱乐部联赛的全国总决赛，这是夏季最受球探关注的舞台。杜克、肯塔基的招募主管就坐在场边——在这里打出代表作，你的星级评级将被正式激活。',
    category: 'opportunity',
    rarity: 'epic',
    isGood: true,
    isGuaranteed: true,
    stage: ['highSchool'],
    region: 'usa',
    gamePhase: 'hs_aau',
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
        text: '在聚光灯下倾尽所有，打出炸裂代表作',
        probability: 0.7,
        dynamicProb: (p: Player) => Math.min(0.92, Math.max(0.35, 0.55 + (p.ovr - 56) * 0.02)),
        effects: [
          { type: 'usRecruit', target: 'unlockStar', value: 0, feedback: '你在全美直播中完成了数次暴力美学暴扣与关键绝杀！247Sports 评级官将你列入全国榜单——此后你的星级将按此刻真实水准评定，随实力自由浮动。' },
          { type: 'meta', target: 'fame', value: 20, feedback: '一夜之间，你的集锦刷爆了全美高中篮球圈。' },
          { type: 'seasonCompetition', target: 'hs_aau_league', value: 'champion', feedback: 'AAU 全国总决赛的冠军奖杯上，刻下了你们球队的名字。' },
          { type: 'honor', target: 'aauChampion', value: 1, feedback: '你率领俱乐部问鼎 AAU 全国总决赛，夏季赛场的王者非你莫属。' },
        ],
        failureEffects: [
          { type: 'meta', target: 'fame', value: 5, feedback: '你略显紧张，表现中规中矩，但至少让球探记住了你的名字。封星还需更高舞台。' },
          { type: 'seasonCompetition', target: 'hs_aau_league', value: 'finalist', feedback: 'AAU 全国总决赛惜败，但这个夏天你不会一无所获。' },
        ],
      },
      {
        text: '保持低调，先把基本功打磨扎实再谈评级',
        probability: 1,
        effects: [
          { type: 'meta', target: 'morale', value: 3, feedback: '你选择稳步成长，把注意力放回训练馆。星级的提升，可以等更高的舞台。' },
          { type: 'seasonCompetition', target: 'hs_aau_league', value: 'finalist', feedback: 'AAU 全国总决赛惜败，但这个夏天你不会一无所获。' },
        ],
      },
    ],
  },
  // {触发者:学校教务处 / 冲突:AAU巡回赛赶场 vs 学校出勤与校队资格 / 时机:AAU赛季}
  {
    id: 'hs_aau_attendance',
    name: '九天缺勤',
    description: '教务处第三次打电话给你母亲：这个月你因为 AAU 巡回赛缺了九天课，再缺两天就要被取消校队资格。而下周正好是巡回赛最关键的一站。',
    category: 'discipline',
    rarity: 'uncommon',
    isGood: true,
    stage: ['highSchool'],
    region: 'usa',
    gamePhase: 'hs_aau',
    weight: 1,
    minAge: 16,
    maxAge: 18,
    minSeasonInStage: 2,
    choices: [
      {
        text: '照常去打巡回赛，出勤的事之后再说',
        probability: 0.35,
        dynamicProb: (p: Player) => Math.min(0.78, Math.max(0.15, 0.35 + (p.metaAttributes.fame - 40) * 0.008)),
        effects: [
          { type: 'meta', target: 'fame', value: 12, feedback: '你在这一站的表现被剪进了当周的全美高中篮球集锦，没人追问你缺了几天课。' },
          { type: 'attr', target: 'finishing', value: 2, feedback: '连续的高强度对抗赛让你的终结手感热得发烫。' },
        ],
        failureEffects: [
          { type: 'meta', target: 'discipline', value: -6, feedback: '校队资格被取消那天，你坐在看台上看着昔日的队友热身，第一次觉得球馆这么远。' },
          { type: 'meta', target: 'morale', value: -4, feedback: '班主任在班上当众念了出勤记录，那种目光你花了很久才习惯。' },
        ],
      },
      {
        text: '放弃这一站，回学校把课补上',
        probability: 0.80,
        dynamicProb: (p: Player) => Math.min(0.95, Math.max(0.60, 0.80 + (p.discipline - 50) * 0.006)),
        effects: [
          { type: 'attr', target: 'athleticism', value: 1, feedback: '全勤的夏训把体能底子垫厚了一层。' },
          { type: 'meta', target: 'discipline', value: 6, feedback: '你坐在教室里补完了所有笔记，教务处把你的名字从警告名单上划掉了。' },
          { type: 'meta', target: 'morale', value: 4, feedback: '班主任破天荒地在走廊上跟你聊了十分钟篮球，说他儿子也是你的球迷。' },
        ],
        failureEffects: [
          { type: 'meta', target: 'fame', value: -5, feedback: '少了这一站的高光，那期全美集锦里没有你的镜头。' },
          { type: 'meta', target: 'morale', value: -3, feedback: '队友在巡回赛上打出了生涯最佳一战，那条推送是你在教室里刷到的。' },
        ],
      },
    ],
  },
  // {触发者:宿敌球队 / 冲突:决赛最后一攻自己投 vs 传给空位队友 / 时机:AAU赛季后期}
  {
    id: 'hs_aau_circuit_final',
    name: '最后十一秒',
    description: '巡回赛决赛，最后十一秒，你们落后一分。教练叫的暂停画了一个给你的战术，但你在底线看到彻底空掉的队友——他整个下半场只出手过一次。',
    category: 'match',
    rarity: 'rare',
    isGood: true,
    stage: ['highSchool'],
    region: 'usa',
    gamePhase: 'hs_aau',
    weight: 1,
    minAge: 17,
    maxAge: 18,
    minSeasonInStage: 3,
    minOvr: 55,
    choices: [
      {
        text: '按战术自己出手，这是你整站的证明之战',
        probability: 0.45,
        dynamicProb: (p: Player) => Math.min(0.85, Math.max(0.18, 0.40 + (p.attributes.shooting - 55) * 0.012)),
        effects: [
          { type: 'meta', target: 'fame', value: 15, feedback: '球进灯亮，全场炸了。你整站的表现被做成集锦，标题写着"这就是全美第一高中生"。' },
          { type: 'marketValue', target: 'marketValue', value: 18, feedback: '场边那排大学教练里，有几个当场就在本子上写了些什么。' },
          { type: 'attr', target: 'shooting', value: 2, feedback: '关键球的处理让你的投射信心有了质的提升。' },
        ],
        failureEffects: [
          { type: 'meta', target: 'morale', value: -5, feedback: '球弹框而出，终场哨响。更衣室里没人说话，那个空位的队友先收拾了背包。' },
          { type: 'meta', target: 'discipline', value: -3, feedback: '接下来几站你都在试图证明那一投是对的，反而打得越来越急。' },
        ],
      },
      {
        text: '把球传给底线的空位队友',
        probability: 0.75,
        dynamicProb: (p: Player) => Math.min(0.94, Math.max(0.55, 0.75 + (p.attributes.playmaking - 50) * 0.008)),
        effects: [
          { type: 'attr', target: 'playmaking', value: 3, feedback: '那一传被评为当周最佳助攻，你开始明白怎么让队友变得更好。' },
          { type: 'meta', target: 'morale', value: 5, feedback: '队友投进之后第一个扑向你。赢球的那种踏实感，比任何集锦都实在。' },
          { type: 'meta', target: 'discipline', value: 4, feedback: '赛后一位大学教练跟你的教练说：这孩子知道怎么赢球。' },
        ],
        failureEffects: [
          { type: 'meta', target: 'fame', value: -4, feedback: '队友没投进，比分定格。赛后报道里，你的名字被放在了"错失良机"那一段。' },
          { type: 'meta', target: 'morale', value: -3, feedback: '有人在网上说你关键球不敢出手，那条评论你反复看了很多遍。' },
        ],
      },
    ],
  },
];
