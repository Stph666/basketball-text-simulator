// 本文件由 config/events/nba.ts 三次拆分（EF-SPLIT3）新建，仅含 NBA 日常 / 纪律类事件数据，不含逻辑。
// 拆分原因：nba.ts 原有 10 个事件清一色 category:'career'，daily/discipline/opportunity 三类为 0，
// 继续向 nba.ts 追加会撞穿 800 行 / 20 事件阈值，且 career 占比进一步失衡。
// 归属规则（与 EVENT_FACTORY.md §3 一致）：
//   nbaDaily.ts   —— daily（赛季中的日常琐碎）+ discipline（场外是非与队内纪律）
//   nba.ts        —— career（职业节点）+ opportunity（机会 / 商业 / 谈判）
//   nbaPlayoff.ts —— match（比赛 / 季后赛 / 总决赛）
import type { GameEvent, Player } from '../../types';
import { clamp } from '../../utils/random';

export const NBA_DAILY_EVENTS: GameEvent[] = [
// {触发者: 队医与赛程表 | 冲突: 全勤硬扛 vs 战略性轮休 | 时机: 六天四战的客场周}
{
  id: 'nba_road_trip_grind',
  name: '六天四战',
  description: '赛程表摊在酒店床头：六天四战，横跨两个时区，最后一场还是背靠背的第二晚。队医把体能报告推到你面前，建议第三场轮休——说这话时他没看你的眼睛。',
  category: 'daily',
  rarity: 'common',
  isGood: true,
  stage: ['nba'],
  gamePhase: 'regular_season',
  minAge: 27,
  minOvr: 72,
  // minSeasonInStage 一字段两职：既是"入行第 N 年才可触发"的硬门槛，
  // 也是 weightedPick 的加权目标年（偏离该年抽取概率指数衰减 exp(-|diff|*0.5)）。
  // 本事件是老将体能管理主题，若留空会被默认瞄准入行第 1 年，
  // 与 minAge:27 双重压制导致几乎抽不到（EF12 时仅触发 12 次）。
  //
  // 2026-09-02 二次订正：原设 5，但按 §1.3 经验公式 minSeasonInStage ≈ minAge − 21
  // 应为 6。设 5 时，入行第 5 季的年龄约 26.x，**多数球员尚未满 27**，硬门槛把峰值年
  // 那一季直接排除掉了——门槛年与峰值年错开一年，合格窗口被削掉一半。
  // EF13 给 daily 槽补事件后它从 206 掉到 51 次（0.17/生涯，破 0.3 下限），根因在此。
  // 改为 6（同时与 blowout_bench 的 8、season_end_rest 的 7、social_media_like 的 4 错开）。
  minSeasonInStage: 6,
  choices: [
    {
      text: '一场不休，四场全打',
      dynamicProb: (p: Player) => {
        const health = p.metaAttributes?.health ?? 80;
        return clamp(0.55 + (health - 78) * 0.012, 0.25, 0.90);
      },
      effects: [
        { type: 'meta', target: 'fame', value: 14, feedback: '四场全勤。第三场最后三分钟那记突破你是拖着腿完成的，解说员把"铁人"这个词送给了你，集锦在赛后挂了整整一天。' },
        { type: 'attr', target: 'athleticism', value: 2, feedback: '连轴转把你的耐力阈值硬生生逼高了一档，第四节不再掉速。' },
        { type: 'meta', target: 'morale', value: 6, feedback: '更衣室里没人多说什么，但队友开始默认你就是那个不会缺席的人。' },
      ],
      failureEffects: [
        { type: 'meta', target: 'health', value: -8, feedback: '第四场第二节你主动要求下场，小腿的紧绷已经不是拉伸能解决的。队医那句"我早就说过"，你没接。' },
        { type: 'meta', target: 'stamina', value: -5, feedback: '透支的账在接下来两周里分期还了回来，每一场都在提醒你。' },
        { type: 'meta', target: 'fame', value: 4, feedback: '带伤硬扛的姿态还是传了出去，球迷买账——只是代价记在你自己身上。' },
      ],
    },
    {
      text: '听队医的，第三场轮休',
      dynamicProb: (p: Player) => {
        const discipline = p.discipline ?? 60;
        return clamp(0.80 + (discipline - 78) * 0.008, 0.45, 0.95);
      },
      effects: [
        { type: 'meta', target: 'health', value: 7, feedback: '你穿着便装坐在替补席末端看完了那场。两天后回到训练馆，腿是轻的。' },
        { type: 'meta', target: 'discipline', value: 4, feedback: '把身体的账记清楚，比多赢一场常规赛更长远——这句话你以前只当耳旁风，现在是真信了。' },
        { type: 'meta', target: 'morale', value: 3, feedback: '第四场你拿下全场最高分，从此没人再提轮休那件事。' },
      ],
      failureEffects: [
        { type: 'meta', target: 'fame', value: -5, feedback: '轮休那晚转播镜头扫过替补席，社交媒体上"软"这个字眼刷了一整屏。' },
        { type: 'meta', target: 'morale', value: -3, feedback: '你解释了两遍，但没人真的在听理由。' },
      ],
    },
  ],
},
// {触发者: 客场大屏的致敬视频 | 冲突: 被全场起立致敬 vs 夏天刚申请过交易的错位 | 时机: 首次以客队身份回到老主场}
{
  id: 'nba_away_tribute_video',
  name: '大屏上的两分钟',
  description: '第一次以客队身份回到这座球馆。第一节暂停，大屏亮起两分钟的致敬视频，全场起立鼓掌。镜头切到你脸上时，你想起去年夏天那份还挂在网上、没删干净的交易申请。',
  category: 'daily',
  rarity: 'uncommon',
  isGood: true,
  stage: ['nba'],
  gamePhase: 'regular_season',
  minOvr: 78,
  minSeasonInStage: 3,
  maxTriggersPerCareer: 1,
  choices: [
    {
      text: '起身深鞠躬，赛后公开致谢这座城市',
      dynamicProb: (p: Player) => {
        const morale = p.metaAttributes?.morale ?? 70;
        return clamp(0.62 + (morale - 78) * 0.010, 0.30, 0.92);
      },
      effects: [
        { type: 'marketValue', target: 'marketValue', value: 20, feedback: '客场球迷的致敬视频，让你的商业价值又涨了一截。' },
        { type: 'meta', target: 'fame', value: 18, feedback: '你鞠躬那一下被做成了动图。赛后发布会你说"这座城市教会我怎么当职业球员"，第二天这句话上了当地报纸的头版。' },
        { type: 'meta', target: 'morale', value: 7, feedback: '原来有些账，时间真的能抹平。走回大巴时你脚步比来时轻。' },
        { type: 'meta', target: 'marketability', value: 6, feedback: '重情重义的形象被品牌方看在眼里，几个代言的接洽在那周之后多了起来。' },
      ],
      failureEffects: [
        { type: 'meta', target: 'fame', value: -4, feedback: '有人翻出你夏天的交易申请，评论区吵成两派。致敬视频的温情只剩下半集。' },
        { type: 'meta', target: 'morale', value: -3, feedback: '你想解释，但越解释越像在辩解。' },
      ],
    },
    {
      text: '挥手致意，把注意力放回比赛',
      dynamicProb: (p: Player) => {
        const shooting = p.attributes?.shooting ?? 75;
        return clamp(0.72 + (shooting - 78) * 0.010, 0.40, 0.94);
      },
      effects: [
        { type: 'attr', target: 'shooting', value: 2, feedback: '那晚你手感滚烫，每一次出手都像在替你回答所有问题。' },
        { type: 'meta', target: 'fame', value: 8, feedback: '你用一场高分赢下比赛，媒体标题是"他用球说话"。' },
        { type: 'meta', target: 'morale', value: 4, feedback: '赢球回更衣室的路上，你把那两分钟视频从脑子里清空了。' },
      ],
      failureEffects: [
        { type: 'meta', target: 'fame', value: -3, feedback: '你的挥手被截成三秒动图，配文是"冷漠"。比赛输了，这帧图就更重要了。' },
        { type: 'meta', target: 'morale', value: -2, feedback: '赛后你刷了半小时手机，然后关掉了。' },
      ],
    },
  ],
},
// {触发者: 一条被截图转发的点赞 | 冲突: 顺水推舟施压 vs 秒删澄清 | 时机: 交易流言满天飞的赛季中段}
{
  id: 'nba_social_media_like',
  name: '三秒钟的手滑',
  description: '你手滑点赞了一条球迷推文——"如果他能来我们队，这套阵容就是争冠级别"。三分钟后你反应过来，截图已经传遍所有篮球论坛，而你的球队正处在四连败里。',
  category: 'daily',
  rarity: 'common',
  isGood: false,
  stage: ['nba'],
  gamePhase: 'regular_season',
  minOvr: 74,
  // 同上：需有一定资历才谈得上"交易流言"，目标年对齐入行第 4 年，
  // 留空会被默认瞄准第 1 年而与新秀身份冲突（新秀无交易流言语境）。
  minSeasonInStage: 4,
  choices: [
    {
      text: '不删，让它挂着——有些话正需要被听见',
      dynamicProb: (p: Player) => {
        const fame = p.metaAttributes?.fame ?? 60;
        return clamp(0.52 + (fame - 78) * 0.010, 0.22, 0.88);
      },
      effects: [
        { type: 'meta', target: 'fame', value: 12, feedback: '你没删。接下来一周，关于你去向的讨论从论坛烧到了全国直播的演播室，你的名字第一次出现在交易榜单第一行。' },
        { type: 'marketValue', target: 'marketValue', value: 22, feedback: '有意向的球队开始私下询价，你的市场热度跟着水涨船高。' },
        { type: 'meta', target: 'morale', value: 4, feedback: '把话摆到台面上，反而比闷着舒服。' },
      ],
      failureEffects: [
        { type: 'meta', target: 'morale', value: -6, feedback: '更衣室冷了三天。队长在训练后单独找你："我们在这儿连败，你在那儿点赞。"' },
        { type: 'meta', target: 'discipline', value: -3, feedback: '教练组没公开说什么，但下一场你的首发位置被换掉了。' },
        { type: 'meta', target: 'fame', value: -5, feedback: '"更衣室毒瘤"这个词第一次和你的名字绑在一起出现在标题里。' },
      ],
    },
    {
      text: '秒删，并让团队发一份澄清声明',
      dynamicProb: (p: Player) => {
        const discipline = p.discipline ?? 60;
        return clamp(0.82 + (discipline - 78) * 0.008, 0.50, 0.96);
      },
      effects: [
        { type: 'marketValue', target: 'marketValue', value: 10, feedback: '低调处理的姿态让品牌方觉得你"安全可控"，报价更稳。' },
        { type: 'meta', target: 'discipline', value: 5, feedback: '声明发出四十分钟后，教练在训练馆拍了拍你后背，什么都没说。这比说什么都管用。' },
        { type: 'meta', target: 'morale', value: 3, feedback: '更衣室的气氛回来了，队友开始拿这事跟你开玩笑——能被拿来开玩笑，就是过去了。' },
      ],
      failureEffects: [
        { type: 'meta', target: 'fame', value: -2, feedback: '删得越快，截图传播得越广。有人做了对比图，配文"心虚"。' },
      ],
    },
  ],
},
// {触发者: 训练场上被你撞倒的队友 | 冲突: 承认动作多余、主动担责 vs 按正常对抗处理 | 时机: 赛季中的队内对抗训练日}
{
  id: 'nba_practice_injure_teammate',
  name: '对抗训练里的那一下',
  description: '队内对抗训练，比分咬得很紧，你在一次完全不必要的防守里加了动作。队友被撞得飞出去，落地后抱着膝盖没站起来。整个训练馆安静了三秒。',
  category: 'discipline',
  rarity: 'uncommon',
  isGood: false,
  stage: ['nba'],
  gamePhase: 'regular_season',
  minOvr: 70,
  // discipline 槽"有可用事件时必出 1 个"，且本事件是 NBA 阶段该槽唯一候选，
  // 不设上限会演变成几乎每赛季一次的刷屏（实测 300 迭代触发 889 次 ≈ 每生涯 3 次）。
  maxTriggersPerCareer: 2,
  choices: [
    {
      text: '当场承认动作过大，全程陪他去检查并公开道歉',
      dynamicProb: (p: Player) => {
        const discipline = p.discipline ?? 60;
        return clamp(0.70 + (discipline - 78) * 0.010, 0.35, 0.93);
      },
      effects: [
        { type: 'attr', target: 'defense', value: 1, feedback: '那次意外之后，你在对抗中学会了控制身体。' },
        { type: 'meta', target: 'discipline', value: 6, feedback: '你坐在检查室门口等到结果出来——只是骨挫伤，两周。你松了口气，然后把这句话当着全队又说了一遍："那一下是我的问题。"' },
        { type: 'meta', target: 'morale', value: 5, feedback: '队友复出第一场，第一个击掌的对象是你。有些信任是摔出来的。' },
        { type: 'meta', target: 'fame', value: 6, feedback: '这事被记者写成"更衣室里真正的担当"，篇幅不大，但每个字都对。' },
      ],
      failureEffects: [
        { type: 'meta', target: 'morale', value: -4, feedback: '道歉收下了，但他两周没怎么跟你说话。有些裂痕需要更长时间。' },
        { type: 'meta', target: 'health', value: -3, feedback: '那几天你训练时下意识地收着动作，反而把自己拧伤了。' },
      ],
    },
    {
      text: '这是正常对抗强度，交给教练组处理',
      dynamicProb: (p: Player) => {
        const morale = p.metaAttributes?.morale ?? 70;
        return clamp(0.66 + (morale - 78) * 0.009, 0.32, 0.90);
      },
      effects: [
        { type: 'meta', target: 'morale', value: 2, feedback: '教练看完录像判定为正常对抗，事情表面上过去了。训练强度没降，赛季继续。' },
        { type: 'attr', target: 'defense', value: 2, feedback: '你把那股狠劲留在了正式比赛的防守端，对抗中不再吃亏。' },
      ],
      failureEffects: [
        { type: 'meta', target: 'discipline', value: -4, feedback: '没人明说，但此后几周，队友在训练里和你对位时都会下意识多留半步距离。' },
        { type: 'meta', target: 'morale', value: -5, feedback: '更衣室里你成了"那个打训练赛也玩命的人"，这话不是夸奖。' },
        { type: 'meta', target: 'fame', value: -3, feedback: '有记者听说了这事，写成"训练场上的独狼"，你不认，但它已经发出去了。' },
      ],
    },
  ],
},
// {触发者: 大比分领先后的第四节板凳 | 冲突: 想留在场上保持手感 vs 接受休息 | 时机: 常规赛某场早早打花的夜晚}
{
  id: 'nba_blowout_bench',
  name: '垃圾时间的请求',
  description: '三节打完领先二十九分，第四节你裹着毛巾坐在板凳末端。替补们在场上跑得挺欢，你感觉手感正热——可明天还有背靠背，教练连头都没往你这边转。',
  category: 'daily',
  rarity: 'common',
  isGood: true,
  stage: ['nba'],
  gamePhase: 'regular_season',
  // §1.4：门槛年份必须同时满足两个条件——① 与主题所处时期对齐；② 与同槽既有事件错开。
  // 初版 minOvr 78 + minSeasonInStage 3：入行第 3 年 OVR 通常还到不了 78，门槛年份与达标
  // 年份互相排除；又与 nba_away_tribute_video 同 targetYear 分食 → 实测仅 0.07 次/生涯。
  // 修复取 8：既落在巅峰期中后段（OVR 74 此时已普遍达标），又与同槽四处全部错开——
  // nba_social_media_like 4 / nba_road_trip_grind 6 / nba_season_end_rest 7 /
  // nba_away_tribute_video 3。
  // 调参过程（每轮 300 迭代实测）：取 6 时自身 197 次达标，但把 road_trip_grind 从 206
  // 挤到 71 次（破 0.3 下限）；取 8 时自身 441 次、road_trip 反降到 51 次——因为 8 之后
  // 段没有同槽竞争者，独占后段配额。最终靠 maxTriggersPerCareer 降到 1 让出配额，
  // 得到 blowout 265 / road_trip 134 / season_end 366 的均匀分配。
  // 教训：槽位总容量恒定，调参是固定蛋糕内的重新分配，不存在"所有事件都涨"的解法。
  // 用 npx tsx src/scripts/simulator/EventStats.ts --stage nba 可复查同槽 targetYear 分布。
  minOvr: 74,
  minSeasonInStage: 8,
  // 上限取 1 而非 2：该事件在 targetYear 8 之后段几乎无同槽竞争者，实测 maxT=2 时
  // 拿到 438 次（1.46/生涯），把 daily 槽近一半配额吃下，导致同槽的 road_trip_grind
  // 被压到 0.27/生涯（低于 0.3 下限）。降为 1 后让出配额，同槽分配更均匀。
  maxTriggersPerCareer: 1,
  choices: [
    {
      text: '找教练要最后六分钟，我想把手感留住',
      dynamicProb: (p: Player) => {
        const morale = p.metaAttributes?.morale ?? 75;
        return clamp(0.55 + (morale - 80) * 0.010, 0.25, 0.88);
      },
      effects: [
        { type: 'attr', target: 'shooting', value: 1, feedback: '你在垃圾时间里连进三个中距离。手感这种东西，放着是会凉的——你没让它凉。' },
        { type: 'meta', target: 'morale', value: 4, feedback: '教练虽然皱着眉，但还是朝记录台比了个换人的手势。有些信任是靠自己要来的。' },
        { type: 'meta', target: 'fame', value: 8, feedback: '解说员调侃了一句"这人领先三十分还不肯下场"，语气里是佩服不是批评。' },
      ],
      failureEffects: [
        { type: 'meta', target: 'morale', value: -3, feedback: '教练没同意，只是拍了拍你肩膀。你坐回去，毛巾盖住了半张脸。' },
        { type: 'meta', target: 'fame', value: -2, feedback: '转播镜头抓到了你板着脸的样子，配文是"更衣室隐患"。' },
      ],
    },
    {
      text: '把毛巾裹紧，老老实实歇完这十二分钟',
      dynamicProb: (p: Player) => {
        const discipline = p.discipline ?? 75;
        return clamp(0.82 + (discipline - 80) * 0.008, 0.50, 0.95);
      },
      effects: [
        { type: 'meta', target: 'health', value: 5, feedback: '你多歇了整整一节。第二天的背靠背，你是全队跑得最轻松的那个。' },
        { type: 'meta', target: 'stamina', value: 4, feedback: '体能槽这种东西是省出来的，你比谁都清楚。' },
        { type: 'meta', target: 'discipline', value: 3, feedback: '能坐着看完一整节垃圾时间而不闹情绪，这本身就是职业性的一种。' },
      ],
      failureEffects: [
        { type: 'meta', target: 'fame', value: -3, feedback: '你坐在场下的那张照片被配上"养生篮球"的标题，传了一整天。' },
        { type: 'meta', target: 'morale', value: -2, feedback: '下一场你的前三次出手都短了，手感冷得比想象中快。' },
      ],
    },
  ],
},
// {触发者: 联盟办公室的轮休警告函 | 冲突: 为季后赛蓄力轮休 vs 给主场球迷一个交代 | 时机: 已锁定席位后的常规赛最后三场}
{
  id: 'nba_season_end_rest',
  name: '最后三个主场',
  description: '季后赛席位已经锁定，最后三场无关胜负。队医建议全休，可联盟刚给各队发了轮休警告函，而这是本赛季最后一个主场——看台上会有很多穿着你球衣的孩子。',
  category: 'daily',
  rarity: 'uncommon',
  isGood: true,
  stage: ['nba'],
  gamePhase: 'regular_season',
  minAge: 29,
  minSeasonInStage: 7,
  maxTriggersPerCareer: 2,
  choices: [
    {
      text: '听队医的，三场全休',
      dynamicProb: (p: Player) => {
        const health = p.metaAttributes?.health ?? 80;
        return clamp(0.58 + (health - 80) * 0.012, 0.28, 0.90);
      },
      effects: [
        { type: 'meta', target: 'health', value: 7, feedback: '你在训练馆里独自加练了三周，把整季积攒的酸痛一点点清掉。季后赛首场，你的腿是新的。' },
        { type: 'meta', target: 'stamina', value: 6, feedback: '当别人带着八十二场的疲惫进季后赛时，你只带了七十场。' },
        { type: 'meta', target: 'morale', value: 3, feedback: '第一轮你打出了生涯最好的一组数据，没人再提轮休那件事。' },
        // 2026-12-04：轮休的直接意义就是季后赛更有力气，把它变成真机制（季后赛场次加成）
        { type: 'playoff_boost', target: 'playoff', value: 0.08, feedback: '赛程表上你少打了三场，进入季后赛时体能储备明显更厚。' },
      ],
      failureEffects: [
        { type: 'meta', target: 'fame', value: -5, feedback: '联盟开出了罚单，主场球迷举着"退票"的牌子拍照。你成了那个"不肯为球迷打球"的人。' },
        { type: 'meta', target: 'morale', value: -3, feedback: '罚款是球队出的，但骂声是你挨的。' },
        { type: 'meta', target: 'discipline', value: -2, feedback: '你开始怀疑这个决定是不是太自私了。' },
      ],
    },
    {
      text: '出场，但把时间压到二十分钟以内',
      dynamicProb: (p: Player) => {
        const discipline = p.discipline ?? 75;
        return clamp(0.76 + (discipline - 80) * 0.009, 0.42, 0.94);
      },
      effects: [
        { type: 'meta', target: 'fame', value: 6, feedback: '你打了十九分钟，拿下十四分，然后在全场起立鼓掌中被换下。最后一个主场的这十九分钟，比数据重要。' },
        { type: 'meta', target: 'morale', value: 4, feedback: '散场时有个小孩举着你签名的球，笑得比赢了球还开心。你想，这就够了。' },
        { type: 'meta', target: 'health', value: 2, feedback: '时间控制得刚好，既给了交代也没透支。' },
        { type: 'meta', target: 'marketability', value: 2, feedback: '这段"老将谢幕"的短视频在赛后刷屏，品牌方很喜欢这个叙事。' },
      ],
      failureEffects: [
        { type: 'meta', target: 'health', value: -4, feedback: '第二节一次寻常的落地，你的脚踝崴了一下。为了十九分钟，差点搭上整个季后赛。' },
        { type: 'meta', target: 'morale', value: -2, feedback: '你一瘸一拐走回更衣室，走廊里安静得能听见自己的脚步。' },
      ],
    },
  ],
},
// {触发者: 高顺位新秀的战术倾斜 | 冲突: 逼宫要说法 vs 主动转型带新人 | 时机: 赛季中段触球数腰斩之后}
{
  id: 'nba_tactical_erosion',
  name: '掉了一半的触球',
  description: '球队用高顺位摘了个打你位置的年轻人。两个月里，你的场均触球数从六十八次掉到三十一次——战术板上的第一选择已经换了名字，而没人正式跟你谈过这件事。',
  category: 'discipline',
  rarity: 'uncommon',
  isGood: false,
  stage: ['nba'],
  gamePhase: 'regular_season',
  minAge: 29,
  minSeasonInStage: 7,
  maxTriggersPerCareer: 2,
  choices: [
    {
      text: '推门进去要个说法，不行就申请交易',
      dynamicProb: (p: Player) => {
        const fame = p.metaAttributes?.fame ?? 75;
        return clamp(0.50 + (fame - 80) * 0.010, 0.22, 0.86);
      },
      effects: [
        { type: 'meta', target: 'fame', value: 12, feedback: '谈话内容在四十分钟内就见了报。你成了"不愿让位的老将"，也成了好几支缺经验的球队眼里的香饽饽。' },
        { type: 'marketValue', target: 'marketValue', value: 25, feedback: '愿意为你出价的球队排到了三支，你的名字重新出现在交易榜前列。' },
        { type: 'meta', target: 'morale', value: 4, feedback: '把话说出来之后，胸口那口气顺了。至少你知道自己站在哪。' },
      ],
      failureEffects: [
        { type: 'meta', target: 'morale', value: -6, feedback: '教练客气地听完，然后说"球队有球队的计划"。你走出办公室时，整条走廊的人都在低头看手机。' },
        { type: 'meta', target: 'discipline', value: -3, feedback: '此后三周你在训练里都没怎么说话，更衣室的空气是硬的。' },
        { type: 'meta', target: 'fame', value: -4, feedback: '"更衣室不定时炸弹"——这个标题跟着你上了好几档节目。' },
      ],
    },
    {
      text: '不争位置，把自己的打法重新拆一遍',
      dynamicProb: (p: Player) => {
        const discipline = p.discipline ?? 75;
        return clamp(0.72 + (discipline - 80) * 0.010, 0.38, 0.92);
      },
      effects: [
        { type: 'attr', target: 'playmaking', value: 2, feedback: '你开始在弱侧做轴、给新人做掩护、在肘区接应分球。触球少了，但每一次都更值钱。' },
        { type: 'meta', target: 'discipline', value: 4, feedback: '把 ego 咽下去重新学打球，这件事比投进绝杀难多了。' },
        { type: 'meta', target: 'morale', value: 3, feedback: '那个新秀开始赛后主动找你看录像，喊你"哥"。你发现位置这东西，换个形式还在。' },
      ],
      failureEffects: [
        { type: 'meta', target: 'morale', value: -4, feedback: '转型的两个月里你的数据跌到生涯最低，连你自己都开始怀疑这条路对不对。' },
        { type: 'meta', target: 'fame', value: -3, feedback: '媒体开始用"断崖式下滑"形容你，没人提你在场上做的那些不计入数据的事。' },
      ],
    },
  ],
},
];
