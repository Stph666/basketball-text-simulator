// 本文件由 config/events.ts 按阶段/路线拆分而来，仅含事件数据，不含逻辑。
import type { GameEvent, Player } from '../../types';
import { clamp } from '../../utils/random';

export const CBA_EVENTS: GameEvent[] = [
{
    id: 'cba_allstar',
    name: 'CBA全明星',
    description: '你被球迷投票选入了CBA全明星赛！这是你职业生涯的重要里程碑。',
    category: 'career',
    rarity: 'uncommon',
    isGood: true,
    stage: ['cba'],
    region: 'china',
    weight: 1,
    minAge: 20,
    maxAge: 35,
    minOvr: 55,
    choices: [
      {
        text: '在全明星赛上积极表现，争取MVP',
        probability: 0.55,
        // 动态概率：CBA 职业正赛，基准线 66
        dynamicProb: (p: Player) => {
          const ovr = p.ovr ?? 55;
          return clamp(0.80 + (ovr - 66) * 0.012, 0.35, 0.98);
        },
        effects: [
          { type: 'meta', target: 'fame', value: 22, feedback: '你在全明星正赛的炫目舞台上砍下全场最高分，成功加冕全明星MVP！全网球迷为你疯狂。' },
          { type: 'marketValue', target: 'marketValue', value: 10, feedback: '你的选秀/交易行情随之走高，身价看涨。' },
          { type: 'wealth', target: 'wealth', value: 12, feedback: '真金白银落袋，你的财务状况更加宽裕。' },
          { type: 'meta', target: 'morale', value: 5, feedback: '更衣室通道里你举着奖杯自拍，配文只有两个字：值得。发出去十分钟，点赞数破了你的职业生涯纪录。' },
          { type: 'honor', target: 'cbaAmvp', value: 1, feedback: '你在 CBA 全明星赛上捧起 AMVP 奖杯，荣誉正式入账。' },
        ],
        failureEffects: [
          { type: 'meta', target: 'morale', value: -3, feedback: '你过于急功近利地想要包揽球权，反而在表演赛中频频打铁失误，错失了斩获荣誉的最佳时机。' }
        ],
      },
      {
        text: '享受全明星氛围，放松心态',
        probability: 0.60,
        // 动态概率：娱乐休闲路线，基准线 66
        dynamicProb: (p: Player) => {
          const ovr = p.ovr ?? 55;
          return clamp(0.20 + (ovr - 66) * 0.008, 0.10, 0.45);
        },
        effects: [
          { type: 'meta', target: 'fame', value: 8, feedback: '你蹲下来给小球迷系鞋带的画面被现场镜头拍下，当晚的转播集锦里，这个片段排在所有扣篮前面。' },
          { type: 'meta', target: 'morale', value: 5, feedback: '你抛开胜负包袱在场上送出好几个趣味助攻，享受了一场轻松愉快的篮球嘉年华。' },
          { type: 'attr', target: 'teamwork', value: 1, feedback: '表演赛你送出几次不看人传球，队友赛后追着问暗号——其实没有暗号，就是玩到一块儿了。' },
        ],
        failureEffects: [
          { type: 'meta', target: 'fame', value: -2, feedback: '你的表现过于平淡，在众多闪耀球星中几乎没有给电视机前的观众留下任何深刻印象。' }
        ],
      },
    ],
  },
{
    id: 'cba_playoff',
    // 事件链：本事件结算后，同赛季追加后续事件，让一次性剧情变成两段式。
    nextEventId: 'cba_sweep_or_swept',
    name: '季后赛关键战',
    description: 'CBA季后赛半决赛，系列赛2-2平，第五场生死战，你投丢了关键罚球，球队惨遭淘汰。',
    category: 'match',
    rarity: 'uncommon',
    isGood: false,
    stage: ['cba'],
    region: 'china',
    weight: 1,
    // EF8 参数订正（行为变更）：CBA 阶段实际年龄只到 22，原值 23 永不进池，改为 21（对齐 cba_playoff_seeding）
    minAge: 21,
    maxAge: 34,
    choices: [
      {
        text: '痛定思痛，苦练罚球和心理素质',
        probability: 0.55,
        // 动态概率（正向成长）：基准线 66。总评越高，逆境救赎的成功率越高。
        dynamicProb: (p: Player) => {
          const ovr = p.ovr ?? 60;
          return clamp(0.55 + (ovr - 66) * 0.015, 0.25, 0.90);
        },
        effects: [
          { type: 'attr', target: 'shooting', value: 2, feedback: '失败没有击垮你，反而成为你蜕变的养分。整个休赛期你在训练馆疯狂加练罚球，心智变得前所未有的坚韧。' },
          { type: 'attr', target: 'playmaking', value: 3, feedback: '整个休赛期你陪二队小孩跑挡拆，出球时机拆开讲了几百遍。季前训练赛打完，教练把你的名字挪进了首发一栏。' },
          { type: 'meta', target: 'fame', value: -5, feedback: '「关键罚球不中」的集锦在热榜上挂了三天，评论区有人把你大学时的比赛翻出来逐帧挑毛病。' },
          { type: 'meta', target: 'morale', value: -5, feedback: '回城的航班上你一路戴着耳机没说话。那两次出手的画面，闭上眼就能重放一遍。' },
        ],
        failureEffects: [
          { type: 'meta', target: 'morale', value: -8, feedback: '巨大的心理阴影让你在随后的几次队内对抗中面对罚球线依然双手发颤，短时间内很难走出心魔。' },
          { type: 'attr', target: 'shooting', value: -1 }
        ],
      },
      {
        text: '无法从阴影中走出，心理崩溃',
        probability: 0.30,
        // 动态概率（负向负面）：基准线 66。注意这里的系数是负数 (-0.012)。
        // 意味着总评越高（比如 76），陷入崩溃的概率反而越低（从 0.30 跌到 0.18），符合球星大心脏的设定。
        dynamicProb: (p: Player) => {
          const ovr = p.ovr ?? 60;
          return clamp(0.30 - (ovr - 66) * 0.012, 0.05, 0.60);
        },
        effects: [
          { type: 'meta', target: 'fame', value: -10, feedback: '你彻底陷入了外界铺天盖地的指责与网暴之中，自信心跌入谷底，训练也开始敷衍塞责。' },
          { type: 'meta', target: 'morale', value: -10, feedback: '训练馆的罚球线你开始绕着走。教练把录像停在出手那一帧，你盯着地板，没抬眼。' },
          { type: 'attr', target: 'playmaking', value: -2, feedback: '这次波折让你的组织出现了波动，需要重新找状态。' },
          { type: 'marketValue', target: 'marketValue', value: -5, feedback: '你的行情受到了冲击，市场估值回落。' },
        ],
        failureEffects: [
          { type: 'meta', target: 'morale', value: -5, feedback: '糟糕的状态引发了教练组的信任危机，甚至险些被球队放入冷宫。' }
        ],
      },
    ],
  },
{
    // {主题三要素：三连客的航班大巴行程 / 劳损恢复与状态保持的取舍 / 赛季中段客场背靠背}
    id: 'cba_road_weariness',
    name: '三千里背靠背',
    description: '赛季中段，三个客场连着打，航班、大巴、酒店三点一线。第二场打完凌晨两点落地，第三场明晚开球。你的小腿像灌了铅，队医看了眼恢复数据，把冰袋和按摩床指给你："明天上午的投篮训练，你自己定去不去。"',
    category: 'daily',
    rarity: 'common',
    isGood: false,
    stage: ['cba'],
    region: 'china',
    weight: 1,
    minAge: 21,
    maxAge: 34,
    minSeasonInStage: 1,
    maxTriggersPerCareer: 2,
    choices: [
      {
        text: '上午的投篮训练照去，一组不落',
        probability: 0.55,
        // 动态概率：长途落地后的手感保卫战，看自律与健康底子。CBA 基准线设为 66。
        dynamicProb: (p: Player) => {
          const score = (p.discipline ?? 50) * 0.5 + (p.metaAttributes?.health ?? 50) * 0.5;
          return clamp(0.55 + (score - 66) * 0.012, 0.15, 0.92);
        },
        effects: [
          { type: 'attr', target: 'shooting', value: 2, feedback: '长途落地后的五百次出手你拆成十组投完，最后一组命中率最高。手感这东西，是连着投才连着的。' },
          { type: 'meta', target: 'morale', value: 3, feedback: '三连客拿下两场。回程大巴上全队都睡了，你看着窗外掠过的路灯，心里是踏实的。' },
        ],
        failureEffects: [
          { type: 'meta', target: 'health', value: -3, feedback: '第三场第四节小腿抽筋，你被架着下场。队医没说"我早说过"，但他看你的眼神就是这个意思。' },
        ],
      },
      {
        text: '听身体的，上午泡在恢复室',
        probability: 0.80,
        // 动态概率：科学恢复看自律与沉稳。CBA 基准线设为 66。
        dynamicProb: (p: Player) => {
          const score = (p.discipline ?? 50) * 0.6 + (p.metaAttributes?.purity ?? 50) * 0.4;
          return clamp(0.80 + (score - 66) * 0.01, 0.40, 0.95);
        },
        effects: [
          { type: 'meta', target: 'health', value: 4, feedback: '冰敷、按摩、睡眠舱一样没落。第三场的第四节，你是全队跑得最动的那一个。' },
          { type: 'meta', target: 'discipline', value: 2, feedback: '职业球员的第一课是学会怎么歇——这话你新秀年听过，跑完这三千里才算听懂。' },
        ],
        failureEffects: [
          { type: 'attr', target: 'shooting', value: -1, feedback: '第三场你手感全无，三次出手都短了半寸。赛后你把"歇"字翻来覆去想了半宿。' },
        ],
      },
    ],
  },
{
    // {主题三要素：连败中的主场看台 / 倒戈嘘声下的回应方式 / 主场连败期间}
    id: 'cba_home_fans_boos',
    name: '看台上的围巾',
    description: '主场四连败，终场哨响时看台第一次响起嘘声，有球迷把围巾扔了下来。更衣室里没人说话，老队长收拾装备收拾得很慢。明晚还有个主场，球票早就卖出去了。',
    category: 'daily',
    rarity: 'common',
    isGood: false,
    stage: ['cba'],
    region: 'china',
    weight: 1,
    minAge: 22,
    maxAge: 34,
    minSeasonInStage: 1,
    maxTriggersPerCareer: 1,
    choices: [
      {
        text: '赛后留下来，绕场向没走的球迷致意',
        probability: 0.55,
        // 动态概率：当众低头看心态与名望底子。CBA 基准线设为 66。
        dynamicProb: (p: Player) => {
          const score = (p.metaAttributes?.morale ?? 50) * 0.5 + (p.metaAttributes?.fame ?? 40) * 0.5;
          return clamp(0.55 + (score - 66) * 0.012, 0.15, 0.92);
        },
        effects: [
          { type: 'attr', target: 'shooting', value: 2, feedback: '你把嘘声变成了训练馆里的加练次数。' },
          { type: 'meta', target: 'fame', value: 6, feedback: '那段绕场致意的视频传了一整晚，评论区吵翻了天，但点赞最高的一条写着：输球没输人。' },
          { type: 'meta', target: 'morale', value: 3, feedback: '看台角落有个孩子举着你的名字喊了很久，你把手腕上缠完的腕带抛给了他。' },
        ],
        failureEffects: [
          { type: 'meta', target: 'fame', value: -2, feedback: '嘘声比想象中响。你低着头快步穿过通道，那段路没人拍下来，但你自己记得。' },
        ],
      },
      {
        text: '什么都不说，把下一场打赢',
        probability: 0.80,
        // 动态概率：用胜利回应看即战力。CBA 基准线设为 66。
        dynamicProb: (p: Player) => {
          const score = (p.attributes?.finishing ?? 50) * 0.5 + (p.discipline ?? 50) * 0.5;
          return clamp(0.80 + (score - 66) * 0.01, 0.40, 0.95);
        },
        effects: [
          { type: 'attr', target: 'finishing', value: 2, feedback: '那几天加练的对抗上篮全用上了——你全场冲击篮筐十一次，站上罚球线九回，把比分咬到最后一分钟。' },
          { type: 'meta', target: 'fame', value: 10, feedback: '赢球那晚，扔围巾的那片看台喊的是"留队"。你抬头看了很久。' },
          { type: 'meta', target: 'morale', value: 4, feedback: '五连胜的开头就是这一场。老队长赛后把那围巾捡了回来，挂在你更衣柜上：留着，别忘。' },
        ],
        failureEffects: [
          { type: 'meta', target: 'morale', value: -4, feedback: '又输了，五连败。终场时你听见看台上有人喊"退票"，声音不大，字字都听清了。' },
        ],
      },
    ],
  },
{
    // {主题三要素：篮协集训名单 / 国字号荣誉与俱乐部位置的取舍 / 国际比赛窗口期}
    // 与大学「省队征召函」错开：触发者为国家队（非省体育局）、冲突为俱乐部轮换位置（非学业）、时机为 FIBA 窗口期（非赛季间歇集训）。
    id: 'cba_national_team_call',
    name: '国字号征召',
    description: '国际比赛窗口期，集训名单下来了，你的名字在列。俱乐部不太痛快——你正是轮换主力，走两周，位置可能就不是你的了。领队把放行函和一份队医的伤病风险评估，一起放在你桌上。',
    category: 'opportunity',
    rarity: 'uncommon',
    isGood: true,
    stage: ['cba'],
    region: 'china',
    weight: 1,
    minAge: 22,
    maxAge: 32,
    minOvr: 60,
    // EF8 参数订正（行为变更）：原值 2 = CBA 总季数，仅最后一季可触发，窗口过窄，改为 1
    minSeasonInStage: 1,
    maxTriggersPerCareer: 1,
    choices: [
      {
        text: '去。国家队这三个字，值两周',
        probability: 0.55,
        // 动态概率：国字号站稳看名气与即战力。CBA 基准线设为 66。
        dynamicProb: (p: Player) => {
          const score = (p.metaAttributes?.fame ?? 40) * 0.5 + (p.ovr ?? 50) * 0.5;
          return clamp(0.55 + (score - 66) * 0.012, 0.15, 0.92);
        },
        effects: [
          { type: 'meta', target: 'fame', value: 15, feedback: '窗口期第二场，你末节连得七分。地方台的重播放了三遍，家里那台电视每次都开到最大声。' },
          { type: 'attr', target: 'defense', value: 2, feedback: '国家队的防守教练把你的横移拆开重装。两周，你的笔记本记满了一本半。' },
          { type: 'wealth', target: 'wealth', value: 12, feedback: '集训津贴和出场奖金到账那天，你先给家里转了一半。' },
          { type: 'meta', target: 'morale', value: 3, feedback: '球衣胸前的字从俱乐部变成了国家。第一次穿上它热身时，你在通道里深吸了一口气。' },
        ],
        failureEffects: [
          { type: 'marketValue', target: 'marketValue', value: -8, feedback: '回来发现位置被人顶了。教练组给了你两周替补时间"找状态"——国字号的荣光和板凳的凉，隔半个月全让你尝了。' },
        ],
      },
      {
        text: '以伤病风险为由婉拒，这次留守俱乐部',
        probability: 0.80,
        // 动态概率：留守守成看沉稳与执行。CBA 基准线设为 66。
        dynamicProb: (p: Player) => {
          const score = (p.discipline ?? 50) * 0.6 + (p.metaAttributes?.purity ?? 50) * 0.4;
          return clamp(0.80 + (score - 66) * 0.01, 0.40, 0.95);
        },
        effects: [
          { type: 'attr', target: 'finishing', value: 2, feedback: '留守的两周你把位置坐实了：五场比赛三场得分上双，轮换表上你的名字再没挪过。' },
          { type: 'marketValue', target: 'marketValue', value: 12, feedback: '球探报告里添了一句"俱乐部核心轮换，职业素养佳"——后半句，有几支球队真的看重。' },
          { type: 'meta', target: 'discipline', value: 2, feedback: '婉拒的电话你亲自打的，措辞教练帮你过了两遍。进退留了余地，人都体面。' },
        ],
        failureEffects: [
          { type: 'meta', target: 'fame', value: -4, feedback: '名单公布后，网上有帖子把你缺席的理由猜了个遍。你一条没回，但那条帖子你点开过不止一次。' },
        ],
      },
    ],
  },
{
    // {主题三要素：洛杉矶特训营行程单 / 海外闭关改造与休整养伤的取舍 / 休赛期}
    id: 'cba_usa_training',
    name: '太平洋对岸的六周',
    description: '休赛期，经纪人发来一份洛杉矶特训营的行程单：六周，一对一教练、体能团队、康复设备，价钱也写得很清楚——差不多是你小半年的积蓄。队里有人劝你：歇了吧，这赛季打得够狠了。',
    category: 'opportunity',
    rarity: 'uncommon',
    isGood: true,
    stage: ['cba'],
    region: 'china',
    weight: 1,
    minAge: 22,
    maxAge: 33,
    minSeasonInStage: 1,
    maxTriggersPerCareer: 1,
    choices: [
      {
        text: '交钱，去。把自己扔到没人认识你的地方改毛病',
        probability: 0.55,
        // 动态概率：闭关改造看自律与身体底子。CBA 基准线设为 66。
        dynamicProb: (p: Player) => {
          const score = (p.discipline ?? 50) * 0.5 + (p.metaAttributes?.health ?? 50) * 0.5;
          return clamp(0.55 + (score - 66) * 0.012, 0.15, 0.92);
        },
        effects: [
          { type: 'attr', target: 'shooting', value: 2, feedback: '特训师把你的出手点抬高了半寸。六周一万一千次出手，回国后体测日，助教把你的出手慢动作回放看了三遍。' },
          { type: 'attr', target: 'athleticism', value: 2, feedback: '那边把你的落地缓冲整整练了三周。队医复查时说，你膝踝的负荷数据是近三年最好看的一版。' },
          { type: 'marketValue', target: 'marketValue', value: 20, feedback: '新赛季前三场你的表现被几家媒体写进了"休赛期进化名单"。' },
          { type: 'meta', target: 'morale', value: 2, feedback: '没人认识你的球馆里，你练得比谁都狠——练给谁看，你自己清楚。' },
        ],
        failureEffects: [
          { type: 'wealth', target: 'wealth', value: -10, feedback: '六周练得太狠，你带着疲劳性骨膜炎进了赛季初的伤病名单。钱花了，肉疼，腿也疼。' },
          { type: 'meta', target: 'health', value: -2, feedback: '倒时差加高强度，回国后整整两周，你的体测数据全线飘红。' },
        ],
      },
      {
        text: '留在国内，跟队休整，把身体养回来',
        probability: 0.80,
        // 动态概率：养精蓄锐看沉稳与健康底子。CBA 基准线设为 66。
        dynamicProb: (p: Player) => {
          const score = (p.metaAttributes?.health ?? 50) * 0.6 + (p.discipline ?? 50) * 0.4;
          return clamp(0.80 + (score - 66) * 0.01, 0.40, 0.95);
        },
        effects: [
          { type: 'meta', target: 'health', value: 6, feedback: '两个月的规律作息加系统康复，新赛季体检报告的每一行都是绿字。' },
          { type: 'meta', target: 'morale', value: 3, feedback: '休假回了趟家。母亲的饭桌和基地的力量房两点一线，报到那天你重了三公斤——净肌肉。' },
          { type: 'meta', target: 'discipline', value: 2, feedback: '休赛期没有教练盯，你自己把周计划排满贴在冰箱上，执行率九成。' },
        ],
        failureEffects: [
          { type: 'attr', target: 'defense', value: -1, feedback: '回来发现联赛外援换了一茬，一个比一个快。第一场热身赛你被过了三次，休整攒下的松弛感碎得很快。' },
        ],
      },
    ],
  },
{
    // {主题三要素：常规赛收官的卡位对手 / 赢球锁定席位与失手跌位的悬崖 / 常规赛最后一轮}
    // 与既有「季后赛关键战」（季后赛半决赛生死战）错开：本事件时机为常规赛收官轮，冲突为卡位与主场优势之争。
    id: 'cba_playoff_seeding',
    name: '收官战',
    description: '常规赛最后一轮，你们和对手卡在同一个胜场——赢的进季后赛还锁定主场优势，输的直接跌到第七，首轮就碰常规赛冠军。赛前动员就一句话，教练在战术板上写得很直：这一场，顶十场。',
    category: 'match',
    rarity: 'uncommon',
    isGood: true,
    stage: ['cba'],
    region: 'china',
    weight: 1,
    minAge: 21,
    maxAge: 34,
    minSeasonInStage: 1,
    maxTriggersPerCareer: 2,
    choices: [
      {
        text: '当抢七打，倾其所有',
        probability: 0.55,
        // 动态概率：生死战自证看即战力。CBA 基准线设为 66。
        dynamicProb: (p: Player) => {
          const score = (p.attributes?.finishing ?? 50) * 0.5 + (p.attributes?.athleticism ?? 50) * 0.5;
          return clamp(0.55 + (score - 66) * 0.012, 0.15, 0.92);
        },
        effects: [
          { type: 'attr', target: 'finishing', value: 2, feedback: '第四节你连突带罚拿下十一分。最后两分钟，对面教练的暂停用光了。' },
          { type: 'meta', target: 'fame', value: 12, feedback: '终场哨响，大屏打出"季后赛，我们来了"。你被队友围在中间的那张照片，第二天登了本地报纸体育版头条。' },
          { type: 'meta', target: 'morale', value: 4, feedback: '更衣室的香槟喷了你一脸。常规赛八个月，就为这一下。' },
        ],
        failureEffects: [
          { type: 'meta', target: 'morale', value: -4, feedback: '最后一攻你的横传被断，对面打成绝杀。更衣室没人说话，你盯着自己的鞋看了很久——那双鞋，后来很久没穿。' },
          { type: 'meta', target: 'fame', value: -5, feedback: '技术台的失误统计你占了一半。赛后混采区你主动停下接受了采访，网络上的风评却没因此少骂一句。' },
        ],
      },
      {
        text: '执行教练方案，压节奏，打成功率',
        probability: 0.80,
        // 动态概率：稳扎稳打看球商与执行。CBA 基准线设为 66。
        dynamicProb: (p: Player) => {
          const score = (p.attributes?.playmaking ?? 50) * 0.5 + (p.discipline ?? 50) * 0.5;
          return clamp(0.80 + (score - 66) * 0.01, 0.40, 0.95);
        },
        effects: [
          { type: 'attr', target: 'playmaking', value: 2, feedback: '按部就班打满全场，你的助攻失误比七比一。教练在技术统计那一栏画了个圈。' },
          { type: 'meta', target: 'discipline', value: 3, feedback: '赢球的过程不算好看，但季后赛门票和主场优势都到手了。复盘会上教练只讲了一句："这叫成熟。"' },
          { type: 'meta', target: 'fame', value: 8, feedback: '本地解说赛后提到你三次，两次是"冷静"，一次是"这场球的钥匙"。' },
        ],
        failureEffects: [
          { type: 'meta', target: 'morale', value: -3, feedback: '节奏压过了头，末节领先五分被翻。复盘会开了三个小时，你的两次选择被翻来覆去放了四遍。' },
        ],
      },
    ],
  },
{
    // {主题三要素：主教练的轮换决定 / 公开顶撞后的雪藏与和解 / 连败期的轮换争议}
    // 与 EF5「教练让你改位置」（赛季前·改位裁决）错开：本事件冲突为顶撞后的冷战争执，时机为赛季中段连败期。
    id: 'cba_young_dnp',
    name: '不出战',
    description: '连败第三场，第三节还剩四分钟你被换下——正是对面追分最凶的时候。你攥着毛巾在场边看着球队输球。赛后发布会，记者问教练换人的考虑，你没忍住，当场顶了一句。第二天的名单出来，你的名字后面跟着三个字：不出战。',
    category: 'discipline',
    rarity: 'common',
    isGood: false,
    stage: ['cba'],
    region: 'china',
    weight: 1,
    minAge: 20,
    maxAge: 26,
    minSeasonInStage: 1,
    maxTriggersPerCareer: 1,
    choices: [
      {
        text: '当晚就去敲教练办公室的门',
        probability: 0.55,
        // 动态概率：主动破冰看心态与沉稳。CBA 基准线设为 66。
        dynamicProb: (p: Player) => {
          const score = (p.metaAttributes?.morale ?? 50) * 0.5 + (p.discipline ?? 50) * 0.5;
          return clamp(0.55 + (score - 66) * 0.012, 0.15, 0.92);
        },
        effects: [
          { type: 'meta', target: 'discipline', value: 4, feedback: '道歉的腹稿你打了三页，进门一句没用上——教练先开了口："知道错哪了吗？"你说知道。他说："坐下，看段录像。"那晚你们聊到灯熄。' },
          { type: 'attr', target: 'playmaking', value: 1, feedback: '教练给你讲了他换人那一刻在场上看到的东西。你记了三页纸，字越写到后面越慢。' },
          { type: 'meta', target: 'morale', value: 3, feedback: '第三场你回到轮换，出场时间比被雪藏前还多四分钟。替补席上老队长撞了下你的拳头："小子，长进了。"' },
        ],
        failureEffects: [
          { type: 'meta', target: 'morale', value: -3, feedback: '门敲了，话没说圆。教练听完只回了三个字："知道了。"之后五场，你的名字还在不出战那一栏，连字都没换过。' },
          { type: 'meta', target: 'discipline', value: -2, feedback: '敲门用了十足的勇气，进门后才发现光有勇气不够。你为自己的嘴付出了六场球票钱的教训。' },
        ],
      },
      {
        text: '先冷两天，请老队长带话，找个台阶下',
        probability: 0.80,
        // 动态概率：借台阶下看沉稳与人缘。CBA 基准线设为 66。
        dynamicProb: (p: Player) => {
          const score = (p.metaAttributes?.purity ?? 50) * 0.5 + (p.attributes?.playmaking ?? 50) * 0.5;
          return clamp(0.80 + (score - 66) * 0.01, 0.40, 0.95);
        },
        effects: [
          { type: 'attr', target: 'athleticism', value: 1, feedback: '板凳席上的每一天，你都用来补身体。' },
          { type: 'meta', target: 'morale', value: 2, feedback: '老队长替你跑了一趟办公室。第二天训练结束，教练把你加练了四十分钟折返——雪藏解除的方式很教练，但解除了。' },
          { type: 'meta', target: 'discipline', value: 3, feedback: '那四十分钟折返你一组没落。跑完吐了，吐完把最后两组跑完了。' },
        ],
        failureEffects: [
          { type: 'meta', target: 'discipline', value: -2, feedback: '冷处理的第三天，你在力量房跟队友发的牢骚被添油加醋传进了教练耳朵。冷两天，变成了冷两周。' },
          { type: 'meta', target: 'fame', value: -3, feedback: '更衣室里的裂痕传到了记者耳朵里。"队内失和"四个字上了本地论坛的热帖，配图是你雪藏时的空椅子。' },
        ],
      },
    ],
  },
{
    // {主题三要素：持球型小外援 / 你的球权与战术地位被压缩 / 常规赛中段引援磨合期}
    // 与「不出战」（主教练·顶撞冷战·连败期）错开：本事件冲突对象是队友球权，非教练。
    id: 'cba_import_ball_hog',
    name: '被切走的触球数',
    description: '新援小外援到队第二周，占走了三成球权。翻译私下半开玩笑："他的合同里有出场时间条款。"你的场均触球从五十八次掉到三十一次，跑出来的底线空位，球一次次从你头顶传向另一侧。',
    category: 'daily',
    rarity: 'common',
    isGood: false,
    stage: ['cba'],
    region: 'china',
    weight: 1,
    minAge: 20,
    maxAge: 34,
    minSeasonInStage: 1,
    maxTriggersPerCareer: 2,
    choices: [
      {
        text: '抱着笔记本去找教练，把录像一帧帧指给他看',
        probability: 0.55,
        // 动态概率：拿回球权看球商与底气。CBA 基准线设为 66。
        dynamicProb: (p: Player) => {
          const score = (p.attributes?.playmaking ?? 50) * 0.5 + (p.discipline ?? 50) * 0.5;
          return clamp(0.55 + (score - 66) * 0.012, 0.15, 0.92);
        },
        effects: [
          { type: 'attr', target: 'playmaking', value: 2, feedback: '你把三场比赛的无球跑位剪成七分钟的片子。教练看到第四分钟时按了暂停："下个战术周期给你。"两周后你的触球回到了五十次。' },
          { type: 'meta', target: 'fame', value: 5, feedback: '本地解说在节目里提了这事："年轻人不吵不闹，拿录像说话。"这句评价被剪进了集锦。' },
          { type: 'meta', target: 'morale', value: 3, feedback: '球重新回到你手上的那个主场，你打了赛季最高效的一节。' },
        ],
        failureEffects: [
          { type: 'meta', target: 'morale', value: -3, feedback: '教练看完录像，沉默了几秒："再等等，他的合同有条款。"你合上电脑，那些圈红的跑位白圈了。' },
        ],
      },
      {
        text: '不争了，把无球跑位和接球投练到让他离不开你',
        probability: 0.80,
        // 动态概率：无球进化看投射功底与自律。CBA 基准线设为 66。
        dynamicProb: (p: Player) => {
          const score = (p.attributes?.shooting ?? 50) * 0.6 + (p.discipline ?? 50) * 0.4;
          return clamp(0.80 + (score - 66) * 0.01, 0.40, 0.95);
        },
        effects: [
          { type: 'attr', target: 'shooting', value: 2, feedback: '加练的五百次接球投没白费——你成了他突分之后最稳的终结点，挡拆外弹的命中率排进了联盟前五。' },
          { type: 'attr', target: 'teamwork', value: 2, feedback: '不持球之后，你反而看清了全队的跑位。两次底线战术是你在暂停时画给教练的。' },
          { type: 'meta', target: 'morale', value: 2, feedback: '翻译转述了他的原话："这小子跑位，像装了导航。"你把这句话记进了训练日志。' },
        ],
        failureEffects: [
          { type: 'meta', target: 'fame', value: -2, feedback: '触球数没涨，出手数也在缩。赛季中期评选"进步最快"，名单里没有你。' },
        ],
      },
    ],
  },
{
    // {主题三要素：末节争议判罚 / 赛后开炮的声量与罚单禁赛的取舍 / 争议哨当晚的混采区}
    // 与「看台上的围巾」（球迷·倒戈嘘声·连败期间）错开：本事件触发者是裁判，时机是单场赛后当晚。
    id: 'cba_ref_controversy',
    name: '大屏上的第三遍回放',
    description: '输球的最后一分钟，你被吹了两次走步——第二次的回放在大屏上放了三遍，看台的骂声一浪高过一浪。混采区的话筒已经递到嘴边，而这赛季联盟刚开过三张"评论裁判"的罚单。',
    category: 'daily',
    rarity: 'common',
    isGood: false,
    stage: ['cba'],
    region: 'china',
    weight: 1,
    minAge: 20,
    maxAge: 34,
    minSeasonInStage: 1,
    maxTriggersPerCareer: 1,
    choices: [
      {
        text: '对着直播镜头，把想说的话说完',
        probability: 0.55,
        // 动态概率：公开开炮看声量与心气。CBA 基准线设为 66。
        dynamicProb: (p: Player) => {
          const score = (p.metaAttributes?.fame ?? 40) * 0.5 + (p.metaAttributes?.morale ?? 50) * 0.5;
          return clamp(0.55 + (score - 66) * 0.012, 0.15, 0.92);
        },
        effects: [
          { type: 'attr', target: 'defense', value: 1, feedback: '你学会了在争议判罚后更干净地防守。' },
          { type: 'meta', target: 'fame', value: 12, feedback: '"我希望那两次走步，裁判自己回家也能看三遍。"这段采访当晚被剪成短视频，播放量是球队官微一个月的总和。' },
          { type: 'meta', target: 'morale', value: 4, feedback: '说出口的那半分钟，你后背是麻的。回到大巴上，老队长发来两个字：解气。' },
        ],
        failureEffects: [
          { type: 'meta', target: 'fame', value: -5, feedback: '罚单第二天就下来了：通报批评，罚款两万，停赛一场。联盟的通报里管你的话叫"不当言论"。' },
          { type: 'meta', target: 'morale', value: -3, feedback: '停赛那场你坐在看台最角落，看着球队加时输球。镜头扫过来时，你把外套拉到了头顶。' },
          { type: 'wealth', target: 'wealth', value: -3, feedback: '两万罚款从当月工资里划走，短信提醒来得比裁判的报告还快。' },
        ],
      },
      {
        text: '把话咽回去，赛后把录像发给联赛申诉',
        probability: 0.80,
        // 动态概率：走流程看沉稳与自律。CBA 基准线设为 66。
        dynamicProb: (p: Player) => {
          const score = (p.discipline ?? 50) * 0.6 + (p.metaAttributes?.purity ?? 50) * 0.4;
          return clamp(0.80 + (score - 66) * 0.01, 0.40, 0.95);
        },
        effects: [
          { type: 'attr', target: 'playmaking', value: 1, feedback: '你开始用传球回应哨声。' },
          { type: 'meta', target: 'discipline', value: 4, feedback: '申诉材料你整理到凌晨，两次走步的帧号标得清清楚楚。两周后裁判内部评议的反馈传回来：一次误判，已记入考核。' },
          { type: 'meta', target: 'morale', value: 2, feedback: '没有热搜，没有罚单。下一场那个裁判吹你队的比赛，尺度明显干净了很多——圈内人管这叫"懂事"。' },
        ],
        failureEffects: [
          { type: 'meta', target: 'morale', value: -3, feedback: '申诉邮件发了三周，联赛办的回复始终是两个字：收到。第三遍回放的截图还在你手机相册里，删了两次都没删掉。' },
        ],
      },
    ],
  },
{
    // {主题三要素：赞助商品牌日活动 / 带伤站台与静养备战的取舍 / 背靠背客场之间的商业档期}
    // 与「太平洋对岸的六周」（经纪商·特训取舍·休赛期）错开：本事件触发者是赞助商，时机是赛季中商业档期。
    id: 'cba_sponsor_conflict',
    name: '背景板中间的名字',
    description: '赞助商的品牌日卡在两个客场之间：飞过去站台两小时，再坐红眼航班赶回来打背靠背。你的脚踝还肿着，队医的原话是"最好静养"。对接人发来的行程表上，你的名字印在背景板正中间。',
    category: 'daily',
    rarity: 'common',
    isGood: false,
    stage: ['cba'],
    region: 'china',
    weight: 1,
    minAge: 20,
    maxAge: 34,
    minSeasonInStage: 1,
    maxTriggersPerCareer: 1,
    choices: [
      {
        text: '如约飞去，站在背景板正中间',
        probability: 0.55,
        // 动态概率：带伤履约看自律与健康底子。CBA 基准线设为 66。
        dynamicProb: (p: Player) => {
          const score = (p.discipline ?? 50) * 0.5 + (p.metaAttributes?.health ?? 50) * 0.5;
          return clamp(0.55 + (score - 66) * 0.012, 0.15, 0.92);
        },
        effects: [
          { type: 'wealth', target: 'wealth', value: 20, feedback: '年度合作的续约款提前到账，品牌总监在合同附件里把你的名字从"球员"改成了"年度伙伴"。' },
          { type: 'meta', target: 'fame', value: 8, feedback: '现场两千个签名签到手抽筋。活动结束你随手发的九宫格，成了品牌当晚转赞最高的物料。' },
        ],
        failureEffects: [
          { type: 'meta', target: 'health', value: -4, feedback: '红眼航班加两小时站立，第二天热身时脚踝肿得塞不进球鞋。背靠背第二场，你只打了十一分钟。' },
          { type: 'meta', target: 'morale', value: -2, feedback: '队医没骂你，只把冰袋绑得比平时紧。你坐在恢复室里，行程表还揣在包里，边角已经被揉皱了。' },
        ],
      },
      {
        text: '依队医的建议请假，把脚踝交给冰袋',
        probability: 0.80,
        // 动态概率：养伤备战看健康底子与沉稳。CBA 基准线设为 66。
        dynamicProb: (p: Player) => {
          const score = (p.metaAttributes?.health ?? 50) * 0.6 + (p.discipline ?? 50) * 0.4;
          return clamp(0.80 + (score - 66) * 0.01, 0.40, 0.95);
        },
        effects: [
          { type: 'meta', target: 'health', value: 5, feedback: '三天静养加两次理疗，背靠背第二场你打了三十四分钟，正负值全队第一。队医赛后冲你比了个大拇指。' },
          { type: 'meta', target: 'morale', value: 3, feedback: '品牌方事后把到场改成了视频连线，两小时变二十分钟。你举着手机站在力量房，背景是杠铃架——那条视频的评论区都在夸"真实"。' },
        ],
        failureEffects: [
          { type: 'wealth', target: 'wealth', value: -5, feedback: '品牌方按条款扣掉了年度合作的尾款。对接人最后的消息只有一句："下次行程，提前一个月锁死。"' },
          { type: 'meta', target: 'fame', value: -3, feedback: '品牌官微当晚的活动图里，背景板中间的名字换成了外援。有眼尖的球迷截图发帖："他放鸽子了？"' },
        ],
      },
    ],
  },
{
    // {主题三要素：0-3 的系列赛悬崖 / 避免被横扫的体面与轮换练兵的取舍 / 季后赛首轮第四场前夜}
    // 与「季后赛关键战」（半决赛2-2·生死战救赎）、「收官战」（常规赛末轮卡位）错开：本事件锚定首轮第四场前夜。
    id: 'cba_sweep_or_swept',
    name: '贴好托运单的行李',
    description: '季后赛首轮 0 比 3，更衣室的行李箱提前一周就贴好了托运单。明晚第四场——要么赢回一场，把体面留在自己主场；要么 0 比 4，成为对手横扫海报的背景。老将系鞋带系了很久，一直没抬头。',
    category: 'match',
    rarity: 'uncommon',
    isGood: false,
    stage: ['cba'],
    region: 'china',
    weight: 1,
    minAge: 20,
    maxAge: 34,
    minSeasonInStage: 1,
    maxTriggersPerCareer: 1,
    choices: [
      {
        text: '血战到底，把这场球留在主场',
        probability: 0.55,
        // 动态概率：绝境血战看终结硬度与运动能力。CBA 基准线设为 66。
        dynamicProb: (p: Player) => {
          const score = (p.attributes?.finishing ?? 50) * 0.5 + (p.attributes?.athleticism ?? 50) * 0.5;
          return clamp(0.55 + (score - 66) * 0.012, 0.15, 0.92);
        },
        effects: [
          { type: 'attr', target: 'finishing', value: 2, feedback: '你打了四十一分钟，冲击篮筐十五次，站上罚球线十一回。赢球的那个夜晚，主场没一个人提前退场。' },
          { type: 'meta', target: 'fame', value: 6, feedback: '"1 比 3，但我们没躺下。"这句话印在了第二天本地报纸的体育版头条。' },
          { type: 'meta', target: 'morale', value: 4, feedback: '更衣室里没人提下一场。老队长把比赛用球抱给你："这场，值得。"托运单还贴在行李箱上，但更衣室笑了很久。' },
        ],
        failureEffects: [
          { type: 'meta', target: 'morale', value: -5, feedback: '终场哨响时，对面替补席已经开始了横扫庆典的拥抱。你在球员通道口站了一会儿，听见广播在念对手的名字。' },
        ],
      },
      {
        text: '执行教练的轮换方案，第四节让年轻阵容去磨',
        probability: 0.80,
        // 动态概率：练兵收官看球商与执行。CBA 基准线设为 66。
        dynamicProb: (p: Player) => {
          const score = (p.attributes?.playmaking ?? 50) * 0.5 + (p.discipline ?? 50) * 0.5;
          return clamp(0.80 + (score - 66) * 0.01, 0.40, 0.95);
        },
        effects: [
          { type: 'attr', target: 'defense', value: 1, feedback: '被横扫的那个夏天，你把防守脚步磨了一遍又一遍。' },
          { type: 'meta', target: 'discipline', value: 3, feedback: '复盘会上教练只讲了一句话："接受差距是变强的第一步。"你把这句话抄在了休赛期计划的第一页。' },
          { type: 'meta', target: 'morale', value: 2, feedback: '第四节你坐在替补席，看着提上来的二队小孩投进了生涯第一个季后赛进球。你没鼓掌，但心里松了一块。' },
        ],
        failureEffects: [
          { type: 'meta', target: 'morale', value: -4, feedback: '0 比 4。对手主场的横幅第二天就挂了出来，照片里你正好在背景里低着头系鞋带。' },
        ],
      },
    ],
  },
{
    // {主题三要素：联盟商务部的邀请函 / 技巧赛夺冠与假期休整的取舍 / 全明星周末}
    // 与「CBA全明星」（球迷投票·正赛MVP之争·正赛当日）错开：本事件触发者是联盟商务部，冲突是曝光与伤病管理。
    id: 'cba_skills_challenge',
    name: '绕桩与靶框',
    description: '联盟商务部的邮件躺在收件箱里：全明星周末技巧挑战赛，邀请名单有你。日期和你攒了一季的假期撞个正着——你的膝盖这赛季已经抽过三次积液。经纪人在电话里把"曝光"两个字说了五遍。',
    category: 'opportunity',
    rarity: 'uncommon',
    isGood: true,
    stage: ['cba'],
    region: 'china',
    weight: 1,
    minAge: 20,
    maxAge: 34,
    minSeasonInStage: 1,
    maxTriggersPerCareer: 1,
    choices: [
      {
        text: '报名，把绕桩和传球靶框练进肌肉记忆',
        probability: 0.55,
        // 动态概率：技巧赛夺冠看控球功底与投射。CBA 基准线设为 66。
        dynamicProb: (p: Player) => {
          const score = (p.attributes?.ballControl ?? 50) * 0.5 + (p.attributes?.shooting ?? 50) * 0.5;
          return clamp(0.55 + (score - 66) * 0.012, 0.15, 0.92);
        },
        effects: [
          { type: 'meta', target: 'fame', value: 10, feedback: '决赛最后一轮，你绕桩时撞翻了一个锥桶，仍比对手快了半秒。捧杯照片里你的笑是咧开的——剪辑师把它放在了当周集锦的封面。' },
          { type: 'marketValue', target: 'marketValue', value: 15, feedback: '两家运动品牌的市场部在赛后调走了你的体测报告。你下一份球鞋合同的谈判桌上，多了一个人。' },
          { type: 'wealth', target: 'wealth', value: 10, feedback: '夺冠奖金加商务条款到账。你给家里转了一半，母亲回了一张她站在电视机前的照片。' },
        ],
        failureEffects: [
          { type: 'meta', target: 'fame', value: -3, feedback: '半决赛的传球靶框你三次不中，计时器归零的蜂鸣声很响。当晚的热搜词条里，你的名字后面跟着一个"笑"字。' },
          { type: 'meta', target: 'morale', value: -2, feedback: '回程航班上你把那半分钟的失误看了十几遍。旁边的队友睡着了，你把手机扣在了大腿上。' },
        ],
      },
      {
        text: '婉拒邀请，把全明星周末还给膝盖',
        probability: 0.80,
        // 动态概率：休整养膝看健康底子与沉稳。CBA 基准线设为 66。
        dynamicProb: (p: Player) => {
          const score = (p.metaAttributes?.health ?? 50) * 0.6 + (p.discipline ?? 50) * 0.4;
          return clamp(0.80 + (score - 66) * 0.01, 0.40, 0.95);
        },
        effects: [
          { type: 'meta', target: 'health', value: 5, feedback: '一整周没碰球。复查时队医看着积液消退的超声影像说了句："这膝盖比你的合同保值。"' },
          { type: 'meta', target: 'morale', value: 3, feedback: '全明星周末那天你睡到自然醒，下午去看了场电影。散场时你看了眼手机——比分和你没什么关系，这感觉久违了。' },
        ],
        failureEffects: [
          { type: 'meta', target: 'fame', value: -4, feedback: '"怕输不来"的说法在论坛滚了两天雪球。商务部的对接人在下一季的邀请名单里，暂时划掉了你的名字。' },
        ],
      },
    ],
  },
{
    // {主题三要素：合同年的老将 / 出场时间被你压缩后的让位请求 / 常规赛中段轮换调整期}
    // 与「不出战」（教练·顶撞·DNP）错开：本事件是老将队友的让位协商，无教练冲突；
    // 与「被切走的触球数」错开：外援抢权 vs 老将让位，冲突方向相反。
    id: 'cba_vet_contract_year',
    name: '更衣柜前的请求',
    description: '教练组把第四节的时间切给了你——老将合同年，数据栏已经连续六场没上双。加练结束时他在更衣柜前叫住你，手里捏着手机："经纪人给我看了几支队的报价，都写着要我的“更衣室价值”。最后一年，帮我一把。"',
    category: 'discipline',
    rarity: 'common',
    isGood: false,
    stage: ['cba'],
    region: 'china',
    weight: 1,
    minAge: 20,
    maxAge: 28,
    minSeasonInStage: 1,
    maxTriggersPerCareer: 1,
    choices: [
      {
        text: '关键回合把球权和数据往他手上喂',
        probability: 0.55,
        // 动态概率：成全老将看团队意识与心性。CBA 基准线设为 66。
        dynamicProb: (p: Player) => {
          const score = (p.attributes?.playmaking ?? 50) * 0.5 + (p.metaAttributes?.purity ?? 50) * 0.5;
          return clamp(0.55 + (score - 66) * 0.012, 0.15, 0.92);
        },
        effects: [
          { type: 'attr', target: 'teamwork', value: 2, feedback: '那个主场他助攻上双。终场后全队把比赛用球签了名塞进他怀里——第三条签名是你的，签在正中间。' },
          { type: 'meta', target: 'discipline', value: 3, feedback: '连续三场你都在第四节先找他。数据栏看不出这些，但轮换表上看得出——你的名字旁边多了个"场控"的标记。' },
          { type: 'meta', target: 'morale', value: 2, feedback: '赛季末他在更衣室宣布续约成功，走过来碰了下你的拳头："那几场球，我记着。"' },
        ],
        failureEffects: [
          { type: 'meta', target: 'fame', value: -4, feedback: '让出去的球权没有变成助攻——他的膝盖已经吃不下那些回合了。解说批评你"关键时刻隐身"，你没辩解。' },
          { type: 'meta', target: 'morale', value: -2, feedback: '输掉的那场赛后，他坐在柜子前很久没动。你走过去想说什么，最后只是递了瓶水。' },
        ],
      },
      {
        text: '球场没有让出来的位置，照打不误',
        probability: 0.80,
        // 动态概率：位置靠抢看终结硬度与自律。CBA 基准线设为 66。
        dynamicProb: (p: Player) => {
          const score = (p.attributes?.finishing ?? 50) * 0.5 + (p.discipline ?? 50) * 0.5;
          return clamp(0.80 + (score - 66) * 0.01, 0.40, 0.95);
        },
        effects: [
          { type: 'attr', target: 'finishing', value: 2, feedback: '第四节你连着三场拿下全队最高分。球探报告关于你的那一页，这一个月从半页写满到了一页半。' },
          { type: 'marketValue', target: 'marketValue', value: 12, feedback: '休赛期第一周，两份报价摆上了经纪人的桌面——数字比你的现有合同翻了一倍。' },
        ],
        failureEffects: [
          { type: 'meta', target: 'discipline', value: -3, feedback: '更衣室的空气变了。老将不再纠正你的跑位，录像课上他坐到了最后一排。没人说什么，但什么都变了。' },
          { type: 'meta', target: 'morale', value: -2, feedback: '赛季收官战他打了最后七分钟，绕场时朝看台挥了挥手。你在场边鼓了掌，掌声里有点说不清的东西。' },
        ],
      },
    ],
  },
{
    // {主题三要素：教练组的队长提名 / 袖标责任与专注涨球的取舍 / 老队长离队后的赛季动员会}
    // 与「看台上的围巾」中的老队长（连败期·围巾情节）错开：本事件时机为赛季初动员会，冲突为袖标取舍。
    id: 'cba_captain_election',
    name: '袖标',
    description: '老队长合同到期走了，他的更衣柜清空那天，贴纸在柜门上留下一块深色的印。赛季动员会上，教练宣布队长提名名单——三个名字，你最年轻。下午全队投票，傍晚出结果。',
    category: 'career',
    rarity: 'uncommon',
    isGood: true,
    stage: ['cba'],
    region: 'china',
    weight: 1,
    minAge: 20,
    maxAge: 34,
    minSeasonInStage: 1,
    maxTriggersPerCareer: 1,
    choices: [
      {
        text: '站出来，把袖标接过来',
        probability: 0.55,
        // 动态概率：接过袖标看心气与自律。CBA 基准线设为 66。
        dynamicProb: (p: Player) => {
          const score = (p.metaAttributes?.morale ?? 50) * 0.5 + (p.discipline ?? 50) * 0.5;
          return clamp(0.55 + (score - 66) * 0.012, 0.15, 0.92);
        },
        effects: [
          { type: 'attr', target: 'playmaking', value: 2, feedback: '当队长逼着你把全队串联起来，组织能力涨得很快。' },
          { type: 'meta', target: 'discipline', value: 4, feedback: '袖标缝上球衣那天，你的训练日志换了个本子。扉页写了一行小字：别让这两个字丢人。' },
          { type: 'meta', target: 'fame', value: 10, feedback: '《队史最年轻队长之一》的标题登上了本地媒体。采访里你被问到"凭什么"，你指了指训练馆："凭这。"队里最老的队员在旁边笑了。' },
          { type: 'meta', target: 'morale', value: 3, feedback: '第一次以队长身份站上中圈，你听见主场广播把你的名字和"队长"两个字连在一起念了出来。' },
        ],
        failureEffects: [
          { type: 'meta', target: 'morale', value: -3, feedback: '票数统计出来你排第二。动员会结束时教练说"明年再说"，你那句准备好的"我再讲两句"卡在了喉咙里。' },
          { type: 'meta', target: 'fame', value: -3, feedback: '落选的消息比比分传得还快。论坛里的帖子标题写着：提名而已，别当真。' },
        ],
      },
      {
        text: '找教练说清楚，把票投给老将，自己专心涨球',
        probability: 0.80,
        // 动态概率：让贤涨球看球商与自律。CBA 基准线设为 66。
        dynamicProb: (p: Player) => {
          const score = (p.attributes?.shooting ?? 50) * 0.5 + (p.discipline ?? 50) * 0.5;
          return clamp(0.80 + (score - 66) * 0.01, 0.40, 0.95);
        },
        effects: [
          { type: 'attr', target: 'shooting', value: 2, feedback: '不用操心队务的赛季，你的训练课表排到了每周六天。赛季结束你的三分命中率是生涯最高的一版。' },
          { type: 'meta', target: 'morale', value: 2, feedback: '当选的老将在第一次录像课前说："选票里有一张，我知道是谁投的。"他没点名，你低头记笔记，笔握得紧了一点。' },
        ],
        failureEffects: [
          { type: 'meta', target: 'fame', value: -4, feedback: '"最年轻的提名人退选"成了茶余饭后的谈资。有人说你懂事，更多人只记住了"不敢接"三个字。' },
        ],
      },
    ],
  },
];
