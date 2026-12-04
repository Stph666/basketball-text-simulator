// 持久化层：把游戏会话保存到 localStorage，启动时恢复。
// 放在 store 目录（状态边界允许副作用），不放在 utils（那边要求纯函数无副作用）。
//
// 设计要点：
// 1. 版本化：SAVE_VERSION 变化时旧档自动作废，避免事件/类型演进后读档崩溃。
// 2. 白名单存档：只序列化"纯数据"字段。GameEvent 等对象含函数（dynamicProb/condition/
//    effects 可能是函数），整体 JSON 会丢函数，因此 activeEvent/yearEvents 仅存 id 列表，
//    读档时从 EVENT_LIBRARY 按 id 重建（拿回带函数的"活对象"）。
// 3. 容错：localStorage 不可用 / JSON 损坏 / 版本不匹配 → 当作无存档，不抛错。

import type { GameState } from './gameStore';
import { EVENT_LIBRARY } from '../config/events';
import type { AwardRace } from '../utils/awards';

export const SAVE_KEY = 'basketball-career-sim:save';
export const SAVE_VERSION = 1;

const EVENTS_BY_ID = new Map(EVENT_LIBRARY.map((e) => [e.id, e]));

// 允许恢复的屏幕（characterCreation 是"新建"瞬态，不持久化）
const RESUMABLE_SCREENS: ReadonlyArray<GameState['screen']> = ['mainMenu', 'careerHub', 'retirement'];

// 需要从存档恢复的"纯数据"字段白名单
interface SaveSlice {
  player: GameState['player'];
  eventTriggerCounts: GameState['eventTriggerCounts'];
  /** 本段生涯随机种子（2026-12-04）：持久化后重启仍能显示/复制种子 */
  runSeed: string;
  trainingFocus: GameState['trainingFocus'];
  screen: GameState['screen'];
  showDraft: boolean;
  showFreeAgency: boolean;
  showCollegeOffers: boolean;
  showCbaYouth: boolean;
  seasonJustCompleted: boolean;
  seasonResult: GameState['seasonResult'];
  draftResult: GameState['draftResult'];
  newsBriefing: GameState['newsBriefing'];
  seasonHonorsPopup: GameState['seasonHonorsPopup'];
  /** 2026-12-05 奖项评选明细（可选，老存档没有这个字段时按 null 处理） */
  awardRaces?: AwardRace[] | null;
  stageTransition: boolean;
  notification: GameState['notification'];
  // 事件以 id 形式保存，读档时重建
  yearEventIds: string[];
  activeEventId: string | null;
  eventIndex: number;
  allEventsResolved: boolean;
}

interface SaveEnvelope {
  version: number;
  savedAt: number;
  slice: SaveSlice;
}

function safeStorage(): Storage | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    return localStorage;
  } catch {
    return null;
  }
}

/** 从当前 store 状态抽取可序列化切片（事件转为 id 列表）。 */
export function pickSaveSlice(state: GameState): SaveSlice {
  const yearEventIds = (state.yearEvents ?? []).map((e) => e.id);
  const activeEventId = state.activeEvent?.id ?? null;
  return {
    player: state.player,
    eventTriggerCounts: state.eventTriggerCounts,
    runSeed: state.runSeed ?? '',
    trainingFocus: state.trainingFocus,
    screen: RESUMABLE_SCREENS.includes(state.screen) ? state.screen : 'mainMenu',
    showDraft: state.showDraft,
    showFreeAgency: state.showFreeAgency,
    showCollegeOffers: state.showCollegeOffers,
    showCbaYouth: state.showCbaYouth,
    seasonJustCompleted: state.seasonJustCompleted,
    seasonResult: state.seasonResult,
    draftResult: state.draftResult,
    newsBriefing: state.newsBriefing,
    seasonHonorsPopup: state.seasonHonorsPopup,
    awardRaces: state.awardRaces ?? null,
    stageTransition: state.stageTransition,
    notification: state.notification,
    yearEventIds,
    activeEventId,
    eventIndex: state.eventIndex,
    allEventsResolved: state.allEventsResolved,
  };
}

/** 把存档切片还原成 store 可 setState 的字段（事件 id → 活对象）。 */
export function applySaveSlice(slice: SaveSlice): Partial<GameState> {
  const yearEvents = slice.yearEventIds
    .map((id) => EVENTS_BY_ID.get(id))
    .filter((e): e is NonNullable<typeof e> => Boolean(e));
  const activeEvent = slice.activeEventId ? EVENTS_BY_ID.get(slice.activeEventId) ?? null : null;

  return {
    player: slice.player,
    eventTriggerCounts: slice.eventTriggerCounts,
    runSeed: slice.runSeed ?? '',
    trainingFocus: slice.trainingFocus,
    screen: RESUMABLE_SCREENS.includes(slice.screen) ? slice.screen : 'mainMenu',
    showDraft: slice.showDraft,
    showFreeAgency: slice.showFreeAgency,
    showCollegeOffers: slice.showCollegeOffers,
    showCbaYouth: slice.showCbaYouth,
    seasonJustCompleted: slice.seasonJustCompleted,
    seasonResult: slice.seasonResult,
    draftResult: slice.draftResult,
    newsBriefing: slice.newsBriefing,
    seasonHonorsPopup: slice.seasonHonorsPopup,
    awardRaces: slice.awardRaces ?? null,
    stageTransition: slice.stageTransition,
    notification: slice.notification,
    yearEvents,
    activeEvent,
    eventIndex: slice.eventIndex,
    allEventsResolved: slice.allEventsResolved,
  };
}

/** 写档。任何异常静默失败，不影响游戏运行。 */
export function writeSave(state: GameState): void {
  const storage = safeStorage();
  if (!storage) return;
  try {
    const envelope: SaveEnvelope = {
      version: SAVE_VERSION,
      savedAt: Date.now(),
      slice: pickSaveSlice(state),
    };
    storage.setItem(SAVE_KEY, JSON.stringify(envelope));
  } catch {
    // 配额超限 / 隐私模式 / 序列化失败：忽略
  }
}

/** 读档。无存档 / 损坏 / 版本不匹配 → 返回 null。 */
export function readSave(): Partial<GameState> | null {
  const storage = safeStorage();
  if (!storage) return null;
  try {
    const raw = storage.getItem(SAVE_KEY);
    if (!raw) return null;
    const envelope = JSON.parse(raw) as SaveEnvelope;
    if (!envelope || envelope.version !== SAVE_VERSION || !envelope.slice) return null;
    // 没有 player 的存档无意义（新建流程未开始）
    if (!envelope.slice.player) return null;
    return applySaveSlice(envelope.slice);
  } catch {
    return null;
  }
}

/** 清档（退役 / 开新档时调用）。 */
export function clearSave(): void {
  const storage = safeStorage();
  if (!storage) return;
  try {
    storage.removeItem(SAVE_KEY);
  } catch {
    // 忽略
  }
}

/** 是否存在可恢复的存档（供 UI 判断，例如主菜单显示"继续生涯"）。 */
export function hasSave(): boolean {
  return readSave() !== null;
}
