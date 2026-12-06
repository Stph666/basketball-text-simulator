// 美国高中招募流程事件（Phase 3）：首份 Offer / 蓝血名校 Offer / 口头承诺 / 反悔。
// 仅美国高中路线触发；纯叙事 + 少量属性/名气波动，招募状态（口头承诺等）通过 'usRecruit' 效果类型落地。
// 设计见 specs/US_HIGHSCHOOL_REDESIGN.md §3.3 / Phase 3。
import type { GameEvent, Player } from '../../types';
import { COLLEGES_US, getCollegeTier } from '../../config/game-data';

export const HS_RECRUIT_EVENTS: GameEvent[] = [
  {
    id: 'hs_recruit_first_offer',
    name: '人生第一份 NCAA Offer',
    description: '一封来自大学篮球队的录取邀请函躺在了你的信箱里——你正式进入了 NCAA 的视野。',
    category: 'opportunity',
    rarity: 'uncommon',
    isGood: true,
    stage: ['highSchool'],
    region: 'usa',
    gamePhase: 'hs_season',
    weight: 1,
    minAge: 16,
    maxAge: 18,
    minOvr: 40,
    // 仅在"恰好收到第 1 份 Offer"那一季触发一次
    condition: (p: Player) => (p?.usRecruit?.receivedOffers?.length ?? 0) === 1,
    maxTriggersPerCareer: 1,
    choices: [
      {
        text: '高调官宣，在社媒上感谢教练组并大秀训练日常',
        probability: 0.85,
        effects: [
          { type: 'wealth', target: 'wealth', value: 3, feedback: '第一份奖学金里包含的生活补贴，是你能自己支配的第一笔钱。' },
          { type: 'meta', target: 'fame', value: 12, feedback: '你的官宣视频在招生圈疯传，多所大学的助教私信向你抛出橄榄枝，全美知名度水涨船高！' },
          { type: 'meta', target: 'marketability', value: 3, feedback: '球鞋品牌的地区 scout 也开始留意你这个"有流量"的新人。' },
        ],
        failureEffects: [
          { type: 'meta', target: 'discipline', value: -3, feedback: '你过早地把精力耗在镜头前，场下的基本功训练明显松了下来，教练组看在眼里。' },
        ],
      },
      {
        text: '低调回应，私下致谢并继续埋头打磨技术',
        probability: 0.90,
        effects: [
          { type: 'meta', target: 'discipline', value: 4, feedback: '你沉稳的处事方式赢得了招募官的尊重，他们认为你是个可塑之才。' },
          { type: 'meta', target: 'fame', value: 5, feedback: '虽然低调，但这份 Offer 本身已足够让周边球探把你列入重点观察名单。' },
          // 2026-12-04 可玩性改造（反馈 #13）：原来这条只有名气/纪律，选它等于没选。
          // 埋头打磨技术，就该在技术上留下痕迹。
          { type: 'attr', target: 'shooting', value: 3, feedback: '整个夏天你把自己关在球馆里加练，出手弧线肉眼可见地更高了。' },
          { type: 'attr', target: 'ballControl', value: 2, feedback: '运球节奏在无人防守的重复里变得更稳，失误开始变少。' },
        ],
      },
    ],
  },
  {
    id: 'hs_recruit_blueblood_offer',
    name: '蓝血名校的橄榄枝',
    description: '杜克、肯塔基这样的传统篮球名校向你递来了招募信件——这是全美最顶级的篮球殿堂。',
    category: 'opportunity',
    rarity: 'rare',
    isGood: true,
    stage: ['highSchool'],
    region: 'usa',
    gamePhase: 'hs_season',
    weight: 1,
    minAge: 16,
    maxAge: 18,
    minOvr: 50,
    // 仅在"已收到至少一份 tier1（蓝血）Offer"时触发一次
    condition: (p: Player) =>
      (p?.usRecruit?.receivedOffers ?? []).some((o: any) => {
        const c = COLLEGES_US.find((x) => x.id === o.collegeId);
        return c && getCollegeTier(c) === 1;
      }),
    maxTriggersPerCareer: 1,
    choices: [
      {
        text: '办一场小型发布会，高调宣告自己进入蓝血 Radar',
        probability: 0.80,
        effects: [
          { type: 'wealth', target: 'wealth', value: 6, feedback: '名校的助学金与训练资源一并到位。' },
          { type: 'meta', target: 'fame', value: 18, feedback: '名校的青睐是最好的广告，你的名字登上了全美高中篮球的话题榜！' },
          { type: 'meta', target: 'marketability', value: 5, feedback: '商业价值随名气同步抬升，已经有经纪人在场外徘徊。' },
        ],
        failureEffects: [
          { type: 'meta', target: 'discipline', value: -4, feedback: '过早的膨胀让你在随后的训练营里显得心不在焉，老派教练皱起了眉头。' },
        ],
      },
      {
        text: '把邀约当作常态，依旧专注于每一次训练',
        probability: 0.92,
        effects: [
          { type: 'meta', target: 'discipline', value: 5, feedback: '你对待名校邀约的平常心让招募官确信你不会被名声冲昏头脑。' },
          { type: 'meta', target: 'fame', value: 6, feedback: '即便低调，蓝血名校的认可本身就是一记重磅背书。' },
          // 2026-12-04：补硬收益，避免「只有名气」的空选择
          { type: 'attr', target: 'defense', value: 3, feedback: '在蓝血名校的对抗训练里，你的防守脚步被磨得又快又扎实。' },
          { type: 'attr', target: 'playmaking', value: 2, feedback: '和同龄顶级球员一起打球，你的传球视野被彻底打开。' },
        ],
      },
    ],
  },
  {
    id: 'hs_recruit_verbal_commit',
    name: '口头承诺的抉择',
    description: '多所大学疯狂向你示好，招生季的博弈进入白热化。是时候向某所学校给出"口头承诺"了——它可反悔，但会影响后续招募。',
    category: 'career',
    rarity: 'rare',
    isGood: true,
    stage: ['highSchool'],
    region: 'usa',
    gamePhase: 'hs_season',
    weight: 1,
    minAge: 17,
    maxAge: 18,
    minOvr: 50,
    minSeasonInStage: 2,
    // 仅在"已收满 3 份以上 Offer"且"尚未口头承诺"时触发一次（当前 2★ 封顶下不会触发，属前向兼容）
    condition: (p: Player) =>
      (p?.usRecruit?.receivedOffers?.length ?? 0) >= 3 && !p?.usRecruit?.verbalCommitment,
    maxTriggersPerCareer: 1,
    choices: [
      {
        text: '向实力最强的追求者给出口头承诺，锁定首选',
        probability: 0.90,
        effects: [
          { type: 'usRecruit', target: 'verbalCommit', value: 0, feedback: '你在社交媒体上宣布了口头承诺，招生圈一片哗然——这所名校随即暂停了对其他同位置球员的招募。' },
          { type: 'meta', target: 'fame', value: 8, feedback: '承诺风波让你成为当周高中篮球头条。' },
          { type: 'meta', target: 'marketability', value: 3, feedback: '稳定的去向预期让品牌方更愿意提前下注。' },
        ],
      },
      {
        text: '暂不承诺，保持开放，继续货比三家',
        probability: 0.95,
        effects: [
          { type: 'attr', target: 'playmaking', value: 1, feedback: '承诺之后你更专注于带动队友。' },
          { type: 'meta', target: 'discipline', value: 3, feedback: '你冷静地把主动权握在手里，招募官反而更卖力地争抢你。' },
          { type: 'meta', target: 'fame', value: 5, feedback: '"尚未决定"本身就成了最好的炒作素材。' },
        ],
      },
    ],
  },
  {
    id: 'hs_recruit_decommit',
    name: '承诺的动摇',
    description: '另一所心仪已久的名校在招募末期突然加码，而你此前已向别校给出了口头承诺。是坚守，还是反悔？',
    category: 'career',
    rarity: 'uncommon',
    isGood: false,
    stage: ['highSchool'],
    region: 'usa',
    gamePhase: 'hs_season',
    weight: 1,
    minAge: 17,
    maxAge: 18,
    // 仅在"已口头承诺"时触发一次
    condition: (p: Player) => !!p?.usRecruit?.verbalCommitment,
    maxTriggersPerCareer: 1,
    choices: [
      {
        text: '反悔，解除口头承诺，重新评估新机会',
        probability: 0.85,
        effects: [
          { type: 'usRecruit', target: 'decommit', value: 0, feedback: '你突然宣布解除口头承诺，原承诺学校的教练组颇感意外，但招生规则允许你重新选择。' },
          { type: 'meta', target: 'fame', value: -5, feedback: '"反悔者"的标签让你在部分老派教练心中打了折扣。' },
        ],
      },
      {
        text: '顶住诱惑，坚守此前的承诺',
        probability: 0.90,
        effects: [
          { type: 'marketValue', target: 'marketValue', value: 10, feedback: '反悔反而让更多学校重新报价，你的市场估值上去了。' },
          { type: 'meta', target: 'discipline', value: 4, feedback: '你信守承诺的品格赢得了广泛尊重，那所名校也把你当作更衣室领袖来培养。' },
          { type: 'meta', target: 'fame', value: 6, feedback: '"忠诚"的故事在招生圈传为佳话。' },
        ],
      },
    ],
  },
];
