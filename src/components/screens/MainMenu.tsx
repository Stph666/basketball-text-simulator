import React from 'react';
import { useGameStore } from '../../store/gameStore';

export const MainMenu: React.FC = () => {
  const setScreen = useGameStore(s => s.setScreen);
  const player = useGameStore(s => s.player);

  return (
    <div className="main-menu">
      {/* 标题区 */}
      <div className="menu-hero animate-in">
        <div className="menu-emoji">🏀</div>
        <h1 className="menu-title">篮一把<span className="accent"> · 生涯模拟器</span></h1>
      </div>

      {/* 按钮区(卡片移除后,按钮放大居中突出) */}
      <div className="menu-buttons animate-slide-up">
        <button className="btn btn-primary btn-xl" onClick={() => setScreen('characterCreation')}>
          🏀 开始生涯
        </button>

        {player && (
          <button className="btn btn-secondary btn-xl" onClick={() => setScreen('careerHub')}>
            📋 继续生涯 — {player.name} · {player.ovr} OVR
          </button>
        )}

        <button
          className="btn btn-xl"
          onClick={() => setScreen('archive')}
          style={{
            background: 'linear-gradient(135deg,#ffd700,#f5b400)',
            color: '#3a2a00',
            border: 'none',
            fontWeight: 700,
            boxShadow: '0 4px 16px rgba(255,215,0,0.3)',
          }}
        >
          📂 生涯历史档案
        </button>
      </div>
    </div>
  );
};
