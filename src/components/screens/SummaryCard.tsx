// ========== 生涯总结卡（海报风） ==========
// 独立的"成就海报"页：深色背景 + 金色高光 + 奖杯网格。
// 从 Retirement 结算页「查看总结卡」按钮或从 Archive 历史档案点链接进入。
// 渲染完全基于传入的 archiveEntry（snapshot 解码出 player），不读 store.player。
//
// 整体风格刻意与游戏内浅色苹果风相反——这是"分享海报"，可以截图/分享。

import React, { useMemo } from 'react';
import { useGameStore } from '../../store/gameStore';
import type { Player, CareerArchiveEntry, CareerStage } from '../../types';
import { getTeamLogo, matchHonorToTrophyKey, getTrophyIcon } from '../../config/icons';
import { Icon } from '../atoms/Icon';
import { pickEndingSummary } from '../../utils/endingSummaries';
import { loadArchive, findArchiveById } from '../../utils/archive';

const GOLD = '#ffd700';
const GOLD_DARK = '#f5b400';
const TEXT_PRIMARY = '#ffffff';
const TEXT_MUTED = 'rgba(255,255,255,0.6)';
const BORDER = 'rgba(255,215,0,0.35)';

/** "13 小时前" 风格相对时间 */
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

/** 把荣誉 title 去掉 "第N赛季 " / "NBA " / "CBA " / "NCAA " / "常规赛 " 等前缀/后缀，得到简短 label。 */
function shortLabel(title: string): string {
  return title
    .replace(/^第\d+赛季\s*/, '')    // "第9赛季 NBA最佳阵容二阵" → "NBA最佳阵容二阵"
    .replace('NCAA ', '')
    .replace('NBA ', '')
    .replace('CBA ', '')
    .replace(/常规赛\s*/, '')
    .replace('总决赛 ', '')
    .replace(' ', '')
    .trim();
}

/** 聚合荣誉：按 trophyKey 合并，统计 ×N。
 *  注意：label 使用 shortLabel 后的简短文版（不带第N赛季、不带 "NBA"/"常规赛" 前缀）。 */
function aggregateHonors(player: Player): { key: string; label: string; count: number; emoji: string }[] {
  const map = new Map<string, { count: number; label: string }>();
  for (const h of player.honors) {
    const k = matchHonorToTrophyKey(h.title);
    if (!k) continue;
    const cur = map.get(k) ?? { count: 0, label: shortLabel(h.title) };
    cur.count += 1;
    if (!cur.label) cur.label = shortLabel(h.title);
    map.set(k, cur);
  }
  const list: { key: string; label: string; count: number; emoji: string }[] = [];
  for (const [key, { count, label }] of map.entries()) {
    list.push({ key, label, count, emoji: getTrophyIcon(key as any).emoji });
  }
  // 排序：总数降序，再按 key 字典序
  list.sort((a, b) => b.count - a.count || a.key.localeCompare(b.key));
  return list;
}

/** 职业阶段（2026-08-27 修复：高中/大学不算俱乐部，"效力过"只统计职业球队） */
const PRO_STAGES: CareerStage[] = ['nba', 'nbaRookie', 'cba', 'euroleague', 'youth_2nd'];

/** 聚合效力过的球队（去重 + 带联赛，按出场总数排序） */
function aggregateTeams(player: Player): { name: string; league: string; games: number }[] {
  const map = new Map<string, { league: string; games: number }>();
  for (const r of player.careerHistory) {
    if (!PRO_STAGES.includes(r.stage)) continue; // 跳过高中/大学等非职业阶段
    const key = `${r.stage}::${r.teamName}`;
    const cur = map.get(key) ?? { league: r.stage, games: 0 };
    cur.games += r.games;
    map.set(key, cur);
  }
  const out: { name: string; league: string; games: number }[] = [];
  for (const [key, v] of map.entries()) {
    const name = key.split('::')[1];
    out.push({ name, league: v.league, games: v.games });
  }
  out.sort((a, b) => b.games - a.games);
  return out;
}

export const SummaryCard: React.FC = () => {
  const setScreen = useGameStore(s => s.setScreen);
  const archiveEntryId = useGameStore(s => s.archiveEntryId);
  const fallback = useGameStore(s => s.summaryCardFallback);
  // 兜底：若无 archiveEntryId（直接进入或刷新），从归档取最新一条。
  // DECOUPLING 批5：直读 localStorage 改为走 utils/archive 封装（消除 V4 绕过）。
  const entry: CareerArchiveEntry | null = useMemo(() => {
    if (archiveEntryId) {
      return findArchiveById(archiveEntryId);
    }
    return loadArchive()[0] ?? null;
  }, [archiveEntryId]);

  // 顶部"← 返回"目标屏：来自档案→返回档案；来自结算页→返回结算；兜底→主菜单。
  const backTarget: 'archive' | 'retirement' | 'mainMenu' =
    fallback === 'archive' ? 'archive'
    : fallback === 'retirement' ? 'retirement'
    : 'mainMenu';
  const backLabel = backTarget === 'archive' ? '← 返回档案'
                   : backTarget === 'retirement' ? '← 返回结算'
                   : '← 返回主菜单';

  if (!entry) {
    return (
      <div style={{
        minHeight: '100vh',
        background: '#0a0a0c',
        color: TEXT_PRIMARY,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontFamily: "'Noto Sans SC', sans-serif",
        flexDirection: 'column',
        gap: 16,
      }}>
        <div style={{ fontSize: 32 }}>📭</div>
        <div style={{ fontSize: 14, color: TEXT_MUTED }}>找不到归档条目</div>
        <button onClick={() => setScreen('mainMenu')} style={{
          marginTop: 12, padding: '10px 24px', borderRadius: 10,
          background: GOLD, color: '#3a2a00', border: 'none', fontWeight: 700, cursor: 'pointer',
        }}>返回主菜单</button>
      </div>
    );
  }

  // 解码 snapshot 为 player
  let player: Player;
  try {
    player = JSON.parse(entry.snapshot) as Player;
  } catch {
    return (
      <div style={{ minHeight: '100vh', background: '#0a0a0c', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <div>归档数据损坏</div>
      </div>
    );
  }

  const stats = player.careerStats;
  const teams = aggregateTeams(player);
  const honors = aggregateHonors(player);
  const pos = player.position;

  // 独立设计的短句总结（来自 utils/endingSummaries）
  const endingSummary = pickEndingSummary(entry);

  return (
    <div style={{
      minHeight: '100vh',
      background: 'linear-gradient(180deg, #0a0a0c 0%, #1a1410 50%, #0a0a0c 100%)',
      color: TEXT_PRIMARY,
      fontFamily: "'Noto Sans SC', sans-serif",
      padding: '24px 16px',
      position: 'relative',
      overflow: 'hidden',
    }}>
      {/* 顶部条：返回 + 相对时间 */}
      <div style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 18,
        fontSize: 12,
        color: TEXT_MUTED,
      }}>
        <button
          onClick={() => setScreen(backTarget)}
          style={{
            background: 'rgba(255,255,255,0.06)',
            border: `1px solid ${BORDER}`,
            color: TEXT_PRIMARY,
            padding: '6px 14px',
            borderRadius: 999,
            fontSize: 12,
            cursor: 'pointer',
          }}
        >{backLabel}</button>
        <span>{timeAgo(entry.timestamp)}</span>
      </div>

      {/* 海报主卡片 */}
      <div style={{
        maxWidth: 420,
        margin: '0 auto',
        background: 'linear-gradient(180deg, rgba(40,30,15,0.6) 0%, rgba(20,15,8,0.8) 100%)',
        border: `1.5px solid ${BORDER}`,
        borderRadius: 24,
        padding: '20px 18px 24px',
        boxShadow: `0 0 40px rgba(255,215,0,0.18), inset 0 0 0 1px rgba(255,255,255,0.04)`,
        position: 'relative',
      }}>
        {/* 顶部 OVR 徽章 + 位置胶囊 + meta */}
        <div style={{
          display: 'flex',
          alignItems: 'center',
          gap: 12,
          marginBottom: 12,
        }}>
          {/* OVR 大金色徽章 */}
          <div style={{
            width: 88, height: 88,
            background: `linear-gradient(135deg, #fff7cc 0%, ${GOLD} 60%, ${GOLD_DARK} 100%)`,
            border: '2px solid rgba(255,255,255,0.5)',
            borderRadius: 18,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            boxShadow: '0 0 16px rgba(255,215,0,0.5)',
            flexShrink: 0,
          }}>
            <div style={{ fontSize: 10, fontWeight: 700, color: '#5c4a00', letterSpacing: 1 }}>OVR</div>
            <div style={{ fontSize: 36, fontWeight: 900, color: '#1c1100', lineHeight: 1 }}>{entry.peakOvr}</div>
          </div>

          {/* 右侧：meta 信息 + stat 三项。球员一般打过很多球队，因此不展示具体队名（参考用户原话）。
                保留位置 + 选秀（如有）+ 累计三项 */}
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{
              display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 8,
            }}>
              <Chip color={pos === 'PG' ? '#34c759' : pos === 'SG' ? '#ff9500' : pos === 'SF' ? '#af52de' : pos === 'PF' ? '#5ac8fa' : '#ff3b30'}>
                {pos}
              </Chip>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 6 }}>
              <Stat n={stats.totalGames} label="出场" />
              <Stat n={stats.totalPoints} label="得分" />
              <Stat n={stats.totalAssists} label="助攻" />
            </div>
          </div>
        </div>

        {/* 身份行 */}
        <div style={{
          display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 8,
          paddingBottom: 14, borderBottom: '1px solid rgba(255,215,0,0.18)',
          marginBottom: 16,
        }}>
          <span style={{ fontSize: 18, fontWeight: 800, color: TEXT_PRIMARY }}>{player.name}</span>
          <span style={{ fontSize: 11, color: TEXT_MUTED }}>· {player.age} 岁</span>
          <span style={{ fontSize: 11, color: TEXT_MUTED }}>· {entry.seasons} 个赛季</span>
          <span style={{ fontSize: 11, color: TEXT_MUTED }}>· {entry.teamCount} 家俱乐部</span>
          {player.growthArchetype && (
            <span style={{ fontSize: 11, color: TEXT_MUTED }}>
              · {player.growthArchetype === 'early' ? '早熟型' : player.growthArchetype === 'late' ? '晚熟型' : '标准型'}
            </span>
          )}
          <span style={{
            marginLeft: 'auto',
            fontSize: 11, fontWeight: 700,
            padding: '3px 10px',
            borderRadius: 999,
            background: `linear-gradient(135deg, ${GOLD}, ${GOLD_DARK})`,
            color: '#3a2a00',
          }}>第 {entry.era} 世</span>
        </div>

        {/* 效力过 */}
        <SectionTitle text="效力过" />
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, justifyContent: 'center', marginBottom: 22 }}>
          {teams.length === 0 && <div style={{ fontSize: 12, color: TEXT_MUTED, padding: '8px 0' }}>无</div>}
          {teams.slice(0, 8).map((t, i) => {
            const logoInfo = getTeamLogo(t.name, t.league);
            return (
              <div key={i} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
                <div style={{
                  width: 56, height: 56, borderRadius: '50%',
                  background: logoInfo ? `linear-gradient(135deg, ${logoInfo.color[0]}33, ${logoInfo.color[1]}33)` : 'rgba(255,255,255,0.06)',
                  border: `1px solid ${logoInfo ? logoInfo.color[0] : BORDER}`,
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  overflow: 'hidden',
                }}>
                  {logoInfo ? (
                    <Icon src={logoInfo.file} bare size={42} fallback={t.name.slice(0, 1)} />
                  ) : (
                    <span style={{ fontSize: 18, fontWeight: 800, color: TEXT_PRIMARY }}>{t.name.slice(0, 1)}</span>
                  )}
                </div>
                <span style={{ fontSize: 10, color: TEXT_MUTED, maxWidth: 60, textAlign: 'center', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{t.name}</span>
              </div>
            );
          })}
        </div>

        {/* 荣誉：奖杯 emoji + 大字 ×N + 简短 label（去掉第N赛季前缀） */}
        <SectionTitle text="荣誉" />
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 12, marginBottom: 22 }}>
          {honors.length === 0 && <div style={{ gridColumn: '1 / -1', fontSize: 12, color: TEXT_MUTED, textAlign: 'center', padding: '12px 0' }}>无</div>}
          {honors.slice(0, 9).map((h, i) => (
            <div key={i} style={{
              display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4,
              padding: 8,
              borderRadius: 12,
              background: 'rgba(255,255,255,0.03)',
              border: `1px solid ${BORDER}`,
            }}>
              <div style={{ fontSize: 28, lineHeight: 1 }}>{h.emoji}</div>
              <span style={{
                fontSize: 13, fontWeight: 800,
                padding: '1px 6px',
                borderRadius: 999,
                background: 'rgba(255,255,255,0.1)',
                color: TEXT_PRIMARY,
                letterSpacing: 0.5,
              }}>× {h.count}</span>
              <span style={{ fontSize: 10, color: TEXT_MUTED, textAlign: 'center', marginTop: 2 }}>{h.label || '—'}</span>
            </div>
          ))}
        </div>

        {/* 结局模块：单独设计的短句总结（独立于 Retirement 的长段 comment） */}
        <div style={{
          textAlign: 'center',
          padding: '22px 16px',
          borderRadius: 16,
          background: 'radial-gradient(ellipse at center, rgba(255,215,0,0.12) 0%, transparent 70%)',
          border: `1px solid ${BORDER}`,
          marginBottom: 8,
        }}>
          <div style={{ fontSize: 12, color: GOLD, fontWeight: 700, letterSpacing: 2, marginBottom: 10 }}>
            第 {entry.era} 世 · 结局
          </div>
          {/* 独立设计的总结短句（utils/endingSummaries 池；保持 1-2 句简短） */}
          <div style={{
            fontSize: 15,
            fontWeight: 600,
            color: TEXT_PRIMARY,
            lineHeight: 1.75,
            whiteSpace: 'pre-wrap',
            textAlign: 'left',
            padding: '0 4px',
            marginBottom: 12,
          }}>
            {endingSummary}
          </div>
          {/* 次要信息行：评价 + 终结局分类（小字） */}
          <div style={{
            fontSize: 11,
            color: TEXT_MUTED,
            borderTop: '1px dashed rgba(255,215,0,0.2)',
            paddingTop: 10,
            letterSpacing: 1,
          }}>
            评价 <span style={{ color: GOLD, fontWeight: 700 }}>{entry.evaluation}</span> · {endingCategory(entry.ending)}
          </div>
        </div>
      </div>
    </div>
  );
};

// ========== 子组件 ==========

const Chip: React.FC<{ children: React.ReactNode; color?: string }> = ({ children, color = 'rgba(255,255,255,0.12)' }) => (
  <span style={{
    fontSize: 11, fontWeight: 700,
    padding: '5px 10px',
    borderRadius: 8,
    background: color,
    color: color === 'rgba(255,255,255,0.12)' ? TEXT_PRIMARY : '#fff',
    border: '1px solid rgba(255,255,255,0.08)',
    lineHeight: 1.2,
  }}>{children}</span>
);

const Stat: React.FC<{ n: number; label: string }> = ({ n, label }) => (
  <div style={{
    background: 'rgba(255,255,255,0.05)',
    borderRadius: 10,
    padding: '8px 4px',
    textAlign: 'center',
    border: '1px solid rgba(255,255,255,0.06)',
  }}>
    <div style={{ fontSize: 18, fontWeight: 800, color: TEXT_PRIMARY, lineHeight: 1.2 }}>{n.toLocaleString()}</div>
    <div style={{ fontSize: 10, color: TEXT_MUTED, marginTop: 2 }}>{label}</div>
  </div>
);

const SectionTitle: React.FC<{ text: string }> = ({ text }) => (
  <div style={{ textAlign: 'center', fontSize: 13, fontWeight: 700, color: GOLD, marginBottom: 12, letterSpacing: 1 }}>
    {text}
  </div>
);

/** 结局分类标签（用于结局模块底部分类 chip 显示）。 */
function endingCategory(e: CareerArchiveEntry['ending']): string {
  if (e === 'screw') return '打螺丝';
  if (e === 'obscurity') return '野鸡大学';
  return 'NBA 退役';
}
