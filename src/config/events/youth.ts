// CBA 青训二队事件（EVENT_FACTORY P0 第 2 批·试水批）。
// 本文件仅含事件数据，不含逻辑。
//
// 相位说明（关键）：青训阶段走 careerCore 的事件抽选 else 分支，
// madePlayoffs 对非 nba/nbaRookie 恒为 false → 相位恒为 'regular_season'。
// 故本文件全部事件 gamePhase 固定 'regular_season'，写其他值会被 filterEvents 直接过滤、永不触发。
import type { GameEvent, Player } from '../../types';
import { clamp } from '../../utils/random';

export const YOUTH_EVENTS: GameEvent[] = [
{
    // {主题三要素：二队同屋室友 / 升一队名单夜谈打赌 / 名单公示前的熄灯夜}
    id: 'cbay_dorm_talk',
    name: '宿舍夜谈',
    description: '二队宿舍熄灯后的例行夜谈，今晚聊的是谁最可能先升一队。室友报出三个名字，没有你。有人补了句"别急，明年再说"，屋里安静了几秒。',
    category: 'daily',
    rarity: 'common',
    isGood: false,
    stage: ['youth_2nd'],
    region: 'china',
    gamePhase: 'regular_season',
    weight: 1,
    minAge: 17,
    maxAge: 21,
    maxTriggersPerCareer: 2,
    choices: [
      {
        text: '翻身坐起放话："先上去的只会是我"，并立下赌约：下月队内考核数据说话',
        probability: 0.55,
        // 动态概率：兑现赌约靠硬实力与自律。青训基准线设为 60。
        dynamicProb: (p: Player) => {
          const score = (p.attributes?.finishing ?? 40) * 0.5 + (p.discipline ?? 40) * 0.5;
          return clamp(0.55 + (score - 60) * 0.012, 0.20, 0.92);
        },
        effects: [
          { type: 'attr', target: 'finishing', value: 2, feedback: '考核日你把放出去的话钉死在数据栏上——对抗赛得分全队第一，室友们认赌服输，把赌注拍在了你床头。' },
          { type: 'meta', target: 'discipline', value: 4, feedback: '从放话到兑现的那一个月，你一次早训都没缺，加练的次数翻了一倍。' },
          { type: 'meta', target: 'morale', value: 3, feedback: '吹出去的牛变成白纸黑字的事实，这滋味比什么都提气。' },
        ],
        failureEffects: [
          { type: 'meta', target: 'morale', value: -4, feedback: '考核日你发挥平平，赌约输了。之后半个月，宿舍夜谈再没人提你的名字。' },
          { type: 'meta', target: 'discipline', value: -2, feedback: '嘴上的劲过去了，训练里却总走神，被教练单独加了一组折返跑。' },
        ],
      },
      {
        text: '笑着含糊带过，把室友说的名字默默记进手机备忘录',
        probability: 0.80,
        // 动态概率：把刺激转为慢性燃料，靠沉稳与自律。青训基准线设为 60。
        dynamicProb: (p: Player) => {
          const score = (p.discipline ?? 40) * 0.6 + (p.metaAttributes?.purity ?? 40) * 0.4;
          return clamp(0.80 + (score - 60) * 0.01, 0.40, 0.95);
        },
        effects: [
          { type: 'attr', target: 'playmaking', value: 1, feedback: '备忘录里那三个名字成了你的假想敌，喂球和观察场上时多了几分针对性。' },
          { type: 'meta', target: 'discipline', value: 3, feedback: '没跟任何人较劲，但你加练时最安静的燃料，就是那串名字。' },
          { type: 'meta', target: 'morale', value: 2, feedback: '嘴上云淡风轻，心里方向明确——这种状态很稳。' },
        ],
        failureEffects: [
          { type: 'meta', target: 'morale', value: -2, feedback: '嘴上说不在意，熄灯后你还是盯着床板到后半夜。' },
        ],
      },
    ],
  },
{
    // {主题三要素：卫冕青训强队 / 青年联赛决赛复仇之战 / 联赛决赛日}
    id: 'cbay_youth_final',
    name: '青年联赛决赛',
    description: '青年联赛决赛，对面正是去年把你淘汰出决赛的那支青训强队。赛前热身时，他们替补席冲你们比了个"卫冕见"的手势。看台上坐着不少一队教练和球探。',
    category: 'match',
    rarity: 'uncommon',
    isGood: true,
    stage: ['youth_2nd'],
    region: 'china',
    gamePhase: 'regular_season',
    weight: 1,
    minAge: 17,
    maxAge: 21,
    maxTriggersPerCareer: 2,
    choices: [
      {
        text: '开场就接管比赛，用个人表现把决赛焊死',
        probability: 0.55,
        // 动态概率：接管决赛靠终结与投射硬实力。青训基准线设为 60。
        dynamicProb: (p: Player) => {
          const score = (p.attributes?.finishing ?? 40) * 0.5 + (p.attributes?.shooting ?? 40) * 0.5;
          return clamp(0.55 + (score - 60) * 0.012, 0.20, 0.92);
        },
        effects: [
          { type: 'meta', target: 'fame', value: 12, feedback: '决赛全场最高分，转播镜头追了你一整场。散场时，几名一队教练在通道口交换了关于你的眼神。' },
          { type: 'attr', target: 'finishing', value: 2, feedback: '在卫冕冠军的夹击里硬凿出来的手感，含金量比训练里高出一截。' },
          { type: 'meta', target: 'morale', value: 4, feedback: '捧杯那一刻，去年更衣室的沉默全部兑现成了今天的噪音。' },
          { type: 'marketValue', target: 'marketValue', value: 15, feedback: '一队教练组赛后第一时间调走了你的体测报告和比赛录像。' },
        ],
        failureEffects: [
          { type: 'meta', target: 'morale', value: -4, feedback: '对方的针对性包夹让你整场都难受，球队输了，你的数据也拿不出手。' },
          { type: 'meta', target: 'fame', value: -2, feedback: '球探的笔记本上，你的名字后面打了个问号。' },
        ],
      },
      {
        text: '按教练部署打，先锁死对方核心，再等机会',
        probability: 0.78,
        // 动态概率：防守锁人靠防守硬度与执行力。青训基准线设为 60。
        dynamicProb: (p: Player) => {
          const score = (p.attributes?.defense ?? 40) * 0.6 + (p.discipline ?? 40) * 0.4;
          return clamp(0.78 + (score - 60) * 0.01, 0.40, 0.95);
        },
        effects: [
          { type: 'attr', target: 'defense', value: 2, feedback: '锁死对方核心的那个半场，你的横移和预判被逼出了原来的上限。' },
          { type: 'meta', target: 'discipline', value: 3, feedback: '执行了一整场的防守部署，教练在场边朝你攥了三次拳头。' },
          { type: 'meta', target: 'fame', value: 6, feedback: '"决赛最佳防守"的说法在一队教练组的私下交流里传开了。' },
          { type: 'marketValue', target: 'marketValue', value: 10, feedback: '赢球的方式不花哨，但球探和教练最吃这一套。' },
          { type: 'meta', target: 'morale', value: 3, feedback: '复仇成功，团队奖杯到手，更衣室泼了你一身冰水。' },
        ],
        failureEffects: [
          { type: 'meta', target: 'morale', value: -2, feedback: '你锁住了自己的对位，却没锁住记分牌。亚军奖牌挂在家里那面墙上，看着有点硌眼。' },
        ],
      },
    ],
  },
{
    // {主题三要素：伤愈下放的一队老将 / 职业级强度对抗试金石 / 一队伤停潮期间}
    // 与 crossStage「老将的指导」（功勋老将·主动传授·职业队常规赛）冲突与时机均不同：本事件老将是
    // 下放找状态的对手方，用对抗砸你，不带传授属性；时机锚定一队伤停潮而非普通常规赛周期。
    id: 'cbay_vet_scrimmage',
    name: '老将下放陪练',
    description: '一队伤了半个轮换，那位跟队养伤许久的老将下放到二队找状态。今天的分组对抗他正好对位你——第一个回合，他就用一次背身顶撞告诉你什么叫职业级的力量。场边站着跟下来考察的一队教练组。',
    category: 'opportunity',
    rarity: 'uncommon',
    isGood: true,
    stage: ['youth_2nd'],
    region: 'china',
    gamePhase: 'regular_season',
    weight: 1,
    minAge: 17,
    maxAge: 21,
    maxTriggersPerCareer: 1,
    choices: [
      {
        text: '硬碰硬，寸土不让，让教练组看到你不怯场',
        probability: 0.55,
        // 动态概率：正面顶住职业级老将靠运动能力与防守硬度。青训基准线设为 60。
        dynamicProb: (p: Player) => {
          const score = (p.attributes?.athleticism ?? 40) * 0.5 + (p.attributes?.defense ?? 40) * 0.5;
          return clamp(0.55 + (score - 60) * 0.012, 0.20, 0.92);
        },
        effects: [
          { type: 'meta', target: 'fame', value: 15, feedback: '对抗结束，一队助教合上笔记本前特意又写了一行。第二天，你的名字出现在了一队教练组的内部讨论里。' },
          { type: 'attr', target: 'defense', value: 2, feedback: '顶了他一整堂课的背身单打，你的下肢力量和下手时机肉眼可见地变了。' },
          { type: 'meta', target: 'morale', value: 4, feedback: '老将下场时拍了拍你的后脑勺："有点东西。"这五个字你回味了一整晚。' },
          { type: 'marketValue', target: 'marketValue', value: 20, feedback: '跟队记者一篇《二队藏着一块硬骨头》，让俱乐部上下都记住了你。' },
        ],
        failureEffects: [
          { type: 'meta', target: 'health', value: -3, feedback: '硬顶的代价是肩膀的旧伤隐隐作响，队医让你连冰敷了三天。' },
          { type: 'meta', target: 'morale', value: -5, feedback: '差距就摆在那里：他一个转身，你连犯规都来不及。教练组的笔停了很久。' },
        ],
      },
      {
        text: '收着打，把每个回合当教材，赛后主动请教',
        probability: 0.80,
        // 动态概率：挨打学东西靠防守嗅觉与自律。青训基准线设为 60。
        dynamicProb: (p: Player) => {
          const score = (p.attributes?.defense ?? 40) * 0.4 + (p.discipline ?? 40) * 0.6;
          return clamp(0.80 + (score - 60) * 0.01, 0.40, 0.95);
        },
        effects: [
          { type: 'attr', target: 'defense', value: 2, feedback: '你把他每个假动作的节奏都拆下来，记进了脑子。' },
          { type: 'meta', target: 'discipline', value: 3, feedback: '整堂课你被过了五次，问了五个问题，加练了五个对应的细节。' },
          { type: 'marketValue', target: 'marketValue', value: 10, feedback: '一队助教临走前留了句"这小子会用脑子"——在教练圈，这句话比什么都值钱。' },
          { type: 'meta', target: 'morale', value: 2, feedback: '挨打也能挨出收获，这堂课让你想通了不少事。' },
        ],
        failureEffects: [
          { type: 'meta', target: 'morale', value: -2, feedback: '你问的问题太多，老将后半程懒得接话了，热脸贴了个温吞的凉。' },
        ],
      },
    ],
  },
{
    // {主题三要素：坐大巴来探营的父母 / 思乡情绪与坚持的托底 / 赛季中的家长开放日}
    id: 'cbay_parent_visit',
    name: '保温桶',
    description: '家长开放日，爸妈坐了六个小时大巴到基地。母亲拎着两罐腌菜和一保温桶排骨汤，父亲在训练馆门口把烟掐了，背着手站在玻璃墙外，一站就是一下午。',
    category: 'daily',
    rarity: 'common',
    isGood: true,
    stage: ['youth_2nd'],
    region: 'china',
    gamePhase: 'regular_season',
    weight: 1,
    minAge: 17,
    maxAge: 21,
    maxTriggersPerCareer: 1,
    choices: [
      {
        text: '训练结束带他们逛遍球馆和宿舍，把这一年的数据一样样讲给他们听',
        probability: 0.55,
        // 动态概率：把这一年讲出底气，看状态与自律。青训基准线设为 60。
        dynamicProb: (p: Player) => {
          const score = (p.discipline ?? 40) * 0.5 + (p.metaAttributes?.morale ?? 40) * 0.5;
          return clamp(0.55 + (score - 60) * 0.012, 0.20, 0.92);
        },
        effects: [
          { type: 'attr', target: 'defense', value: 1, feedback: '家里的叮嘱让你在防守端更肯下功夫。' },
          { type: 'meta', target: 'morale', value: 4, feedback: '母亲看着宿舍墙上你贴的轮换表，眼睛红了却只说了句"汤要凉了"。两桶汤你全喝完了，那晚睡得格外沉。' },
          { type: 'meta', target: 'discipline', value: 2, feedback: '送他们上班车前，父亲塞给你一句："钱不够就说，别的我们自己会。"你在原地站了很久，回馆后把加练又多做了两组。' },
        ],
        failureEffects: [
          { type: 'meta', target: 'morale', value: -2, feedback: '父亲盯着公示栏上的轮换名单看了很久，问："你排第几来着？"你指了指末尾，他"哦"了一声，没再说话。' },
        ],
      },
      {
        text: '比赛任务在身，安排他们早点回招待所休息，自己留馆加练',
        probability: 0.80,
        // 动态概率：任务优先的取舍，看自律与沉稳。青训基准线设为 60。
        dynamicProb: (p: Player) => {
          const score = (p.discipline ?? 40) * 0.6 + (p.metaAttributes?.purity ?? 40) * 0.4;
          return clamp(0.80 + (score - 60) * 0.01, 0.40, 0.95);
        },
        effects: [
          { type: 'attr', target: 'shooting', value: 2, feedback: '玻璃墙外有父亲看着，你那五百次接球出手一次没偷懒——他看不懂技术，但他数得清你投了多少个。' },
          { type: 'meta', target: 'discipline', value: 3, feedback: '临走前母亲把腌菜罐子码在你床头，"下次开放日再给你带"。你把这句话记在了训练日志的扉页。' },
          { type: 'meta', target: 'morale', value: 2, feedback: '大巴开走时你没那么难受——知道自己为什么留在馆里，心里就是定的。' },
        ],
        failureEffects: [
          { type: 'meta', target: 'morale', value: -2, feedback: '练完抬头，玻璃墙外父亲还独自站着，隔着十几米朝你摆了摆手。你忽然觉得这六个小时的大巴太长了。' },
        ],
      },
    ],
  },
{
    // {主题三要素：二队教练 / 技术录像与"不该这么打球"的改造暗示 / 常规训练课后的录像室}
    // 与 EF5「教练让你改位置」（大学主教练·位置裁决·赛季前）仅"教练"泛类单项擦边：本事件是青训带训教练
    // 就打法风格（强突→无球）的软性施压，非位置裁决，时机锚定训练课后的录像室。
    id: 'cbay_style_change',
    name: '循环播放的录像',
    description: '训练课后的录像室，二队教练把你的集锦剪成两段循环播放：一段是你惯用的持球强突，一段是他圈红的十几处无球走位。"上面看了你的报告——你这样的身体，不该这么打球。"他敲了敲屏幕，没把话说完。',
    category: 'daily',
    rarity: 'common',
    isGood: false,
    stage: ['youth_2nd'],
    region: 'china',
    gamePhase: 'regular_season',
    weight: 1,
    minAge: 17,
    maxAge: 21,
    maxTriggersPerCareer: 1,
    choices: [
      {
        text: '照改：收敛强突，把无球空切和接球投当新主课',
        probability: 0.55,
        // 动态概率：改打法吃投射功底与执行自律。青训基准线设为 60。
        dynamicProb: (p: Player) => {
          const score = (p.attributes?.shooting ?? 40) * 0.5 + (p.discipline ?? 40) * 0.5;
          return clamp(0.55 + (score - 60) * 0.012, 0.20, 0.92);
        },
        effects: [
          { type: 'attr', target: 'shooting', value: 2, feedback: '接球出手的动作你重复了一个月，掌心的茧换了位置。队内赛上，你两次绕掩护急停命中，教练在记录板上把那两个回合画了星。' },
          { type: 'attr', target: 'teamwork', value: 1, feedback: '不持球之后你才开始真正读懂队友的跑位——原来无球的人，看得比有球的人多。' },
          { type: 'meta', target: 'discipline', value: 3, feedback: '改打法的第一个月数据难看，你没回一次头。录像室那句话，你记在训练日志每页的页脚。' },
        ],
        failureEffects: [
          { type: 'attr', target: 'finishing', value: -1, feedback: '强突收着打之后，你最锋利的那把刀钝了——对抗赛里两次上篮犹豫出手，都被封了下来。' },
          { type: 'meta', target: 'morale', value: -2, feedback: '新的没学会，旧的先丢了。那几晚你在加练场把球一次次砸向篮板，声音大得惊动了宿管。' },
        ],
      },
      {
        text: '课上应付新要求，私下把老打法练得更狠',
        probability: 0.80,
        // 动态概率：偷偷保锋看终结硬度与冲劲。青训基准线设为 60。
        dynamicProb: (p: Player) => {
          const score = (p.attributes?.finishing ?? 40) * 0.6 + (p.discipline ?? 40) * 0.4;
          return clamp(0.80 + (score - 60) * 0.01, 0.40, 0.95);
        },
        effects: [
          { type: 'attr', target: 'finishing', value: 2, feedback: '分组赛你用一个持球变向过掉两人上篮，看台上一队球探挺直了腰——那正是录像里被红笔圈掉的打法，也是最让你像你的打法。' },
          { type: 'meta', target: 'morale', value: 2, feedback: '教练赛后没批评你，只说了一句"收着点"。你听懂了：他也没打算真把你磨圆。' },
        ],
        failureEffects: [
          { type: 'meta', target: 'discipline', value: -3, feedback: '教练把你的训练录像和分组赛录像并排放在会议室——一边是无球走位的作业，一边是你原封不动的老打法。全队都在，他只问你："我的话，过脑子了吗？"' },
          { type: 'meta', target: 'morale', value: -2, feedback: '那堂课之后，教练给你的训练计划表上多了四项你不擅长的内容，一项一项，全是冲着你的打法来的。' },
        ],
      },
    ],
  },
{
    // {主题三要素：升降级名单公示栏 / 拟上调名单末位的"待定"括号 / 名单公示日}
    // 与 cbay_dorm_talk（室友·公示前夜打赌）错开：触发者为公示名单本身，冲突是真实升降悬念，时机为公示当日。
    id: 'cbay_roster_reveal',
    name: '括号里的名字',
    description: '升降级名单公示日，公示栏前围了一圈人。两页A4纸，升一队一栏的末尾是你的名字，后面跟着个括号：待定。领队拍了拍你："周六和一队的热身赛打完，括号才能去掉。"',
    category: 'opportunity',
    rarity: 'uncommon',
    isGood: true,
    stage: ['youth_2nd'],
    region: 'china',
    gamePhase: 'regular_season',
    weight: 1,
    minAge: 17,
    maxAge: 21,
    maxTriggersPerCareer: 1,
    choices: [
      {
        text: '周六热身赛往死里打，把括号打掉',
        probability: 0.55,
        // 动态概率：热身赛自证看即战力与冲劲。青训基准线设为 60。
        dynamicProb: (p: Player) => {
          const score = (p.attributes?.finishing ?? 40) * 0.5 + (p.attributes?.athleticism ?? 40) * 0.5;
          return clamp(0.55 + (score - 60) * 0.012, 0.20, 0.92);
        },
        effects: [
          { type: 'meta', target: 'fame', value: 12, feedback: '热身赛你打了二十六分钟，正对着看台上的俱乐部高层。周一清晨的终版名单上，括号没了——你的名字后面只剩三个字：正式上调。' },
          { type: 'marketValue', target: 'marketValue', value: 20, feedback: '调令下发的当天下午，两家具乐部的球探电话先后打进了二队办公室。' },
          { type: 'attr', target: 'finishing', value: 2, feedback: '那二十六分钟里你三次强打得手——面对一队的对抗强度，你把自己的终结又抬了一档。' },
          { type: 'meta', target: 'morale', value: 4, feedback: '收拾行李搬去一队楼层那晚，室友们把你那半柜子东西一件件递给你，动作都比平时轻。' },
        ],
        failureEffects: [
          { type: 'meta', target: 'morale', value: -4, feedback: '终版名单贴出来，那个位置换了别人的名字。你在公示栏前站到人走光，把两页纸从头到尾又读了一遍。' },
          { type: 'meta', target: 'fame', value: -3, feedback: '二队更衣室没人提这事，但你知道一队教练组的会议记录里，你那一栏写的是什么。' },
        ],
      },
      {
        text: '不等周六，当天就去找一队教练组自荐加练',
        probability: 0.80,
        // 动态概率：主动争取看沉稳与执行态度。青训基准线设为 60。
        dynamicProb: (p: Player) => {
          const score = (p.discipline ?? 40) * 0.6 + (p.metaAttributes?.purity ?? 40) * 0.4;
          return clamp(0.80 + (score - 60) * 0.01, 0.40, 0.95);
        },
        effects: [
          { type: 'meta', target: 'fame', value: 8, feedback: '一队助教看着你出现在加练场，愣了一下，随即给你加了一组折返。终版名单公布那天，括号去掉的过程没人知道细节，只有你自己清楚那三个晚上练了什么。' },
          { type: 'marketValue', target: 'marketValue', value: 15, feedback: '一队教练组内部例会上，你的名字第一次被单独讨论——"态度在所有二队孩子里排第一"。' },
          { type: 'meta', target: 'discipline', value: 3, feedback: '从公示日到终版名单的三天，你把训练馆的灯熬成了最后熄的那盏。' },
          { type: 'meta', target: 'morale', value: 2, feedback: '等名单的那三天反而是你最近最平静的三天——该做的都做了，剩下的事就不归你管了。' },
        ],
        failureEffects: [
          { type: 'meta', target: 'morale', value: -2, feedback: '助教客气地收下了你的自荐，后来你在他办公桌上看见那张纸——压在一摞文件的最下面，边角都没翻开过。' },
        ],
      },
    ],
  },
{
    // {主题三要素：教练组秒表与达标线 / 严苛体测的补测压力 / 赛季初体测周}
    // 与高中「体测数据爆发」（市体校体测组·数据超预期·年度体测日）错开：本事件是淘汰压力下的达标线之战，非高光爆发。
    id: 'cbay_fitness_test',
    name: '零点八秒',
    description: '赛季初体测周，折返跑达标线比去年收紧了两秒，末位两名直接进观察名单。第一轮测完，成绩贴在门上：你的名字卡在及格线边上——差零点八秒。周六有一次补测。',
    category: 'discipline',
    rarity: 'common',
    isGood: false,
    stage: ['youth_2nd'],
    region: 'china',
    gamePhase: 'regular_season',
    weight: 1,
    minAge: 17,
    maxAge: 21,
    maxTriggersPerCareer: 1,
    choices: [
      {
        text: '一周内把零点八秒啃下来：加体能课，改呼吸节奏，降两公斤体重',
        probability: 0.55,
        // 动态概率：短期补差看自律与健康底子。青训基准线设为 60。
        dynamicProb: (p: Player) => {
          const score = (p.discipline ?? 40) * 0.5 + (p.metaAttributes?.health ?? 40) * 0.5;
          return clamp(0.55 + (score - 60) * 0.012, 0.20, 0.92);
        },
        effects: [
          { type: 'meta', target: 'discipline', value: 4, feedback: '七天，早操加三圈，晚饭减一半，呼吸节奏照着教练给的节拍器改。补测成绩贴出来：你比达标线快了一点四秒——多出来的那零点六秒，是一周里一格一格抠出来的。' },
          { type: 'attr', target: 'athleticism', value: 2, feedback: '降掉的两公斤和重排的呼吸，让训练课里的折返也轻了——教练在体能表你的那一栏，圈了个勾。' },
          { type: 'meta', target: 'health', value: 2, feedback: '体重降了，睡眠反倒好了。队医复查时看了眼你的体脂率，在表格上写了"正常"。' },
        ],
        failureEffects: [
          { type: 'meta', target: 'health', value: -3, feedback: '练得太狠，补测前两天小腿拉响警报。你是缠着肌贴上的跑道，成绩单上的数字，还是差了那么一点。' },
          { type: 'meta', target: 'morale', value: -2, feedback: '观察名单贴出来那天，你的名字在第二行。教练说"不影响训练"，可早操的队伍里，你就是多跑两趟的那几个。' },
        ],
      },
      {
        text: '体测险过就行，把状态留给球场，用训练表现补印象分',
        probability: 0.80,
        // 动态概率：以赛代测看球商与执行力。青训基准线设为 60。
        dynamicProb: (p: Player) => {
          const score = (p.attributes?.playmaking ?? 40) * 0.5 + (p.discipline ?? 40) * 0.5;
          return clamp(0.80 + (score - 60) * 0.01, 0.40, 0.95);
        },
        effects: [
          { type: 'attr', target: 'playmaking', value: 2, feedback: '体测压线第十八名，可分组赛你送出七次助攻零失误。教练组会后翻了翻两张表，最后在评估栏写的是："比赛型球员，体能专项跟进。"' },
          { type: 'meta', target: 'discipline', value: 2, feedback: '你给自己排了加练体能的私课——不为秒表，为的是别再让这项数据出现在任何评估栏里。' },
        ],
        failureEffects: [
          { type: 'meta', target: 'discipline', value: -3, feedback: '补测你压线过了，但评估栏里那句"体能专项跟进"跟着你整整一季——每份给一队的报告，都有它。' },
          { type: 'meta', target: 'morale', value: -2, feedback: '体能教练在走廊拦住你，手里的表晃了晃："第十八名，你自己满意吗？"' },
        ],
      },
    ],
  },
{
    // {主题三要素：租借窗下的二队教练 / 去低级别联赛打主力 vs 留二队等机会 / 租借窗口开启}
    id: 'cbay_loan_offer',
    name: '桌上那份出场统计',
    description: '租借窗口开启，二队教练把你叫进办公室，推过来一份你本赛季的出场时间统计，数字不多，一眼能看完。"一队刚引进了同位置外援，你今年的时间悬了。下面联赛有支球队要租你——去就是主力，赛季末人回来。去不去，你自己定。"',
    category: 'career',
    rarity: 'uncommon',
    isGood: true,
    stage: ['youth_2nd'],
    region: 'china',
    gamePhase: 'regular_season',
    weight: 1,
    minAge: 17,
    maxAge: 20,
    maxTriggersPerCareer: 1,
    choices: [
      {
        text: '接受租借——上场时间这东西，在哪儿打不重要，有没有才重要',
        probability: 0.55,
        // 动态概率：低级别联赛站稳看即战力与冲劲。青训基准线设为 60。
        dynamicProb: (p: Player) => {
          const score = (p.attributes?.finishing ?? 40) * 0.5 + (p.metaAttributes?.morale ?? 40) * 0.5;
          return clamp(0.55 + (score - 60) * 0.012, 0.20, 0.92);
        },
        effects: [
          { type: 'attr', target: 'finishing', value: 2, feedback: '低级别联赛的对抗糙，但你场均能打三十四分钟。整个赛季你出手一千两百多次——比在二队三年加起来都多。' },
          { type: 'meta', target: 'fame', value: 8, feedback: '当地解说念熟了你的名字，赛季末当地媒体做了期"租借来的年轻人"，主角是你。' },
          { type: 'marketValue', target: 'marketValue', value: 15, feedback: '赛季末回到俱乐部，一队教练组桌上摆着你在下面联赛的完整数据报告——每一场都有。' },
          { type: 'meta', target: 'morale', value: 2, feedback: '回来那天大巴驶进基地，你拎着行李站在门口想：这一年，值。' },
        ],
        failureEffects: [
          { type: 'meta', target: 'morale', value: -3, feedback: '说好的主力位置，到了才发现要跟队里的老臣子争。你在下面联赛的大巴上坐了一个赛季的替补——离家更远，时间更少。' },
          { type: 'meta', target: 'fame', value: -2, feedback: '租借的消息传回俱乐部，二队更衣室里有人小声说"是被清出去的"。你没法解释，也没人想听。' },
        ],
      },
      {
        text: '留在二队——走最容易的路，不如留在看得见一队的地方',
        probability: 0.80,
        // 动态概率：留守等待看自律与沉稳。青训基准线设为 60。
        dynamicProb: (p: Player) => {
          const score = (p.discipline ?? 40) * 0.6 + (p.metaAttributes?.purity ?? 40) * 0.4;
          return clamp(0.80 + (score - 60) * 0.01, 0.40, 0.95);
        },
        effects: [
          { type: 'meta', target: 'discipline', value: 3, feedback: '外援伤停的那个月，你抓住了两次训练课的机会。一队助教翻看轮换记录时，发现那几场二队的攻防效率，都在你在场的时间段。' },
          { type: 'marketValue', target: 'marketValue', value: 10, feedback: '赛季评估会上，教练组在你的报告里添了一句："耐得住，关键时刻顶得上。"这句话进了几家俱乐部的引援备忘。' },
          { type: 'meta', target: 'morale', value: 2, feedback: '拒绝租借的那天晚上，你在训练日志里写：等来的东西才拿得稳。' },
        ],
        failureEffects: [
          { type: 'meta', target: 'morale', value: -2, feedback: '整个赛季，一队的名单没动过一行。你在二队把板凳坐出了印子，那位"被租出去的"队友，倒是带着一整季的比赛录像回来了。' },
        ],
      },
    ],
  },
{
    // 原位于 cba.ts，stage 实为 youth_2nd，本批归位至青训文件（归类归位，非内容变更）
    id: 'cbay_first_team',
    name: '一线队试训',
    description: '俱乐部主教练安排你到一线队跟队训练一周，和一众CBA老将同场竞技。',
    category: 'career',
    rarity: 'uncommon',
    isGood: true,
    stage: ['youth_2nd'],
    region: 'china',
    weight: 1,
    minAge: 18,
    maxAge: 20,
    minOvr: 45,
    // EF8 参数订正（行为变更）：youth_2nd 仅 2 季（cbaYouthYears=2），原值 3 永不满足，改为 2
    minSeasonInStage: 2,
    choices: [
      {
        text: '在训练中大胆展示自己，不怕犯错',
        probability: 0.55,
        // 动态概率：CBA 青训青年队选拔，基准线 66
        dynamicProb: (p: Player) => {
          const ovr = p.ovr ?? 45;
          return clamp(0.80 + (ovr - 66) * 0.012, 0.30, 0.98);
        },
        effects: [
          { type: 'marketValue', target: 'marketValue', value: 25, feedback: '你在对抗训练中毫无怯场，犀利的突破和果断的外线投射打动了主教练，你被正式提拔进入了一线队大名单！' },
          { type: 'meta', target: 'fame', value: 15, feedback: '你的名气随着这件事进一步水涨船高，路人缘更胜以往。' },
          { type: 'attr', target: 'playmaking', value: 2, feedback: '你在组织上的磨砺见到了成效，能力更上一层楼。' },
        ],
        failureEffects: [
          { type: 'meta', target: 'morale', value: -3, feedback: '面对一线队老将强硬的身体对抗，你的多次冒失进攻被轻松化解，教练组认为你还远未具备打CBA的成熟度。' }
        ],
      },
      {
        text: '低调训练，多向老队员请教',
        probability: 0.70,
        // 动态概率：低调稳健路线，基准线 66
        dynamicProb: (p: Player) => {
          const ovr = p.ovr ?? 45;
          return clamp(0.20 + (ovr - 66) * 0.01, 0.10, 0.50);
        },
        effects: [
          { type: 'attr', target: 'defense', value: 1, feedback: '你在防守上的磨砺见到了成效，能力更上一层楼。' },
          { type: 'attr', target: 'teamwork', value: 2, feedback: '你虚心听取老队员的防守站位指点，扎实的态度赢得了更衣室老大哥们的认可。' },
          { type: 'attr', target: 'playmaking', value: 1, feedback: '你在组织上的磨砺见到了成效，能力更上一层楼。' },
        ],
        failureEffects: [
          { type: 'meta', target: 'fame', value: -2, feedback: '你过分内向的作风在队内训练中几乎毫无存在感，教练组对你的上限产生了一丝担忧。' }
        ],
      },
    ],
  },
];
