// ============================================================
// 随机数工具（统一随机源）
//
// 2026-12-04 重构：
// - 引入 mulberry32 可播种 PRNG，全项目随机数统一走 random()
// - 支持 setRandomSeed()/getRandomSeed()，使「随机种子」真正可复现
// - 未显式设置种子时，用时间初始化一次，保持单机可玩性
//
// 注意：不要在业务代码里直接调用 Math.random()，否则种子复现会失效。
// ============================================================

/** mulberry32 内部状态（uint32） */
let state = (Date.now() ^ (Math.random() * 0xffffffff)) >>> 0;
/** 当前种子字符串（用于分享/复现） */
let currentSeed = String(state);

/** 字符串 -> uint32 的 FNV-1a 哈希 */
export function hashSeed(seed: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/**
 * 设置随机种子。传空值则用时间+随机数重新播种。
 * @returns 实际生效的种子字符串
 */
export function setRandomSeed(seed?: string | number | null): string {
  const raw = seed === undefined || seed === null || String(seed).trim() === ''
    ? `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`
    : String(seed).trim();
  currentSeed = raw;
  state = hashSeed(raw) || 1;
  return raw;
}

/**
 * 创建一个**独立**的 mulberry32 生成器（不干扰全局随机源）。
 * 用途：建模页在「已有种子」时预先算出潜力预览，必须与全局随机流解耦，
 * 否则预览会消耗种子序列，导致同种子两次开局不一致。
 */
export function createRandom(seed: string | number): () => number {
  let s = hashSeed(String(seed)) || 1;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 取得当前种子字符串 */
export function getRandomSeed(): string {
  return currentSeed;
}

/** 生成 [0,1) 的伪随机数（全项目唯一随机源） */
export function random(): number {
  state = (state + 0x6d2b79f5) >>> 0;
  let t = state;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

/** 生成 [min, max] 的整数（含两端） */
export function randomInt(min: number, max: number): number {
  if (max < min) return min;
  return min + Math.floor(random() * (max - min + 1));
}

/** 从数组中等概率取一个元素 */
export function pick<T>(items: T[]): T {
  return items[Math.floor(random() * items.length)];
}

/** Fisher-Yates 洗牌（返回新数组，不修改入参） */
export function shuffle<T>(items: T[]): T[] {
  const arr = items.slice();
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function randomNormal(mean: number, stdDev: number): number {
  let u = 0, v = 0;
  while (u === 0) u = random();
  while (v === 0) v = random();
  return mean + stdDev * Math.sqrt(-2.0 * Math.log(u)) * Math.cos(2.0 * Math.PI * v);
}

export function weightedRandom<T>(items: T[], weights: number[]): T {
  const totalWeight = weights.reduce((a, b) => a + b, 0);
  if (totalWeight <= 0) return items[Math.floor(random() * items.length)];
  let r = random() * totalWeight;
  for (let i = 0; i < items.length; i++) {
    r -= weights[i];
    if (r <= 0) return items[i];
  }
  return items[items.length - 1];
}

export function generateId(): string {
  return Date.now().toString(36) + random().toString(36).slice(2, 11);
}

export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}
