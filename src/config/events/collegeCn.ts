// 本文件由 college.ts 按地区拆分而来，仅含中国大学（CUBA）事件数据，不含逻辑。
// 纯搬运（EF 拆分批）：事件内容与原文件逐字节一致。
import type { GameEvent, Player } from '../../types';
import { clamp } from '../../utils/random';

export const COLLEGE_CN_EVENTS: GameEvent[] = [
{
    id: 'cu_cn_cba_scout',
    name: 'CBA球探关注',
    description: 'CBA球队的球探出现在了观众席上，据说他们对你很感兴趣，准备把你列入选秀观察名单。',
    category: 'career',
    rarity: 'uncommon',
    isGood: true,
    stage: ['college'],
    region: 'china',
    weight: 1,
    minAge: 19,
    maxAge: 22,
    minOvr: 45,
    minSeasonInStage: 2,
    choices: [
      {
        text: '疯狂要球，展现极致的个人进攻火力，试图一举征服CBA球探',
        probability: 0.60, // 独立成功率：在大学联赛强行接管比赛有一定失误风险
        // 动态概率：大学防守强度大，极度考验终结与投射的绝对硬解能力。大学基准线设为 60。
        dynamicProb: (p: Player) => {
          const score = (p.attributes?.finishing ?? 50) * 0.6 + (p.attributes?.shooting ?? 50) * 0.4;
          return clamp(0.60 + (score - 60) * 0.012, 0.15, 0.95);
        },
        effects: [
          { type: 'marketValue', target: 'marketValue', value: 15, feedback: '你在半场阵地战中多次高难度强投命中！CBA球探极其兴奋，直接把你标为首轮热门球员。' },
          { type: 'meta', target: 'fame', value: 12, feedback: '你的名气随着这件事进一步水涨船高，路人缘更胜以往。' },
          { type: 'meta', target: 'morale', value: 5, feedback: '良好的结果让你心情大好，竞技斗志愈发昂扬。' },
        ],
        failureEffects: [
          // 失败惩罚：给球探留下“毒瘤”印象，选秀行情倒退
          { type: 'meta', target: 'discipline', value: -4, feedback: '你太渴望表现，结果多次无理强投打铁，甚至因为球权和队友争吵。球探在笔记本上写下了“球商堪忧、纪律性差”。' },
          { type: 'marketValue', target: 'marketValue', value: -3 }
        ],
      },
      {
        text: '不被场外因素干扰，严格执行大学教练的战术，展示成熟的球风',
        probability: 0.80, // 独立成功率：体系打法翻车率极低
        // 动态概率：考验大局观与战术执行力。大学基准线设为 60。保底 30% 成功率。
        dynamicProb: (p: Player) => {
          const score = (p.attributes?.playmaking ?? 50) * 0.5 + (p.discipline ?? 50) * 0.5;
          return clamp(0.80 + (score - 60) * 0.01, 0.30, 0.95);
        },
        effects: [
          { type: 'attr', target: 'teamwork', value: 2, feedback: '你在团队意识上的磨砺见到了成效，能力更上一层楼。' },
          { type: 'attr', target: 'playmaking', value: 2, feedback: '你在组织上的磨砺见到了成效，能力更上一层楼。' },
          { type: 'meta', target: 'discipline', value: 3, feedback: '你在过程中磨炼了纪律性，更加职业自律。' },
          { type: 'marketValue', target: 'marketValue', value: 8, feedback: '你全场展现了顶级的挡拆阅读和防守轮转。球探非常认可你无缝衔接CBA的战术素养，选秀行情稳步上升。' },
        ],
        failureEffects: [
          // 失败惩罚：被认为缺乏职业上限
          { type: 'marketValue', target: 'marketValue', value: -2, feedback: '你打得太“合理”了。在这个需要展现绝对天赋的舞台上，你平庸的数据让球探觉得你可能无法适应CBA的强度。' }
        ],
      },
    ],
  },
{
    id: 'cu_cn_draft_prediction',
    name: '选秀预测',
    description: '选秀网站的模拟榜单出炉了，你被预测为状元热门，各大媒体纷纷报道。',
    category: 'career',
    rarity: 'uncommon',
    isGood: true,
    stage: ['college'],
    region: 'china',
    weight: 1,
    minAge: 20,
    maxAge: 22,
    minOvr: 48,
    minSeasonInStage: 3,
    choices: [
      {
        text: '趁热打铁，在接下来的比赛中频频亮眼表现，提高选秀前景',
        probability: 0.60,
        // 动态概率：完全基于球员总评（OVR）。大学基准线设为 55。
        // 若总评达到 65：0.70 + (65 - 55) * 0.012 = 0.82 (82% 成功率)
        dynamicProb: (p: Player) => {
          const ovr = p.ovr ?? 45;
          return clamp(0.70 + (ovr - 55) * 0.012, 0.20, 0.95);
        },
        effects: [
          { type: 'marketValue', target: 'marketValue', value: 18, feedback: '你在核心焦点战中轰下大号三双！模拟选秀榜单彻底将你锁定为状元秀，全网都在惊叹你的统治力。' },
          { type: 'meta', target: 'fame', value: 15, feedback: '你的名气随着这件事进一步水涨船高，路人缘更胜以往。' },
          { type: 'meta', target: 'morale', value: 5, feedback: '良好的结果让你心情大好，竞技斗志愈发昂扬。' },
        ],
        failureEffects: [
          { type: 'marketValue', target: 'marketValue', value: -4, feedback: '铺天盖地的聚光灯让你背上了沉重的包袱，以你目前的整体实力还不足以支撑绝对的战术大包大揽，球探对你的心理抗压打上了问号。' },
          { type: 'meta', target: 'morale', value: -3 }
        ],
      },
      {
        text: '不理会外界评价，屏蔽镁光灯，按自己的节奏打好每一场团队篮球',
        probability: 0.80,
        // 动态概率：稳健路线，同样享受总评带来的容错加成。基准线 55，保底 40% 成功率。
        dynamicProb: (p: Player) => {
          const ovr = p.ovr ?? 45;
          return clamp(0.85 + (ovr - 55) * 0.01, 0.40, 0.95);
        },
        effects: [
          { type: 'meta', target: 'fame', value: 8, feedback: '你的名气随着这件事进一步水涨船高，路人缘更胜以往。' },
          { type: 'meta', target: 'discipline', value: 4, feedback: '面对铺天盖地的赞誉你依然保持着极其冷静的头脑，教练组对你宠辱不惊的大将之风赞不绝口。' },
          { type: 'attr', target: 'playmaking', value: 2, feedback: '你在组织上的磨砺见到了成效，能力更上一层楼。' },
          { type: 'marketValue', target: 'marketValue', value: 5, feedback: '你的选秀/交易行情随之走高，身价看涨。' },
        ],
        failureEffects: [
          { type: 'meta', target: 'fame', value: -3, feedback: '你过分低调的作风让部分追求流量的媒体感到乏味，下一期模拟榜单上你的顺位被几位更张扬的球员小幅反超。' }
        ],
      },
    ],
  },
{
    // {主题三要素：华侨生室友 / 生活习惯与训练方式的磨合 / 开学调宿舍}
    id: 'cu_cn_roommate_culture',
    name: '华侨生室友',
    description: '开学调宿舍，新室友是刚入队的华侨生中锋，从小在国外长大。他习惯凌晨加练完在房间放音乐放松，你早上六点要出操；他请你尝了一碗味道很冲的家乡炖汤，你回敬了一罐辣酱。目前你们之间最深入的交流，是互相点赞对方的训练视频。',
    category: 'daily',
    rarity: 'common',
    isGood: true,
    stage: ['college'],
    region: 'china',
    weight: 1,
    minAge: 18,
    maxAge: 22,
    minSeasonInStage: 1,
    maxTriggersPerCareer: 1,
    choices: [
      {
        text: '主动凑上去：约好每天提前一小时到场互相喂球，翻译软件常开',
        probability: 0.55,
        // 动态概率：跨语言磨合看自律与心态。大学基准线设为 60。
        dynamicProb: (p: Player) => {
          const score = (p.discipline ?? 50) * 0.6 + (p.metaAttributes?.morale ?? 50) * 0.4;
          return clamp(0.55 + (score - 60) * 0.012, 0.15, 0.92);
        },
        effects: [
          { type: 'attr', target: 'teamwork', value: 2, feedback: '一个半月后你们发明了自己的暗号——击掌、拍胸口、喊一声谁也听不懂的口号。场上你俩的连线，成了队里最稳定的二人转。' },
          { type: 'attr', target: 'playmaking', value: 1, feedback: '为了让他接得舒服，你把传球弧度调高了两寸——这种细节，只有喂球喂出来才知道。' },
          { type: 'meta', target: 'morale', value: 3, feedback: '他在你生日那天端来一锅家乡风味的炖汤，咸得发苦，你喝完了整碗。' },
        ],
        failureEffects: [
          { type: 'meta', target: 'health', value: -2, feedback: '训练多了一小时，觉少了一小时，期中那阵你上课总在点头——不是同意，是困。' },
          { type: 'meta', target: 'morale', value: -2, feedback: '翻译软件闹过一次大乌龙，俩人指着战术板鸡同鸭讲半天，最后各自散了，尴尬了整整一周。' },
        ],
      },
      {
        text: '作息错开，各练各的，保持礼貌的距离',
        probability: 0.80,
        // 动态概率：相安无事看沉稳与自律。大学基准线设为 60。
        dynamicProb: (p: Player) => {
          const score = (p.discipline ?? 50) * 0.6 + (p.metaAttributes?.purity ?? 50) * 0.4;
          return clamp(0.80 + (score - 60) * 0.01, 0.40, 0.95);
        },
        effects: [
          { type: 'attr', target: 'defense', value: 1, feedback: '他占半场练背身，你占半场练横移，隔着一排座椅互不干扰，倒也各自扎实。' },
          { type: 'meta', target: 'discipline', value: 2, feedback: '他把音响音量调小了，你把闹钟调轻了。室友处成这样，不算差。' },
        ],
        failureEffects: [
          { type: 'meta', target: 'morale', value: -1, feedback: '有一晚你听见他在阳台跟家里打电话，说的语言你一个词都听不懂，忽然觉得这间宿舍有点大。' },
        ],
      },
    ],
  },
{
    // {主题三要素：毕业论文导师 / 初稿deadline vs 千里客场赛程 / 赛季冲刺期}
    id: 'cu_cn_thesis_roadtrip',
    name: '客场与初稿',
    description: '赛季冲刺期，导师的邮件在收件箱里躺到第三天："初稿周五提交，不接受任何理由。"而周五晚上八点，你在一千八百公里外的客场打分区赛。队友在收拾球衣，你在收拾文献综述。',
    category: 'daily',
    rarity: 'common',
    isGood: false,
    stage: ['college'],
    region: 'china',
    weight: 1,
    minAge: 21,
    maxAge: 22,
    minSeasonInStage: 3,
    maxTriggersPerCareer: 1,
    choices: [
      {
        text: '高铁上、大巴上、酒店里见缝插针，开赛前把初稿交出去',
        probability: 0.55,
        // 动态概率：通宵赶稿看自律与健康底子。大学基准线设为 60。
        dynamicProb: (p: Player) => {
          const score = (p.discipline ?? 50) * 0.5 + (p.metaAttributes?.health ?? 50) * 0.5;
          return clamp(0.55 + (score - 60) * 0.012, 0.15, 0.92);
        },
        effects: [
          { type: 'attr', target: 'playmaking', value: 1, feedback: '旅途中的比赛让你对不同体系的理解更深。' },
          { type: 'meta', target: 'discipline', value: 4, feedback: '高铁上改注释，大巴上改图表，酒店熄灯后又爬起来改了两小时。周五下午四点五十一分，你按下了发送键。' },
          { type: 'meta', target: 'morale', value: 3, feedback: '当晚的比赛你打得格外放松——交完初稿的人，脚步都是轻的。' },
        ],
        failureEffects: [
          { type: 'meta', target: 'health', value: -3, feedback: '连续一周每天睡五个小时，客场第四节你的腿跟灌了铅一样，教练把你摁在了板凳上。' },
          { type: 'meta', target: 'morale', value: -2, feedback: '发出去十分钟，导师回了三个字："重写引言。"你盯着手机屏幕，很久没锁。' },
        ],
      },
      {
        text: '赛前找导师摊牌，申请把初稿延到赛季结束',
        probability: 0.80,
        // 动态概率：开口延期看沉稳与底气。大学基准线设为 60。
        dynamicProb: (p: Player) => {
          const score = (p.discipline ?? 50) * 0.6 + (p.metaAttributes?.purity ?? 50) * 0.4;
          return clamp(0.80 + (score - 60) * 0.01, 0.40, 0.95);
        },
        effects: [
          { type: 'attr', target: 'finishing', value: 2, feedback: '卸下论文的包袱，这几个客场你的终结效率是整个赛季最高的一段。' },
          { type: 'meta', target: 'morale', value: 2, feedback: '导师最终批了两周延期，条件是"回来每天向我汇报进度"。' },
        ],
        failureEffects: [
          { type: 'meta', target: 'discipline', value: -3, feedback: '导师没有松口，只在系统里记了一次逾期。推免名单公示那天，你在自己的名字后面看到一个刺眼的备注。' },
        ],
      },
    ],
  },
{
    // {主题三要素：连续三年淘汰你们的老对手学校 / 打破魔咒 vs 心理包袱 / CUBA分区赛淘汰赛}
    id: 'cu_cn_cuba_curse',
    name: '分区赛魔咒',
    description: '分区赛淘汰赛的签表挂出来了，对面又是那所学校——连续三年，你们都倒在他们手里，一次比一次早。更衣室里没人说话：这批大四学长最后一年，魔咒要么今年碎掉，要么跟他们一起毕业。',
    category: 'match',
    rarity: 'uncommon',
    isGood: true,
    stage: ['college'],
    region: 'china',
    weight: 1,
    minAge: 19,
    maxAge: 22,
    maxTriggersPerCareer: 2,
    choices: [
      {
        text: '开场就压上去抢攻，把三年的账一次算清',
        probability: 0.55,
        // 动态概率：开局对攻看终结与投射硬实力。大学基准线设为 60。
        dynamicProb: (p: Player) => {
          const score = (p.attributes?.finishing ?? 50) * 0.5 + (p.attributes?.shooting ?? 50) * 0.5;
          return clamp(0.55 + (score - 60) * 0.012, 0.15, 0.92);
        },
        effects: [
          { type: 'attr', target: 'finishing', value: 2, feedback: '第一节你连拿十四分，对方教练被迫连叫两个暂停。那股憋了三年的气，全在起跳出手那一下。' },
          { type: 'meta', target: 'fame', value: 10, feedback: '赛后校媒的标题是「魔咒之夜」，那条战报在校友群和朋友圈里转了一整天。' },
          { type: 'meta', target: 'morale', value: 4, feedback: '终场哨响，大四的队长抱着球蹲在地上哭。你走过去拍他，才发现自己的嗓子也是哑的。' },
        ],
        failureEffects: [
          { type: 'meta', target: 'morale', value: -3, feedback: '又输了，第四次。终场时对方替补席朝看台比了个"4"，你把毛巾摔进了通道。' },
          { type: 'meta', target: 'fame', value: -3, feedback: '「四年被同一所学校淘汰四次」——这条推送下的热评第一，点赞比你任何一条战报都多。' },
        ],
      },
      {
        text: '从防守做起，把这场比赛拖进他们的不适应区',
        probability: 0.80,
        // 动态概率：阵地绞杀看防守硬度与执行力。大学基准线设为 60。
        dynamicProb: (p: Player) => {
          const score = (p.attributes?.defense ?? 50) * 0.6 + (p.discipline ?? 50) * 0.4;
          return clamp(0.80 + (score - 60) * 0.01, 0.40, 0.95);
        },
        effects: [
          { type: 'attr', target: 'defense', value: 2, feedback: '你们用一整场区域联防把他们的场均得分掐掉二十多分。白板上画的那个防守阵型，赛后被教练圈了三遍。' },
          { type: 'meta', target: 'discipline', value: 3, feedback: '没人抢功，没人冒进——三十四分钟的防守，没有一次轮转错误。' },
          { type: 'meta', target: 'fame', value: 6, feedback: '赢球的方式不算漂亮，但本地篮球论坛里多了一句：「这支球队的防守，开始有职业的样子了。」' },
        ],
        failureEffects: [
          { type: 'meta', target: 'morale', value: -2, feedback: '魔咒碎在最后一投——球在筐上颠了三下，还是出来了。学长们瘫坐在地板上，你连一句安慰的话都组织不起来。' },
        ],
      },
    ],
  },
{
    // {主题三要素：省体育局全运会集训函 / 征召集训 vs 学分保研赛程 / 赛季间歇期}
    id: 'cu_cn_province_callup',
    name: '省队征召函',
    description: '赛季间歇期，一封省体育局的集训函发到学校：备战下届全运会，征召你入省队随队集训三个月。辅导员递函时特意补了句"想清楚"——保研档案在学院，学分上限在教务处，CUBA赛程在球历上，每条线都往不同的方向拽。',
    category: 'opportunity',
    rarity: 'uncommon',
    isGood: true,
    stage: ['college'],
    region: 'china',
    weight: 1,
    minAge: 19,
    maxAge: 22,
    minSeasonInStage: 2,
    maxTriggersPerCareer: 1,
    choices: [
      {
        text: '签字进省队，跟全省最好的一批人练三个月',
        probability: 0.55,
        // 动态概率：省队站稳看名气与身体天赋。大学基准线设为 60。
        dynamicProb: (p: Player) => {
          const score = (p.metaAttributes?.fame ?? 40) * 0.5 + (p.attributes?.athleticism ?? 50) * 0.5;
          return clamp(0.55 + (score - 60) * 0.012, 0.15, 0.92);
        },
        effects: [
          { type: 'meta', target: 'fame', value: 15, feedback: '省队集训名单在当地体育新闻的角落里登了一行小字——你的名字第一次和那些你在电视里看过的人，排在同一页。' },
          { type: 'attr', target: 'defense', value: 2, feedback: '省队级别的挡拆质量和终结把握，逼着你的防守细节每天被拆开重修。' },
          { type: 'marketValue', target: 'marketValue', value: 20, feedback: '三个月的集训录像，后来被几家职业球队的球探要走了完整版。' },
        ],
        failureEffects: [
          { type: 'meta', target: 'health', value: -3, feedback: '省队的训练量叠加回校补的课，两头连轴转了两个月，你在一次普通训练里小腿抽筋抽到坐在地上。' },
          { type: 'meta', target: 'morale', value: -2, feedback: '位置竞争比想象中残酷，你大部分时间在看台上记战术。笔记本记满了，心气被磨薄了。' },
        ],
      },
      {
        text: '婉拒征召，留校修完学分再图后计',
        probability: 0.80,
        // 动态概率：婉拒守成看沉稳与礼数。大学基准线设为 60。
        dynamicProb: (p: Player) => {
          const score = (p.discipline ?? 50) * 0.6 + (p.metaAttributes?.purity ?? 50) * 0.4;
          return clamp(0.80 + (score - 60) * 0.01, 0.40, 0.95);
        },
        effects: [
          { type: 'meta', target: 'discipline', value: 2, feedback: '给省队的回函你写了三稿，最后一版的措辞，教练看完只改了一个词。礼数周全，进退有据。' },
          { type: 'marketValue', target: 'marketValue', value: 10, feedback: '本赛季你是球队绝对核心，所有到场球探的报告里，你的名字后面都标着"核心培养"。' },
          { type: 'meta', target: 'morale', value: 2, feedback: '拒绝了更大的舞台，你把那封函的复印件收进抽屉——不是不留恋，是知道现在最该守住什么。' },
        ],
        failureEffects: [
          { type: 'meta', target: 'fame', value: -2, feedback: '婉拒的消息传开，校友论坛里有人说你"没野心"。你没回应，只是那条帖子，你翻看过不止一次。' },
        ],
      },
    ],
  },
{
    // {主题三要素：推免名额 vs 职业球队试训函 / 保研资格与职业路的二选一 / 大三下学期公示周}
    id: 'cu_cn_grad_vs_pro',
    name: '保研与试训函',
    description: '大三下学期，学院公示了推免名单，你的名字排在中游，稳稳的。同一周，导师转来一封职业球队的试训邀请函，日期定在期末周。系里的态度很委婉也很明确：签了字去试训，推免资格自动作废。辅导员的钢笔和那封邀请函，同时摆在你的书桌上。',
    category: 'career',
    rarity: 'uncommon',
    isGood: true,
    stage: ['college'],
    region: 'china',
    weight: 1,
    minAge: 21,
    maxAge: 22,
    minSeasonInStage: 3,
    maxTriggersPerCareer: 1,
    choices: [
      {
        text: '放弃保研去试训——职业这碗饭，趁热吃',
        probability: 0.55,
        // 动态概率：试训闯关看即战力。大学基准线设为 60。
        dynamicProb: (p: Player) => {
          const ovr = p.ovr ?? 50;
          return clamp(0.55 + (ovr - 60) * 0.012, 0.15, 0.92);
        },
        effects: [
          { type: 'marketValue', target: 'marketValue', value: 20, feedback: '试训对抗赛你打了二十分钟，末节连着两个回合强攻得手。试训教练在场边对经纪人说了一句什么，对方笑得很明显。' },
          { type: 'meta', target: 'fame', value: 8, feedback: '当地体育媒体发了一条不到一百字的快讯：某高校主力获职业球队试训好评。你的手机安静了一晚上，然后炸了。' },
          { type: 'attr', target: 'finishing', value: 2, feedback: '为这次试训你把体重降了三公斤，横移快了半步——那记翻身跳投的滞空，是减出来的。' },
        ],
        failureEffects: [
          { type: 'meta', target: 'morale', value: -4, feedback: '试训名单二十个人，留到最后的只有五个。收拾行李离开基地那天，大巴开了很久，你一路没说话。' },
          { type: 'marketValue', target: 'marketValue', value: -5, feedback: '试训报告的评语很短："对抗后终结稳定性不足。"这行字跟着你的名字，进了不止一支球队的文件夹。' },
        ],
      },
      {
        text: '留下读研，学位握在手里，职业路慢两年再走',
        probability: 0.80,
        // 动态概率：按部就班读研看沉稳与自律。大学基准线设为 60。
        dynamicProb: (p: Player) => {
          const score = (p.discipline ?? 50) * 0.5 + (p.metaAttributes?.morale ?? 50) * 0.5;
          return clamp(0.80 + (score - 60) * 0.01, 0.40, 0.95);
        },
        effects: [
          { type: 'meta', target: 'discipline', value: 3, feedback: '推免确认那天，你把三年来欠下的睡眠、课程和导师的组会一并还上，最后一学期的绩点拉出了新高。' },
          { type: 'attr', target: 'playmaking', value: 1, feedback: '不用再靠身体硬吃，这两年你学会了用脑子打球——喂球的时机，比快更重要。' },
          { type: 'marketValue', target: 'marketValue', value: 10, feedback: '读研的两年你在联赛继续当核心，再试训时，球探报告里多了一句"比赛阅读成熟"。' },
        ],
        failureEffects: [
          { type: 'meta', target: 'morale', value: -2, feedback: '研一那年球队止步分区赛。你在自习室刷完球赛的图文直播，合上电脑，摊开的是文献——那晚的效率很低。' },
        ],
      },
    ],
  },
{
    // {主题三要素：学院评审公示栏 / 运动员加分项存疑引发的申诉与自证 / 学年奖学金评审周}
    id: 'cu_cn_scholarship_dispute',
    name: '公示栏上的红字',
    description: '学年奖学金评审周，公示栏贴出初审名单，你的名字后面跟着一行红字："竞赛加分待核验。"有人向学院反映了你的 CUBA 出场次数与训练补贴。辅导员打来电话：周五之前，自己拿材料去说明。',
    category: 'daily',
    isGood: false,
    rarity: 'common',
    stage: ['college'],
    region: 'china',
    weight: 1,
    minAge: 18,
    maxAge: 22,
    minSeasonInStage: 2,
    maxTriggersPerCareer: 1,
    choices: [
      {
        text: '抱着出场记录和成绩单，在评审会上逐条对质',
        probability: 0.55,
        // 动态概率：条条有据看自律与心态。大学基准线设为 60。
        dynamicProb: (p: Player) => {
          const score = (p.discipline ?? 50) * 0.6 + (p.metaAttributes?.morale ?? 50) * 0.4;
          return clamp(0.55 + (score - 60) * 0.012, 0.15, 0.92);
        },
        effects: [
          { type: 'wealth', target: 'wealth', value: 2, feedback: '奖学金最终保住了，你松了口气。' },
          { type: 'meta', target: 'discipline', value: 4, feedback: '三十四场出场记录、训练签到表、文化课成绩单，你按顺序码在桌上，从头到尾没让评审老师翻一次页。红字当天下午撤了。' },
          { type: 'meta', target: 'morale', value: 3, feedback: '走出会议室，阳光正好。你头一次知道，清白这种东西，是自己攒出来的。' },
        ],
        failureEffects: [
          { type: 'meta', target: 'morale', value: -3, feedback: '材料递上去了，结果维持原判。公示栏前总有人念出你名字后面那行红字，声音不大，你每次都听得清。' },
          { type: 'meta', target: 'discipline', value: -2, feedback: '那阵子训练总走神，教练骂了你两回，你都没还嘴——气不在那儿。' },
        ],
      },
      {
        text: '不申诉了，用下学期一场一场打回来的数据说话',
        probability: 0.80,
        // 动态概率：用表现自证看沉稳与状态。大学基准线设为 60。
        dynamicProb: (p: Player) => {
          const score = (p.discipline ?? 50) * 0.5 + (p.metaAttributes?.purity ?? 50) * 0.5;
          return clamp(0.80 + (score - 60) * 0.01, 0.40, 0.95);
        },
        effects: [
          { type: 'meta', target: 'discipline', value: 3, feedback: '驳回申诉的决定贴出来那天起，你的训练计划表重排了一遍——晚自习后加练，雷打不动。' },
          { type: 'attr', target: 'finishing', value: 1, feedback: '憋着一股气打的球，节奏反而更狠：下学期分区赛，你的场均得分涨了四分。' },
          { type: 'meta', target: 'morale', value: 2, feedback: '期末综合测评重新排名，你挤掉了红字事件的所有影响，重新进榜——名次不高，但干净。' },
        ],
        failureEffects: [
          { type: 'meta', target: 'morale', value: -2, feedback: '赛季中途膝伤歇了两周，"用表现说话"的计划，停在了口号上。' },
        ],
      },
    ],
  },
{
    // {主题三要素：上肢力量平台期 / 深蹲硬拉卡住的三个月 / 联赛休赛期的力量房}
    id: 'cu_cn_gym_plateau',
    name: '卡住的三个月',
    description: '休赛期力量房，你的深蹲重量卡在同一个数字上整整三个月。加片就抖，减片心不甘。校队体能教练看了看你的训练日志，又看了看你的饭卡消费记录："问题不在杠铃上。"',
    category: 'daily',
    isGood: false,
    rarity: 'common',
    stage: ['college'],
    region: 'china',
    weight: 1,
    minAge: 18,
    maxAge: 22,
    maxTriggersPerCareer: 1,
    choices: [
      {
        text: '听教练的：停一周重练技术动作，把饮食睡眠全改成计划表',
        probability: 0.55,
        // 动态概率：科学训练看自律与健康底子。大学基准线设为 60。
        dynamicProb: (p: Player) => {
          const score = (p.discipline ?? 50) * 0.5 + (p.metaAttributes?.health ?? 50) * 0.5;
          return clamp(0.55 + (score - 60) * 0.012, 0.15, 0.92);
        },
        effects: [
          { type: 'attr', target: 'athleticism', value: 2, feedback: '停训一周那天你差点跟教练吵起来。六周后同一副杠铃，你把它从底部顶了起来，多了七公斤半。' },
          { type: 'meta', target: 'discipline', value: 3, feedback: '睡眠、蛋白质、训练量，三张表贴在宿舍门后，执行到赛季开打，一天没断。' },
          { type: 'meta', target: 'health', value: 2, feedback: '三餐按时、十二点前睡觉，两个月没进过一次医务室。' },
        ],
        failureEffects: [
          { type: 'meta', target: 'morale', value: -2, feedback: '改完计划后的第一次测试，重量纹丝没动。你在力量房坐了半小时，没等来教练说的"会涨的"。' },
          { type: 'meta', target: 'health', value: -2, feedback: '作息表执行得很差——凌晨的宿舍总有理由亮着灯，早上的蛋白粉总有理由冲不开。' },
        ],
      },
      {
        text: '不信邪，加大重量硬顶，痛感即成效',
        probability: 0.80,
        // 动态概率：硬顶看身体底子与意志。大学基准线设为 60。
        dynamicProb: (p: Player) => {
          const score = (p.attributes?.athleticism ?? 50) * 0.5 + (p.discipline ?? 50) * 0.5;
          return clamp(0.80 + (score - 60) * 0.01, 0.40, 0.95);
        },
        effects: [
          { type: 'attr', target: 'athleticism', value: 1, feedback: '第二个月底，你真的把那个卡了三个月的重量顶起来了——动作变形，但起来了。队友在旁边喊了一嗓子。' },
          { type: 'meta', target: 'morale', value: 2, feedback: '心里那口憋了三个月的气，总算出了。' },
        ],
        failureEffects: [
          { type: 'meta', target: 'health', value: -3, feedback: '代价是一周的腰肌劳损：起床要先侧身、用手撑，才能坐起来。队医的理疗预约排到了下周。' },
          { type: 'attr', target: 'athleticism', value: -1, feedback: '腰伤退掉了两周训练，回归那天，你连原来的重量都费劲。' },
        ],
      },
    ],
  },
{
    // {主题三要素：体院杯对手的贴防策略 / 被针对后的临场破解 / 体院杯小组赛末轮}
    id: 'cu_cn_peiyuan_focus',
    name: '两个人跟着你',
    description: '体院杯小组赛末轮，对手的教练赛前就放话研究过你。开场第一个回合，你持球过半场——两个人贴了上来，一个在你前面，一个在你身后。他们的算盘很简单：掐死你的球，比赛就赢了一半。',
    category: 'match',
    isGood: true,
    rarity: 'uncommon',
    stage: ['college'],
    region: 'china',
    weight: 1,
    minAge: 19,
    maxAge: 22,
    maxTriggersPerCareer: 1,
    choices: [
      {
        text: '提前出球，用无球跑动撕开包夹，把饼喂给空位队友',
        probability: 0.55,
        // 动态概率：破夹击看传球与球商。大学基准线设为 60。
        dynamicProb: (p: Player) => {
          const score = p.attributes?.playmaking ?? 50;
          return clamp(0.55 + (score - 60) * 0.012, 0.15, 0.92);
        },
        effects: [
          { type: 'attr', target: 'playmaking', value: 2, feedback: '夹击形成前的半秒出球，你整场送出九次助攻。对手的包夹越凶，你们空位的出手越舒服。' },
          { type: 'attr', target: 'teamwork', value: 1, feedback: '队友赛后把比赛用球塞给你："哥，这场球是你喂出来的。"你没得分上双，但赢了。' },
          { type: 'meta', target: 'fame', value: 6, feedback: '赛后被问起那场九助攻，当地解说留下一句："这孩子打球，带着脑子。"' },
        ],
        failureEffects: [
          { type: 'meta', target: 'morale', value: -2, feedback: '出球很快，但队友的手感是凉的——你传出去的饼，一个个弹框而出。输球后，你在更衣室坐到最后一个走。' },
          { type: 'meta', target: 'fame', value: -2, feedback: '对面教练赛后的复盘上了本地论坛："针对奏效，他们的核心没有破解手段。"' },
        ],
      },
      {
        text: '硬凿，用连续强攻证明包夹拦不住你',
        probability: 0.80,
        // 动态概率：正面破夹击看终结硬度与运动能力。大学基准线设 60。
        dynamicProb: (p: Player) => {
          const score = (p.attributes?.finishing ?? 50) * 0.5 + (p.attributes?.athleticism ?? 50) * 0.5;
          return clamp(0.80 + (score - 60) * 0.01, 0.40, 0.95);
        },
        effects: [
          { type: 'attr', target: 'finishing', value: 2, feedback: '你顶着两个人的手把球放进篮筐的那个回合，全场都站了起来。对手的夹击策略，从那次得分开始松动。' },
          { type: 'meta', target: 'fame', value: 8, feedback: '那段"一人对两人"的集锦当晚传遍校群，标题是三个字：拦不住。' },
          { type: 'meta', target: 'morale', value: 3, feedback: '终场哨响，你听见看台上有球迷喊你的名字——第一次，不是喊"替补席那个"。' },
        ],
        failureEffects: [
          { type: 'meta', target: 'health', value: -2, feedback: '每次持球都是肉搏，落地都被撞得踉跄。赛后你的两侧肋骨按下去都在疼，冰敷了整晚。' },
          { type: 'meta', target: 'morale', value: -3, feedback: '第四节你被抢断两次，最后一次失误直接葬送追分。毛巾盖在头上，你听见看台的欢呼声不是给你们的。' },
        ],
      },
    ],
  },
{
    // {主题三要素：落榜学长 / CBA 选秀名落孙山带来的震撼教育 / 新赛季开训前夜}
    id: 'cu_cn_draftee_lesson',
    name: '学长的大巴',
    description: '上赛季还带着你们打分区赛的队长学长，报名了今年 CBA 选秀。名单两轮念完，没有他。今晚是球队新赛季开训前夜，他一个人坐在训练馆的台阶上刷手机，屏幕的光照在脸上，一明一暗。',
    category: 'opportunity',
    isGood: true,
    rarity: 'uncommon',
    stage: ['college'],
    region: 'china',
    weight: 1,
    minAge: 19,
    maxAge: 22,
    minSeasonInStage: 2,
    maxTriggersPerCareer: 1,
    choices: [
      {
        text: '坐过去陪他，听他把选秀夜的事从头讲一遍',
        probability: 0.55,
        // 动态概率：听真话要看心态与悟性。大学基准线设为 60。
        dynamicProb: (p: Player) => {
          const score = (p.metaAttributes?.morale ?? 50) * 0.5 + (p.attributes?.playmaking ?? 50) * 0.5;
          return clamp(0.55 + (score - 60) * 0.012, 0.15, 0.92);
        },
        effects: [
          { type: 'meta', target: 'discipline', value: 4, feedback: '他讲了两小时，你记住了三个数字：他的体测折返跑差零点四秒、选秀营对抗赛命中率三成一、试训只去了两支球队。数字不煽情，但比任何鸡汤都管用。' },
          { type: 'attr', target: 'playmaking', value: 1, feedback: '"他们要的不是能打的，是能用的。"这句话你抄在了笔记本第一页，训练里开始主动练那些"能用"的脏活。' },
          { type: 'meta', target: 'morale', value: 3, feedback: '临走他揉了把你的头发："别走我的老路。"台阶很凉，心里是热的。' },
        ],
        failureEffects: [
          { type: 'meta', target: 'morale', value: -3, feedback: '他没讲选秀夜，只讲了一句："练得再苦，也可能不够。"这句话你消化了很久，越想越沉。' },
          { type: 'meta', target: 'health', value: -2, feedback: '那晚之后你加练得发了狠，两周后手腕开始反应，队医勒令你停了三天。' },
        ],
      },
      {
        text: '不说什么，把学长留下的训练习惯原样接过来',
        probability: 0.80,
        // 动态概率：把敬意变成习惯看自律与沉稳。大学基准线设为 60。
        dynamicProb: (p: Player) => {
          const score = (p.discipline ?? 50) * 0.6 + (p.metaAttributes?.purity ?? 50) * 0.4;
          return clamp(0.80 + (score - 60) * 0.01, 0.40, 0.95);
        },
        effects: [
          { type: 'meta', target: 'discipline', value: 3, feedback: '他走了，他那些没人要求的加练你全接了过来：每天早到四十分钟，球感训练、录像复盘、冰敷打卡，一样不少。' },
          { type: 'meta', target: 'fame', value: 5, feedback: '教练在队会上不点名地表扬了"有人把老队长的习惯留住了"。第二天起，跟你早到的队友多了一个，又多了一个。' },
          { type: 'marketValue', target: 'marketValue', value: 10, feedback: '赛季初来考察的球探，在你身上看到了超出年龄的职业习惯，笔记里记了一整页。' },
        ],
        failureEffects: [
          { type: 'meta', target: 'morale', value: -2, feedback: '习惯是好习惯，但总差一个人陪着练。加练结束关灯的瞬间，走廊尽头空落落的。' },
        ],
      },
    ],
  },
{
    // {主题三要素：主教练 / 从二号位改打一号位的裁决 / 赛季前的战术板推倒重来}
    id: 'cu_cn_position_change',
    name: '战术板上的新位置',
    description: '教练把你叫进办公室，战术板上是新画的一套阵容——你的名字从得分后卫挪到了控球后卫，用红笔圈着。他说得直接："你的身高在二号位是劣势，但传球视野是一号位的天赋。新赛季，球队交给你。"',
    category: 'discipline',
    isGood: true,
    rarity: 'uncommon',
    stage: ['college'],
    region: 'china',
    weight: 1,
    minAge: 19,
    maxAge: 22,
    minSeasonInStage: 1,
    maxTriggersPerCareer: 1,
    choices: [
      {
        text: '接下球权：从零开始学一号位，错一次复盘一次',
        probability: 0.55,
        // 动态概率：换位成不成看球商与传球功底。大学基准线设为 60。
        dynamicProb: (p: Player) => {
          const score = p.attributes?.playmaking ?? 50;
          return clamp(0.55 + (score - 60) * 0.012, 0.15, 0.92);
        },
        effects: [
          { type: 'attr', target: 'playmaking', value: 3, feedback: '录像室里你把三十套挡拆配合拆到每一帧。开季两周的失误数是难看的，但第八场之后，你的助攻失误比翻了过来。' },
          { type: 'attr', target: 'ballControl', value: 2, feedback: '球权在手里时间翻了倍，护球却比打二号位时更稳——被包夹的次数多了，反而练出了手感上的从容。' },
          { type: 'meta', target: 'discipline', value: 3, feedback: '每次训练后加二十分钟"一号位作业"：叫战术、看计时器、数对手犯规。这些细节以前从来不用你操心。' },
        ],
        failureEffects: [
          { type: 'meta', target: 'morale', value: -4, feedback: '连着三场失误上双，看台上开始有人喊"换回去"。你攥着毛巾想：教练是不是看走了眼。' },
          { type: 'attr', target: 'finishing', value: -1, feedback: '组织任务压上来，出手机会少了，手感也凉了——得分数据直接腰斩。' },
        ],
      },
      {
        text: '跟教练谈：保留攻击手属性，打"双能卫"的折中方案',
        probability: 0.80,
        // 动态概率：谈条件看沉稳与执行力。大学基准线设为 60。
        dynamicProb: (p: Player) => {
          const score = (p.discipline ?? 50) * 0.5 + (p.attributes?.shooting ?? 50) * 0.5;
          return clamp(0.80 + (score - 60) * 0.01, 0.40, 0.95);
        },
        effects: [
          { type: 'attr', target: 'shooting', value: 2, feedback: '教练同意了折中方案，条件是"出手选择必须升级"。你把自己二百多个出手录像全剪了一遍，命中率涨了五个点。' },
          { type: 'attr', target: 'playmaking', value: 1, feedback: '二号位的打法加上一号位的眼，双重威胁让对手的防守开始两难。' },
          { type: 'meta', target: 'morale', value: 2, feedback: '赛季中期，教练当着全队的面把战术板上你的名字旁边加了两个字："核心"。' },
        ],
        failureEffects: [
          { type: 'meta', target: 'morale', value: -2, feedback: '折中方案听着体面，实际两头不靠：组织不到纯一号位，攻击威胁又不如专职二号位。教练的耐心在一场惨败后见了底。' },
        ],
      },
    ],
  },
];
