import React, { useEffect } from 'react';
import { useGameStore } from './store/gameStore';
import { MainMenu } from './components/screens/MainMenu';
import { CharacterCreation } from './components/screens/CharacterCreation';
import { CareerHub } from './components/screens/CareerHub';
import { Retirement } from './components/screens/Retirement';
import { Archive } from './components/screens/Archive';
import { SummaryCard } from './components/screens/SummaryCard';
import { Notification } from './components/ui/Notification';
import { ErrorBoundary } from './components/ui/ErrorBoundary';
import { SoundControl } from './components/ui/SoundControl';
import { SettingsModal } from './components/ui/SettingsModal';
import { setAudioState, registerFirstGesture } from './utils/audio';

const App: React.FC = () => {
  const screen = useGameStore(s => s.screen);
  const notification = useGameStore(s => s.notification);
  const showSettings = useGameStore(s => s.showSettings);
  const openSettings = useGameStore(s => s.openSettings);
  const closeSettings = useGameStore(s => s.closeSettings);

  // 启动即把持久化的音量/静音同步给音频引擎，并注册首次手势启动 BGM
  useEffect(() => {
    const { bgmVolume, bgmMuted, sfxVolume, sfxMuted } = useGameStore.getState();
    setAudioState(
      { volume: bgmVolume, muted: bgmMuted },
      { volume: sfxVolume, muted: sfxMuted },
    );
    registerFirstGesture();
  }, []);

  const renderScreen = () => {
    switch (screen) {
      case 'mainMenu':
        return <MainMenu />;
      case 'characterCreation':
        return <CharacterCreation />;
      case 'careerHub':
        return <CareerHub />;
      case 'retirement':
        return <Retirement />;
      case 'archive':
        return <Archive />;
      case 'summaryCard':
        return <SummaryCard />;
      default:
        return <MainMenu />;
    }
  };

  return (
    <ErrorBoundary>
      {renderScreen()}
      {notification && <Notification />}
      <SoundControl />
      {/* 全局设置按钮（所有页面右上角可见） */}
      <button
        className="app-settings-btn"
        onClick={() => (showSettings ? closeSettings() : openSettings())}
        aria-label="打开设置"
        title="设置"
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="3" />
          <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z" />
        </svg>
      </button>
      {showSettings && <SettingsModal onClose={closeSettings} />}
    </ErrorBoundary>
  );
};

export default App;