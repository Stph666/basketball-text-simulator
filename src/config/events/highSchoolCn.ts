// 本文件由 highSchool.ts 按地区拆分而来，仅含中国高中事件数据，不含逻辑。
// 纯搬运（EF 拆分批）：事件内容与原文件逐字节一致，含自 chbl.ts 归位的 2 个 gamePhase:'chbl' 事件
// （hs_cn_city_dark_horse / hs_cn_captain_farewell，其 chbl 相位原样保留，进入国内校园线抽选池）。
import type { GameEvent, Player } from '../../types';
import { clamp } from '../../utils/random';

export const HIGH_SCHOOL_CN_EVENTS: GameEvent[] = [
{
    id: 'hs_cn_scout_visit',
    name: '球探到访',
    description: 'CUBA名校的球探来到你们学校，专程考察你的比赛表现。',
    category: 'daily',
    rarity: 'uncommon',
    isGood: true,
    stage: ['highSchool'],
    region: 'china',
    weight: 1,
    minAge: 16,
    maxAge: 18,
    minOvr: 30,
    minSeasonInStage: 2,
    maxTriggersPerCareer: 1,
    choices: [
      {
        text: '疯狂要球单打，在球探面前充分展现个人得分天赋',
        probability: 0.60,
        // 动态概率：依赖个人的终结与投射能力。高中基准线设为 50。
        dynamicProb: (p: Player) => {
          const score = (p.attributes?.finishing ?? 40) * 0.6 + (p.attributes?.shooting ?? 40) * 0.4;
          return clamp(0.60 + (score - 50) * 0.012, 0.15, 0.95);
        },
        effects: [
          { type: 'meta', target: 'fame', value: 15, feedback: '几个劲爆的进球让球探频频记录，你在全国高中联赛的圈子里名声大噪！' },
          { type: 'attr', target: 'finishing', value: 2, feedback: '你在终结上的磨砺见到了成效，能力更上一层楼。' },
        ],
        failureEffects: [
          { type: 'meta', target: 'discipline', value: -3, feedback: '你太想表现自己导致完全脱离战术体系，几次无脑强投打铁让球探对你的纪律性产生了严重怀疑。' }
        ],
      },
      {
        text: '保持平常心，严格跑位并积极串联队友',
        probability: 0.80, 
        // 动态概率：依赖组织能力与纪律性。高中基准线设为 50。
        dynamicProb: (p: Player) => {
          const score = (p.attributes?.playmaking ?? 40) * 0.5 + (p.discipline ?? 40) * 0.5;
          return clamp(0.80 + (score - 50) * 0.01, 0.30, 0.95);
        },
        effects: [
          { type: 'attr', target: 'teamwork', value: 2, feedback: '你在团队意识上的磨砺见到了成效，能力更上一层楼。' },
          { type: 'attr', target: 'playmaking', value: 2, feedback: '你在组织上的磨砺见到了成效，能力更上一层楼。' },
          { type: 'meta', target: 'discipline', value: 3, feedback: '你在过程中磨炼了纪律性，更加职业自律。' },
          { type: 'meta', target: 'fame', value: 5, feedback: '成熟的战术素养让球探频频点头，他把你列入了大学招募的重点观察名单。' },
        ],
        failureEffects: [
          { type: 'meta', target: 'fame', value: -2, feedback: '比赛有些波澜不惊，你过于按部就班的打法让球探觉得你缺乏星味，甚至对你毫无印象。' }
        ],
      },
    ],
  },
{
    id: 'hs_cn_provincial_camp',
    // 事件链：本事件结算后，同赛季追加后续事件，让一次性剧情变成两段式。
    nextEventId: 'hs_cn_combine_burst',
    name: '省队训练营选拔',
    description: '省体育局举办了青少年篮球训练营，全省最优秀的年轻球员都来了。',
    category: 'daily',
    rarity: 'uncommon',
    isGood: true,
    stage: ['highSchool'],
    region: 'china',
    weight: 1,
    minAge: 15,
    maxAge: 18,
    minOvr: 35,
    minSeasonInStage: 2,
    maxTriggersPerCareer: 1,
    choices: [
      {
        text: '高调出击，在分组对抗中主动大包大揽，展现攻防统治力',
        probability: 0.60,
        // 动态概率：高中基准线设为 50。
        dynamicProb: (p: Player) => {
          const score = (p.attributes?.shooting ?? 40) * 0.4 + (p.attributes?.defense ?? 40) * 0.4 + (p.attributes?.athleticism ?? 40) * 0.2;
          return clamp(0.60 + (score - 50) * 0.012, 0.15, 0.95);
        },
        effects: [
          { type: 'attr', target: 'shooting', value: 2, feedback: '你在投射上的磨砺见到了成效，能力更上一层楼。' },
          { type: 'attr', target: 'defense', value: 2, feedback: '你在防守上的磨砺见到了成效，能力更上一层楼。' },
          { type: 'meta', target: 'fame', value: 18, feedback: '你在对抗赛中大杀四方，省队教练对你大加赞赏，你的名字在全省高中圈子里传开了！' },
        ],
        failureEffects: [
          { type: 'meta', target: 'discipline', value: -3, feedback: '你急于表现反而失误频频，省队教练摇了摇头，认为你球风太独且缺乏战术纪律。' }
        ],
      },
      {
        text: '保持谦逊，场下多观察学习顶尖球员，场上坚决执行教练任务',
        probability: 0.80,
        // 动态概率：高中基准线设为 50。
        dynamicProb: (p: Player) => {
          const score = (p.attributes?.playmaking ?? 40) * 0.4 + (p.attributes?.playmaking ?? 40) * 0.3 + (p.discipline ?? 40) * 0.3;
          return clamp(0.80 + (score - 50) * 0.01, 0.40, 0.95);
        },
        effects: [
          { type: 'attr', target: 'teamwork', value: 2, feedback: '你在团队意识上的磨砺见到了成效，能力更上一层楼。' },
          { type: 'attr', target: 'playmaking', value: 2, feedback: '你在组织上的磨砺见到了成效，能力更上一层楼。' },
          { type: 'meta', target: 'discipline', value: 4, feedback: '你在过程中磨炼了纪律性，更加职业自律。' },
          { type: 'meta', target: 'morale', value: 3, feedback: '虽然没有劲爆的数据，但你扎实的基本功和虚心的态度让教练组印象深刻，你在战术理解上获益匪浅。' },
        ],
        failureEffects: [
          { type: 'meta', target: 'fame', value: -3, feedback: '你表现得实在太不起眼了，整个训练营结束后，省队教练甚至叫不出你的名字。' }
        ],
      },
    ],
  },
{
    id: 'hs_cn_growth_spurt',
    name: '身高猛涨',
    description: '一个暑假过去，你从一米八窜到了一米九三，不仅长高了，臂展也增加了不少。',
    category: 'opportunity',
    rarity: 'uncommon',
    isGood: true,
    stage: ['highSchool'],
    region: 'china',
    weight: 1,
    minAge: 14,
    maxAge: 17,
    minSeasonInStage: 2,
    choices: [
      {
        text: '顺应身体变化，增加内线进攻，开发背身与禁区终结技术',
        probability: 0.70,
        effects: [
          { type: 'attr', target: 'finishing', value: 3, feedback: '你很快适应了全新的重心，在内线翻江倒海，彻底化身为高中联赛的禁区巨兽！' },
          { type: 'attr', target: 'athleticism', value: 2, feedback: '你在运动能力上的磨砺见到了成效，能力更上一层楼。' },
        ],
        failureEffects: [
          // 失败惩罚：引入“生长痛”概念，仅扣微量体力
          { type: 'meta', target: 'stamina', value: -2, feedback: '猛长的个子让你遭遇了明显的“生长痛”，膝盖的酸痛让你本赛季的内线特训进展缓慢。' }
        ],
      },
      {
        text: '坚持外线打法，努力克服高重心的控运问题，打造错位优势',
        probability: 0.70,
        effects: [
          { type: 'attr', target: 'shooting', value: 2, feedback: '你成功克服了重心变高带来的不适。现在你拥有锋线的体型和后卫的技术，在场上随心所欲地“大打小”！' },
          { type: 'attr', target: 'ballControl', value: 2, feedback: '你在控球上的磨砺见到了成效，能力更上一层楼。' },
          { type: 'attr', target: 'playmaking', value: 2, feedback: '你在组织上的磨砺见到了成效，能力更上一层楼。' },
        ],
        failureEffects: [
          // 失败惩罚：引入“高个子后卫”的阵痛期
          { type: 'meta', target: 'stamina', value: -2, feedback: '突然变高的重心让你的外线动作变得脱节且笨拙，防守小个子时体能消耗剧增，你需要更多时间来重塑肌肉记忆。' }
        ],
      },
    ],
  },
{
    // {主题三要素：班主任 / 月考排名暴跌 vs 耐高集训报名 / 月考放榜周}
    id: 'hs_cn_month_exam',
    name: '月考与集训',
    description: '月考成绩放榜，你的排名掉了上百名。班主任把你堵在办公室门口，字字扎心："打球能当饭吃吗？"而下周一，校队的集训报名就要截止——两边都不肯让步。',
    category: 'discipline',
    rarity: 'common',
    isGood: false,
    stage: ['highSchool'],
    region: 'china',
    weight: 1,
    minAge: 15,
    maxAge: 18,
    maxTriggersPerCareer: 2,
    choices: [
      {
        text: '立下军令状：每天早起一小时补功课，训练一天不落',
        probability: 0.55,
        // 动态概率：两头兼顾极度依赖自律与心态。高中基准线设为 50。
        dynamicProb: (p: Player) => {
          const score = (p.discipline ?? 40) * 0.7 + (p.metaAttributes?.morale ?? 40) * 0.3;
          return clamp(0.55 + (score - 50) * 0.012, 0.15, 0.92);
        },
        effects: [
          { type: 'meta', target: 'discipline', value: 4, feedback: '你把每一分钟掰成两半用：早自习刷题，放学加练。月考排名稳住了，训练也一场没缺——班主任在班会上少见地表扬了你。' },
          { type: 'attr', target: 'ballControl', value: 2, feedback: '顶着疲惫加练，你对球的控制反而更扎实了。' },
        ],
        failureEffects: [
          { type: 'meta', target: 'health', value: -3, feedback: '两头烧的日子让你黑眼圈越来越重：上课犯困，训练腿软，成绩和状态都悬在半空。' },
          { type: 'meta', target: 'morale', value: -3, feedback: '班主任又一次把你留到晚自习之后，这次话说得更重了。' },
        ],
      },
      {
        text: '暂停训练两周，先把成绩捞回安全线',
        probability: 0.80,
        // 动态概率：闭关补课主要看自律与沉稳。高中基准线设为 50。
        dynamicProb: (p: Player) => {
          const score = (p.discipline ?? 40) * 0.6 + (p.metaAttributes?.purity ?? 40) * 0.4;
          return clamp(0.80 + (score - 50) * 0.01, 0.40, 0.95);
        },
        effects: [
          { type: 'attr', target: 'playmaking', value: 1, feedback: '复习时的专注力迁移到了球场视野上，你读比赛更清楚了。' },
          { type: 'meta', target: 'discipline', value: 3, feedback: '两个星期的闭关刷题让排名回升了近百名。班主任终于松口："成绩稳住，球场随你去。"' },
          { type: 'meta', target: 'morale', value: 3, feedback: '悬着的心落了地，回到球场那天，你格外珍惜每一次触球。' },
        ],
        failureEffects: [
          { type: 'attr', target: 'shooting', value: -1, feedback: '两周没碰球，手感肉眼可见地生了锈，恢复得比想象中慢。' },
          { type: 'meta', target: 'morale', value: -2, feedback: '成绩回升有限，你却错过了合练期，心里空落落的。' },
        ],
      },
    ],
  },
{
    // {主题三要素：市体校体测组 / 体测数据超预期引发围观争抢 / 年度体测日}
    id: 'hs_cn_combine_burst',
    name: '体测数据爆发',
    description: '市里组织年度青少年篮球体测。摸高、冲刺、折返跑——你的成绩一出来，测量员反复核对了三遍，体校的教练们呼啦一下全围了过来。',
    category: 'opportunity',
    rarity: 'uncommon',
    isGood: true,
    stage: ['highSchool'],
    region: 'china',
    weight: 1,
    minAge: 15,
    maxAge: 18,
    maxTriggersPerCareer: 1,
    choices: [
      {
        text: '主动申请加测，冲击全市同年龄纪录',
        probability: 0.55,
        // 动态概率：冲纪录极度依赖爆发力与身体状态。高中基准线设为 50。
        dynamicProb: (p: Player) => {
          const score = (p.attributes?.athleticism ?? 40) * 0.6 + (p.metaAttributes?.health ?? 40) * 0.4;
          return clamp(0.55 + (score - 50) * 0.012, 0.15, 0.92);
        },
        effects: [
          { type: 'meta', target: 'fame', value: 15, feedback: '助跑摸高破了全市同年龄纪录！体校教练当场表态要特招你，你的名字在全市体育圈一夜传开。' },
          { type: 'attr', target: 'athleticism', value: 2, feedback: '为这一跳偷偷练了三个月的爆发力，终于派上了用场。' },
          { type: 'marketValue', target: 'marketValue', value: 10, feedback: '体校和几家俱乐部青年梯队的球探，都开始打听你的情况。' },
        ],
        failureEffects: [
          { type: 'meta', target: 'health', value: -4, feedback: '冲纪录的最后一跳拉伤了大腿后侧。你瘸着走下体测台，围观的教练们摇着头散开。' },
          { type: 'meta', target: 'morale', value: -2, feedback: '差之毫厘。你盯着记分牌上的数字，久久没说话。' },
        ],
      },
      {
        text: '见好就收，把最好的状态留给联赛',
        probability: 0.85,
        // 动态概率：稳态发挥看自律与健康。高中基准线设为 50。
        dynamicProb: (p: Player) => {
          const score = (p.discipline ?? 40) * 0.5 + (p.metaAttributes?.health ?? 40) * 0.5;
          return clamp(0.85 + (score - 50) * 0.008, 0.50, 0.95);
        },
        effects: [
          { type: 'meta', target: 'fame', value: 6, feedback: '几项数据都排进了全市前列，教练们记住了你的名字——不多，但足够了。' },
          { type: 'attr', target: 'athleticism', value: 1, feedback: '体测前的专项训练让你的跑跳又上了一个台阶。' },
          { type: 'meta', target: 'morale', value: 3, feedback: '数据证明了平时的苦练没有白费，你带着一身轻快回了学校。' },
        ],
        failureEffects: [
          { type: 'meta', target: 'fame', value: -2, feedback: '刻意收着打反而没测出真实水平，围观的教练们很快失去了兴趣。' },
        ],
      },
    ],
  },
{
    // {主题三要素：暴雨夜 / 露天球场加练 vs 回宿舍休整 / 淘汰赛前夜}
    id: 'hs_cn_rainy_night_drill',
    name: '暴雨夜加练',
    description: '晚自习结束，暴雨砸在学校那块露天水泥球场上。明天就是淘汰赛，你的三分还是时灵时不灵。身后宿舍楼的灯一盏盏熄灭，球场上只剩你和雨声。',
    category: 'daily',
    rarity: 'common',
    isGood: true,
    stage: ['highSchool'],
    region: 'china',
    weight: 1,
    minAge: 15,
    maxAge: 18,
    maxTriggersPerCareer: 1,
    choices: [
      {
        text: '冒雨投满五百个三分再走',
        probability: 0.55,
        // 动态概率：雨夜加练见效看手感与自律。高中基准线设为 50。
        dynamicProb: (p: Player) => {
          const score = (p.attributes?.shooting ?? 40) * 0.6 + (p.discipline ?? 40) * 0.4;
          return clamp(0.55 + (score - 50) * 0.012, 0.15, 0.92);
        },
        effects: [
          { type: 'attr', target: 'shooting', value: 3, feedback: '雨夜的五百次出手像洗掉了所有犹豫。淘汰赛那天你的三分稳得可怕，看台上有人喊出了"雨神"。' },
          { type: 'meta', target: 'discipline', value: 4, feedback: '凌晨浑身湿透走出球场的那个瞬间，你觉得自己有点不一样了。' },
          { type: 'meta', target: 'fame', value: 3, feedback: '保安大叔把"雨夜少年投篮"的视频发进了本地群，学校里都在传这件事。' },
        ],
        failureEffects: [
          { type: 'meta', target: 'health', value: -4, feedback: '湿透的衣服捂了一夜，你在淘汰赛当天发着低烧上场，双腿比灌了铅还沉。' },
          { type: 'meta', target: 'morale', value: -2, feedback: '雨大得连篮筐都看不清。五百个球投完，手感没找到，倒是收获了一场重感冒。' },
        ],
      },
      {
        text: '回宿舍拉伸放松，研究对手的比赛录像',
        probability: 0.80,
        // 动态概率：录像研究看球商与自律。高中基准线设为 50。
        dynamicProb: (p: Player) => {
          const score = (p.attributes?.playmaking ?? 40) * 0.5 + (p.discipline ?? 40) * 0.5;
          return clamp(0.80 + (score - 50) * 0.01, 0.40, 0.95);
        },
        effects: [
          { type: 'attr', target: 'playmaking', value: 2, feedback: '对手每一次挡拆的习惯都被你记在了本子上，第二天你在场上像开了天眼。' },
          { type: 'meta', target: 'morale', value: 3, feedback: '睡了个好觉，第二天踏上球场时双腿轻得像装了弹簧。' },
        ],
        failureEffects: [
          { type: 'meta', target: 'morale', value: -2, feedback: '躺在床上翻来覆去，总觉得那块空着的球场在雨里盯着你。' },
        ],
      },
    ],
  },
{
    // {主题三要素：磨穿的旧球鞋 / 装备窘迫开不了口 / 联赛开打前一周}
    id: 'hs_cn_worn_shoes',
    name: '磨穿的球鞋',
    description: '联赛下周开打，你的球鞋大拇指位置顶出了洞，鞋底纹路也磨平了，急停时会打滑。家里最近手头紧，这话你在饭桌上开了三次头，都没能说出口。',
    category: 'daily',
    rarity: 'common',
    isGood: false,
    stage: ['highSchool'],
    region: 'china',
    weight: 1,
    minAge: 15,
    maxAge: 18,
    maxTriggersPerCareer: 1,
    choices: [
      {
        text: '垫上两副鞋垫继续穿，把钱省下来',
        probability: 0.60,
        // 动态概率：穿旧鞋不打滑要看控球重心与健康。高中基准线设为 50。
        dynamicProb: (p: Player) => {
          const score = (p.attributes?.ballControl ?? 40) * 0.6 + (p.metaAttributes?.health ?? 40) * 0.4;
          return clamp(0.60 + (score - 50) * 0.012, 0.20, 0.92);
        },
        effects: [
          { type: 'meta', target: 'discipline', value: 4, feedback: '教练在训练里盯着你那双开了口的鞋看了很久，什么也没说。第二天你的柜子里多了一双崭新的训练鞋——没留名字。' },
          { type: 'attr', target: 'ballControl', value: 2, feedback: '为了适应打滑的旧鞋，你把重心压得更低、步伐抠得更细，控球反而更稳了。' },
          { type: 'meta', target: 'morale', value: 3, feedback: '那份没说出口的懂事和那双新鞋，你都收进了心里。' },
        ],
        failureEffects: [
          { type: 'meta', target: 'health', value: -3, feedback: '一次急停，磨平的鞋底在地板上滑了出去，你的脚踝肿了两天。' },
          { type: 'meta', target: 'morale', value: -3, feedback: '你开始下意识地收着打，生怕下一个动作再滑一次。' },
        ],
      },
      {
        text: '硬着头皮找教练，说明家里的情况',
        probability: 0.80,
        // 动态概率：开口求助看自律与心态。高中基准线设为 50。
        dynamicProb: (p: Player) => {
          const score = (p.discipline ?? 40) * 0.5 + (p.metaAttributes?.morale ?? 40) * 0.5;
          return clamp(0.80 + (score - 50) * 0.01, 0.40, 0.95);
        },
        effects: [
          { type: 'wealth', target: 'wealth', value: 1, feedback: '你把省下的钱存了起来，这笔小钱在后来成了你的第一笔启动资金。' },
          { type: 'meta', target: 'morale', value: 3, feedback: '教练听完只说了一句"早干嘛去了"，转头就帮你申请了体育生的装备补助。新鞋上脚那天，全队起哄让你请喝汽水。' },
          { type: 'meta', target: 'discipline', value: 2, feedback: '开口比想象中难，但你学会了把自己的难处摆到桌面上。' },
        ],
        failureEffects: [
          { type: 'meta', target: 'morale', value: -1, feedback: '补助名额紧张，这学期排不上了。但替补席的学长默默把他八成新的球鞋塞进了你的柜子："先凑合，别崴了脚。"' },
        ],
      },
    ],
  },
{
    // {主题三要素：班主任 / 分科表去向抉择 vs 成绩单与剪报 / 高二分科交表周}
    id: 'hs_cn_head_teacher_talk',
    name: '班主任约谈',
    description: '高二分科意向表本周要交。班主任把你叫进办公室，桌上并排摆着两张纸：你的成绩单，和本地报纸角落里那张你上篮的照片。他敲了敲桌面："想清楚，哪一张才是你。"',
    category: 'daily',
    rarity: 'common',
    isGood: false,
    stage: ['highSchool'],
    region: 'china',
    weight: 1,
    minAge: 15,
    maxAge: 18,
    minSeasonInStage: 2,
    maxTriggersPerCareer: 1,
    choices: [
      {
        text: '把市联赛的数据单拍在他桌上，在特长栏郑重填上"篮球"',
        probability: 0.55,
        // 动态概率：为自己的去向较劲，靠自律与心态撑住双线。高中基准线设为 50。
        dynamicProb: (p: Player) => {
          const score = (p.discipline ?? 40) * 0.6 + (p.metaAttributes?.morale ?? 40) * 0.4;
          return clamp(0.55 + (score - 50) * 0.012, 0.15, 0.92);
        },
        effects: [
          { type: 'attr', target: 'defense', value: 1, feedback: '班主任那句"先学会吃苦"被你带进了防守端的每一次横移。' },
          { type: 'meta', target: 'discipline', value: 4, feedback: '班主任盯着数据单看了半分钟，最终在特长栏签了字："联赛可以打，每科都得过及格线。"走出办公室时，你头一回觉得自己被当成了大人。' },
          { type: 'meta', target: 'morale', value: 3, feedback: '去向落定的那个晚上，你睡了半年来最踏实的一觉。' },
        ],
        failureEffects: [
          { type: 'meta', target: 'health', value: -2, feedback: '军令状式的生活开始了：早自习、训练、晚自习连轴转，你把觉省出来用，黑眼圈一天比一天重。' },
          { type: 'meta', target: 'morale', value: -2, feedback: '班主任把报纸收进抽屉："这张表我当没看见，重填一张。"你在办公室门口站了很久。' },
        ],
      },
      {
        text: '听劝选课业最重的理科班，但约法三章保住每天的训练',
        probability: 0.80,
        // 动态概率：妥协换信任，靠沉稳与自律兑现约定。高中基准线设为 50。
        dynamicProb: (p: Player) => {
          const score = (p.discipline ?? 40) * 0.5 + (p.metaAttributes?.purity ?? 40) * 0.5;
          return clamp(0.80 + (score - 50) * 0.01, 0.40, 0.95);
        },
        effects: [
          { type: 'meta', target: 'discipline', value: 3, feedback: '约定写在纸上：成绩不掉出年级前两百，训练一天不断。你把这张纸贴在了书桌前。' },
          { type: 'attr', target: 'ballControl', value: 2, feedback: '时间被压缩之后，你把每次触球都当成最后一次——控球的细节反而抠得更狠了。' },
          { type: 'meta', target: 'morale', value: 2, feedback: '班主任在班会上没点名地说了句"有些同学懂得取舍"，你知道说的是你。' },
        ],
        failureEffects: [
          { type: 'attr', target: 'shooting', value: -1, feedback: '理科班的作业量超出了想象，两周下来，你的手感肉眼可见地凉了。' },
          { type: 'meta', target: 'morale', value: -1, feedback: '训练时间一缩再缩，你在球场边系鞋带的时候，会多坐一会儿。' },
        ],
      },
    ],
  },
{
    // {主题三要素：场边围观女生 / 表演欲 vs 训练专注 / 周三下午训练课}
    id: 'hs_cn_sideline_distraction',
    name: '栏杆边的目光',
    description: '周三下午的训练课，隔壁班的几个女生趴上了场边栏杆。你每次持球，那边就起一阵窃窃私语。教练的哨子比平时响了三回，最后一回是冲你吹的："眼睛看哪儿呢？"',
    category: 'daily',
    rarity: 'common',
    isGood: true,
    stage: ['highSchool'],
    region: 'china',
    weight: 1,
    minAge: 15,
    maxAge: 18,
    maxTriggersPerCareer: 2,
    choices: [
      {
        text: '越有人看越来劲，把训练课打成集锦',
        probability: 0.55,
        // 动态概率：表演型打法吃投射与运动天赋。高中基准线设为 50。
        dynamicProb: (p: Player) => {
          const score = (p.attributes?.shooting ?? 40) * 0.5 + (p.attributes?.athleticism ?? 40) * 0.5;
          return clamp(0.55 + (score - 50) * 0.012, 0.15, 0.92);
        },
        effects: [
          { type: 'meta', target: 'fame', value: 6, feedback: '栏杆边拍下的那段自抛自扣，当晚在年级群里传了一轮又一轮。' },
          { type: 'attr', target: 'finishing', value: 2, feedback: '为了那记扣篮，你偷偷加练了半个多月——落地站稳的那一刻，值了。' },
          { type: 'meta', target: 'morale', value: 3, feedback: '走在走廊里被人认出来的感觉你还没习惯，但不得不说，挺来劲。' },
        ],
        failureEffects: [
          { type: 'meta', target: 'discipline', value: -3, feedback: '教练把你拎出来罚了两趟折返："球场是打球的地方，不是打给别人看的。"全队看着你跑完。' },
          { type: 'meta', target: 'morale', value: -2, feedback: '那记扣篮摔了个踉跄没扣进，栏杆边的笑声比窃窃私语响多了。' },
        ],
      },
      {
        text: '当栏杆那边不存在，教练喊什么就练什么',
        probability: 0.80,
        // 动态概率：心无旁骛靠自律与球商。高中基准线设为 50。
        dynamicProb: (p: Player) => {
          const score = (p.discipline ?? 40) * 0.6 + (p.attributes?.playmaking ?? 40) * 0.4;
          return clamp(0.80 + (score - 50) * 0.01, 0.40, 0.95);
        },
        effects: [
          { type: 'meta', target: 'discipline', value: 3, feedback: '整堂课你没往栏杆看一眼。课末教练留了句话："这才叫训练。"' },
          { type: 'attr', target: 'playmaking', value: 1, feedback: '心思全在球上，几次传球的时机比平时快了半拍，正好。' },
          { type: 'meta', target: 'morale', value: 2, feedback: '收场时才发现栏杆边早没人了。你没觉得可惜。' },
        ],
        failureEffects: [
          { type: 'meta', target: 'morale', value: -2, feedback: '练到一半还是走了一次神，传球砸在队友后脑勺上，全队笑翻了。' },
        ],
      },
    ],
  },
{
    // {主题三要素：同位置首发学长 / 出场时间被砍后的首发之争 / 联赛中期轮换调整}
    id: 'hs_cn_position_battle',
    name: '轮换表上的名字',
    description: '联赛中期，轮换表贴在更衣室：你的出场时间被砍掉一半，教练把宝押在了同位置的学长身上。适应场地训练结束，他抱着球从你身边经过，拍了拍："学弟，再等等。"',
    category: 'daily',
    rarity: 'common',
    isGood: false,
    stage: ['highSchool'],
    region: 'china',
    weight: 1,
    minAge: 15,
    maxAge: 18,
    minSeasonInStage: 1,
    maxTriggersPerCareer: 2,
    choices: [
      {
        text: '加练到保安来锁门，用训练表现把时间抢回来',
        probability: 0.55,
        // 动态概率：抢时间靠硬实力加苦功。高中基准线设为 50。
        dynamicProb: (p: Player) => {
          const score = (p.attributes?.finishing ?? 40) * 0.5 + (p.discipline ?? 40) * 0.5;
          return clamp(0.55 + (score - 50) * 0.012, 0.15, 0.92);
        },
        effects: [
          { type: 'attr', target: 'finishing', value: 2, feedback: '凌晨的球馆里，你把那套一直被教练按住不让用的欧洲步，磨到了敢在对抗里掏出来的地步。' },
          { type: 'meta', target: 'discipline', value: 3, feedback: '三周，二十一个加练的夜晚，一次没缺席。' },
          { type: 'meta', target: 'fame', value: 5, feedback: '第四周的轮换表上，你的名字往前挪了两位，队友开始叫你"夜猫子"。' },
        ],
        failureEffects: [
          { type: 'meta', target: 'health', value: -3, feedback: '抢时间的代价是拉伤的大腿——你把自己练进了医务室，也练出了轮换表。' },
          { type: 'meta', target: 'morale', value: -2, feedback: '学长赛后路过你身边，摇了摇头："急什么。"' },
        ],
      },
      {
        text: '不争，找教练要来学长的比赛录像，一帧一帧偷师',
        probability: 0.80,
        // 动态概率：偷师看球商与耐心。高中基准线设为 50。
        dynamicProb: (p: Player) => {
          const score = (p.attributes?.playmaking ?? 40) * 0.5 + (p.discipline ?? 40) * 0.5;
          return clamp(0.80 + (score - 50) * 0.01, 0.40, 0.95);
        },
        effects: [
          { type: 'attr', target: 'playmaking', value: 2, feedback: '学长每个回合的挡拆阅读，你记满了半个笔记本。两周后的训练赛，你传出了三记他自己都拍大腿的球。' },
          { type: 'attr', target: 'teamwork', value: 1, feedback: '研究别人怎么打球，你头一次发现传球比得分更上瘾。' },
          { type: 'meta', target: 'morale', value: 2, feedback: '教练察觉到了什么，训练后留了你十分钟："看得懂比赛的人，时间迟早是他的。"' },
        ],
        failureEffects: [
          { type: 'meta', target: 'morale', value: -1, feedback: '录像看到半夜，越看越清楚差距有多大，也越看越睡不着。' },
        ],
      },
    ],
  },
{
    // {主题三要素：外校王牌核心 / 被挑衅后的回应方式 / 联赛间歇的校际友谊赛}
    id: 'hs_cn_friendly_taunt',
    name: '"就这？"',
    description: '联赛间歇的校际友谊赛，对方王牌连着两个回合在你头上得分，退防时凑到你耳边丢了句"就这？"。你们的替补席全站了起来，教练的眼神把所有人按回了座位。',
    category: 'match',
    rarity: 'uncommon',
    isGood: true,
    stage: ['highSchool'],
    region: 'china',
    weight: 1,
    minAge: 15,
    maxAge: 18,
    maxTriggersPerCareer: 2,
    choices: [
      {
        text: '下一回合主动要球，正面单挑回应',
        probability: 0.55,
        // 动态概率：单挑回应吃终结硬度与运动能力。高中基准线设为 50。
        dynamicProb: (p: Player) => {
          const score = (p.attributes?.finishing ?? 40) * 0.5 + (p.attributes?.athleticism ?? 40) * 0.5;
          return clamp(0.55 + (score - 50) * 0.012, 0.15, 0.92);
        },
        effects: [
          { type: 'attr', target: 'finishing', value: 2, feedback: '那记干拔后仰应声入网，落地时你冲他做了个"安静"的手势——这一球，你练了一整个夏天。' },
          { type: 'meta', target: 'fame', value: 8, feedback: '场边手机拍下的对峙画面，当晚在本地篮球群里刷了屏。' },
          { type: 'meta', target: 'morale', value: 4, feedback: '替补席的毛巾雨砸下来的时候，你觉得整个球馆都是你们的。' },
        ],
        failureEffects: [
          { type: 'meta', target: 'fame', value: -3, feedback: '球被他一巴掌扇到三分线外，转头快攻暴扣，全场哄笑。"就这？"从挑衅变成了他的口头禅。' },
          { type: 'meta', target: 'morale', value: -2, feedback: '剩下的比赛你打得束手束脚，那个没做成的手势成了你最难堪的回忆。' },
        ],
      },
      {
        text: '不接招，用防守和串联回应',
        probability: 0.80,
        // 动态概率：锁死挑衅者靠防守硬度与执行力。高中基准线设为 50。
        dynamicProb: (p: Player) => {
          const score = (p.attributes?.defense ?? 40) * 0.6 + (p.discipline ?? 40) * 0.4;
          return clamp(0.80 + (score - 50) * 0.01, 0.40, 0.95);
        },
        effects: [
          { type: 'attr', target: 'defense', value: 2, feedback: '你贴着他绕过了三个掩护，逼得他下半场4投0中。垃圾话再没响过。' },
          { type: 'meta', target: 'discipline', value: 3, feedback: '整场比赛你没回一句嘴，教练在场边看了你很多次。' },
          { type: 'meta', target: 'fame', value: 4, feedback: '赛后对方主教练特意问你们的教练："那个防我王牌的孩子，什么来头？"' },
        ],
        failureEffects: [
          { type: 'meta', target: 'morale', value: -2, feedback: '他终究还是在你头上投进了扳平球，离场时又补了句"就这"。你攥着拳头没吭声。' },
        ],
      },
    ],
  },
{
    // {主题三要素：外市名校助教 / 转学特招的诱惑与坦白 / 市级联赛打出名堂之后}
    id: 'hs_cn_recruit_rumor',
    name: '特招传闻',
    description: '市级联赛结束的当晚，一个陌生号码发来好友申请。对方自称外市一所篮球名校的助教：学籍、住宿、专业训练条件全谈好了，"就等你点头"。而这一切，你现在的教练还蒙在鼓里。',
    category: 'opportunity',
    rarity: 'uncommon',
    isGood: true,
    stage: ['highSchool'],
    region: 'china',
    weight: 1,
    minAge: 15,
    maxAge: 18,
    minOvr: 40,
    minSeasonInStage: 2,
    maxTriggersPerCareer: 1,
    choices: [
      {
        text: '瞒着所有人，跟父母去实地看一眼那所学校',
        probability: 0.55,
        // 动态概率：名校接不接你，看名气与身体天赋。高中基准线设为 50。
        dynamicProb: (p: Player) => {
          const score = (p.metaAttributes?.fame ?? 40) * 0.6 + (p.attributes?.athleticism ?? 40) * 0.4;
          return clamp(0.55 + (score - 50) * 0.012, 0.15, 0.92);
        },
        effects: [
          { type: 'attr', target: 'athleticism', value: 2, feedback: '专业体能教练接手后的第一个月，你的跑跳数据全线刷新——原来训练和训练是不一样的。' },
          { type: 'meta', target: 'fame', value: 8, feedback: '转学手续办得低调，但纸包不住火，第一堂训练课上你的名字就被全队记住了。' },
          { type: 'marketValue', target: 'marketValue', value: 15, feedback: '更高水平的日常对抗，让几个来考察的球探把你的名字记进了小本子。' },
        ],
        failureEffects: [
          { type: 'meta', target: 'morale', value: -3, feedback: '旧学校的教练终究还是听到了风声。最后一学期的更衣室里，你们没再说过一句话。' },
          { type: 'meta', target: 'fame', value: -3, feedback: '圈子比你想的小得多，"被挖走又没站稳"的说法，先一步传回了老家。' },
        ],
      },
      {
        text: '把聊天记录原样拿给现在的教练看',
        probability: 0.85,
        // 动态概率：坦白换信任，靠人品与沉稳。高中基准线设为 50。
        dynamicProb: (p: Player) => {
          const score = (p.discipline ?? 40) * 0.6 + (p.metaAttributes?.purity ?? 40) * 0.4;
          return clamp(0.85 + (score - 50) * 0.01, 0.40, 0.95);
        },
        effects: [
          { type: 'meta', target: 'discipline', value: 3, feedback: '教练把手机递还给你，只说了一句："人留在这儿，路我送你上去。"' },
          { type: 'meta', target: 'morale', value: 3, feedback: '那句承诺的分量，你后来用了一整个赛季来称量——值。' },
          { type: 'marketValue', target: 'marketValue', value: 10, feedback: '一周后，教练把你这季的集锦剪好，寄给了三位大学教练。' },
        ],
        failureEffects: [
          { type: 'meta', target: 'morale', value: -2, feedback: '教练沉默了很久才开口："谢谢你告诉我。不过拒绝人，也是要学的。"' },
        ],
      },
    ],
  },
{
    // {主题三要素：家长与说风凉话的家长 / 打球出路的质疑与摊牌 / 期中家长会当晚}
    id: 'hs_cn_parents_meeting',
    name: '饭桌上的表格',
    description: '期中家长会散场，有家长半真半假地劝你妈："孩子天天泡球场，高考可怎么办？"当晚的饭桌上，爸把一张历年录取率表格拍在你面前："高二下学期，自己选一次。"',
    category: 'discipline',
    rarity: 'common',
    isGood: false,
    stage: ['highSchool'],
    region: 'china',
    weight: 1,
    minAge: 15,
    maxAge: 18,
    maxTriggersPerCareer: 2,
    choices: [
      {
        text: '摊牌：把耐高、特招、CUBA的路一条条讲给父母听',
        probability: 0.55,
        // 动态概率：说服父母靠底气与状态。高中基准线设为 50。
        dynamicProb: (p: Player) => {
          const score = (p.discipline ?? 40) * 0.5 + (p.metaAttributes?.morale ?? 40) * 0.5;
          return clamp(0.55 + (score - 50) * 0.012, 0.15, 0.92);
        },
        effects: [
          { type: 'attr', target: 'shooting', value: 1, feedback: '家里的支持让你能安心加练投篮，手感稳定了一些。' },
          { type: 'meta', target: 'discipline', value: 4, feedback: '那晚之后，你的训练计划表上多出你自己加的一栏："成绩自证"。说出去的话，得自己兜底。' },
          { type: 'meta', target: 'morale', value: 4, feedback: '爸最终收起了表格："路是你自己的。摔了跟头，别怪家里没提醒。"这是他表达信任的方式。' },
        ],
        failureEffects: [
          { type: 'meta', target: 'morale', value: -2, feedback: '饭桌不欢而散，房门关得很重。后半夜客厅里爸妈压着嗓子的争执断断续续，你睁着眼到天亮。' },
          { type: 'meta', target: 'health', value: -2, feedback: '连着几晚没睡踏实，训练的时候腿都是飘的。' },
        ],
      },
      {
        text: '不争辩，下次月考用一张进步六十名的成绩单说话',
        probability: 0.80,
        // 动态概率：用成绩自证靠沉稳与自律。高中基准线设为 50。
        dynamicProb: (p: Player) => {
          const score = (p.discipline ?? 40) * 0.6 + (p.metaAttributes?.purity ?? 40) * 0.4;
          return clamp(0.80 + (score - 50) * 0.01, 0.40, 0.95);
        },
        effects: [
          { type: 'attr', target: 'finishing', value: 1, feedback: '你开始每天多练半小时篮下终结。' },
          { type: 'meta', target: 'discipline', value: 3, feedback: '既然说不服，那就做给他们看。一个月，两本写满的错题本。' },
          { type: 'meta', target: 'morale', value: 3, feedback: '成绩单递过去，妈没说话，把它和你的比赛剪报钉在了同一块软木板上。' },
        ],
        failureEffects: [
          { type: 'attr', target: 'shooting', value: -1, feedback: '补课吃掉了训练时间，两周没碰球，出手明显生了。' },
          { type: 'meta', target: 'morale', value: -1, feedback: '分数涨得没到承诺的数，饭桌上谁也没提这事，空气有点闷。' },
        ],
      },
    ],
  },
{
    // {主题三要素：县城老球馆看门的老教练 / 基本功推倒重抠 vs 不以为然 / 寒假回县城}
    id: 'hs_cn_county_coach',
    name: '老球馆的扫帚',
    description: '寒假回县城外婆家，你每天去老球馆打野球。看门的老头在场边看了三天，第四天拎着扫帚走过来，用扫帚杆点了点你的脚："出手前，这只脚先落稳。三十年前，这句话我讲给一个后来进了省队的人听过。"',
    category: 'career',
    rarity: 'uncommon',
    isGood: true,
    stage: ['highSchool'],
    region: 'china',
    weight: 1,
    minAge: 15,
    maxAge: 18,
    maxTriggersPerCareer: 1,
    choices: [
      {
        text: '整个寒假泡在球馆，跟着老头从脚步开始重抠',
        probability: 0.55,
        // 动态概率：推倒重练吃控球底子与吃苦劲头。高中基准线设为 50。
        dynamicProb: (p: Player) => {
          const score = (p.attributes?.ballControl ?? 40) * 0.5 + (p.discipline ?? 40) * 0.5;
          return clamp(0.55 + (score - 50) * 0.012, 0.15, 0.92);
        },
        effects: [
          { type: 'attr', target: 'ballControl', value: 3, feedback: '整个寒假他没教你一个新动作，只把你原本会的每一个拆开重装了一遍。开学后的第一次训练赛，队友说你像换了双脚。' },
          { type: 'attr', target: 'shooting', value: 2, feedback: '脚落稳了，出手跟着稳了。三分线外，你头一回有了"闭着眼都知道球往哪去"的感觉。' },
          { type: 'meta', target: 'discipline', value: 3, feedback: '零下几度的球馆没有暖气，老头六点开门，你六点十分到。整个寒假，天天如此。' },
        ],
        failureEffects: [
          { type: 'meta', target: 'health', value: -3, feedback: '冻疮和腱鞘的旧伤一起找上门，开学后缓了两个星期才敢发力。' },
          { type: 'meta', target: 'morale', value: -2, feedback: '第三周老头开始赶人："基础太糙，回去把小学的东西补完再来。"你攥着拳头走出球馆，风很冷。' },
        ],
      },
      {
        text: '每天去两小时，其余时间自己安排',
        probability: 0.80,
        // 动态概率：小灶慢慢吃，靠耐心与状态。高中基准线设为 50。
        dynamicProb: (p: Player) => {
          const score = (p.discipline ?? 40) * 0.5 + (p.metaAttributes?.morale ?? 40) * 0.5;
          return clamp(0.80 + (score - 50) * 0.01, 0.40, 0.95);
        },
        effects: [
          { type: 'attr', target: 'ballControl', value: 2, feedback: '两小时，他只讲了一件事：你跨步那一下，重心高了半寸。改了半个月，就为这半寸。' },
          { type: 'meta', target: 'discipline', value: 2, feedback: '每天两小时风雨无阻，外婆说你是"长在球馆里了"。' },
          { type: 'meta', target: 'morale', value: 3, feedback: '假期结束那天，老头把扫帚往墙角一靠，破天荒送你到了门口。' },
        ],
        failureEffects: [
          { type: 'meta', target: 'morale', value: -2, feedback: '第五天起老头就不怎么搭理你了："心不在这儿，别浪费球馆的电。"剩下几天，你混在野球局里消磨时间。' },
        ],
      },
    ],
  },
  {
    // {主题三要素：市级联赛卫冕冠军 / 以下克上生死战 / 淘汰赛抽签后}
    // 中国校园线常规赛口味事件：不查 comp 状态（市级联赛属耐高基层赛层级叙事，任何赛季皆可成立），
    // gamePhase 'chbl' 使其进入国内校园线抽选相位（与 chbl_finals / chbl_all_star 同相位，不占其 isGuaranteed 位）。
    id: 'hs_cn_city_dark_horse',
    name: '黑马之战',
    description: '市级联赛淘汰赛的签表贴了出来——你们抽中的是去年的卫冕冠军。他们队里人人能跑善跳，赛前更衣室里安静得能听见心跳，没人觉得你们能赢。',
    category: 'match',
    rarity: 'uncommon',
    isGood: true,
    stage: ['highSchool'],
    region: 'china',
    gamePhase: 'chbl',
    weight: 1,
    minAge: 15,
    maxAge: 18,
    minOvr: 40,
    maxTriggersPerCareer: 1,
    choices: [
      {
        text: '开场就提速对攻，用气势掀翻他们',
        probability: 0.55,
        dynamicProb: (p: Player) => {
          const score = (p.attributes?.athleticism ?? 40) * 0.5 + (p.attributes?.finishing ?? 40) * 0.5;
          return Math.min(0.92, Math.max(0.15, 0.55 + (score - 50) * 0.012));
        },
        effects: [
          { type: 'meta', target: 'fame', value: 12, feedback: '你带着全队跑疯了三节，卫冕冠军被拖得气喘吁吁。终场哨响，全场都在喊"黑马"——市级篮球圈一夜之间都记住了你的名字。' },
          { type: 'attr', target: 'athleticism', value: 2, feedback: '这种级别的对攻节奏，把你的心肺和双腿都逼到了新高度。' },
          { type: 'attr', target: 'finishing', value: 2, feedback: '在人高马大的防守里辗转腾挪，你的终结手段又狠了几分。' },
          { type: 'meta', target: 'morale', value: 4, feedback: '掀翻卫冕冠军的滋味，让你整晚咧着嘴合不拢。' },
        ],
        failureEffects: [
          { type: 'meta', target: 'morale', value: -4, feedback: '对攻正中对手下怀，分差被越拉越大。终场时记分牌上的数字刺得你眼睛疼。' },
          { type: 'meta', target: 'fame', value: -2, feedback: '赛后的本地论坛里，你们被描述成了"不自量力的挑战者"。' },
        ],
      },
      {
        text: '扎紧防守磨阵地，等他们先乱',
        probability: 0.78,
        dynamicProb: (p: Player) => {
          const score = (p.attributes?.defense ?? 40) * 0.6 + (p.discipline ?? 40) * 0.4;
          return Math.min(0.95, Math.max(0.40, 0.78 + (score - 50) * 0.01));
        },
        effects: [
          { type: 'attr', target: 'defense', value: 2, feedback: '你们把比赛拖进泥潭，卫冕冠军的耐心被一点点磨光。落后了三节的你们在最后一节反超，全场沸腾。' },
          { type: 'meta', target: 'discipline', value: 3, feedback: '执行了一整场的防守纪律，你们的联防成了全市教练口中"最难啃的阵地"。' },
          { type: 'meta', target: 'fame', value: 6, feedback: '以下克上，"铁血黑马"的名号跟着球队进了本地体育新闻。' },
          { type: 'meta', target: 'morale', value: 3, feedback: '更衣室里大家吼成一片，你嗓子都喊哑了。' },
        ],
        failureEffects: [
          { type: 'meta', target: 'morale', value: -2, feedback: '防到了最后一秒，还是差一口气。你们拼到弹尽粮绝，虽败犹荣。' },
        ],
      },
    ],
  },
  {
    // {主题三要素：高三老大哥队长 / 队长袖标传承 / 赛季收官夜}
    id: 'hs_cn_captain_farewell',
    name: '老大哥的最后一战',
    description: '赛季落幕的夜晚，高三的老大哥队长独自留在球馆，加罚了最后一个球。他朝你招招手，把那枚磨得发旧的队长袖标放进你手心："明年，这支队就交给你了。"',
    category: 'career',
    rarity: 'uncommon',
    isGood: true,
    stage: ['highSchool'],
    region: 'china',
    gamePhase: 'chbl',
    weight: 1,
    minAge: 15,
    maxAge: 17,
    maxTriggersPerCareer: 1,
    choices: [
      {
        text: '当着全队的面接过袖标，承诺明年带队打回来',
        probability: 0.65,
        dynamicProb: (p: Player) => {
          const score = (p.attributes?.playmaking ?? 40) * 0.5 + (p.metaAttributes?.morale ?? 40) * 0.5;
          return Math.min(0.92, Math.max(0.20, 0.65 + (score - 50) * 0.012));
        },
        effects: [
          { type: 'meta', target: 'morale', value: 5, feedback: '袖标戴上那一刻，全队的目光聚了过来。老大哥用力揉了揉你的头发："没看错人。"' },
          { type: 'attr', target: 'playmaking', value: 2, feedback: '整个休赛期你学着像他那样喊战术、理顺每个人的跑位——你开始像半个教练一样思考。' },
          { type: 'meta', target: 'fame', value: 5, feedback: '"新队长"的消息在学校传开，学弟们看你的眼神都不一样了。' },
        ],
        failureEffects: [
          { type: 'meta', target: 'morale', value: -4, feedback: '承诺说出口的那晚你就没睡着——老大哥三年才攒下的这支队，真的能扛在你一个人的肩上吗？' },
        ],
      },
      {
        text: '把袖标还回去：你想凭实力让全队心服，而不是靠交接',
        probability: 0.80,
        dynamicProb: (p: Player) => {
          const score = (p.attributes?.finishing ?? 40) * 0.5 + (p.discipline ?? 40) * 0.5;
          return Math.min(0.95, Math.max(0.40, 0.80 + (score - 50) * 0.01));
        },
        effects: [
          { type: 'meta', target: 'discipline', value: 4, feedback: '老大哥愣了几秒，随即笑了："有种。"整个休赛期你泡在球馆，用一倍的汗水换一倍的分量。' },
          { type: 'attr', target: 'finishing', value: 2, feedback: '没人监督的夏天，你把每一种终结手段都磨了五百遍。' },
          { type: 'meta', target: 'morale', value: 3, feedback: '把话说开之后，心里那股劲反而更纯粹了。' },
        ],
        failureEffects: [
          { type: 'meta', target: 'morale', value: -2, feedback: '更衣室里有人觉得你不领情，气氛微妙了几天。你把这份别扭咽下去，化成了训练里的沉默。' },
        ],
      },
    ],
  },
];
