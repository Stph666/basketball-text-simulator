// ============================================================
// 赛季主体赛事引擎（进程驱动里程碑基座 · Phase A1）
// 纯函数，无副作用（与 usRecruit.ts 同风格），可被无头模拟器直接测试。
//
// 设计定位：
//   赛季不再"凭空给数据"，而是玩家这一年就在征战某个赛事。本模块负责
//   "规划本季主体赛事"——确定本季打什么赛事、有哪些阶段。阶段机、悬念判定、
//   节点事件链、失败剪枝在 Phase A2 扩展。
// ============================================================

import type { Player, SeasonCompetition, CompetitionStageId } from '../types';
import { clamp, random } from './random';

// 美高赛事阶段链定义（本期仅美高路线；国内耐高 CHBL 在 A2 接入）
const US_HS_COMPETITION_DEFS: Record<
  'hs_season' | 'hs_aau',
  Omit<SeasonCompetition, 'season' | 'currentStageIndex' | 'status' | 'autoResolved'>
> = {
  hs_season: {
    competitionId: 'hs_state_championship',
    name: '州锦标赛',
    gamePhase: 'hs_season',
    region: 'usa',
    stages: ['state_quarter', 'state_semi', 'state_final'],
  },
  hs_aau: {
    competitionId: 'hs_aau_league',
    name: 'AAU 俱乐部联赛',
    gamePhase: 'hs_aau',
    region: 'usa',
    stages: ['aau_regional', 'aau_final'],
  },
};

// ===== 国内耐高 CHBL（Phase B · 仅 campus 校园线）=====
// 门票门槛：省中学生锦标赛纯 OVR 判定，OVR 达标即获得本赛季耐高资格（不看文化课）。
const CHBL_TICKET_MIN_OVR = 55;

const CHBL_COMPETITION_DEF: Omit<SeasonCompetition, 'season' | 'currentStageIndex' | 'status' | 'autoResolved'> = {
  competitionId: 'chbl',
  name: '耐高联赛 CHBL',
  gamePhase: 'chbl',
  region: 'china',
  stages: ['chbl_base', 'chbl_region', 'chbl_playin', 'chbl_final8', 'chbl_champion'],
  // 逐阶段对手 OVR 基准（前 4 阶段自动判定用；总决赛留给 chbl_finals 事件 resolve 写回）
  stageDifficulty: [46, 52, 58, 64],
};

/**
 * 规划本季主体赛事（纯函数）。
 * 美高路线一季含两个：冬季·州锦标赛（hs_season）+ 夏季·AAU 俱乐部联赛（hs_aau）。
 *   这对应现实里"州锦标赛和 AAU 俱乐部联赛是肯定能打的比赛"——故作为本季必然征战的赛事。
 * 国内路线（campus / youthTraining）本期不接入，返回空数组（A2 接入耐高 CHBL）。
 * 其余非高中阶段的生涯阶段返回空。
 *
 * @param player 当前玩家（已推进到本季 currentSeason）
 * @returns 本季将征战的赛事列表（美高=2 个；其余=0 个）；写入 player.seasonCompetitions 由调用方负责
 */
export function planSeasonCompetitions(player: Player): SeasonCompetition[] {
  if (player.careerStage !== 'highSchool') return [];

  // 美高路线：一季含两个（冬季·州锦标赛 + 夏季·AAU 俱乐部联赛），肯定能打。
  if (player.origin.region === 'usa') {
    const out: SeasonCompetition[] = [];
    for (const phase of ['hs_season', 'hs_aau'] as const) {
      const def = US_HS_COMPETITION_DEFS[phase];
      out.push({
        ...def,
        season: player.currentSeason,
        currentStageIndex: 0,
        status: 'active',
      });
    }
    return out;
  }

  // 国内校园线：耐高 CHBL（纯 OVR 门票判定，OVR 达标即获得本季资格）。
  // 青训线（youthTraining）走职业梯队，不接 CHBL；OVR 不达标则本季无赛事段。
  if (player.origin.region === 'china' && player.developmentRoute === 'campus' && player.ovr >= CHBL_TICKET_MIN_OVR) {
    return [{
      ...CHBL_COMPETITION_DEF,
      season: player.currentSeason,
      currentStageIndex: 0,
      status: 'active',
    }];
  }

  return [];
}

/**
 * 按 competitionId 在 player.seasonCompetitions 中查找对应赛事（Phase A2 阶段机消费）。
 */
export function findSeasonCompetition(
  player: Player,
  competitionId: string
): SeasonCompetition | undefined {
  return player.seasonCompetitions?.find(c => c.competitionId === competitionId);
}

/**
 * 预结算本季赛事战绩（Phase A2 · 美国战绩呈现）。
 *
 * 赛事内阶段机：前 N-1 个阶段按 OVR 概率自动判定（不弹事件，符合 D1"美国赛事相互独立、
 * 事件正常抽取"——赛事之间不连环，但单赛事内要算出"打到哪"），决赛阶段（封星事件节点）
 * 留给封星事件 resolve 时由 applyEventEffect 的 seasonCompetition case 写回 champion/finalist。
 *
 * 约定：
 * - 前序阶段全胜 → status='active'（已进决赛待定），currentStageIndex 指到决赛阶段；
 * - 中途任一阶段输 → status='eliminated'，currentStageIndex 停在输掉的那个阶段；
 * - 封星事件 resolve 后把决赛结果覆盖写回（champion / finalist）。
 *
 * 纯函数（含随机，与 simulateSeasonStats 同风格），无外部副作用，可被无头模拟器直接测试。
 *
 * @param player 已规划好 seasonCompetitions 的玩家（advanceSeasonCore 调用）
 */
export function advanceSeasonCompetitions(player: Player): void {
  if (!player.seasonCompetitions || player.seasonCompetitions.length === 0) return;
  for (const comp of player.seasonCompetitions) {
    const stages = comp.stages;
    const finalIdx = stages.length - 1;
    const auto: Record<string, 'win' | 'lose'> = {};
    let reached = 0;
    let eliminated = false;
    // 前序阶段（不含决赛）逐段按 OVR 概率判定
    for (let i = 0; i < finalIdx; i++) {
      // 胜率随 OVR 提升；对手 OVR 基准逐阶段可配（CHBL 基层弱→八强强），美高不传→默认 50，行为不变
      const oppOvr = comp.stageDifficulty?.[i] ?? 50;
      const winProb = clamp((player.ovr - oppOvr) / 22, 0.25, 0.97);
      const win = random() < winProb;
      auto[stages[i]] = win ? 'win' : 'lose';
      if (!win) {
        eliminated = true;
        break;
      }
      reached = i + 1;
    }
    comp.autoResolved = auto;
    if (eliminated) {
      comp.status = 'eliminated';
      comp.currentStageIndex = reached; // 止步于该阶段
    } else {
      comp.status = 'active'; // 已进决赛，待封星事件写回
      comp.currentStageIndex = finalIdx;
    }
  }
}

/**
 * 把单场赛事战绩转为中文展示文案（Phase A2 · 战绩呈现）。
 * champion=夺冠🏆 / finalist=亚军🥈 / eliminated=止步某阶段 / active=晋级某阶段。
 * 供 generateNewsBriefing 与赛季卡 UI 复用，避免两处重复拼装。
 */
export function describeCompetitionResult(comp: SeasonCompetition): string {
  const stageNames: Record<CompetitionStageId, string> = {
    state_quarter: '八强赛', state_semi: '四强赛', state_final: '决赛',
    aau_regional: '区域赛', aau_final: '总决赛',
    chbl_base: '基层赛', chbl_region: '分区赛', chbl_playin: '附加赛', chbl_final8: '八强赛', chbl_champion: '总决赛',
  };
  if (comp.status === 'champion') return '夺得冠军 🏆';
  if (comp.status === 'finalist') return '闯入决赛·亚军 🥈';
  if (comp.status === 'eliminated') {
    const stage = comp.stages[comp.currentStageIndex];
    return `止步${stageNames[stage] ?? '赛事'}`;
  }
  const stage = comp.stages[comp.currentStageIndex];
  return `晋级${stageNames[stage] ?? '下一轮'}`;
}
