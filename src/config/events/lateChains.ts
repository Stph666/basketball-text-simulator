// ============================================================
// 跨赛季剧情链事件（2026-12-06 新增）
//
// 用户反馈（m04406）：
//   "事件之间几乎没有关联，彼此之间没有任何联系。"
//
// 这套事件不参与常规抽取的"随机性主角"，它们的 condition 全部读取
// `player.storyFlags`——只有在某个更早的赛季里做过特定选择，才会出现。
// 也就是说：玩家在 33 岁做的一个决定，会在 35 岁的某个休赛期被"翻出来"。
//
// 链路约定：
//   nbaLate.ts 里的事件写旗标 → 本文件的事件读旗标并再次写旗标（可以继续往后延）。
//   本文件事件一律 maxTriggersPerCareer: 1，保证"一次性回收"，不循环。
// ============================================================
import type { GameEvent, Player } from '../../types';
import { clamp } from '../../utils/random';

/** 读旗标计数（未设置返回 0） */
const flag = (p: Player, key: string): number => p.storyFlags?.[key] ?? 0;

export const LATE_CHAIN_EVENTS: GameEvent[] = [
// ---- 链 1：身体的账单（改造派）→ 两年后，改造的果实 ----
{
  id: 'chain_body_remade_payoff',
  name: '技术流的红利',
  description: '两年前你在那个夏天放下爆发力，改练脚步和手感。现在 35 岁，联盟里同年龄的人大多已经打不动了，而你刚投出了生涯最高的三分命中率。有记者在赛后问你秘诀。',
  category: 'career',
  rarity: 'rare',
  isGood: true,
  stage: ['nba'],
  minAge: 34,
  minOvr: 66,
  maxAge: 42,
  maxTriggersPerCareer: 1,
  // 剧情回收事件的权重高于普通事件：它们是上一次选择留下的回响，
  // 玩家已经为此付出过代价，不该再被一堆普通 career 事件挤掉。
  weight: 6,
  condition: (p: Player) => flag(p, 'late_body_remade') > 0,
  choices: [
    {
      text: '"我把自己重新学了一遍。"',
      dynamicProb: (p: Player) => clamp(0.6 + (p.attributes.shooting - 70) * 0.008, 0.4, 0.92),
      effects: [
        { type: 'attr', target: 'shooting', value: 3, feedback: '你把这套技术流打成了模板，年轻球员开始模仿你的脚步。' },
        { type: 'meta', target: 'fame', value: 14, feedback: '这段话被做成了短视频，播放量过千万。' },
        { type: 'meta', target: 'marketability', value: 12, feedback: '训练营找你合作，卖点是"如何优雅地老去"。' },
        { type: 'storyFlag', target: 'late_technician_icon', value: 1, feedback: '你成了"技术流老将"这个词的注脚。' },
      ],
      failureEffects: [
        { type: 'meta', target: 'morale', value: -5, feedback: '话说得太满，接下来的一个月你手感冰冷。' },
      ],
    },
    {
      text: '"只是还没到退的时候。"',
      dynamicProb: () => 0.88,
      effects: [
        { type: 'meta', target: 'morale', value: 8, feedback: '你把功劳推给了训练师和队友，更衣室更服你了。' },
        { type: 'attr', target: 'playmaking', value: 2, feedback: '你开始更主动地给年轻人做球。' },
        { type: 'wealth', target: 'wealth', value: 30, feedback: '低调的人设反而让品牌方更愿意长期合作。' },
      ],
      failureEffects: [
        { type: 'meta', target: 'fame', value: -6, feedback: '"太谦虚了，反而没话题"——媒体这么评价。' },
      ],
    },
  ],
},

// ---- 链 2：身体的账单（硬扛派）→ 旧账找上门 ----
{
  id: 'chain_body_stubborn_bill',
  name: '膝盖的旧账',
  description: '三十四岁那年你说"我要按自己的方式打完"。现在 36 岁，队医把新的片子推过来，指着同一个位置："这里比两年前更糟了。你可以继续打，但我建议你减少背靠背。"',
  category: 'discipline',
  rarity: 'rare',
  isGood: false,
  stage: ['nba'],
  gamePhase: 'offseason',
  minAge: 35,
  minOvr: 60,
  maxAge: 42,
  maxTriggersPerCareer: 1,
  // 剧情回收事件的权重高于普通事件：它们是上一次选择留下的回响，
  // 玩家已经为此付出过代价，不该再被一堆普通 career 事件挤掉。
  weight: 6,
  condition: (p: Player) => flag(p, 'late_body_stubborn') > 0,
  choices: [
    {
      text: '减少背靠背，把赛季打完',
      dynamicProb: () => 0.85,
      effects: [
        { type: 'meta', target: 'health', value: 10, feedback: '你第一次接受了"轮休"这个词。' },
        { type: 'attr', target: 'shooting', value: 2, feedback: '少打几场，反而让每次上场都更专注。' },
        { type: 'meta', target: 'fame', value: -6, feedback: '有些球迷不理解为什么你总在客场比赛缺席。' },
      ],
      failureEffects: [
        { type: 'meta', target: 'morale', value: -6, feedback: '轮休的名单上有你的名字，你盯着那张纸看了很久。' },
      ],
    },
    {
      text: '我不轮休，球迷买票是来看我打球的',
      dynamicProb: (p: Player) => clamp(0.4 + (p.metaAttributes.health - 55) * 0.005, 0.2, 0.8),
      effects: [
        { type: 'meta', target: 'fame', value: 18, feedback: '"他连背靠背都不休"——这句话本身成了一种传奇。' },
        { type: 'meta', target: 'health', value: -14, feedback: '赛季后半段，你每场比赛前都要打两针。' },
        { type: 'attr', target: 'athleticism', value: -3, feedback: '那一年之后，你彻底失去了第一步。' },
        { type: 'storyFlag', target: 'late_burned_out', value: 1, feedback: '你把最后一点身体，也交给了球场。' },
      ],
      failureEffects: [
        { type: 'injury', target: '膝伤复发', value: 24, feedback: '二月的一次背靠背，你在第二节就再也没能站起来。' },
      ],
    },
  ],
},

// ---- 链 3：更衣柜对面（倾囊相授派）→ 他穿上了你的号码 ----
{
  id: 'chain_mentor_successor',
  name: '他穿上了你的号码',
  description: '你带了两年的那个年轻人，这个赛季进了全明星。球队在休赛期宣布，下个赛季他会穿上你现在的号码——管理层已经和你谈过这件事了。',
  category: 'career',
  rarity: 'epic',
  isGood: true,
  stage: ['nba'],
  minAge: 35,
  minOvr: 62,
  maxAge: 42,
  maxTriggersPerCareer: 1,
  // 剧情回收事件的权重高于普通事件：它们是上一次选择留下的回响，
  // 玩家已经为此付出过代价，不该再被一堆普通 career 事件挤掉。
  weight: 6,
  condition: (p: Player) => flag(p, 'late_mentor_taken') > 0,
  choices: [
    {
      text: '把号码给他，我自己换一个',
      dynamicProb: () => 0.9,
      effects: [
        { type: 'meta', target: 'fame', value: 20, feedback: '退役仪式上，他说"没有你，就没有今天的我"。' },
        { type: 'meta', target: 'morale', value: 12, feedback: '你抱着他，忽然觉得自己这二十年没有白打。' },
        { type: 'wealth', target: 'wealth', value: 120, feedback: '球队为你的号码退役仪式准备了一份特别的致敬合同。' },
        { type: 'storyFlag', target: 'late_passed_torch', value: 1, feedback: '你把火炬交了出去，而且交得很体面。' },
      ],
      failureEffects: [
        { type: 'meta', target: 'morale', value: -6, feedback: '仪式很隆重，但你在台上突然说不出话。' },
      ],
    },
    {
      text: '我还没退，号码先留着',
      dynamicProb: (p: Player) => clamp(0.5 + (p.ovr - 70) * 0.008, 0.3, 0.85),
      effects: [
        { type: 'attr', target: 'shooting', value: 3, feedback: '你把不甘心全部变成了训练量。' },
        { type: 'meta', target: 'fame', value: -8, feedback: '媒体开始讨论"老将该不该让位"。' },
        { type: 'meta', target: 'morale', value: -6, feedback: '更衣室里的气氛变得微妙，你知道原因。' },
      ],
      failureEffects: [
        { type: 'meta', target: 'fame', value: -14, feedback: '这件事被写成了"一个不肯放手的老将"。' },
        { type: 'meta', target: 'morale', value: -10, feedback: '那个年轻人从此不再和你说话。' },
      ],
    },
  ],
},

// ---- 链 4：戒指还是支票（争冠派）→ 戒指之后 ----
{
  id: 'chain_ring_aftermath',
  name: '戒指戴上之后',
  description: '那枚戒指真的到手了。游行那天你站在花车上，看着下面的人群，忽然想起自己为了它放弃了多少钱。现在 36 岁，球队要开始重建了。',
  category: 'career',
  rarity: 'epic',
  isGood: true,
  stage: ['nba'],
  minAge: 35,
  minOvr: 60,
  maxAge: 42,
  maxTriggersPerCareer: 1,
  // 剧情回收事件的权重高于普通事件：它们是上一次选择留下的回响，
  // 玩家已经为此付出过代价，不该再被一堆普通 career 事件挤掉。
  weight: 6,
  condition: (p: Player) => flag(p, 'late_ring_chase') > 0,
  choices: [
    {
      text: '留下来陪球队重建，当更衣室定海神针',
      dynamicProb: () => 0.85,
      effects: [
        { type: 'meta', target: 'fame', value: 16, feedback: '"冠军之后还愿意留下来"——这比冠军更少见。' },
        { type: 'meta', target: 'morale', value: 10, feedback: '你成了这支球队真正意义上的精神领袖。' },
        { type: 'attr', target: 'playmaking', value: 3, feedback: '你开始像教练一样思考比赛。' },
        { type: 'storyFlag', target: 'late_stayed_rebuild', value: 1, feedback: '你把职业生涯的结尾，交给了重建中的球队。' },
      ],
      failureEffects: [
        { type: 'meta', target: 'morale', value: -8, feedback: '连败的赛季很难熬，你不止一次想过离开。' },
      ],
    },
    {
      text: '功成身退，去一支能争冠的球队再搏一次',
      dynamicProb: (p: Player) => clamp(0.45 + (p.ovr - 68) * 0.01, 0.25, 0.85),
      effects: [
        { type: 'meta', target: 'fame', value: 8, feedback: '你成了"总冠军拼图"市场上的抢手货。' },
        { type: 'wealth', target: 'wealth', value: 60, feedback: '中产合同虽然不多，但至少比底薪体面。' },
        { type: 'playoff_boost', target: 'seasonPlayoffBoost', value: 0.12, feedback: '你知道自己为什么来这里。' },
      ],
      failureEffects: [
        { type: 'meta', target: 'fame', value: -10, feedback: '新球队首轮出局，你被写成了"抱团失败"。' },
      ],
    },
  ],
},

// ---- 链 5：戒指还是支票（大合同派）→ 空荡的球馆 ----
{
  id: 'chain_money_aftermath',
  name: '空荡的球馆',
  description: '三年前你选了那份大合同。现在 36 岁，球队还是没进季后赛，主场第四节常常空着一半座位。你的账户里数字很好看，但你已经很久没有在五月打过球了。',
  category: 'career',
  rarity: 'rare',
  isGood: false,
  stage: ['nba'],
  minAge: 35,
  minOvr: 58,
  maxAge: 42,
  maxTriggersPerCareer: 1,
  // 剧情回收事件的权重高于普通事件：它们是上一次选择留下的回响，
  // 玩家已经为此付出过代价，不该再被一堆普通 career 事件挤掉。
  weight: 6,
  condition: (p: Player) => flag(p, 'late_money_taken') > 0,
  choices: [
    {
      text: '主动申请买断，去一支能赢球的队',
      dynamicProb: (p: Player) => clamp(0.5 + (p.ovr - 65) * 0.01, 0.3, 0.85),
      effects: [
        { type: 'wealth', target: 'wealth', value: -120, feedback: '买断意味着放弃一部分薪水，你签了字。' },
        { type: 'meta', target: 'fame', value: 12, feedback: '"他终于想赢球了"——舆论突然转向了。' },
        { type: 'playoff_boost', target: 'seasonPlayoffBoost', value: 0.15, feedback: '新球队把你放进了季后赛轮换。' },
        { type: 'storyFlag', target: 'late_bought_out', value: 1, feedback: '你用一笔钱，换回了一次争冠的机会。' },
      ],
      failureEffects: [
        { type: 'meta', target: 'morale', value: -10, feedback: '买断谈判拖了两个月，最后你哪也没去成。' },
      ],
    },
    {
      text: '把钱赚完，剩下的顺其自然',
      dynamicProb: () => 0.9,
      effects: [
        { type: 'wealth', target: 'wealth', value: 240, feedback: '你执行了球员选项，账户里又多了两年薪水。' },
        { type: 'meta', target: 'marketability', value: 8, feedback: '球队需要一张脸卖票，你依然是最合适的那张。' },
        { type: 'meta', target: 'morale', value: -8, feedback: '你在赛季结束那天算了一下，已经四年没进季后赛了。' },
        { type: 'storyFlag', target: 'late_money_finished', value: 1, feedback: '你把职业生涯的最后几年，换成了一份漂亮的财务报表。' },
      ],
      failureEffects: [
        { type: 'meta', target: 'fame', value: -10, feedback: '"只为钱打球"的评价，开始盖过你早年的一切。' },
      ],
    },
  ],
},

// ---- 链 6：下一章怎么写（手术派）→ 复出之夜 ----
{
  id: 'chain_surgery_return',
  name: '复出之夜',
  description: '手术之后你用了整整十四个月才回到球场。复出那晚，主场 DJ 念出你的名字时，全场站了起来。你今年 37 岁，教练说先给你 15 分钟。',
  category: 'match',
  rarity: 'epic',
  isGood: true,
  stage: ['nba'],
  minAge: 35,
  minOvr: 55,
  maxAge: 42,
  maxTriggersPerCareer: 1,
  // 剧情回收事件的权重高于普通事件：它们是上一次选择留下的回响，
  // 玩家已经为此付出过代价，不该再被一堆普通 career 事件挤掉。
  weight: 6,
  condition: (p: Player) => flag(p, 'late_surgery_gamble') > 0,
  choices: [
    {
      text: '把这 15 分钟当成最后一场来打',
      dynamicProb: (p: Player) => clamp(0.42 + (p.metaAttributes.health - 55) * 0.006, 0.2, 0.85),
      effects: [
        { type: 'meta', target: 'fame', value: 22, feedback: '你在这 15 分钟里拿了 18 分，全场起立鼓掌了一分钟。' },
        { type: 'meta', target: 'morale', value: 15, feedback: '你跪在中圈，那一刻所有康复室里的夜晚都值了。' },
        { type: 'attr', target: 'shooting', value: 3, feedback: '伤退期间你练出的投篮，成了复出后最可靠的武器。' },
        { type: 'storyFlag', target: 'late_return_hero', value: 1, feedback: '你用一场比赛，回答了"还能不能回来"这个问题。' },
      ],
      failureEffects: [
        { type: 'injury', target: '旧伤复发', value: 18, feedback: '第四节你又一次倒在了同一个位置。' },
        { type: 'meta', target: 'morale', value: -15, feedback: '更衣室里你把毛巾盖在脸上，很久没有动。' },
      ],
    },
    {
      text: '稳稳打完，别再冒险',
      dynamicProb: () => 0.88,
      effects: [
        { type: 'meta', target: 'health', value: 8, feedback: '你打满了 15 分钟，没有任何不适。' },
        { type: 'meta', target: 'morale', value: 8, feedback: '能重新站在场上，你已经很满足。' },
        { type: 'wealth', target: 'wealth', value: 40, feedback: '球队为你的复出准备了一份激励奖金。' },
      ],
      failureEffects: [
        { type: 'meta', target: 'fame', value: -6, feedback: '"复出之夜只出手三次"——媒体觉得你变了。' },
      ],
    },
  ],
},

// ---- 链 7：第六人的位置 → 替补席的领袖 ----
{
  id: 'chain_sixth_man_legacy',
  name: '板凳席的话',
  description: '接受第六人角色已经三年。这个赛季的最佳第六人评选中，你排在第二。赛前热身时，替补席上的年轻人围着你，等你开口。',
  category: 'career',
  rarity: 'rare',
  isGood: true,
  stage: ['nba'],
  minAge: 36,
  minOvr: 58,
  maxAge: 42,
  maxTriggersPerCareer: 1,
  // 剧情回收事件的权重高于普通事件：它们是上一次选择留下的回响，
  // 玩家已经为此付出过代价，不该再被一堆普通 career 事件挤掉。
  weight: 6,
  condition: (p: Player) => flag(p, 'late_sixth_man') > 0,
  choices: [
    {
      text: '"我们不是替补，我们是这支球队的第二种赢法。"',
      dynamicProb: () => 0.9,
      effects: [
        { type: 'meta', target: 'fame', value: 16, feedback: '这句话成了那个赛季的球队口号。' },
        { type: 'meta', target: 'morale', value: 12, feedback: '整个替补席在那个赛季都打得比以往更好。' },
        { type: 'attr', target: 'playmaking', value: 4, feedback: '你开始真正像一名场上教练那样组织第二阵容。' },
        { type: 'storyFlag', target: 'late_bench_leader', value: 1, feedback: '你成了那种"数据之外"的球员。' },
      ],
      failureEffects: [
        { type: 'meta', target: 'morale', value: -6, feedback: '话说出口，你却发现没人接话。' },
      ],
    },
    {
      text: '"我自己也没想明白，就这么打吧。"',
      dynamicProb: () => 0.85,
      effects: [
        { type: 'attr', target: 'shooting', value: 3, feedback: '你把注意力放回自己的投篮上，效率又上了一个台阶。' },
        { type: 'meta', target: 'marketability', value: 10, feedback: '真诚的回答让品牌方觉得你"够真实"。' },
        { type: 'wealth', target: 'wealth', value: 25, feedback: '一份代言合同在赛季中签了下来。' },
      ],
      failureEffects: [
        { type: 'meta', target: 'fame', value: -8, feedback: '年轻人觉得你在敷衍他们。' },
      ],
    },
  ],
},

// ---- 链 8：这座城市 / 大市场 → 两座城市 ----
{
  id: 'chain_two_cities',
  name: '两座城市',
  description: '你在两支球队都留下了自己的痕迹。这个赛季有一场客场，两边的球迷同时为你起立。赛后记者问你："如果只能选一座城市，你会说自己是哪里的人？"',
  category: 'daily',
  rarity: 'uncommon',
  isGood: true,
  stage: ['nba'],
  minAge: 33,
  minOvr: 55,
  maxAge: 42,
  maxTriggersPerCareer: 1,
  // 剧情回收事件的权重高于普通事件：它们是上一次选择留下的回响，
  // 玩家已经为此付出过代价，不该再被一堆普通 career 事件挤掉。
  weight: 6,
  condition: (p: Player) => (flag(p, 'late_one_city') > 0 || flag(p, 'late_big_market') > 0),
  choices: [
    {
      text: '"两座城市都是。"',
      dynamicProb: () => 0.9,
      effects: [
        { type: 'meta', target: 'fame', value: 12, feedback: '这个回答让两边的球迷都很受用。' },
        { type: 'meta', target: 'marketability', value: 10, feedback: '两个市场同时向你打开，代言范围反而更宽了。' },
        { type: 'marketValue', target: 'marketValue', value: 30, feedback: '两座城市同时为你打开的商业市场，让估值直接涨了一截。' },
        { type: 'meta', target: 'morale', value: 8, feedback: '你忽然意识到，自己其实很幸运。' },
      ],
      failureEffects: [
        { type: 'meta', target: 'morale', value: -4, feedback: '回答被两边都解读成"你在敷衍我们"。' },
      ],
    },
    {
      text: '只说了那座你真正想终老的城市',
      dynamicProb: () => 0.85,
      effects: [
        { type: 'meta', target: 'fame', value: 8, feedback: '那座城市的球迷从此把你当成自己人。' },
        { type: 'wealth', target: 'wealth', value: 50, feedback: '当地企业给了你一份长期代言。' },
        { type: 'meta', target: 'morale', value: 10, feedback: '说出口的那一刻，你确定自己没有选错。' },
      ],
      failureEffects: [
        { type: 'meta', target: 'fame', value: -6, feedback: '另一座城市的媒体写了一篇不太客气的评论。' },
      ],
    },
  ],
},

// ---- 链 9：还差 317 分 → 纪录之后 ----
{
  id: 'chain_milestone_after',
  name: '榜单上的一行',
  description: '那个里程碑你最终达成了。现在每次回到球馆，你都会在通道里路过那张历史得分榜的照片墙。榜单上你的名字下面，是一行很小的字，写着你生涯最高的一场得分。',
  category: 'career',
  rarity: 'rare',
  isGood: true,
  stage: ['nba'],
  minAge: 36,
  minOvr: 55,
  maxAge: 42,
  maxTriggersPerCareer: 1,
  // 剧情回收事件的权重高于普通事件：它们是上一次选择留下的回响，
  // 玩家已经为此付出过代价，不该再被一堆普通 career 事件挤掉。
  weight: 6,
  condition: (p: Player) => flag(p, 'late_milestone') > 0,
  choices: [
    {
      text: '留在球队，带最后一批年轻人',
      dynamicProb: () => 0.9,
      effects: [
        { type: 'meta', target: 'fame', value: 12, feedback: '你成了那支球队历史的一部分，也成了更衣室的长辈。' },
        { type: 'attr', target: 'playmaking', value: 3, feedback: '你开始把二十年积累的阅读比赛能力，一点点交出去。' },
        { type: 'wealth', target: 'wealth', value: 90, feedback: '球队给了一份带有"退役后职位"条款的合同。' },
        { type: 'storyFlag', target: 'late_stayed_elder', value: 1, feedback: '你选择让生涯最后一页留在这座城市。' },
      ],
      failureEffects: [
        { type: 'meta', target: 'morale', value: -5, feedback: '年轻球员并不总是愿意听一个老人讲话。' },
      ],
    },
    {
      text: '去别的联赛打两年，把最后一点油烧完',
      dynamicProb: (p: Player) => clamp(0.5 + (p.ovr - 65) * 0.008, 0.3, 0.85),
      effects: [
        { type: 'wealth', target: 'wealth', value: 200, feedback: '海外联赛的合同比底薪高不少。' },
        { type: 'meta', target: 'fame', value: 10, feedback: '在另一个半球，你依然是那个名字。' },
        { type: 'meta', target: 'marketability', value: -8, feedback: '离开 NBA 意味着曝光度断崖式下跌。' },
        { type: 'storyFlag', target: 'late_overseas', value: 1, feedback: '你把职业生涯的尾声，放在了另一个联赛。' },
      ],
      failureEffects: [
        { type: 'meta', target: 'morale', value: -10, feedback: '适应新联赛比想象中难，你打了半个赛季就想家了。' },
      ],
    },
  ],
},
];
