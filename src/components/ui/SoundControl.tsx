import React, { useEffect, useRef } from 'react';
import { useGameStore } from '../../store/gameStore';
import { playClick, playHover, ensureStarted } from '../../utils/audio';

// 触发音效的可交互元素选择器（与按钮/卡片一致）
const INTERACTIVE =
  'button, .btn, .chip, .settings-tab, .option-card, .offer-card, .misc-switch, [data-sound]';

export const SoundControl: React.FC = () => {
  const bgmMuted = useGameStore(s => s.bgmMuted);
  const sfxMuted = useGameStore(s => s.sfxMuted);
  const toggleMuted = useGameStore(s => s.toggleMuted);
  const allMuted = bgmMuted && sfxMuted;
  const lastHover = useRef<{ el: Element | null; t: number }>({ el: null, t: 0 });

  // 全局音效委托：文档级监听，所有可交互元素都会发声
  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      const target = e.target as Element | null;
      if (!target || !target.closest) return;
      const el = target.closest(INTERACTIVE);
      if (!el) return;
      const now = Date.now();
      if (el === lastHover.current.el && now - lastHover.current.t < 80) return;
      lastHover.current = { el, t: now };
      playHover();
    };
    const onClick = (e: MouseEvent) => {
      const target = e.target as Element | null;
      if (!target || !target.closest) return;
      // 任意可交互元素被点击 → 兜底启动 BGM（首次手势后才会真正出声）
      if (target.closest(INTERACTIVE)) {
        ensureStarted();
        playClick();
      }
    };
    document.addEventListener('mouseover', onMove);
    document.addEventListener('click', onClick);
    return () => {
      document.removeEventListener('mouseover', onMove);
      document.removeEventListener('click', onClick);
    };
  }, []);

  return (
    <div className="sound-control">
      <button
        className="sound-toggle"
        title={allMuted ? '已静音 · 点击取消静音（BGM 与音效）' : '点击静音（BGM 与音效）'}
        aria-label={allMuted ? '取消静音' : '静音'}
        onClick={(e) => {
          e.stopPropagation();
          // 先切换（取消静音后再给反馈音）
          toggleMuted();
          if (allMuted) playClick();
        }}
      >
        {allMuted ? '🔇' : '🔊'}
      </button>
    </div>
  );
};
