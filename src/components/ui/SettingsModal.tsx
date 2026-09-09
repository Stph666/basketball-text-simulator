import React, { useState } from 'react';
import { useGameStore } from '../../store/gameStore';
import { hasSave, clearSave } from '../../store/persistence';
import { CHANGELOG } from '../../config/changelog';

type SettingsTab = 'howto' | 'changelog' | 'sound' | 'misc';

interface SettingsModalProps {
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({ onClose }) => {
  const [tab, setTab] = useState<SettingsTab>('howto');
  const setNotification = useGameStore(s => s.setNotification);
  const bgmVolume = useGameStore(s => s.bgmVolume);
  const bgmMuted = useGameStore(s => s.bgmMuted);
  const sfxVolume = useGameStore(s => s.sfxVolume);
  const sfxMuted = useGameStore(s => s.sfxMuted);
  const setBgmVolume = useGameStore(s => s.setBgmVolume);
  const setBgmMuted = useGameStore(s => s.setBgmMuted);
  const setSfxVolume = useGameStore(s => s.setSfxVolume);
  const setSfxMuted = useGameStore(s => s.setSfxMuted);

  const handleClearSave = () => {
    if (!hasSave()) {
      setNotification('没有本地存档可清理');
      setTimeout(() => setNotification(null), 1800);
      return;
    }
    const confirmed = window.confirm('确定清除本地存档？此操作不可恢复。');
    if (!confirmed) return;
    clearSave();
    setNotification('本地存档已清除');
    setTimeout(() => setNotification(null), 1800);
  };

  return (
    <div className="settings-overlay" onClick={onClose}>
      <div className="settings-modal" onClick={e => e.stopPropagation()}>
        {/* 左 tab */}
        <aside className="settings-tabs">
          <div className="settings-tabs-header">设置</div>
          <button
            className={`settings-tab ${tab === 'howto' ? 'active' : ''}`}
            onClick={() => setTab('howto')}
          >
            <span className="st-icon">📘</span>
            <span className="st-label">玩法简介</span>
          </button>
          <button
            className={`settings-tab ${tab === 'changelog' ? 'active' : ''}`}
            onClick={() => setTab('changelog')}
          >
            <span className="st-icon">📝</span>
            <span className="st-label">更新日志</span>
          </button>
          <button
            className={`settings-tab ${tab === 'sound' ? 'active' : ''}`}
            onClick={() => setTab('sound')}
          >
            <span className="st-icon">🔊</span>
            <span className="st-label">声音</span>
          </button>
          <button
            className={`settings-tab ${tab === 'misc' ? 'active' : ''}`}
            onClick={() => setTab('misc')}
          >
            <span className="st-icon">⚙️</span>
            <span className="st-label">其他</span>
          </button>
        </aside>

        {/* 右 内容 */}
        <section className="settings-content">
          <button className="settings-close" onClick={onClose} aria-label="关闭">×</button>

          {tab === 'howto' && (
            <div className="settings-pane">
              <h2 className="sp-title">玩法简介</h2>
              <p className="sp-sub">从一座训练馆到退役仪式，把一辈子走完。</p>

              <div className="sp-block">
                <div className="sp-block-title">你扮演什么</div>
                <p>
                  篮一把是一款人生向的篮球生涯模拟器。开局选择出身、家庭、位置与路线（<b>校园线</b>或<b>青训线</b>），
                  从 15 岁一路推到退役。每次「下一年」都会根据你的能力、年龄、伤病、舆论与运气触发若干随机事件，
                  你的每个选择都会改写属性、关系、印象，甚至整个走向。
                </p>
              </div>

              <div className="sp-block">
                <div className="sp-block-title">六维属性 + OVR</div>
                <p>
                  核心六维：<b>投射 · 终结 · 运动 · 持球 · 防守 · 组织</b>，每次成长/衰退/受伤都会反映到这六条柱子上。
                  评分 <b>OVR</b> 综合了六维和位置权重，是选秀、合同、评价的统一标尺。
                  20 岁前 S 型快速成长，28 岁后开始缓慢衰退，伤病会进一步压低。
                </p>
              </div>

              <div className="sp-block">
                <div className="sp-block-title">事件系统</div>
                <p>
                  每年根据阶段、属性、舆论、触发次数过滤出 0~3 个事件：可能是<b>伤病</b>、<b>转学</b>、<b>诱惑</b>、
                  <b>关键比赛</b>、<b>经纪人</b>、<b>国家队召唤</b>... 同一个事件在不同时机被你撞上，会有完全不同的走向。
                  没有「唯一正确答案」，但每个选项都有代价。
                </p>
              </div>

              <div className="sp-block">
                <div className="sp-block-title">路线与结局</div>
                <p>
                  校园线走 NCAA / CBA 选秀，青训线走俱乐部梯队 / 一线队提拨。两条路交汇在职业起步阶段，
                  后续都会面对合同、转会、荣耀与退役。终局结算会综合 OVR、累计荣誉、影响力、清白、健康，
                  解锁名人堂、MVP 总冠军、流浪汉、伤病退役等多种结局。
                </p>
              </div>
            </div>
          )}

          {tab === 'changelog' && (
            <div className="settings-pane">
              <h2 className="sp-title">更新日志</h2>

              {CHANGELOG.map((v) => (
                <div className="cl-version" key={v.tag}>
                  <div className="cl-ver-head">
                    <span className={`cl-tag ${v.upcoming ? 'upcoming' : ''}`}>{v.tag}</span>
                    {v.date && <span className="cl-date">{v.date}</span>}
                  </div>
                  <ul className="cl-list">
                    {v.items.map((it, i) => (
                      <li key={i}>{it}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          )}

          {tab === 'sound' && (
            <div className="settings-pane">
              <h2 className="sp-title">声音</h2>
              <p className="sp-sub">背景音乐与按钮音效可分别调节音量与静音。</p>

              <div className="sound-panel-card">
                {/* 背景音乐 */}
                <div className="sound-sub">
                  <div className="sound-sub-head">
                    <div>
                      <div className="sound-sub-name">背景音乐 (BGM)</div>
                      <div className="sound-sub-desc">循环播放的游戏配乐</div>
                    </div>
                    <button
                      className={`sound-mute-switch ${bgmMuted ? 'off' : 'on'}`}
                      onClick={() => setBgmMuted(!bgmMuted)}
                      aria-label="背景音乐静音开关"
                    >
                      <span className="knob" />
                      <span className="label">{bgmMuted ? '关' : '开'}</span>
                    </button>
                  </div>
                  <div className="sound-slider-row">
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={Math.round(bgmVolume * 100)}
                      onChange={(e) => setBgmVolume(Number(e.target.value) / 100)}
                      className="sound-slider big"
                      aria-label="背景音乐音量"
                    />
                    <span className="sound-val">{Math.round(bgmVolume * 100)}</span>
                  </div>
                </div>

                <div className="sound-sub-divider" />

                {/* 鼠标悬停 / 点击 */}
                <div className="sound-sub">
                  <div className="sound-sub-head">
                    <div>
                      <div className="sound-sub-name">鼠标悬停 / 点击</div>
                      <div className="sound-sub-desc">按钮交互的提示音效</div>
                    </div>
                    <button
                      className={`sound-mute-switch ${sfxMuted ? 'off' : 'on'}`}
                      onClick={() => setSfxMuted(!sfxMuted)}
                      aria-label="音效静音开关"
                    >
                      <span className="knob" />
                      <span className="label">{sfxMuted ? '关' : '开'}</span>
                    </button>
                  </div>
                  <div className="sound-slider-row">
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={Math.round(sfxVolume * 100)}
                      onChange={(e) => setSfxVolume(Number(e.target.value) / 100)}
                      className="sound-slider big"
                      aria-label="音效音量"
                    />
                    <span className="sound-val">{Math.round(sfxVolume * 100)}</span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {tab === 'misc' && (
            <div className="settings-pane">
              <h2 className="sp-title">其他</h2>
              <p className="sp-sub">预留的开关和工具，会随版本逐步上线。</p>

              <div className="misc-row">
                <div className="misc-meta">
                  <div className="misc-name">本地存档</div>
                  <div className="misc-desc">清除浏览器中的生涯进度，开新档时不影响。</div>
                </div>
                <button className="btn btn-sm btn-danger" onClick={handleClearSave}>
                  清除存档
                </button>
              </div>

              <div className="misc-row disabled">
                <div className="misc-meta">
                  <div className="misc-name">深色模式 <span className="misc-tag">即将推出</span></div>
                  <div className="misc-desc">切到深色主菜单主题，与系统时间联动。</div>
                </div>
                <label className="misc-switch disabled">
                  <input type="checkbox" disabled />
                  <span className="misc-slider" />
                </label>
              </div>

              <div className="misc-row disabled">
                <div className="misc-meta">
                  <div className="misc-name">难度选择 <span className="misc-tag">即将推出</span></div>
                  <div className="misc-desc">影响事件概率、伤病频率、舆论滚动幅度。</div>
                </div>
                <button className="btn btn-sm btn-secondary" disabled>
                  敬请期待
                </button>
              </div>

              <div className="misc-row disabled">
                <div className="misc-meta">
                  <div className="misc-name">导出 / 导入存档 <span className="misc-tag">即将推出</span></div>
                  <div className="misc-desc">把生涯变成一段 base64 字符串，发给朋友继续。</div>
                </div>
                <button className="btn btn-sm btn-secondary" disabled>
                  敬请期待
                </button>
              </div>

              <div className="misc-footnote">
                篮一把 v1.0 · 在这里，记录只属于你的人生。
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
