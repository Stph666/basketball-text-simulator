import { create } from 'zustand';
import type {
  Player, CareerStage, GameScreen,
  GameEvent, SeasonRecord, GameConfig,
  TrainingFocusCategory,
} from '../types';
import type { AwardRace } from '../utils/awards';
import {
  GAME_CONFIG,
  CBA_TEAMS,
  AVAILABLE_ASSETS,
} from '../config/game-data';
import { clamp, setRandomSeed } from '../utils/random';
import { formatWealth } from '../utils/format';
import { isTrainingFocusValid } from '../utils/training';
import { simulateSeasonStats } from '../utils/simulation';
import { writeSave, readSave, clearSave, pickSaveSlice } from './persistence';
import { calculatePlayerTags } from '../utils/tags';
import { filterEvents, selectEvents } from '../utils/events';
import {
  advanceSeasonCore, resolveEventCore, clonePlayer,
  calcOVR, calculateDraftPosition, generateCollegeOffers, generateFreeAgentOffers,
} from '../utils/careerCore';
import { createInitialPlayer } from '../utils/playerFactory';
import type { CreatePlayerInput } from '../utils/playerFactory';
import { calculateRookieSalary, applyDraftFameBonus } from '../utils/offers';
import {
  applyCollegeEnrollment, investRetirementFund, purchaseAsset, calculateAssetRefund, getAssetLockState,
} from '../utils/assets';

// 财富展示（DECOUPLING 批1：统一收敛到 utils/format.formatWealth）
import type { LastEventResult } from '../utils/careerCore';
import { setAudioState, ensureStarted } from '../utils/audio';

// ========== 声音偏好持久化（独立于生涯存档，未开档也应记住） ==========
const AUDIO_PREFS_KEY = 'basketball-sim-audio-prefs';
function loadAudioPrefs(): {
  bgmVolume: number;
  bgmMuted: boolean;
  sfxVolume: number;
  sfxMuted: boolean;
} {
  const fallback = { bgmVolume: 0.2, bgmMuted: false, sfxVolume: 0.2, sfxMuted: false };
  try {
    const raw = localStorage.getItem(AUDIO_PREFS_KEY);
    if (!raw) return fallback;
    const p = JSON.parse(raw) as Partial<typeof fallback>;
    return {
      bgmVolume: typeof p.bgmVolume === 'number' ? clamp(p.bgmVolume, 0, 1) : fallback.bgmVolume,
      bgmMuted: Boolean(p.bgmMuted),
      sfxVolume: typeof p.sfxVolume === 'number' ? clamp(p.sfxVolume, 0, 1) : fallback.sfxVolume,
      sfxMuted: Boolean(p.sfxMuted),
    };
  } catch {
    return fallback;
  }
}
function saveAudioPrefs(
  bgmVolume: number,
  bgmMuted: boolean,
  sfxVolume: number,
  sfxMuted: boolean,
): void {
  try {
    localStorage.setItem(
      AUDIO_PREFS_KEY,
      JSON.stringify({ bgmVolume, bgmMuted, sfxVolume, sfxMuted }),
    );
  } catch {
    /* 隐私模式等场景静默失败 */
  }
}

// ========== 状态类型 ==========
export interface GameState {
  screen: GameScreen;
  player: Player | null;
  notification: string | null;
  activeEvent: GameEvent | null;
  yearEvents: GameEvent[];
  eventIndex: number;
  allEventsResolved: boolean;
  stageTransition: boolean;
  draftResult: { position: number; team: string; city: string } | null;
  showDraft: boolean;
  showFreeAgency: boolean;
  seasonJustCompleted: boolean;
  seasonResult: SeasonRecord | null;
  gameConfig: GameConfig;
  lastEventResult: LastEventResult | null;
  // 路线选择
  showCollegeOffers: boolean;
  showCbaYouth: boolean;
  // 训练侧重
  trainingFocus: Record<TrainingFocusCategory, number>;
  // 新闻简报
  newsBriefing: string[];
  seasonHonorsPopup: import('../types').HonorEntry[] | null;
  /** 2026-12-05 奖项评选明细：和全联盟一起排名后的结果 */
  awardRaces: AwardRace[] | null;
  // 事件触发次数追踪（用于 maxTriggersPerCareer 校验）
  eventTriggerCounts: Record<string, number>;
  // 本段生涯的随机种子（2026-12-04 种子闭环：可复制、可复现；archived 时写入档案）
  runSeed: string;
  // 从归档「用该种子重开」带到建号页的种子（transient，建号后清空）
  pendingSeed: string | null;
  setPendingSeed: (seed: string | null) => void;
  // 首页直接选「自建 / 抽卡」后带进建号页的建号模式（transient，进页面即消费）
  pendingBuildMode: 'custom' | 'classic' | null;
  setPendingBuildMode: (mode: 'custom' | 'classic' | null) => void;
  // 声音：双通道（背景音乐 / 按钮音效），各自独立音量与静音
  bgmVolume: number;
  bgmMuted: boolean;
  sfxVolume: number;
  sfxMuted: boolean;
  // 设置弹窗：全局可见（所有页面均可打开）
  showSettings: boolean;
  // SummaryCard 当前选中的归档条目 id（transient，仅运行时用）
  archiveEntryId: string | null;
  // SummaryCard 来源屏（'retirement' = 从结算页进；'archive' = 从历史档案进）。transient。
  summaryCardFallback: 'retirement' | 'archive' | null;

  // Actions
  setScreen: (screen: GameScreen) => void;
  setNotification: (msg: string | null) => void;
  createPlayer: (data: CreatePlayerInput) => void;
  startCareer: () => void;
  resolveEvent: (choiceIndex: number) => void;
  nextEvent: () => void;
  advanceSeason: () => void;
  handleDraft: () => void;
  handleFreeAgency: () => void;
  acceptOffer: (offerIndex: number) => void;
  simulateSeason: () => SeasonRecord | null;
  retire: () => void;
  endCareerScrew: () => void;
  chooseRoute: (route: 'campus' | 'youthTraining') => void;
  acceptCollegeOffer: (offerIndex: number) => void;
  acceptCollegeOfferById: (collegeId: string) => void;
  setVerbalCommitment: (collegeId: string) => void;
  clearVerbalCommitment: () => void;
  acceptFallbackCollege: () => void;
  chooseCbaYouthTeam: (teamId: string) => void;
  clearDraftResult: () => void;
  updateTrainingFocus: (focus: Record<TrainingFocusCategory, number>) => void;
  setEnergyFocus: (focus: 'academic' | 'balanced' | 'hoops') => void;
  dismissSeasonHonors: () => void;
  buyAsset: (assetId: string, customAmount?: number) => void;
  sellAsset: (assetId: string) => void;
  restartCareer: () => void;
  // 声音设置（双通道独立控制）
  setBgmVolume: (v: number) => void;
  setBgmMuted: (m: boolean) => void;
  setSfxVolume: (v: number) => void;
  setSfxMuted: (m: boolean) => void;
  // 右上角图标一键：同时静音 / 取消两个通道
  toggleMuted: () => void;
  // 设置弹窗控制
  openSettings: () => void;
  closeSettings: () => void;
  setArchiveEntryId: (id: string | null) => void;
  setSummaryCardFallback: (from: 'retirement' | 'archive' | null) => void;
}

// ========== 创建 Store ==========
export const useGameStore = create<GameState>((set, get) => ({
  screen: 'mainMenu',
  player: null,
  ...loadAudioPrefs(),
  showSettings: false,
  archiveEntryId: null,
  summaryCardFallback: null,
  notification: null,
  activeEvent: null,
  yearEvents: [],
  eventIndex: 0,
  allEventsResolved: false,
  stageTransition: false,
  draftResult: null,
  showDraft: false,
  showFreeAgency: false,
  seasonJustCompleted: false,
  seasonResult: null,
  gameConfig: GAME_CONFIG,
  lastEventResult: null,
  showCollegeOffers: false,
  showCbaYouth: false,
  trainingFocus: { skills: 25, athleticism: 25, defense: 25, rest: 25 },
  newsBriefing: [],
  seasonHonorsPopup: null,
  awardRaces: null,
  eventTriggerCounts: {},
  runSeed: '',
  pendingSeed: null,
  pendingBuildMode: null,

  // ===== 基础 Actions =====
  setScreen: (screen) => set({ screen }),

  setNotification: (msg) => set({ notification: msg }),

  setPendingSeed: (seed) => set({ pendingSeed: seed }),

  setPendingBuildMode: (mode) => set({ pendingBuildMode: mode }),

  // ===== 彻底重置并回到创建页（意外结算页「重新开始」用） =====
  restartCareer: () => {
    clearSave();
    set({
      player: null,
      screen: 'characterCreation',
      notification: null,
      activeEvent: null,
      yearEvents: [],
      eventIndex: 0,
      allEventsResolved: false,
      stageTransition: false,
      draftResult: null,
      showDraft: false,
      showFreeAgency: false,
      seasonJustCompleted: false,
      seasonResult: null,
      lastEventResult: null,
      showCollegeOffers: false,
      showCbaYouth: false,
      trainingFocus: { skills: 25, athleticism: 25, defense: 25, rest: 25 },
      newsBriefing: [],
      seasonHonorsPopup: null,
      awardRaces: null,
      eventTriggerCounts: {},
    });
  },

  // ===== 音量 / 静音（独立持久化，不混入生涯存档） =====
  setBgmVolume: (v) => {
    ensureStarted();
    const vol = clamp(v, 0, 1);
    const m = get().bgmMuted;
    setAudioState(
      { volume: vol, muted: m },
      { volume: get().sfxVolume, muted: get().sfxMuted },
    );
    saveAudioPrefs(vol, m, get().sfxVolume, get().sfxMuted);
    set({ bgmVolume: vol });
  },
  setBgmMuted: (m) => {
    ensureStarted();
    const vol = get().bgmVolume;
    setAudioState(
      { volume: vol, muted: m },
      { volume: get().sfxVolume, muted: get().sfxMuted },
    );
    saveAudioPrefs(vol, m, get().sfxVolume, get().sfxMuted);
    set({ bgmMuted: m });
  },
  setSfxVolume: (v) => {
    ensureStarted();
    const vol = clamp(v, 0, 1);
    const m = get().sfxMuted;
    setAudioState(
      { volume: get().bgmVolume, muted: get().bgmMuted },
      { volume: vol, muted: m },
    );
    saveAudioPrefs(get().bgmVolume, get().bgmMuted, vol, m);
    set({ sfxVolume: vol });
  },
  setSfxMuted: (m) => {
    ensureStarted();
    const vol = get().sfxVolume;
    setAudioState(
      { volume: get().bgmVolume, muted: get().bgmMuted },
      { volume: vol, muted: m },
    );
    saveAudioPrefs(get().bgmVolume, get().bgmMuted, vol, m);
    set({ sfxMuted: m });
  },
  toggleMuted: () => {
    ensureStarted();
    const bgm = !get().bgmMuted;
    const sfx = !get().sfxMuted;
    setAudioState(
      { volume: get().bgmVolume, muted: bgm },
      { volume: get().sfxVolume, muted: sfx },
    );
    saveAudioPrefs(get().bgmVolume, bgm, get().sfxVolume, sfx);
    set({ bgmMuted: bgm, sfxMuted: sfx });
  },
  openSettings: () => set({ showSettings: true }),
  closeSettings: () => set({ showSettings: false }),
  setArchiveEntryId: (id: string | null) => set({ archiveEntryId: id }),
  setSummaryCardFallback: (from) => set({ summaryCardFallback: from }),

  // ===== 创建球员 =====
  createPlayer: (data) => {
    // DECOUPLING 批2：数值生成下沉 utils/playerFactory.createInitialPlayer，store 只调函数 + set。
    // 2026-12-04 种子闭环：若玩家指定了种子则用它播种（同种子=同生涯），否则内部生成新种子。
    const runSeed = setRandomSeed(data.seed ?? null);
    const player = createInitialPlayer({ ...data, seed: runSeed });
    set({
      player,
      screen: 'careerHub',
      stageTransition: false,
      activeEvent: null,
      yearEvents: [],
      eventIndex: 0,
      allEventsResolved: true,
      showDraft: false,
      showFreeAgency: false,
      draftResult: null,
      seasonJustCompleted: false,
      seasonResult: null,
      showCollegeOffers: false,
      showCbaYouth: false,
      newsBriefing: [],
      seasonHonorsPopup: null,
      awardRaces: null,
      lastEventResult: null,
      notification: null,
      runSeed,
      pendingSeed: null,
    });
    // 开新档：清掉旧存档（如有），避免与新手生涯混淆
    clearSave();
  },

  // ===== 开始生涯（不再生成事件，留待推进赛季时生成） =====
  startCareer: () => {
    set({
      yearEvents: [],
      eventIndex: 0,
      activeEvent: null,
      allEventsResolved: true,
      stageTransition: false,
      seasonJustCompleted: false,
      seasonResult: null,
    });
  },

  // ===== 处理事件选择（薄封装：调用纯函数 resolveEventCore） =====
  resolveEvent: (choiceIndex) => {
    const { activeEvent, player, yearEvents, eventIndex, eventTriggerCounts } = get();
    if (!activeEvent || !player) return;

    const result = resolveEventCore(player, activeEvent, yearEvents, eventIndex, choiceIndex, eventTriggerCounts);

    // Q5：潜力突破头条——potential 变化时追加到赛季简报留痕。
    // newsBriefing 是 advanceSeason 的产物（时序早于事件结算），故在此层检测并追加。
    const potentialChanged = result.player.potential !== player.potential;
    const newsBriefing = potentialChanged
      ? [...get().newsBriefing, `📰 ${result.player.name} 的潜力上限获球探圈重新评估，上调至 ${result.player.potential}`]
      : get().newsBriefing;

    set({
      player: result.player,
      lastEventResult: result.lastEventResult,
      activeEvent: result.activeEvent,
      eventIndex: result.eventIndex,
      allEventsResolved: result.allEventsResolved,
      draftResult: null,
      eventTriggerCounts: result.triggerCounts,
      newsBriefing,
    });
  },

  // ===== 显示下一个事件（加固：防止重复触发） =====
  nextEvent: () => {
    const { yearEvents, eventIndex, allEventsResolved, activeEvent } = get();
    // 三重保护：已全部完成、当前有活跃事件、索引越界
    if (allEventsResolved) return;
    if (activeEvent) return; // 已有活跃事件，不重复触发
    if (eventIndex >= yearEvents.length) {
      // 索引越界，自动标记为全部完成
      set({ allEventsResolved: true, activeEvent: null });
      return;
    }
    if (eventIndex < yearEvents.length) {
      set({
        activeEvent: yearEvents[eventIndex],
        lastEventResult: null,
        draftResult: null, // 有新事件时清除选秀结果
      });
    }
  },

  // ===== 推进赛季（薄封装：get 提取参数 → 调纯函数 advanceSeasonCore → set 更新） =====
  advanceSeason: () => {
    const { player, gameConfig } = get();
    if (!player) return;

    const result = advanceSeasonCore(player, gameConfig, get().eventTriggerCounts);

    if (result.retired) {
      set({
        player: result.player,
        screen: 'retirement',
        seasonResult: result.seasonResult,
        seasonJustCompleted: result.seasonJustCompleted,
        activeEvent: null,
        yearEvents: [],
        allEventsResolved: true,
        stageTransition: true,
        notification: result.notification,
      });
      return;
    }

    set({
      player: result.player,
      activeEvent: result.activeEvent,
      yearEvents: result.yearEvents,
      allEventsResolved: result.allEventsResolved,
      eventIndex: result.eventIndex,
      stageTransition: result.stageTransition,
      notification: result.notification,
      showCollegeOffers: result.showCollegeOffers,
      showCbaYouth: result.showCbaYouth,
      showDraft: result.showDraft,
      showFreeAgency: result.showFreeAgency,
      seasonResult: result.seasonResult,
      seasonJustCompleted: result.seasonJustCompleted,
      newsBriefing: result.newsBriefing,
      seasonHonorsPopup: result.seasonHonorsPopup,
      awardRaces: result.awardRaces,
      draftResult: null,
    });
  },

  // ===== 路线选择：校园 vs 青训（保留但不再使用，路线已在角色创建时确定） =====
  chooseRoute: (route) => {
    const { player } = get();
    if (!player) return;

    const updatedPlayer: Player = clonePlayer(player);

    updatedPlayer.developmentRoute = route;

    if (route === 'campus') {
      const offers = generateCollegeOffers(updatedPlayer);
      updatedPlayer.collegeOffers = offers;

      set({
        player: updatedPlayer,
        showCollegeOffers: true,
        notification: `你的校园篮球路线已确定！以下是各大学向你发出的录取通知书。文化分：${updatedPlayer.culturalScore}`,
      });
    } else {
      set({
        player: updatedPlayer,
        showCbaYouth: true,
        notification: '你选择了职业青训路线！以下是向你发出邀请的CBA青训队。',
      });
    }
  },

  // ===== 接受大学录取 =====
  acceptCollegeOffer: (offerIndex) => {
    const { player } = get();
    if (!player || !player.collegeOffers || offerIndex >= player.collegeOffers.length) return;

    const offer = player.collegeOffers[offerIndex];
    const updatedPlayer = applyCollegeEnrollment(player, offer);

    const scholarshipText = offer.scholarship ? '并获得了奖学金！' : '';
    set({
      player: updatedPlayer,
      showCollegeOffers: false,
      stageTransition: false,
      seasonJustCompleted: false,
      seasonResult: null,
      activeEvent: null,
      yearEvents: [],
      eventIndex: 0,
      allEventsResolved: true,
      notification: `恭喜！你被${offer.college.name}录取${scholarshipText}大学篮球生涯即将开始！`,
    });
  },

  // ===== 签约日：按大学 id 直接入学（供招募面板"履行承诺"快捷按钮调用） =====
  acceptCollegeOfferById: (collegeId) => {
    const { player } = get();
    if (!player || !player.collegeOffers) return;
    const idx = player.collegeOffers.findIndex(o => o.college.id === collegeId);
    if (idx < 0) return;
    get().acceptCollegeOffer(idx);
  },

  // ===== 招募面板：口头承诺某所大学（可重复打开的招募状态面板调用） =====
  setVerbalCommitment: (collegeId) => {
    const { player } = get();
    if (!player || !player.usRecruit) return;
    const us = {
      ...player.usRecruit,
      receivedOffers: player.usRecruit.receivedOffers.map(o => ({ ...o })),
    };
    us.receivedOffers.forEach(o => {
      if (o.collegeId === collegeId) o.status = 'verbal';
      else if (o.status === 'verbal') o.status = 'pending';
    });
    us.verbalCommitment = collegeId;
    set({ player: { ...player, usRecruit: us } });
  },

  // ===== 招募面板：反悔口头承诺 =====
  clearVerbalCommitment: () => {
    const { player } = get();
    if (!player || !player.usRecruit) return;
    const us = {
      ...player.usRecruit,
      receivedOffers: player.usRecruit.receivedOffers.map(o => ({ ...o })),
    };
    if (us.verbalCommitment) {
      const o = us.receivedOffers.find(o => o.collegeId === us.verbalCommitment);
      if (o) o.status = 'pending';
      us.verbalCommitment = null;
    }
    set({ player: { ...player, usRecruit: us } });
  },

  // ===== 体考单招（主动放弃名校，去野鸡大学寂寂无名，直接终结生涯） =====
  acceptFallbackCollege: () => {
    const { player } = get();
    if (!player) return;

    // 保底底线：OVR≥40 且 文化分>360，否则不允许走保底通道（避免毫无底线地兜底）
    const FALLBACK_OVR_FLOOR = 40;
    const FALLBACK_CULTURAL_FLOOR = 360;
    if (player.ovr < FALLBACK_OVR_FLOOR || player.culturalScore <= FALLBACK_CULTURAL_FLOOR) {
      set({
        notification: `你未达到体考单招底线（需 OVR≥40 且 文化分>360），无法通过体考单招通道入学。`,
      });
      return;
    }

    // 走体考单招 = 单招体考严重失误，去野鸡大学寂寂无名，且不再继续生涯，直接结算
    // 注意：刻意不写入任何大学（college/careerStage 保持原状），也不改 ovr；仅标记结局并终结
    const updatedPlayer: Player = {
      ...player,
      attributes: { ...player.attributes },
      metaAttributes: { ...player.metaAttributes },
      careerStats: { ...player.careerStats },
      careerHistory: [...player.careerHistory],
      achievements: [...player.achievements],
      honors: [...player.honors],
      teamOffers: [],
      contract: player.contract ? { ...player.contract } : null,
      assets: [...player.assets],
      careerStage: 'retired',
      isFreeAgent: false,
      freeAgentSeasons: 0,
      freeAgentRefreshUsed: false,
      careerEnding: 'obscurity',
    };

    set({
      player: updatedPlayer,
      screen: 'retirement',
      activeEvent: null,
      yearEvents: [],
      allEventsResolved: true,
      stageTransition: false,
      showDraft: false,
      showFreeAgency: false,
      showCollegeOffers: false,
      showCbaYouth: false,
      seasonJustCompleted: false,
      seasonResult: null,
      seasonHonorsPopup: null,
      awardRaces: null,
      notification: '你在单招体考中出现严重失误，与心仪的名校失之交臂，最终去了一所野鸡大学，从此寂寂无名。',
    });
    // 生涯结束：清档，避免主菜单残留"继续生涯"
    clearSave();
  },

  // ===== 选择CBA青训队 =====
  chooseCbaYouthTeam: (teamId) => {
    const { player } = get();
    if (!player) return;

    const team = CBA_TEAMS.find(t => t.id === teamId);
    if (!team) return;

    const updatedPlayer: Player = clonePlayer(player);

    updatedPlayer.cbaTeam = team;
    updatedPlayer.teamName = `${team.name}二队`;
    updatedPlayer.careerStage = 'youth_2nd';

    // 青训队属性加成（偏向身体对抗和防守）
    updatedPlayer.attributes.athleticism = clamp(updatedPlayer.attributes.athleticism + 3, 1, 99);
    updatedPlayer.attributes.defense = clamp(updatedPlayer.attributes.defense + 2, 1, 99);
    updatedPlayer.attributes.finishing = clamp(updatedPlayer.attributes.finishing + 1, 1, 99);

    // 青训签约金
    updatedPlayer.wealth += 30000;

    updatedPlayer.ovr = calcOVR(updatedPlayer.attributes, updatedPlayer.position);

    set({
      player: updatedPlayer,
      showCbaYouth: false,
      stageTransition: false,
      seasonJustCompleted: false,
      seasonResult: null,
      activeEvent: null,
      yearEvents: [],
      eventIndex: 0,
      allEventsResolved: true,
      notification: `恭喜！你加入了${team.name}二队，职业篮球之路从这里开始！`,
    });
  },

  // ===== 选秀处理 =====
  handleDraft: () => {
    const { player, gameConfig } = get();
    if (!player) return;

    const updatedPlayer: Player = clonePlayer(player);

    // 落选处理：OVR < 55 → 直接进入全球自由市场
    if (updatedPlayer.ovr < 55) {
      updatedPlayer.careerStage = 'freeAgent';
      updatedPlayer.currentSeason = 0;
      updatedPlayer.draftPosition = null;
      updatedPlayer.isFreeAgent = true;
      updatedPlayer.teamName = '';
      updatedPlayer.ovr = calcOVR(updatedPlayer.attributes, updatedPlayer.position);

      // 关键修复：必须填充 teamOffers，否则 renderFreeAgency 因空数组 return null 卡死
      const offers = generateFreeAgentOffers(updatedPlayer);
      updatedPlayer.teamOffers = offers;

      set({
        player: updatedPlayer,
        showDraft: false,
        stageTransition: true,
        showFreeAgency: offers.length > 0,
        seasonJustCompleted: false,
        seasonResult: null,
        activeEvent: null,
        yearEvents: [],
        allEventsResolved: true,
        draftResult: null,
        notification: '遗憾落选...但全球市场的大门仍然敞开！你已成为自由球员。',
      });
      return;
    }

    const draft = calculateDraftPosition(updatedPlayer);

    updatedPlayer.careerStage = 'nbaRookie';
    updatedPlayer.currentSeason = 0;
    updatedPlayer.draftPosition = draft.position;
    updatedPlayer.teamName = draft.team.name;
    updatedPlayer.isFreeAgent = false;

    const salary = calculateRookieSalary(draft.position);

    updatedPlayer.contract = {
      teamId: draft.team.id,
      teamName: draft.team.name,
      length: gameConfig.rookieContractYears,
      remainingYears: gameConfig.rookieContractYears,
      salaryPerYear: salary,
      guaranteed: true,
      isRookie: true,
      hasBirdRights: false,
    };

    updatedPlayer.wealth += updatedPlayer.contract.salaryPerYear;
    updatedPlayer.hasBirdRights = false;
    updatedPlayer.ovr = calcOVR(updatedPlayer.attributes, updatedPlayer.position);

    applyDraftFameBonus(updatedPlayer, draft.position);

    // 生命周期补丁：进入 NBA 的瞬间立即刷新标签，确保新秀第一赛季即可触发 TAG_ROOKIE 等专属事件
    updatedPlayer.tags = calculatePlayerTags(updatedPlayer);

    const available = filterEvents(updatedPlayer, get().eventTriggerCounts);
    const newEvents = selectEvents(available, 3, 5, 1);
    const hasEvents = newEvents.length > 0;

    set({
      player: updatedPlayer,
      showDraft: false,
      draftResult: {
        position: draft.position,
        team: draft.team.name,
        city: draft.team.city,
      },
      stageTransition: false,
      seasonJustCompleted: false,
      seasonResult: null,
      activeEvent: hasEvents ? newEvents[0] : null,
      yearEvents: newEvents,
      eventIndex: 0,
      allEventsResolved: !hasEvents,
      notification: `第${draft.position}顺位！${draft.team.city}${draft.team.name}选中了你！`,
    });
  },

  // ===== 自由球员市场（刷新） =====
  // 每个自由球员周期只能刷新 1 次：freeAgentRefreshUsed 标记，签约后由 acceptOffer 重置。
  handleFreeAgency: () => {
    const { player } = get();
    if (!player) return;

    // 已用过刷新：不再生成新报价，仅保持面板打开并提示
    if (player.freeAgentRefreshUsed) {
      set({ showFreeAgency: true, stageTransition: false });
      return;
    }

    const offers = generateFreeAgentOffers(player);

    set({
      showFreeAgency: true,
      stageTransition: false,
      player: { ...player, teamOffers: offers, freeAgentRefreshUsed: true },
    });
  },

  // ===== 接受报价 =====
  acceptOffer: (offerIndex) => {
    const { player } = get();
    if (!player || !player.teamOffers || offerIndex >= player.teamOffers.length) return;

    const offer = player.teamOffers[offerIndex];

    const updatedPlayer: Player = {
      ...player,
      attributes: { ...player.attributes },
      metaAttributes: { ...player.metaAttributes },
      careerStats: { ...player.careerStats },
      careerHistory: [...player.careerHistory],
      achievements: [...player.achievements],
      honors: [...player.honors],
      teamOffers: [],
      contract: null,
    };

    // 重置自由球员无报价计数器 & 刷新标记（签约新周期重新计算）
    updatedPlayer.freeAgentSeasons = 0;
    updatedPlayer.freeAgentRefreshUsed = false;

    // 根据签约联赛动态设置 careerStage
    updatedPlayer.careerStage = offer.league as CareerStage;

    updatedPlayer.contract = {
      teamId: offer.teamName,
      teamName: offer.teamName,
      length: offer.years,
      remainingYears: offer.years,
      salaryPerYear: offer.salary,
      guaranteed: true,
      isRookie: false,
      hasBirdRights: false,
    };
    updatedPlayer.teamName = offer.teamName;
    updatedPlayer.isFreeAgent = false;
    updatedPlayer.wealth += offer.salary;
    updatedPlayer.hasBirdRights = false;
    updatedPlayer.ovr = calcOVR(updatedPlayer.attributes, updatedPlayer.position);

    // 生命周期补丁：签约进入职业联赛（含 NBA）时立即刷新标签，确保正确打上 TAG_ROOKIE/TAG_SUPERSTAR/TAG_VETERAN
    updatedPlayer.tags = calculatePlayerTags(updatedPlayer);

    const salaryInM = (offer.salary / 1000000).toFixed(1);

    set({
      player: updatedPlayer,
      showFreeAgency: false,
      seasonJustCompleted: false,
      seasonResult: null,
      activeEvent: null,
      yearEvents: [],
      eventIndex: 0,
      allEventsResolved: true,
      notification: `签约${offer.teamName}！${offer.years}年$${salaryInM}M，角色：${offer.role}`,
    });
  },

  // ===== 模拟赛季 =====
  simulateSeason: () => {
    const { player } = get();
    if (!player) return null;
    return simulateSeasonStats(player);
  },

  // ===== 强制退役（终止所有后续循环） =====
  retire: () => {
    const { player } = get();
    if (!player) return;
    const updatedPlayer: Player = {
      ...player,
      attributes: { ...player.attributes },
      metaAttributes: { ...player.metaAttributes },
      careerStats: { ...player.careerStats },
      careerHistory: [...player.careerHistory],
      achievements: [...player.achievements],
      honors: [...player.honors],
      teamOffers: [],
      contract: player.contract ? { ...player.contract } : null,
      assets: [...player.assets],
      careerStage: 'retired',
      isFreeAgent: false,
      freeAgentSeasons: 0,
      freeAgentRefreshUsed: false,
    };
    set({
      player: updatedPlayer,
      screen: 'retirement',
      activeEvent: null,
      yearEvents: [],
      allEventsResolved: true,
      stageTransition: false,
      showDraft: false,
      showFreeAgency: false,
      showCollegeOffers: false,
      showCbaYouth: false,
      seasonJustCompleted: false,
      seasonResult: null,
      seasonHonorsPopup: null,
      awardRaces: null,
      notification: '你的职业生涯已经结束。感谢你为篮球付出的一切！',
    });
    // 生涯结束：清档，避免主菜单残留"继续生涯"
    clearSave();
  },

  // ===== 高中毕业双线不达标：打螺丝结局（直接终结生涯并结算） =====
  endCareerScrew: () => {
    const { player } = get();
    if (!player) return;
    const updatedPlayer: Player = {
      ...player,
      attributes: { ...player.attributes },
      metaAttributes: { ...player.metaAttributes },
      careerStats: { ...player.careerStats },
      careerHistory: [...player.careerHistory],
      achievements: [...player.achievements],
      honors: [...player.honors],
      teamOffers: [],
      contract: player.contract ? { ...player.contract } : null,
      assets: [...player.assets],
      careerStage: 'retired',
      isFreeAgent: false,
      freeAgentSeasons: 0,
      freeAgentRefreshUsed: false,
      careerEnding: 'screw',
    };
    set({
      player: updatedPlayer,
      screen: 'retirement',
      activeEvent: null,
      yearEvents: [],
      allEventsResolved: true,
      stageTransition: false,
      showDraft: false,
      showFreeAgency: false,
      showCollegeOffers: false,
      showCbaYouth: false,
      seasonJustCompleted: false,
      seasonResult: null,
      seasonHonorsPopup: null,
      awardRaces: null,
      notification: '篮球别打了，书也别读了，打螺丝去吧。',
    });
    clearSave();
  },

  // ===== 清除选秀结果 =====
  clearDraftResult: () => set({ draftResult: null }),

  // ===== 更新训练侧重 =====
  updateTrainingFocus: (focus) => {
    // DECOUPLING 批1：总和=100 校验收敛到 utils/training.isTrainingFocusValid
    if (!isTrainingFocusValid(focus)) return;
    const { player } = get();
    if (!player) return;
    set({
      player: { ...player, trainingFocus: { ...focus } },
      trainingFocus: { ...focus },
    });
  },

  // ===== 设置高中精力分配 =====
  setEnergyFocus: (focus) => {
    const { player } = get();
    if (!player) return;
    set({ player: { ...player, energyFocus: focus } });
  },

  dismissSeasonHonors: () => {
    set({ seasonHonorsPopup: null });
  },

  // ===== 购买资产 =====
  buyAsset: (assetId, customAmount) => {
    const { player } = get();
    if (!player) return;

    const assetDef = AVAILABLE_ASSETS.find(a => a.id === assetId);
    if (!assetDef) return;

    // 退役规划基金：玩家主动投入 customAmount（元），累加到 retirementFund
    if (assetDef.type === 'retirement') {
      const amount = customAmount && customAmount > 0 ? Math.floor(customAmount) : 0;
      if (amount <= 0) return;
      if (player.wealth < amount) {
        set({ notification: '资金不足，无法投入退役规划基金。' });
        return;
      }
      const updatedPlayer = investRetirementFund(player, amount);
      set({
        player: updatedPlayer,
        notification: `已向退役规划基金投入 ${formatWealth(amount)}，退役时将连本带利返还。`,
      });
      return;
    }

    // 已拥有，不可重复购买
    if (player.assets.some(a => a.id === assetId)) return;

    // 2026-12-04 可玩性改造（反馈 #4）：解锁门槛校验（赛季/名气/生涯薪资）
    const lock = getAssetLockState(player, assetDef);
    if (!lock.unlocked) {
      set({ notification: `「${assetDef.name}」尚未解锁：需要 ${lock.reason}。` });
      return;
    }

    // 资金不足
    if (player.wealth < assetDef.upfrontCost) {
      set({ notification: `资金不足，无法购买「${assetDef.name}」。` });
      return;
    }

    const updatedPlayer = purchaseAsset(player, assetDef);

    const divNote = assetDef.dividend ? `，每年分红 ${formatWealth(assetDef.dividend)}` : '';
    set({
      player: updatedPlayer,
      notification: `成功购入「${assetDef.name}」！首付 ${formatWealth(assetDef.upfrontCost)}，每年维护费 ${formatWealth(assetDef.annualCost)}。${divNote}`,
    });
  },

  sellAsset: (assetId) => {
    const { player } = get();
    if (!player) return;

    const owned = player.assets.find(a => a.id === assetId);
    if (!owned || !owned.sellable) return;

    const assetDef = AVAILABLE_ASSETS.find(a => a.id === assetId);
    if (!assetDef) return;

    // 返还 70% 首付
    const refund = calculateAssetRefund(assetDef);

    const updatedPlayer: Player = clonePlayer(player);

    updatedPlayer.wealth += refund;
    updatedPlayer.assets = updatedPlayer.assets.filter(a => a.id !== assetId);

    set({
      player: updatedPlayer,
      notification: `已出售「${assetDef.name}」，回收资金 ${formatWealth(refund)}。`,
    });
  },
}));

// ========== 持久化（启动恢复 + 变更自动保存） ==========
// 启动时先尝试恢复存档；恢复后再订阅，避免把"初始空状态"覆盖掉刚读出的存档。
const savedSlice = readSave();
if (savedSlice) {
  useGameStore.setState(savedSlice);
}

// 订阅状态变更：抽取可序列化切片写入 localStorage。
// 用序列化结果做相等判断，避免无意义的重复写入（如纯 UI 瞬时值抖动）。
let lastSerialized = '';
useGameStore.subscribe((state) => {
  // 没有 player 就没有可保存的生涯（处于主菜单未开档）
  if (!state.player) {
    lastSerialized = '';
    return;
  }
  // DECOUPLING 批1：存档切片统一走 persistence.pickSaveSlice（与 writeSave 内部同一份白名单，
  // 消除此处手写 slice 与 persistence 逐行重复、易漂移的问题）
  const slice = pickSaveSlice(state);
  const serialized = JSON.stringify(slice);
  if (serialized !== lastSerialized) {
    lastSerialized = serialized;
    writeSave(state);
  }
});

export { clearSave };