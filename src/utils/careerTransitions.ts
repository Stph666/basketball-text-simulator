// ========== 阶段流转（DECOUPLING 批3：从 careerCore 拆分） ==========
// 以「转换规则表」驱动。新增联赛 / 阶段只需在 STAGE_TRANSITION_RULES 追加一条规则。
import type { Player, GameConfig, CareerStage } from '../types';
import { calcOVR } from '../config/game-data';
import { clonePlayer } from './playerClone';
import { generateCollegeOffers, generateFreeAgentOffers } from './careerOffers';

/** 阶段流转结果 */
export interface StageTransitionResult {
  updatedPlayer: Player;
  transitioned: boolean;
  notification: string;
  showCollegeOffers: boolean;
  showCbaYouth: boolean;
  showDraft: boolean;
  showFreeAgency: boolean;
}

interface StageTransitionRule {
  /** 源阶段 */
  from: CareerStage;
  /** 触发条件：年限 / 属性 / 出身等；返回 true 才执行 run */
  when: (player: Player, config: GameConfig) => boolean;
  /** 执行转换（纯函数：内部先 clonePlayer 再改）。返回 transitioned=true 的结果 */
  run: (player: Player, config: GameConfig) => StageTransitionResult;
}

const STAGE_TRANSITION_RULES: StageTransitionRule[] = [
  // 高中毕业（中国·校园线）→ 大学录取通知书
  {
    from: 'highSchool',
    when: (p, c) => p.origin.region === 'china' && p.developmentRoute === 'campus' && p.currentSeason >= c.highSchoolYears,
    run: (p) => {
      const u = clonePlayer(p);
      const offers = generateCollegeOffers(u);
      u.collegeOffers = offers;
      const hasReachableOffer = offers.length > 0;
      const hint = hasReachableOffer
        ? ''
        : ' 你的OVR与文化分都未达到任何院校的录取线，只能走体考单招通道。（注：高中所处学校的评级会影响文化分增长与篮球训练效率）';
      return {
        updatedPlayer: u,
        transitioned: true,
        notification: `高中篮球生涯结束！以下是各大学向你发出的录取通知书。文化分：${u.culturalScore}${hint}`,
        showCollegeOffers: true,
        showCbaYouth: false,
        showDraft: false,
        showFreeAgency: false,
      };
    },
  },
  // 高中毕业（中国·青训线）→ CBA青训队邀请
  {
    from: 'highSchool',
    when: (p, c) => p.origin.region === 'china' && p.developmentRoute === 'youthTraining' && p.currentSeason >= c.highSchoolYears,
    run: (p) => {
      const u = clonePlayer(p);
      return {
        updatedPlayer: u,
        transitioned: true,
        notification: '你选择了职业青训路线！以下是向你发出邀请的CBA青训队。',
        showCollegeOffers: false,
        showCbaYouth: true,
        showDraft: false,
        showFreeAgency: false,
      };
    },
  },
  // 高中毕业（美国）→ NCAA 申请 offer（弹窗让玩家选）
  {
    from: 'highSchool',
    when: (p, c) => p.origin.region === 'usa' && p.currentSeason >= c.highSchoolYears,
    run: (p) => {
      const u = clonePlayer(p);
      const offers = generateCollegeOffers(u);
      u.collegeOffers = offers;
      const hasReachableOffer = offers.length > 0;
      const hint = hasReachableOffer
        ? ''
        : ' 你的OVR未达到任何NCAA院校的招生线，没有任何学校向你发出邀请。';
      return {
        updatedPlayer: u,
        transitioned: true,
        notification: `高中篮球生涯结束！各 NCAA 院校根据你的 OVR 给了答复。OVR：${Math.round(u.ovr)}${hint}`,
        showCollegeOffers: true,
        showCbaYouth: false,
        showDraft: false,
        showFreeAgency: false,
      };
    },
  },
  // 大学/CUBA毕业 → 按天赋分流：有NBA潜力进选秀，否则进入职业联赛市场（CBA/欧洲）
  {
    from: 'college',
    when: (p, c) => {
      const yearsInCollege = p.currentSeason - c.highSchoolYears;
      if (p.origin.region === 'usa') {
        // 美国路线：One-and-Done（Q4 门槛：四星或五星 + OVR>66 + 已宣布参选）→ 大一大二即可提前参选
        const peak = p.usRecruit?.peakStarRating ?? 0;
        const canOneAndDone = (peak === 4 || peak === 5) && p.ovr > 66;
        if (yearsInCollege >= 1 && canOneAndDone && p.declaredForDraft) return true;
      }
      // 兜底：其余（含中国路线）固定打满 collegeYears 年
      return yearsInCollege >= c.collegeYears;
    },
    run: (p) => {
      const u = clonePlayer(p);
      if (u.declaredForDraft || u.ovr >= 60) {
        // 已宣布参选 或 具备 NBA 选秀潜力 → 走选秀通道
        u.careerStage = 'draft';
        return {
          updatedPlayer: u,
          transitioned: true,
          notification: '大学篮球生涯结束，NBA选秀大会即将开始！',
          showCollegeOffers: false,
          showCbaYouth: false,
          showDraft: true,
          showFreeAgency: false,
        };
      }
      // 天赋一般：直接进入全球职业联赛市场（CBA / 欧洲联赛等），不再假装去 NBA 碰运气
      u.careerStage = 'freeAgent';
      u.isFreeAgent = true;
      u.teamName = '无';
      u.contract = null;
      u.ovr = calcOVR(u.attributes, u.position);
      const offers = generateFreeAgentOffers(u, true);
      u.teamOffers = offers;
      return {
        updatedPlayer: u,
        transitioned: true,
        notification: '大学篮球生涯结束，你未获得NBA选秀关注，但全球职业联赛的大门向你敞开！',
        showCollegeOffers: false,
        showCbaYouth: false,
        showDraft: false,
        showFreeAgency: offers.length > 0,
      };
    },
  },
  // CBA青训二队 → 一队（达标）或 自由球员（未达标）
  {
    from: 'youth_2nd',
    when: (p, c) => p.currentSeason - c.highSchoolYears >= c.cbaYouthYears,
    run: (p) => {
      const u = clonePlayer(p);
      if (u.ovr >= 55) {
        u.careerStage = 'cba';
        u.teamName = u.cbaTeam?.name || u.teamName;
        return {
          updatedPlayer: u,
          transitioned: true,
          notification: `二队历练结束！你正式升入${u.cbaTeam?.name || 'CBA'}一线队！`,
          showCollegeOffers: false,
          showCbaYouth: false,
          showDraft: false,
          showFreeAgency: false,
        };
      }
      u.careerStage = 'freeAgent';
      u.teamName = '无';
      u.isFreeAgent = true;
      u.contract = null;
      u.ovr = calcOVR(u.attributes, u.position);
      const youthOffers = generateFreeAgentOffers(u, true);
      u.teamOffers = youthOffers;
      return {
        updatedPlayer: u,
        transitioned: true,
        notification: '青训二队生涯结束，你未能达到CBA一队标准，进入自由球员市场寻找机会。',
        showCollegeOffers: false,
        showCbaYouth: false,
        showDraft: false,
        showFreeAgency: youthOffers.length > 0,
      };
    },
  },
  // CBA职业 → NBA选秀
  {
    from: 'cba',
    when: (p, c) => p.currentSeason - c.highSchoolYears - c.cbaYouthYears >= c.cbaYears,
    run: (p) => {
      const u = clonePlayer(p);
      u.careerStage = 'draft';
      return {
        updatedPlayer: u,
        transitioned: true,
        notification: 'CBA生涯表现出色，NBA球探已经注意到你！NBA选秀大会即将开始！',
        showCollegeOffers: false,
        showCbaYouth: false,
        showDraft: true,
        showFreeAgency: false,
      };
    },
  },
];

/**
 * 阶段转换：按 STAGE_TRANSITION_RULES 表匹配当前阶段的首条可用规则。
 * 纯函数：不修改入参，规则内部自行 clone。无匹配则视为本季不转换。
 */
export function handleStageTransition(player: Player, gameConfig: GameConfig): StageTransitionResult {
  for (const rule of STAGE_TRANSITION_RULES) {
    if (rule.from === player.careerStage && rule.when(player, gameConfig)) {
      return rule.run(player, gameConfig);
    }
  }
  return {
    updatedPlayer: player,
    transitioned: false,
    notification: '',
    showCollegeOffers: false,
    showCbaYouth: false,
    showDraft: false,
    showFreeAgency: false,
  };
}
