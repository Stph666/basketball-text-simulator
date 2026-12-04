// ========== 生涯历史档案（列表页） ==========
// 浅色苹果风：顶部 3 段指标 + 列表项（OVR 圆徽 + 姓名 + 第N世 + 称号 + 元信息 + 种子 + 复制按钮）。
// 列表项点 "📇 总结卡" 跳到 SummaryCard 渲染对应归档。
//
// 数据源：localStorage['basketball-sim-archive']，append-only，由 Retirement 挂载时追加。

import React, { useEffect, useState } from 'react';
import { useGameStore } from '../../store/gameStore';
import { loadArchive } from '../../utils/archive';
import type { CareerArchiveEntry } from '../../types';

const RADIUS = 18;
const TEXT_PRIMARY = 'var(--text-primary)';
const TEXT_SECONDARY = 'var(--text-secondary)';
const TEXT_MUTED = 'var(--text-muted)';
const BORDER = 'var(--border-color)';
const ACCENT = 'var(--accent, #ff6b35)';

function timeAgo(ts: number): string {
  const diff = Date.now() - ts;
  const min = Math.floor(diff / 60000);
  if (min < 1) return '刚刚';
  if (min < 60) return `${min} 分钟前`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr} 小时前`;
  const day = Math.floor(hr / 24);
  if (day < 30) return `${day} 天前`;
  const mo = Math.floor(day / 30);
  return `${mo} 个月前`;
}

/** OVR 颜色（沿用 Retirement 中的分级） */
function ovrColor(ovr: number): { bg: string; text: string; border: string } {
  if (ovr >= 90) return { bg: 'linear-gradient(135deg,#fff7cc,#ffd700)', text: '#3a2a00', border: 'rgba(255,215,0,0.7)' };
  if (ovr >= 80) return { bg: 'linear-gradient(135deg,#e5e5ea,#a1a1a6)', text: '#1c1c1e', border: 'rgba(160,160,165,0.7)' };
  if (ovr >= 70) return { bg: 'linear-gradient(135deg,#fde2c8,#cd7f32)', text: '#5a2e00', border: 'rgba(205,127,50,0.7)' };
  return { bg: 'linear-gradient(135deg,#d1d1d6,#8e8e93)', text: '#fff', border: 'rgba(142,142,147,0.7)' };
}

/** 结局图标 */
function endingIcon(ending: CareerArchiveEntry['ending']): string {
  if (ending === 'screw') return '🔧';
  if (ending === 'obscurity') return '📺';
  return '🏀';
}

export const Archive: React.FC = () => {
  const setScreen = useGameStore(s => s.setScreen);
  const setArchiveEntryId = useGameStore(s => s.setArchiveEntryId);
  const setSummaryCardFallback = useGameStore(s => s.setSummaryCardFallback);
  const [entries, setEntries] = useState<CareerArchiveEntry[]>([]);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    setEntries(loadArchive());
  }, []);

  // 顶部指标：总段数 / 见过结局数（暂用 entries.ending 去重）/ 最高 OVR
  const total = entries.length;
  const endingsSeen = new Set(entries.map(e => e.ending)).size;
  const peakOvr = entries.reduce((max, e) => Math.max(max, e.peakOvr), 0);

  const copySeed = async (e: CareerArchiveEntry) => {
    try {
      await navigator.clipboard.writeText(e.seed);
      setCopiedId(e.id);
      setTimeout(() => setCopiedId(prev => prev === e.id ? null : prev), 1500);
    } catch {
      // fallback：弹一个 prompt 让用户手动复制
      window.prompt('复制种子：', e.seed);
    }
  };

  // 种子闭环：把该段种子带进建号页（走 store 的 pendingSeed → CharacterCreation 预填）
  const replaySeed = (e: CareerArchiveEntry) => {
    if (!e.seed) return;
    useGameStore.getState().setPendingSeed(e.seed);
    useGameStore.getState().restartCareer();
  };

  const openSummary = (e: CareerArchiveEntry) => {
    setArchiveEntryId(e.id);
    setSummaryCardFallback('archive');
    setScreen('summaryCard');
  };

  return (
    <div className="main-menu" style={{ minHeight: '100vh', padding: '20px 16px 40px' }}>
      <div style={{ maxWidth: 720, margin: '0 auto' }}>
        {/* 顶部条：返回 + 标题 + 总段数 */}
        <div style={{
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          marginBottom: 16,
        }}>
          <button
            onClick={() => setScreen('mainMenu')}
            style={{
              background: 'var(--bg-card)', border: `1px solid ${BORDER}`,
              color: TEXT_PRIMARY,
              padding: '6px 14px', borderRadius: 999, fontSize: 12, cursor: 'pointer',
            }}
          >← 返回主菜单</button>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
            <span style={{
              width: 4, height: 14, background: 'linear-gradient(180deg,#ffd700,#f5b400)',
              borderRadius: 2, display: 'inline-block',
            }} />
            <h2 style={{ margin: 0, fontSize: 18, fontWeight: 700, color: TEXT_PRIMARY }}>
              生涯历史档案
            </h2>
            <span style={{ fontSize: 13, color: TEXT_MUTED }}>{total} 段</span>
          </div>
        </div>

        {/* 顶部 3 段指标条 */}
        <div style={{
          display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 1,
          background: BORDER, borderRadius: RADIUS, overflow: 'hidden',
          border: `1px solid ${BORDER}`,
          marginBottom: 16,
        }}>
          <MetricCell n={total} label="段生涯" />
          <MetricCell n={endingsSeen} label="见过的结局" />
          <MetricCell n={peakOvr || '—'} label="最高 OVR" />
        </div>

        {/* 空态 */}
        {entries.length === 0 && (
          <div style={{
            background: 'var(--bg-card)', border: `1px solid ${BORDER}`,
            borderRadius: RADIUS, padding: '40px 20px',
            textAlign: 'center', color: TEXT_MUTED, fontSize: 14,
          }}>
            <div style={{ fontSize: 32, marginBottom: 8 }}>📭</div>
            <div>还没有生涯记录</div>
            <div style={{ fontSize: 12, marginTop: 6 }}>完成一次完整的生涯模拟后会自动归档到这里</div>
          </div>
        )}

        {/* 列表 */}
          {entries.map((e) => {
            const oc = ovrColor(e.peakOvr);
          return (
            <div key={e.id} style={{
              background: 'var(--bg-card)',
              border: `1px solid ${BORDER}`,
              borderRadius: RADIUS,
              padding: '14px 16px',
              marginBottom: 10,
              transition: 'all 0.2s',
            }}>
              {/* 第一行：OVR + 姓名 + 第N世胶囊 + 时间 + 总结卡链接 */}
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                {/* OVR 圆角徽章 */}
                <div style={{
                  width: 60, height: 60, flexShrink: 0,
                  background: oc.bg,
                  border: `1.5px solid ${oc.border}`,
                  borderRadius: 14,
                  display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
                  boxShadow: e.peakOvr >= 90 ? '0 0 12px rgba(255,215,0,0.5)' : 'none',
                }}>
                  <div style={{ fontSize: 9, fontWeight: 700, color: oc.text, letterSpacing: 0.5 }}>OVR</div>
                  <div style={{ fontSize: 24, fontWeight: 900, color: oc.text, lineHeight: 1 }}>{e.peakOvr}</div>
                </div>

                {/* 身份区 */}
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <span style={{ fontSize: 17, fontWeight: 800, color: TEXT_PRIMARY }}>{e.name}</span>
                    <span style={{
                      fontSize: 11, fontWeight: 700,
                      padding: '2px 8px', borderRadius: 999,
                      background: 'linear-gradient(135deg,#ffd700,#f5b400)', color: '#3a2a00',
                    }}>第 {e.era} 世</span>
                  </div>
                  <div style={{ fontSize: 13, color: '#ff9500', fontWeight: 700, marginTop: 2 }}>
                    {endingIcon(e.ending)} {e.alias}
                  </div>
                  <div style={{ fontSize: 11, color: TEXT_MUTED, marginTop: 4 }}>
                    {e.age} 岁 · {e.seasons} 个赛季 · {e.teamCount} 家俱乐部
                  </div>
                </div>

                {/* 右侧：时间 + 总结卡链接 */}
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 6, flexShrink: 0 }}>
                  <span style={{ fontSize: 11, color: TEXT_MUTED }}>{timeAgo(e.timestamp)}</span>
                  <button
                    onClick={() => openSummary(e)}
                    style={{
                      background: 'none', border: 'none',
                      color: '#34c759', fontWeight: 700, fontSize: 13,
                      cursor: 'pointer', padding: 0,
                    }}
                  >📇 总结卡 ›</button>
                </div>
              </div>

              {/* 底部 hairline：种子 + 复制 */}
              <div style={{
                display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                marginTop: 10, paddingTop: 10,
                borderTop: `1px solid ${BORDER}`,
                fontSize: 11,
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: TEXT_MUTED }}>
                  <span>种子</span>
                  <code style={{
                    fontFamily: 'monospace',
                    background: 'rgba(0,0,0,0.04)',
                    padding: '2px 8px', borderRadius: 6,
                    color: TEXT_SECONDARY,
                  }}>{e.seed.slice(0, 16)}{e.seed.length > 16 ? '…' : ''}</code>
                </div>
                <button
                  onClick={() => copySeed(e)}
                  style={{
                    background: copiedId === e.id ? 'rgba(52,199,89,0.1)' : 'rgba(0,0,0,0.04)',
                    border: `1px solid ${copiedId === e.id ? '#34c759' : BORDER}`,
                    color: copiedId === e.id ? '#34c759' : TEXT_SECONDARY,
                    padding: '3px 12px', borderRadius: 999,
                    fontSize: 11, fontWeight: 600, cursor: 'pointer',
                    transition: 'all 0.15s',
                  }}
                >{copiedId === e.id ? '✓ 已复制' : '复制'}</button>
                <button
                  onClick={() => replaySeed(e)}
                  title="用这个种子重新开一段生涯"
                  style={{
                    marginLeft: 6,
                    background: 'rgba(255,107,53,0.1)',
                    border: '1px solid rgba(255,107,53,0.35)',
                    color: ACCENT,
                    padding: '3px 12px', borderRadius: 999,
                    fontSize: 11, fontWeight: 700, cursor: 'pointer',
                    transition: 'all 0.15s',
                  }}
                >↻ 重开</button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

const MetricCell: React.FC<{ n: number | string; label: string }> = ({ n, label }) => (
  <div style={{
    background: 'var(--bg-card)',
    padding: '16px 12px',
    textAlign: 'center',
  }}>
    <div style={{ fontSize: 24, fontWeight: 900, color: TEXT_PRIMARY, lineHeight: 1.2 }}>{n}</div>
    <div style={{ fontSize: 11, color: TEXT_MUTED, marginTop: 4 }}>{label}</div>
  </div>
);