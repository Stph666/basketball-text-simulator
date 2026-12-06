import React from 'react';
import { useGameStore } from '../../store/gameStore';

/** 首页「本次更新」条目：只写玩家能立刻感知到的东西，不写内部重构。 */
const WHATS_NEW: Array<{ icon: string; title: string; desc: string }> = [
  {
    icon: '🎴',
    title: '抽卡建号（新模式）',
    desc: '6 轮抽 5 张球员卡，抽到什么属性就是什么',
  },
  {
    icon: '📊',
    title: '属性真的决定数据',
    desc: '同样是 80 OVR，射手和护框中锋打出来的数据完全不同',
  },
  {
    icon: '🏆',
    title: '奖项评选看得见',
    desc: 'MVP / DPOY / 一阵和一整个联盟排名，赛季末公布名次与分差',
  },
  {
    icon: '👥',
    title: '联盟 525 名球员',
    desc: '得分王、最佳新秀都有具体的人在争，不再是黑箱',
  },
];

export const MainMenu: React.FC = () => {
  const setScreen = useGameStore(s => s.setScreen);
  const setPendingBuildMode = useGameStore(s => s.setPendingBuildMode);
  const player = useGameStore(s => s.player);

  const startWith = (mode: 'custom' | 'classic') => {
    setPendingBuildMode(mode);
    setScreen('characterCreation');
  };

  return (
    <div className="main-menu menu-v2">
      {/* 标题区 */}
      <div className="menu-hero animate-in">
        <div className="menu-emoji">🏀</div>
        <h1 className="menu-title">篮一把<span className="accent"> · 生涯模拟器</span></h1>
        <p className="menu-subtitle">从街头到退役，把一辈子走一遍</p>
      </div>

      {/* 两种建号方式：首页直接可见、可直接进入 */}
      <div className="menu-modes animate-slide-up">
        <button className="menu-mode-card" onClick={() => startWith('custom')}>
          <div className="menu-mode-top">
            <span className="menu-mode-icon">🧬</span>
            <span className="menu-mode-badge">自建</span>
          </div>
          <div className="menu-mode-name">自建模式</div>
          <div className="menu-mode-desc">调身高、臂展、体重，天赋看得见、算得出</div>
        </button>

        <button className="menu-mode-card menu-mode-new" onClick={() => startWith('classic')}>
          <div className="menu-mode-top">
            <span className="menu-mode-icon">🎴</span>
            <span className="menu-mode-badge menu-mode-badge-new">NEW</span>
          </div>
          <div className="menu-mode-name">经典抽卡</div>
          <div className="menu-mode-desc">6 轮抽卡赌天赋，可能超巨胚子，也可能一手烂牌</div>
        </button>
      </div>

      {player && (
        <button
          className="btn btn-secondary btn-xl menu-continue"
          onClick={() => setScreen('careerHub')}
        >
          📋 继续生涯 — {player.name} · {player.ovr} OVR
        </button>
      )}

      <div className="menu-buttons">
        <button className="btn btn-menu-ghost" onClick={() => setScreen('archive')}>
          📂 生涯历史档案
        </button>
      </div>

      {/* 本次更新 */}
      <div className="menu-whatsnew animate-slide-up">
        <div className="menu-whatsnew-head">✨ 本次更新</div>
        <div className="menu-whatsnew-list">
          {WHATS_NEW.map(it => (
            <div className="menu-whatsnew-item" key={it.title}>
              <span className="menu-whatsnew-icon">{it.icon}</span>
              <div>
                <div className="menu-whatsnew-title">{it.title}</div>
                <div className="menu-whatsnew-desc">{it.desc}</div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
