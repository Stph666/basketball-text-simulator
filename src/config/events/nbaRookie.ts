// 本文件由 config/events/nba.ts 按阶段/主题拆分而来，仅含 NBA 新秀阶段（stage: nbaRookie）事件数据，不含逻辑。
import type { GameEvent, Player } from '../../types';
import { clamp } from '../../utils/random';

export const NBA_ROOKIE_EVENTS: GameEvent[] = [
{
    id: 'nba_rookie_wall',
    // 事件链：本事件结算后，同赛季追加后续事件，让一次性剧情变成两段式。
    nextEventId: 'nba_rookie_benched_clutch',
    name: '新秀墙',
    description: '赛季进行到一半，你遭遇了传说中的"新秀墙"，体能下降，投篮失准，对手也开始研究你的打法。',
    category: 'daily',
    rarity: 'common',
    isGood: false,
    stage: ['nbaRookie'],
    weight: 1,
    minAge: 19,
    maxAge: 23,
    choices: [
      {
        text: '调整打法，增加无球跑动和防守贡献',
        effects: [
          { type: 'attr', target: 'defense', value: 2, feedback: '你在防守上的磨砺见到了成效，能力更上一层楼。' },
          { type: 'attr', target: 'teamwork', value: 2, feedback: '你在团队意识上的磨砺见到了成效，能力更上一层楼。' },
          { type: 'attr', target: 'shooting', value: -1, feedback: '这次波折让你的投射出现了波动，需要重新找状态。' },
          { type: 'meta', target: 'morale', value: -2, feedback: '结果未能如愿，你的心态受到了明显打击。' },
        ],
        probability: 0.80,
      },
      {
        text: '强行出手，不信邪',
        effects: [
          { type: 'attr', target: 'shooting', value: -2, feedback: '这次波折让你的投射出现了波动，需要重新找状态。' },
          { type: 'meta', target: 'fame', value: -3, feedback: '这件事让你的公众口碑有所下滑，声量减弱。' },
          { type: 'meta', target: 'morale', value: -5, feedback: '结果未能如愿，你的心态受到了明显打击。' },
        ],
        probability: 0.20,
      },
    ],
  },
{
    id: 'nba_rookie_allstar_weekend',
    name: '新秀挑战赛',
    description: '你被选中参加全明星周末的新秀挑战赛，这是向全世界展示你天赋的最佳舞台。',
    category: 'career',
    rarity: 'uncommon',
    isGood: true,
    stage: ['nbaRookie'],
    weight: 1,
    minAge: 19,
    maxAge: 22,
    minOvr: 55,
    choices: [
      {
        text: '在新秀赛中全力表现，争取MVP',
        effects: [
          { type: 'meta', target: 'fame', value: 18, feedback: '你的名气随着这件事进一步水涨船高，路人缘更胜以往。' },
          { type: 'marketValue', target: 'marketValue', value: 10, feedback: '你的选秀/交易行情随之走高，身价看涨。' },
          { type: 'attr', target: 'shooting', value: 2, feedback: '你在投射上的磨砺见到了成效，能力更上一层楼。' },
          { type: 'meta', target: 'morale', value: 5, feedback: '良好的结果让你心情大好，竞技斗志愈发昂扬。' },
        ],
        probability: 0.80,
      },
      {
        text: '享受比赛，多和同级新秀交流',
        effects: [
          { type: 'meta', target: 'fame', value: 5, feedback: '你的名气随着这件事进一步水涨船高，路人缘更胜以往。' },
          { type: 'attr', target: 'teamwork', value: 1, feedback: '你在团队意识上的磨砺见到了成效，能力更上一层楼。' },
          { type: 'meta', target: 'morale', value: 3, feedback: '良好的结果让你心情大好，竞技斗志愈发昂扬。' },
        ],
        probability: 0.20,
      },
    ],
  },
// {主题三要素：主教练 / 首发机会里"打出存在感"还是"照战术跑" / 主力伤停后拿到的第一场首发}
{
    id: 'nba_rookie_first_start',
    name: '首发名单的第一行',
    description: '更衣室门后贴着今晚的首发名单，你的名字第一次排在第一行。主力前锋热身时拉伤退场，主教练把你叫过去，只交代了一句"照战术跑，别想着当英雄"。你系鞋带的时候，听见身后有人在小声打赌你能撑几分钟。',
    category: 'match',
    rarity: 'uncommon',
    isGood: true,
    stage: ['nbaRookie'],
    weight: 1,
    minAge: 19,
    maxAge: 24,
    minOvr: 50,
    maxTriggersPerCareer: 1,
    choices: [
      {
        text: '放开手脚，用进攻把首发位置打实',
        probability: 0.55,
        // 基准线 62：对齐新秀期实际属性区间（事件无高 OVR 门槛），系数 0.010~0.012
        dynamicProb: (p: Player) => {
          const shooting = p.attributes?.shooting ?? 62;
          const finishing = p.attributes?.finishing ?? 62;
          return clamp(0.55 + (shooting - 62) * 0.012 + (finishing - 62) * 0.010, 0.25, 0.92);
        },
        effects: [
          { type: 'attr', target: 'finishing', value: 3, feedback: '第二节你连着两次强杀内线打成，第一次在 NBA 的记分牌上留下两位数。回更衣室时腿是软的，但你知道自己在这速度下也能把动作做完。' },
          { type: 'meta', target: 'fame', value: 12, feedback: '赛后集锦里你的名字被解说念了四次，队友把那张首发名单撕下来贴在了你的衣柜门上。' },
          { type: 'marketValue', target: 'marketValue', value: 20, feedback: '联盟里开始有人讨论"那个首发的新秀"，管理层在内部会上第一次提到你的续约。' },
          { type: 'meta', target: 'morale', value: 6, feedback: '你在通道里笑了一路，连冰袋敷着膝盖都觉得不疼。' },
        ],
        failureEffects: [
          { type: 'meta', target: 'morale', value: -5, feedback: '你越想证明自己手上越紧，三次强突吃了两个火锅。第四节教练把你换下来时只拍了拍你的肩，什么都没说——那比骂你还难受。' },
          { type: 'meta', target: 'fame', value: -3, feedback: '当地的赛后节目把你那三次强突做成了"新秀交学费"的片段。' },
        ],
      },
      {
        text: '照教练说的跑战术，把掩护、卡位、回防全干满',
        probability: 0.78,
        dynamicProb: (p: Player) => {
          const defense = p.attributes?.defense ?? 62;
          return clamp(0.78 + (defense - 62) * 0.012, 0.40, 0.95);
        },
        effects: [
          { type: 'attr', target: 'defense', value: 2, feedback: '你整晚死贴在对手的腰上，第四节那次弱侧补防把对方的必进球扇出了底线。' },
          { type: 'attr', target: 'playmaking', value: 2, feedback: '你学会了在强侧把球及时倒出去，赛季结束回头看，那场是你第一次读懂 NBA 的轮转。' },
          { type: 'meta', target: 'discipline', value: 4, feedback: '你把教练交代的每一个细节都做完了，助教在赛后会议上点名念了你的防守回合数。' },
          { type: 'meta', target: 'morale', value: 4, feedback: '虽然得分栏只有六分，但老将在板凳上冲你竖了大拇指。' },
          { type: 'meta', target: 'fame', value: 5, feedback: '赛后采访里主教练夸了你一句"可靠"，当地媒体把这三个字写进了标题。' },
        ],
        failureEffects: [
          { type: 'meta', target: 'morale', value: -4, feedback: '你太紧了，两个该出手的空位都传了出去。录像课上助教圈出那两个回合，说"这正是我们把你放上去的原因"。' },
          { type: 'meta', target: 'fame', value: -2, feedback: '技术统计上你那一栏几乎空白，看台上有人开始问这位置是不是该换人。' },
        ],
      },
    ],
  },
// {主题三要素：主教练 / 末节被换下的羞辱感该怎么回应 / 胶着比赛的第四节最后六分钟}
{
    id: 'nba_rookie_benched_clutch',
    name: '末节那六分钟',
    description: '第四节还剩六分钟，分差三分，你刚在底角命中今晚第二记三分，主教练就抬手把你换了下来。替补席的椅垫还留着上一个人的体温，助教递过来的战术板你一个字都没看进去。',
    category: 'match',
    rarity: 'common',
    isGood: false,
    stage: ['nbaRookie'],
    weight: 1,
    minAge: 19,
    maxAge: 24,
    minOvr: 50,
    maxTriggersPerCareer: 1,
    choices: [
      {
        text: '赛后当着全队问教练要一个说法',
        probability: 0.45,
        // 敢不敢开口看你在队里的话语权：基准线 fame 45
        dynamicProb: (p: Player) => {
          const fame = p.metaAttributes?.fame ?? 45;
          return clamp(0.45 + (fame - 45) * 0.006, 0.20, 0.88);
        },
        effects: [
          { type: 'attr', target: 'playmaking', value: 3, feedback: '教练把你叫进办公室，摊开对手的防守报告逐回合讲给你听。那六分钟你第一次看清了 NBA 的末节是怎么被拆解的。' },
          { type: 'meta', target: 'fame', value: 10, feedback: '更衣室里那段对话被人捅给了媒体，"敢跟教练要说法的新秀"成了这一周的讨论话题。' },
          { type: 'meta', target: 'morale', value: 6, feedback: '你要到了一句痛快话：不是你打得差，是那个回合需要对位更高的臂展。' },
          { type: 'meta', target: 'discipline', value: -2, feedback: '教练没往上报，但队里有人开始叫你"那个敢顶嘴的新秀"。' },
        ],
        failureEffects: [
          { type: 'meta', target: 'morale', value: -4, feedback: '教练只回了一句"明天八点，录像室见"。第二天你被摁在板凳末端一整场，赛后没有一个人提昨晚的事。' },
          { type: 'meta', target: 'fame', value: -5, feedback: '消息传到外面变成了"更衣室不和"，你在客场第一次听到球迷冲你喊难听的话。' },
        ],
      },
      {
        text: '把火咽下去，明早自己去录像室把那六分钟拆开看',
        probability: 0.78,
        dynamicProb: (p: Player) => {
          const defense = p.attributes?.defense ?? 62;
          return clamp(0.78 + (defense - 62) * 0.012, 0.45, 0.95);
        },
        effects: [
          { type: 'attr', target: 'defense', value: 3, feedback: '你把那六分钟里对手每一次无球跑位都截了图，看到第三遍才发现他每次都从你左手边溜过去。下一场你提前站住了那条线。' },
          { type: 'meta', target: 'discipline', value: 5, feedback: '从那天起你养成了习惯：不管打没打，第二天早上先看完自己的回合再练。' },
          { type: 'meta', target: 'morale', value: 3, feedback: '看完录像你才明白自己不是被针对，那口气慢慢顺了下去。' },
        ],
        failureEffects: [
          { type: 'meta', target: 'morale', value: -4, feedback: '录像看到第三遍你趴在桌上睡着了。第二天的训练课上，教练没提那六分钟，你也没提。' },
        ],
      },
    ],
  },
// {主题三要素：夏季联赛教练组 / 刷数据敲开轮换 vs 按球队要求改打新位置 / 夏季联赛两周}
{
    id: 'nba_rookie_summer_league',
    name: '夏季联赛的记分牌',
    description: '临时球馆里没有空调，看台前两排坐满了穿西装的球探。教练组赛前把你留下谈了十分钟：这两周你既可以放开抡把数据打出来，也可以按他们的要求试着打一号位——后者的统计表大概率会很难看。',
    category: 'opportunity',
    rarity: 'uncommon',
    isGood: true,
    stage: ['nbaRookie'],
    weight: 1,
    minAge: 19,
    maxAge: 24,
    minOvr: 50,
    maxTriggersPerCareer: 1,
    choices: [
      {
        text: '放开抡，用数据把轮换的位置抢下来',
        probability: 0.50,
        dynamicProb: (p: Player) => {
          const shooting = p.attributes?.shooting ?? 62;
          const athleticism = p.attributes?.athleticism ?? 62;
          return clamp(0.50 + (shooting - 62) * 0.012 + (athleticism - 62) * 0.010, 0.20, 0.90);
        },
        effects: [
          { type: 'attr', target: 'shooting', value: 3, feedback: '五场下来你场均出手全队第一，收官战连中三记三分，出手点比大学时高了半个头，防守人根本够不着。' },
          { type: 'meta', target: 'fame', value: 12, feedback: '球探席上有人在你的名字上画了圈，两周后你的集锦出现在了三家媒体的新秀榜里。' },
          { type: 'marketValue', target: 'marketValue', value: 25, feedback: '总经理在夏季联赛现场给总部打了个电话，说这个新秀的进攻比试训时看起来值钱。' },
          { type: 'meta', target: 'morale', value: 5, feedback: '你终于能用记分牌上的数字替自己说话，回酒店路上一直在看那张技术统计。' },
        ],
        failureEffects: [
          { type: 'meta', target: 'morale', value: -5, feedback: '你执着于出手，命中率掉到三成出头。第五场教练组把你按在板凳最末端，等你想明白过来，球探席前两排早就空了。' },
          { type: 'meta', target: 'fame', value: -4, feedback: '新秀榜的评论区里，你的名字后面跟着"只会刷"三个字。' },
        ],
      },
      {
        text: '按教练组的要求改打一号位，数据难看也认',
        probability: 0.75,
        dynamicProb: (p: Player) => {
          const playmaking = p.attributes?.playmaking ?? 62;
          return clamp(0.75 + (playmaking - 62) * 0.012, 0.40, 0.95);
        },
        effects: [
          { type: 'attr', target: 'playmaking', value: 3, feedback: '前两场你的失误比助攻还多，第四场终于在包夹里找到了弱侧的空档，教练在场边用力拍了一下战术板。' },
          { type: 'attr', target: 'ballControl', value: 1, feedback: '被全场紧逼了整整两周，回程飞机上你发现自己运球时不再低头看球了。' },
          { type: 'meta', target: 'discipline', value: 4, feedback: '统计表上你的命中率惨不忍睹，但你把教练要求的每一条都执行到了，助教把这件事写进了夏联总结。' },
          { type: 'meta', target: 'morale', value: 3, feedback: '收官战结束，主教练在通道里拦住你说"你干的是最难的活"。' },
          { type: 'meta', target: 'fame', value: 4, feedback: '有位老球探在报道里写：这孩子敢在夏天练自己不会的东西。' },
        ],
        failureEffects: [
          { type: 'meta', target: 'morale', value: -4, feedback: '两周打完你场均六分五失误，回程飞机上你把所有数据截图都删了。' },
          { type: 'meta', target: 'fame', value: -2, feedback: '媒体的夏联总结里没有提到你的名字，仿佛这两周你没上过场。' },
        ],
      },
    ],
  },
// {主题三要素：球员发展总监 / 把下放当惩罚消沉 vs 当舞台拼命打 / 新秀赛季挤不进轮换时}
{
    id: 'nba_rookie_g_league_assign',
    // 事件链：本事件结算后，同赛季追加后续事件，让一次性剧情变成两段式。
    nextEventId: 'nba_rookie_first_start',
    name: '一张单程机票',
    description: '球员发展总监把一张明天早上的单程机票放在你的衣柜前，说下放附属队不是降级，"去那儿打三十分钟真球，比在这儿看十场强"。你的行李箱里还塞着选秀夜那天没来得及取出来的西装。',
    category: 'opportunity',
    rarity: 'common',
    isGood: false,
    stage: ['nbaRookie'],
    weight: 1,
    minAge: 19,
    maxAge: 24,
    minOvr: 50,
    maxTriggersPerCareer: 1,
    choices: [
      {
        text: '把下放当舞台，在附属队放开抡证明他们看走了眼',
        probability: 0.55,
        dynamicProb: (p: Player) => {
          const finishing = p.attributes?.finishing ?? 62;
          const athleticism = p.attributes?.athleticism ?? 62;
          return clamp(0.55 + (finishing - 62) * 0.012 + (athleticism - 62) * 0.010, 0.25, 0.90);
        },
        effects: [
          { type: 'attr', target: 'finishing', value: 3, feedback: '你在附属队场场打满三十五分钟，第七场在三人头上打成 2+1，替补席全队站起来挥毛巾。' },
          { type: 'attr', target: 'athleticism', value: 1, feedback: '连着两周真刀真枪的比赛强度，把你在 NBA 板凳上攒出来的锈全磨掉了。' },
          { type: 'meta', target: 'fame', value: 8, feedback: '附属队的比赛集锦被搬上了联盟官号，评论区第一次开始有人说"召回他"。' },
          { type: 'meta', target: 'morale', value: 6, feedback: '被叫回一队那天，你发现自己终于不用猜队友的跑位了——你是带着手感回来的。' },
        ],
        failureEffects: [
          { type: 'meta', target: 'morale', value: -6, feedback: '你带着怒气打球，第四场领到一次技术犯规，回酒店的车上没人跟你说话。' },
          { type: 'meta', target: 'fame', value: -3, feedback: '流传的版本变成了"被下放还闹情绪"，你的名字在技术犯规统计里出现了。' },
          { type: 'meta', target: 'health', value: -5, feedback: '两周连轴转加上长期住汽车旅馆，你的腰从第三场开始就一直在响。' },
        ],
      },
      {
        text: '当成加练课，按球队那份清单把两项短板磨平',
        probability: 0.78,
        dynamicProb: (p: Player) => {
          const defense = p.attributes?.defense ?? 62;
          return clamp(0.78 + (defense - 62) * 0.012, 0.40, 0.95);
        },
        effects: [
          { type: 'attr', target: 'defense', value: 2, feedback: '清单上第一条是"防挡拆时别绕后"。你在附属队练了整整两周，回到一队第一次没在挡拆里被点名。' },
          { type: 'meta', target: 'discipline', value: 5, feedback: '你把总监给的那张清单贴在出租屋的镜子上，每划掉一条就在后面写上日期。' },
          { type: 'meta', target: 'morale', value: 4, feedback: '两个月后球队把你召回，教练组开会时说"他这趟没白去"。' },
          { type: 'meta', target: 'fame', value: 3, feedback: '当地记者写了篇小稿，标题是"他去了发展联盟，然后带着一份清单回来"。' },
        ],
        failureEffects: [
          { type: 'meta', target: 'morale', value: -4, feedback: '清单上的项目一项比一项枯燥，第三周你开始在训练里数着钟点过日子。' },
          { type: 'meta', target: 'health', value: -3, feedback: '往返于两队之间的长途大巴把你熬感冒了，回到一队那天嗓子还是哑的。' },
        ],
      },
    ],
  },
// {主题三要素：经纪人与家人 / 第一笔薪水怎么花（撑排场 vs 先管家里） / 新秀合同首笔薪水到账}
{
    id: 'nba_rookie_first_paycheck',
    name: '数了两遍的零',
    description: '第一笔薪水到账，手机银行上那串数字你数了两遍。经纪人一口气发来三个链接：市中心的高层公寓、你去看过三次的双门车、他朋友做的理财计划。视频那头你妈说老家的房子一到雨天就漏，让你别惦记家里。',
    category: 'daily',
    rarity: 'common',
    isGood: true,
    stage: ['nbaRookie'],
    weight: 1,
    minAge: 19,
    maxAge: 24,
    maxTriggersPerCareer: 1,
    choices: [
      {
        text: '签下公寓，再去把那辆车提回来',
        probability: 0.60,
        // 排场能换来多少曝光，取决于你现有的商业价值：基准线 marketability 20
        dynamicProb: (p: Player) => {
          const marketability = p.marketability ?? 20;
          return clamp(0.60 + (marketability - 20) * 0.005, 0.30, 0.92);
        },
        effects: [
          { type: 'attr', target: 'athleticism', value: 1, feedback: '新公寓楼下就是二十四小时健身房，你请的私人厨师把你的体脂压下去了一档，第四节腿不再发沉。' },
          { type: 'wealth', target: 'wealth', value: -120, feedback: '首付和车款一次性划走，账上的数字比到账那天见底得还快。' },
          { type: 'meta', target: 'morale', value: 8, feedback: '钥匙攥在手里的那一刻，你第一次觉得"NBA 球员"这四个字是真的。' },
          { type: 'meta', target: 'fame', value: 6, feedback: '你把车开进训练馆停车场的第二天，球队的社媒评论区多了三千条留言。' },
          { type: 'meta', target: 'marketability', value: 10, feedback: '品牌方开始把你归类为"有生活方式可讲的新秀"，邀约函厚了一倍。' },
        ],
        failureEffects: [
          { type: 'wealth', target: 'wealth', value: -120, feedback: '钱照花不误，但税单和保险单在赛季中一起寄到，你第一次在训练走神时算的是这个月还剩多少。' },
          { type: 'meta', target: 'morale', value: -5, feedback: '每个月的固定支出像闹钟一样准时，你开始盼着经纪人嘴里那个"下一个代言"。' },
          { type: 'meta', target: 'discipline', value: -4, feedback: '为了填上窟窿你接了几个拍摄通告，训练前的热身时间被一压再压。' },
        ],
      },
      {
        text: '先汇一笔钱回去修老房子，剩下的存定期，自己租球队附近的老公寓',
        probability: 0.85,
        dynamicProb: (p: Player) => {
          const purity = p.metaAttributes?.purity ?? 50;
          return clamp(0.85 + (purity - 50) * 0.004, 0.45, 0.96);
        },
        effects: [
          { type: 'attr', target: 'shooting', value: 2, feedback: '不用再惦记账上的数字，你把投篮教练请到了公寓楼下的露天场，每天投完五百个才回家。' },
          { type: 'wealth', target: 'wealth', value: -40, feedback: '汇款凭证发过去那天，你爸在电话里只说了句"够用了"。剩下的钱你锁进了三年定期。' },
          { type: 'meta', target: 'morale', value: 6, feedback: '视频里你妈把翻修好的屋顶拍给你看，那个画面你在训练馆看了不下十遍。' },
          { type: 'meta', target: 'purity', value: 4, feedback: '你推掉了大半的商业邀约，队里的老将说这年头这么干的新秀不多。' },
          { type: 'meta', target: 'fame', value: 3, feedback: '有人把汇款的事写成了小稿，称你为"先把家安顿好的那个新秀"。' },
        ],
        failureEffects: [
          { type: 'wealth', target: 'wealth', value: -40, feedback: '钱汇出去了，家里的工程却因为雨季一拖再拖，你又补了两次款。' },
          { type: 'meta', target: 'morale', value: -3, feedback: '你自己也跟着紧了起来，队友的聚餐开始找借口推掉，更衣室里有人管你叫"省钱那个"。' },
          { type: 'meta', target: 'fame', value: -2, feedback: '球队的商业活动名单上你的名字越来越靠后，市场部的人开始绕过你的经纪人。' },
        ],
      },
    ],
  },
];
