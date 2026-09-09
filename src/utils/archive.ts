// ========== 生涯历史档案（localStorage 持久化服务） ==========
// 独立 key，与单局存档（gameStore 的 saveSlotKey）完全隔离。
// 玩家每次完整结束生涯（正常退役 / 打螺丝 / 野鸡大学）时由 Retirement.tsx
// 在 mount 时通过 appendArchive 追加一条。id 用 player.id + timestamp 哈希
// 保证幂等（同一退役 mount 多次不会重复入档）。

import type { CareerArchiveEntry } from '../types';

const ARCHIVE_KEY = 'basketball-sim-archive';

/** 读取全部归档；解析失败返回空数组 */
export function loadArchive(): CareerArchiveEntry[] {
  try {
    const raw = localStorage.getItem(ARCHIVE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed as CareerArchiveEntry[];
  } catch {
    return [];
  }
}

/** 写回全部归档（仅内部使用；appendArchive 会自动调用） */
function saveArchive(entries: CareerArchiveEntry[]): void {
  try {
    localStorage.setItem(ARCHIVE_KEY, JSON.stringify(entries));
  } catch (err) {
    // localStorage 满（>5MB）或被禁 → 静默丢弃，不阻断游戏流程
    console.warn('[archive] 保存归档失败：', err);
  }
}

/**
 * 追加一条归档。幂等：若同 id 已存在则跳过。
 * @returns true=新追加；false=已存在/无效跳过
 */
export function appendArchive(entry: CareerArchiveEntry): boolean {
  const list = loadArchive();
  if (list.some(e => e.id === entry.id)) return false;
  // 入档时间晚的排前面（最新在顶）
  list.unshift(entry);
  saveArchive(list);
  return true;
}

/** 清空归档（供调试/手动重置） */
export function clearArchive(): void {
  saveArchive([]);
}

/**
 * 由 player 关键字段生成稳定 entry id。
 * 用 djb2 哈希避免长字符串。同 player 同 ending 在
 * careerHistory.length + age 不变时 id 一致 → 幂等去重。
 */
export function makeArchiveId(playerId: string, ending: string, historyLen: number, age: number): string {
  const str = `${playerId}-${ending}-${historyLen}-${age}`;
  let hash = 5381;
  for (let i = 0; i < str.length; i++) {
    hash = ((hash << 5) + hash) + str.charCodeAt(i);
    hash |= 0;
  }
  return `arc_${(hash >>> 0).toString(36)}`;
}

/**
 * 按 id 查一条归档（SummaryCard 渲染时用）。
 */
export function findArchiveById(id: string): CareerArchiveEntry | null {
  return loadArchive().find(e => e.id === id) ?? null;
}