// 本文件为 NBA 中后期（31 岁以后）专属事件池。
// 2026-12-05 新增，动机见用户反馈：
//   "事件触发很单一，基本上就是那些事件在反复触发，尤其是到了生涯后期，
//    基本上就是每个赛季走个过场都是同样的事件。"
//
// 根因量化（改前）：nba 阶段 42 个事件里，maxAge≥36 且真正可重复的只有 8 条，
// 一个 40 赛季的生涯要在 8 条事件里抽 40 次 → 肉眼可见的重复。
//
// 设计原则（与现有 nba.ts / nbaDaily.ts 保持一致）：
//   1) 只写 minAge ≥ 31 的事件，覆盖"老将期"，不与早期事件抢位置（早期事件 maxAge 多在 34~37）；
//   2) 每条都给"硬收益"（属性 / 财富 / 商业价值 / 潜力），不再只加士气——见用户反馈
//      "给的奖励基本上都是士气，然后士气早在进入NBA之前就满了"；
//   3) 选项必须有真实取舍（风险收益、短期 vs 长期），不做"两个都是好选项"的糖水题；
//   4) 老将事件之间互为因果：用 storyFlag 打旗标，后续事件 condition 读旗标，
//      让"你三年前怎么选"在"三年后"被提起（见 nbaLateChains.ts 与下方的 storyFlag effect）。
import type { GameEvent, Player } from '../../types';
import { clamp } from '../../utils/random';

export const NBA_LATE_EVENTS: GameEvent[] = [
// {触发者: 训练师与冰桶 | 冲突: 靠恢复维持出勤 vs 靠技术转型延长生涯 | 时机: 32 岁后的第一个休赛期}
{
  id: 'nba_late_body_maintenance',
  name: '身体的账单',
  description: '训练师把过去三年的出场时间、急停次数和膝盖负荷摊在一张图上，曲线在他手指下滑向右边。他说你还能打，但必须换个打法——少一点冲击篮下，多一点脚步和手感。',
  category: 'discipline',
  rarity: 'uncommon',
  isGood: true,
  stage: ['nba'],
  gamePhase: 'offseason',
  minAge: 31,
  minOvr: 68,
  minSeasonInStage: 9,
  maxAge: 41,
  weight: 0.8,
  maxTriggersPerCareer: 3,
  choices: [
    {
      text: '接受改造，练脚步和手感',
      dynamicProb: (p: Player) => clamp(0.55 + ((p.metaAttributes?.health ?? 70) - 70) * 0.006, 0.35, 0.9),
      effects: [
        { type: 'attr', target: 'shooting', value: 4, feedback: '整个夏天你只做两件事：接球投篮和低位脚步。赛季开始后，你发现自己不再需要跳那么高也能得分。' },
        { type: 'attr', target: 'finishing', value: 2, feedback: '少了对抗，多了角度，篮下的出手反而更从容。' },
        { type: 'meta', target: 'health', value: 5, feedback: '训练师说这是三年来你的膝盖第一次在九月不肿。' },
        { type: 'wealth', target: 'wealth', value: 3, feedback: '体能与技术教练的账单不便宜，但这笔钱花得值。' },
        { type: 'storyFlag', target: 'late_body_remade', value: 1, feedback: '你把"用脑子打球"这件事，正式写进了自己的下半场。' },
      ],
      failureEffects: [
        { type: 'attr', target: 'athleticism', value: -3, feedback: '改造没有完成，你既没练出稳定的投篮，也丢了原来的爆发。' },
        { type: 'meta', target: 'morale', value: -4, feedback: '你开始在深夜怀疑自己是不是该早点退役。' },
      ],
    },
    {
      text: '照旧硬扛，我要按自己的方式打完',
      dynamicProb: (p: Player) => clamp(0.6 + (p.attributes?.athleticism ?? 60) * 0.003, 0.3, 0.9),
      effects: [
        { type: 'attr', target: 'athleticism', value: 2, feedback: '你还是那个靠身体解决问题的人，至少在常规赛是这样的。' },
        { type: 'meta', target: 'fame', value: 12, feedback: '"老派球员"的标签让你在球迷中间多了一层敬意。' },
        { type: 'meta', target: 'health', value: -6, feedback: '十一月的一次落地让你的膝盖发出了一声不该有的响声。' },
        { type: 'storyFlag', target: 'late_body_stubborn', value: 1, feedback: '你决定按自己的方式走完剩下的路——哪怕代价是膝盖。' },
      ],
      failureEffects: [
        { type: 'meta', target: 'health', value: -12, feedback: '十二月你第一次因为"膝盖酸痛"缺席了连续五场比赛。' },
        { type: 'attr', target: 'athleticism', value: -4, feedback: '那五场之后，你再也找不回第一步的速度。' },
      ],
    },
  ],
},
// {触发者: 更衣室里的年轻人 | 冲突: 倾囊相授 vs 守住自己的位置 | 时机: 球队选中高顺位新秀的夏天}
{
  id: 'nba_late_mentor_or_guard',
  name: '更衣柜对面',
  description: '球队今年选中的新秀被安排在你对面。他看你的眼神和小时候的你看录像带时一模一样，而教练在媒体日说"会是很好的传承"。你今年 34 岁，合同还剩两年。',
  category: 'career',
  rarity: 'uncommon',
  isGood: true,
  stage: ['nba'],
  minAge: 32,
  minOvr: 70,
  minSeasonInStage: 10,
  maxAge: 41,
  weight: 2.5,
  maxTriggersPerCareer: 2,
  choices: [
    {
      text: '倾囊相授，把经验交出去',
      dynamicProb: (p: Player) => clamp(0.62 + (p.metaAttributes?.purity ?? 60) * 0.002, 0.4, 0.9),
      effects: [
        { type: 'meta', target: 'fame', value: 10, feedback: '训练馆里多了一个总跟着你的年轻人，媒体开始叫你"导师"。' },
        { type: 'meta', target: 'morale', value: 6, feedback: '看着他一点点变好，你想起自己刚进联盟的样子。' },
        { type: 'attr', target: 'playmaking', value: 3, feedback: '教别人跑位，等于把自己的战术板又抄了一遍。' },
        { type: 'storyFlag', target: 'late_mentor_taken', value: 1, feedback: '你在这支球队留下了打球之外的东西。' },
      ],
      failureEffects: [
        { type: 'meta', target: 'morale', value: -5, feedback: '你花了太多时间在别人身上，自己的状态掉了下去。' },
        { type: 'attr', target: 'playmaking', value: -2, feedback: '赛季中段，你发现自己连自己的节奏都找不回来了。' },
      ],
    },
    {
      text: '各打各的，我的位置还没让出去',
      dynamicProb: (p: Player) => clamp(0.55 + (p.attributes?.shooting ?? 60) * 0.003, 0.35, 0.88),
      effects: [
        { type: 'attr', target: 'shooting', value: 3, feedback: '你把整个夏天都花在投篮上——想留下，就得比年轻人更准。' },
        { type: 'meta', target: 'marketability', value: 8, feedback: '"他还没打算退"成了这个赛季关于你的注脚。' },
        { type: 'meta', target: 'morale', value: -3, feedback: '更衣室里的空气有点凉，你注意到了，但没说什么。' },
      ],
      failureEffects: [
        { type: 'meta', target: 'fame', value: -8, feedback: '媒体把你写成了"挡着年轻人路的老人"。' },
        { type: 'meta', target: 'morale', value: -6, feedback: '你第一次在赛季中段开始算自己还剩几年。' },
      ],
    },
  ],
},
// {触发者: 凌晨的球馆保安 | 冲突: 透支身体换一年状态 vs 接受下滑 | 时机: 33 岁后的某个深夜}
{
  id: 'nba_late_midnight_gym',
  name: '凌晨两点的球馆',
  description: '保安巡逻时发现训练馆还亮着一盏灯。你一个人在那片光里投篮，球一次次砸在篮筐上弹回来。你今年 33 岁，数据还能看，但你自己知道差在哪里。',
  category: 'discipline',
  rarity: 'rare',
  isGood: true,
  stage: ['nba'],
  minAge: 33,
  minOvr: 65,
  minSeasonInStage: 11,
  maxAge: 42,
  weight: 1.2,
  maxTriggersPerCareer: 3,
  choices: [
    {
      text: '把这盏灯亮到赛季结束',
      dynamicProb: (p: Player) => clamp(0.5 + (p.discipline ?? 60) * 0.004, 0.3, 0.9),
      effects: [
        { type: 'attr', target: 'shooting', value: 4, feedback: '三个月后，你的接球投篮成了联盟前十的水准。' },
        { type: 'attr', target: 'finishing', value: 2, feedback: '手感回来了，篮下也重新变得简单。' },
        { type: 'meta', target: 'health', value: -8, feedback: '代价写在体检报告上：睡眠、炎症、以及一个不太好的膝盖。' },
        { type: 'meta', target: 'fame', value: 10, feedback: '"凌晨两点的球馆"后来成了球迷反复讲述的故事。' },
      ],
      failureEffects: [
        { type: 'meta', target: 'health', value: -12, feedback: '二月的一次拉伤让这盏灯提前熄了。' },
        { type: 'attr', target: 'athleticism', value: -3, feedback: '过度训练的账单，最后是用爆发力付的。' },
      ],
    },
    {
      text: '关灯回家，好好睡一觉',
      dynamicProb: () => 0.85,
      effects: [
        { type: 'meta', target: 'health', value: 8, feedback: '你把睡眠当成了训练的一部分，身体的反馈很诚实。' },
        { type: 'meta', target: 'stamina', value: 5, feedback: '赛季末，你成了队里少数还跑得动的人。' },
        { type: 'wealth', target: 'wealth', value: 2, feedback: '私人恢复中心的会员费，换来了一个没有大伤的赛季。' },
      ],
      failureEffects: [
        { type: 'meta', target: 'morale', value: -4, feedback: '你睡得很好，但看着技术统计上的下滑，心里不太好受。' },
      ],
    },
  ],
},
// {触发者: 经纪人的两份报价 | 冲突: 底薪去强队搏戒指 vs 高薪留队当核心 | 时机: 33~35 岁合同年}
{
  id: 'nba_late_ring_or_money',
  name: '戒指还是支票',
  description: '经纪人把两份报价并排放在桌上：一份是争冠球队的底薪，承诺一个重要轮换位置；另一份来自一支重建中的球队，钱多得多，但接下来三个赛季大概都要在乐透区过。',
  category: 'career',
  rarity: 'epic',
  isGood: true,
  stage: ['nba'],
  minAge: 33,
  minOvr: 70,
  minSeasonInStage: 10,
  maxAge: 41,
  maxTriggersPerCareer: 1,
  weight: 2.2,
  choices: [
    {
      text: '去争冠球队，我只差一枚戒指',
      dynamicProb: (p: Player) => clamp(0.45 + (p.ovr - 70) * 0.008, 0.25, 0.8),
      effects: [
        { type: 'meta', target: 'fame', value: 20, feedback: '签约那天，那支球队的球迷把你当成最后一块拼图。' },
        { type: 'meta', target: 'marketability', value: 12, feedback: '争冠球队的曝光度是另一层次的东西。' },
        { type: 'playoff_boost', target: 'seasonPlayoffBoost', value: 0.18, feedback: '季后赛的每一次轮换，你都像在打生涯最后一场。' },
        { type: 'storyFlag', target: 'late_ring_chase', value: 1, feedback: '你把剩下的职业生涯，全部押在了一枚戒指上。' },
      ],
      failureEffects: [
        { type: 'meta', target: 'morale', value: -10, feedback: '球队在第二轮出局，你在更衣室坐了很久。' },
        { type: 'wealth', target: 'wealth', value: -20, feedback: '底薪的代价，是这一年的收入还不到上一季的三分之一。' },
      ],
    },
    {
      text: '签那份大合同，我得为退役后的日子打算',
      dynamicProb: () => 0.9,
      effects: [
        { type: 'wealth', target: 'wealth', value: 320, feedback: '合同签字的那一刻，你想到的是父母和退役后的二十年。' },
        { type: 'meta', target: 'marketability', value: 6, feedback: '重建球队需要一张能卖票的脸，那张脸是你。' },
        { type: 'attr', target: 'finishing', value: 2, feedback: '无限开火权让你把进攻手段又磨了一遍。' },
        { type: 'storyFlag', target: 'late_money_taken', value: 1, feedback: '你选择了确定性，戒指成了心里那块没填上的空。' },
      ],
      failureEffects: [
        { type: 'meta', target: 'fame', value: -10, feedback: '"为了钱放弃争冠"的标签跟了你整个赛季。' },
        { type: 'meta', target: 'morale', value: -6, feedback: '输球的夜晚，你反复想起桌上另一份报价。' },
      ],
    },
  ],
},
// {触发者: 膝盖核磁报告 | 冲突: 再做一次手术搏一年 vs 就此转型 | 时机: 34 岁后的大伤}
{
  id: 'nba_late_next_chapter',
  name: '下一章怎么写',
  description: '核磁共振的报告摊在桌上，医生的措辞很谨慎："可以再试一次，但没人能保证你回来时还是同一个球员。"窗外是训练馆，里面有人在跑折返跑。',
  category: 'career',
  rarity: 'rare',
  isGood: false,
  stage: ['nba'],
  minAge: 34,
  minOvr: 62,
  minSeasonInStage: 12,
  maxAge: 42,
  weight: 2.2,
  maxTriggersPerCareer: 1,
  choices: [
    {
      text: '再做一次手术，我还想打',
      dynamicProb: (p: Player) => clamp(0.42 + (p.metaAttributes?.health ?? 60) * 0.004, 0.2, 0.85),
      effects: [
        { type: 'meta', target: 'health', value: 6, feedback: '手术很成功，康复师的日程表排到了六个月后。' },
        { type: 'attr', target: 'athleticism', value: -2, feedback: '你回来了，但第一步慢了半拍——这是所有人都看得见的事实。' },
        { type: 'meta', target: 'morale', value: 8, feedback: '能重新穿上球衣，本身就是一种胜利。' },
        { type: 'storyFlag', target: 'late_surgery_gamble', value: 1, feedback: '你把职业生涯的最后一次赌注押在了手术台上。' },
      ],
      failureEffects: [
        { type: 'meta', target: 'health', value: -15, feedback: '康复期比预期长了三个月，你开始怀疑自己还能不能回来。' },
        { type: 'meta', target: 'morale', value: -12, feedback: '康复室的天花板，你数了整整一年。' },
      ],
    },
    {
      text: '不做了，开始规划退役后的生活',
      dynamicProb: () => 0.9,
      effects: [
        { type: 'meta', target: 'health', value: 12, feedback: '不做手术意味着你还能正常走路，这在四十岁以后很重要。' },
        { type: 'wealth', target: 'wealth', value: 60, feedback: '你把原本要花在康复上的钱，投进了一家训练营。' },
        { type: 'meta', target: 'marketability', value: 10, feedback: '解说席和训练营都开始向你招手。' },
        { type: 'storyFlag', target: 'late_retire_plan', value: 1, feedback: '你开始为"球员之后的那个人"做准备。' },
      ],
      failureEffects: [
        { type: 'meta', target: 'morale', value: -8, feedback: '看着队友热身，你第一次觉得自己已经是个外人了。' },
      ],
    },
  ],
},
// {触发者: 教练的轮换表 | 冲突: 接受替补角色 vs 要求交易 | 时机: 35 岁后}
{
  id: 'nba_late_bench_or_start',
  name: '第六人的位置',
  description: '教练把你叫进办公室，桌上是一张新的轮换表：你的名字在后面，旁边写着"第六人，22 分钟"。他说这不是降级，是让球队变得更好。你今年 35 岁。',
  category: 'career',
  rarity: 'uncommon',
  isGood: true,
  stage: ['nba'],
  minAge: 35,
  minOvr: 65,
  minSeasonInStage: 12,
  maxAge: 42,
  weight: 2.2,
  maxTriggersPerCareer: 2,
  choices: [
    {
      text: '接受，我用 22 分钟打出价值',
      dynamicProb: (p: Player) => clamp(0.6 + (p.attributes?.shooting ?? 60) * 0.002, 0.4, 0.9),
      effects: [
        { type: 'attr', target: 'shooting', value: 3, feedback: '你把每一分钟都压缩成了效率，接球就投成了本能。' },
        { type: 'meta', target: 'fame', value: 8, feedback: '"最佳第六人"的讨论里开始出现你的名字。' },
        { type: 'meta', target: 'morale', value: 6, feedback: '你发现自己依然被需要，只是方式变了。' },
        { type: 'storyFlag', target: 'late_sixth_man', value: 1, feedback: '你学会了在有限的时间里做完所有事。' },
      ],
      failureEffects: [
        { type: 'meta', target: 'morale', value: -8, feedback: '替补席的日子比想象中难熬，尤其是球队输球的时候。' },
        { type: 'attr', target: 'athleticism', value: -2, feedback: '出场时间少了，身体却更容易凉。' },
      ],
    },
    {
      text: '要求交易，我还能打首发',
      dynamicProb: (p: Player) => clamp(0.35 + (p.ovr - 65) * 0.01, 0.15, 0.7),
      effects: [
        { type: 'meta', target: 'fame', value: 6, feedback: '交易流言让整个赛季都围着你转。' },
        { type: 'attr', target: 'finishing', value: 3, feedback: '新球队给了你首发位置，你把最后一口气全用在了篮下。' },
        { type: 'meta', target: 'morale', value: -5, feedback: '换城市、换体系、换更衣室，代价比你预想的大。' },
        { type: 'storyFlag', target: 'late_trade_demand', value: 1, feedback: '你用一次交易，证明自己还不想认输。' },
      ],
      failureEffects: [
        { type: 'meta', target: 'fame', value: -12, feedback: '没有球队愿意接手一份你的合同，你被留在了原地。' },
        { type: 'meta', target: 'morale', value: -10, feedback: '更衣室里没人再提这件事，但所有人都记得。' },
      ],
    },
  ],
},
// {触发者: 旧队友的电话 | 冲突: 帮老东家打一场告别赛 vs 保护身体 | 时机: 30 岁后}
{
  id: 'nba_late_old_teammate_call',
  name: '老队友的电话',
  description: '凌晨的一个电话，是十年前一起打球的队友。他现在在一支小城的球队做助教，说球队老板想办一场纪念赛，问你愿不愿意回来打一场。',
  category: 'daily',
  rarity: 'common',
  isGood: true,
  stage: ['nba'],
  minAge: 30,
  minOvr: 60,
  minSeasonInStage: 8,
  maxAge: 42,
  weight: 1.2,
  maxTriggersPerCareer: 3,
  choices: [
    {
      text: '回去打，那是我开始的地方',
      dynamicProb: () => 0.85,
      effects: [
        { type: 'meta', target: 'fame', value: 12, feedback: '那座小城的球馆坐满了人，很多是你小时候的邻居。' },
        { type: 'meta', target: 'morale', value: 8, feedback: '你在中圈环视了一圈，突然明白了自己为什么开始打球。' },
        { type: 'meta', target: 'health', value: -3, feedback: '一次不太必要的落地，让你的膝盖隐隐作痛了几天。' },
        { type: 'storyFlag', target: 'late_hometown_return', value: 1, feedback: '有些地方，你打一辈子球也只是为了回去一次。' },
      ],
      failureEffects: [
        { type: 'meta', target: 'health', value: -8, feedback: '表演赛第三节，你的小腿拉伤了。' },
      ],
    },
    {
      text: '婉拒，身体得留给赛季',
      dynamicProb: () => 0.9,
      effects: [
        { type: 'meta', target: 'health', value: 6, feedback: '你把那个周末留给了恢复和睡眠。' },
        { type: 'meta', target: 'discipline', value: 4, feedback: '职业球员的自觉，有时候就是学会说不。' },
        { type: 'wealth', target: 'wealth', value: 5, feedback: '省下的行程费和出场费，你捐给了那支球队。' },
      ],
      failureEffects: [
        { type: 'meta', target: 'morale', value: -5, feedback: '挂掉电话，你在阳台上站了很久。' },
        { type: 'meta', target: 'fame', value: -4, feedback: '小城里的球迷有些失望。' },
      ],
    },
  ],
},
// {触发者: 季后赛的伤兵名单 | 冲突: 带伤出战 vs 保住下赛季 | 时机: 33 岁后的季后赛}
{
  id: 'nba_late_playoff_warrior',
  name: '队医的摇头',
  description: '季后赛第二轮，你的腿筋在第三节拉了。队医说可以打，但风险自负——最坏的情况是缺席整个下赛季。教练看着你，什么也没说。',
  category: 'match',
  rarity: 'rare',
  isGood: true,
  stage: ['nba'],
  gamePhase: 'playoffs',
  minAge: 33,
  minOvr: 72,
  minSeasonInStage: 10,
  maxAge: 41,
  weight: 1.6,
  maxTriggersPerCareer: 3,
  choices: [
    {
      text: '打封闭，我要上场',
      dynamicProb: (p: Player) => clamp(0.4 + (p.metaAttributes?.health ?? 60) * 0.005, 0.2, 0.85),
      effects: [
        { type: 'meta', target: 'fame', value: 18, feedback: '你拖着一条腿打完了系列赛，这段画面会被反复播放。' },
        { type: 'meta', target: 'morale', value: 10, feedback: '更衣室里没人说话，但每个人看你的眼神都变了。' },
        { type: 'meta', target: 'health', value: -14, feedback: '赛季结束后，你的腿上多了一道你需要终身管理的旧伤。' },
        { type: 'storyFlag', target: 'late_played_hurt', value: 1, feedback: '你把身体押给了那轮系列赛。' },
      ],
      failureEffects: [
        { type: 'injury', target: '腿筋撕裂', value: 20, feedback: '第一节你就倒下了，之后的整个赛季都没再回来。' },
      ],
    },
    {
      text: '坐下，我不能拿整个生涯赌一轮',
      dynamicProb: () => 0.9,
      effects: [
        { type: 'meta', target: 'health', value: 10, feedback: '两周后你恢复了，膝盖和腿筋都保住了。' },
        { type: 'meta', target: 'marketability', value: 6, feedback: '"理性"这个标签，在商业上并不总是减分项。' },
        { type: 'wealth', target: 'wealth', value: 10, feedback: '球队因为你的健康，多给了你一年保障合同。' },
      ],
      failureEffects: [
        { type: 'meta', target: 'fame', value: -10, feedback: '球迷在社交媒体上说你是"常规赛球员"。' },
        { type: 'meta', target: 'morale', value: -8, feedback: '你坐在场边看球队被淘汰，那种感觉比受伤更难受。' },
      ],
    },
  ],
},
// {触发者: 城市的邀请 | 冲突: 留在本地做传奇 vs 去大市场赚更多 | 时机: 32 岁后}
{
  id: 'nba_late_local_legend',
  name: '这座城市的钥匙',
  description: '市长在一次活动上开玩笑说，退役那天会把城市的钥匙给你。同时，一支大市场球队的经理打来电话，说愿意给你一份更大的合同和更多的曝光。',
  category: 'opportunity',
  rarity: 'uncommon',
  isGood: true,
  stage: ['nba'],
  minAge: 32,
  minOvr: 70,
  minSeasonInStage: 10,
  maxAge: 42,
  weight: 1.2,
  maxTriggersPerCareer: 3,
  choices: [
    {
      text: '留下来，我想在这里退役',
      dynamicProb: () => 0.88,
      effects: [
        { type: 'meta', target: 'fame', value: 14, feedback: '球馆的横幅上开始出现你的名字。' },
        { type: 'meta', target: 'marketability', value: 12, feedback: '本地的代言一个接一个，都是长期合约。' },
        { type: 'wealth', target: 'wealth', value: 80, feedback: '球队给了你一份体面的续约，还有退役后的职位承诺。' },
        { type: 'storyFlag', target: 'late_one_city', value: 1, feedback: '你决定把整个职业生涯留在一座城市。' },
      ],
      failureEffects: [
        { type: 'meta', target: 'fame', value: -6, feedback: '"忠诚"在了这个时代，有时会被读成"没有野心"。' },
      ],
    },
    {
      text: '去大市场，趁还能打多赚一点',
      dynamicProb: (p: Player) => clamp(0.5 + (p.metaAttributes?.fame ?? 60) * 0.003, 0.3, 0.9),
      effects: [
        { type: 'wealth', target: 'wealth', value: 200, feedback: '大市场球队的合同数字，比你现在的高了一倍。' },
        { type: 'meta', target: 'marketability', value: 15, feedback: '聚光灯变亮了，代言邀约也变多了。' },
        { type: 'meta', target: 'morale', value: -5, feedback: '你在新城市住了三个月，还是没记住回家的路。' },
        { type: 'storyFlag', target: 'late_big_market', value: 1, feedback: '你把忠诚换成了支票和曝光。' },
      ],
      failureEffects: [
        { type: 'meta', target: 'morale', value: -10, feedback: '新球队的体系根本不适合你，你打了半个赛季替补。' },
        { type: 'attr', target: 'shooting', value: -2, feedback: '出手选择被彻底打乱，你的命中率掉到了生涯最低。' },
      ],
    },
  ],
},
// {触发者: 历史得分榜 | 冲突: 追一个里程碑 vs 把机会让给年轻人 | 时机: 34 岁后}
{
  id: 'nba_late_milestone_hunt',
  name: '还差 317 分',
  description: '数据组告诉你，距离历史得分榜前二十还差 317 分。按现在的出场时间，大概需要 20 场。但球队正在为季后赛席位挣扎，教练更想给年轻人机会。',
  category: 'match',
  rarity: 'rare',
  isGood: true,
  stage: ['nba'],
  minAge: 34,
  minOvr: 68,
  minSeasonInStage: 11,
  maxAge: 42,
  maxTriggersPerCareer: 1,
  weight: 2.0,
  choices: [
    {
      text: '我要追，这是我唯一能留下的东西',
      dynamicProb: (p: Player) => clamp(0.55 + (p.attributes?.shooting ?? 60) * 0.003, 0.35, 0.9),
      effects: [
        { type: 'meta', target: 'fame', value: 22, feedback: '破纪录那一晚，球馆的记分牌停了三分钟。' },
        { type: 'attr', target: 'shooting', value: 3, feedback: '为了那 317 分，你把投篮练到了生涯最准。' },
        { type: 'meta', target: 'marketability', value: 15, feedback: '历史榜单是最长的广告牌。' },
        { type: 'storyFlag', target: 'late_milestone', value: 1, feedback: '你的名字被刻进了一张不会再变的榜单。' },
      ],
      failureEffects: [
        { type: 'meta', target: 'morale', value: -8, feedback: '球队因为你的出手选择丢了季后赛席位。' },
        { type: 'meta', target: 'fame', value: -8, feedback: '"为了纪录牺牲球队"的批评跟了你一整个夏天。' },
      ],
    },
    {
      text: '让给年轻人，赢球更重要',
      dynamicProb: () => 0.85,
      effects: [
        { type: 'attr', target: 'playmaking', value: 4, feedback: '你把出手让了出去，助攻数反而创了生涯新高。' },
        { type: 'meta', target: 'morale', value: 8, feedback: '更衣室里的年轻人开始真正把你当领袖。' },
        { type: 'wealth', target: 'wealth', value: 40, feedback: '球队为你的牺牲补了一份奖金。' },
        { type: 'storyFlag', target: 'late_gave_it_up', value: 1, feedback: '你把纪录留在了别人的手里。' },
      ],
      failureEffects: [
        { type: 'meta', target: 'morale', value: -6, feedback: '赛季结束时，你离那个数字只差 41 分。' },
      ],
    },
  ],
},
];
