// 全局音频引擎：BGM（用户提供的 /audio/bgm.mp3）+ 合成按钮音效（悬停/点击）
// 设计原则：
// - BGM 走 HTMLAudioElement，音量直接映射到 element.volume，静音时置 0
// - 按钮音效用 Web Audio API 实时合成，不依赖任何外部素材，立即可用
// - 浏览器自动播放策略：首次用户手势（pointerdown/keydown）后才真正启动 BGM
// - 音量/静音状态由 store 同步进来，本模块只负责播放

let ctx: AudioContext | null = null;
let bgmAudio: HTMLAudioElement | null = null;
let started = false;

const BGM_SRC = '/audio/bgm.mp3';

// 当前音频状态（由 store 同步，分两通道）
let bgmVolume = 0.6;
let bgmMuted = false;
let sfxVolume = 0.6;
let sfxMuted = false;

function getCtx(): AudioContext {
  if (!ctx) {
    const AC: typeof AudioContext =
      window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    ctx = new AC();
  }
  return ctx;
}

// 合成一个短促音
function blip(freq: number, duration: number, type: OscillatorType, level: number): void {
  try {
    const c = getCtx();
    if (c.state === 'suspended') void c.resume();
    const now = c.currentTime;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0001, level), now + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  } catch {
    /* 音频不可用时静默失败，不影响游戏 */
  }
}

export function playHover(): void {
  if (sfxMuted || sfxVolume <= 0) return;
  blip(760, 0.045, 'sine', 0.05 * sfxVolume);
}

export function playClick(): void {
  if (sfxMuted || sfxVolume <= 0) return;
  blip(480, 0.07, 'triangle', 0.12 * sfxVolume);
  setTimeout(() => blip(300, 0.05, 'sine', 0.05 * sfxVolume), 12);
}

// 同步 store 的音量/静音（双通道：背景音乐 / 按钮音效）
export function setAudioState(
  bgm: { volume: number; muted: boolean },
  sfx: { volume: number; muted: boolean },
): void {
  bgmVolume = bgm.volume;
  bgmMuted = bgm.muted;
  sfxVolume = sfx.volume;
  sfxMuted = sfx.muted;
  if (bgmAudio) {
    bgmAudio.muted = bgm.muted;
    bgmAudio.volume = bgm.muted ? 0 : bgm.volume;
  }
}

// 首次手势后调用：创建并循环播放 BGM
export function ensureStarted(): void {
  if (started) {
    // 已启动但可能被浏览器挂起，尝试恢复
    if (ctx && ctx.state === 'suspended') void ctx.resume();
    if (bgmAudio && bgmAudio.paused) void bgmAudio.play().catch(() => {});
    return;
  }
  started = true;
  try {
    const ac = getCtx();
    if (ac.state === 'suspended') void ac.resume();
    bgmAudio = new Audio(BGM_SRC);
    bgmAudio.loop = true;
    bgmAudio.preload = 'auto';
    bgmAudio.muted = bgmMuted;
    bgmAudio.volume = bgmMuted ? 0 : bgmVolume;
    void bgmAudio.play().catch(() => {
      // 自动播放被拦截：等待下一次任意手势再试
      const retry = () => {
        void bgmAudio?.play().catch(() => {});
        window.removeEventListener('pointerdown', retry);
        window.removeEventListener('keydown', retry);
      };
      window.addEventListener('pointerdown', retry, { once: true });
      window.addEventListener('keydown', retry, { once: true });
    });
  } catch {
    /* 音频不可用时静默 */
  }
}

// 注册首次手势监听，启动 BGM（只触发一次）
export function registerFirstGesture(): void {
  const handler = () => {
    ensureStarted();
    window.removeEventListener('pointerdown', handler);
    window.removeEventListener('keydown', handler);
  };
  window.addEventListener('pointerdown', handler, { once: true });
  window.addEventListener('keydown', handler, { once: true });
}
