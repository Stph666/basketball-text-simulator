import React, { useState, useEffect, useRef } from 'react';
import { useGameStore } from '../../store/gameStore';
import type { SeasonRecord, CareerStage, HonorEntry, CareerEnding, CareerArchiveEntry } from '../../types';
import { NBA_LEGENDS_LEADERBOARD } from '../../config/game-data';
import type { LegendRank } from '../../config/game-data';
import { getTeamLogo, getLeagueIcon } from '../../config/icons';
import { Icon } from '../../components/atoms/Icon';
import { calculateLegacyScore, getTierLabel, getFinalGrade, getGradeColor } from '../../utils/legacy';
import { appendArchive, makeArchiveId, loadArchive } from '../../utils/archive';
import { aggregateByStage, getUniqueTeamsWithStats, PRO_STAGES } from '../../utils/careerStats';

const BG_PRIMARY = 'var(--bg-primary)';
const ACCENT = '#ff6b35';
const ACCENT_BLUE = '#00d4ff';
const WARNING = '#fbbf24';
const TEXT_PRIMARY = 'var(--text-primary)';
const TEXT_SECONDARY = 'var(--text-secondary)';
const TEXT_MUTED = 'var(--text-muted)';
const GLASS_BG = 'var(--bg-card)';
const GLASS_BORDER = 'var(--border-color)';
const BORDER = 'var(--border-color)';
const RADIUS = 18;
const RADIUS_SM = 12;

const STAGE_NAMES: Record<CareerStage, string> = {
  highSchool: '高中',
  college: '大学',
  youth_2nd: 'CBA二队',
  cba: 'CBA',
  draft: '选秀',
  nbaRookie: 'NBA新秀',
  nba: 'NBA',
  euroleague: '欧洲联赛',
  freeAgent: '自由球员',
  retired: '退役',
};

// （STAGE_GROUP / StageAgg 已下沉 utils/careerStats，组件内不再维护）

// 成长型揭示文案（生涯进行中隐藏，退役时揭示）
const ARCHETYPE_LABEL: Record<string, string> = {
  early: '早熟型球员——巅峰来得早，光芒也退得快',
  standard: '标准型球员——成长曲线稳扎稳打',
  late: '晚熟型球员——巅峰来得晚，但也走得远',
};

/** 生涯 OVR 轨迹折线图（纯 SVG，无图表库；展示生涯能力曲线的早高峰/晚高峰/长平台形态） */
function OvrTrajectory({ history }: { history: SeasonRecord[] }) {
  if (history.length < 2) return null;
  const W = 560, H = 176, PAD_X = 34, PAD_Y = 16;
  const ovrs = history.map(h => h.ovr);
  const minOvr = Math.max(0, Math.floor(Math.min(...ovrs) / 5) * 5);
  const maxOvr = Math.min(99, Math.ceil(Math.max(...ovrs) / 5) * 5);
  const range = Math.max(5, maxOvr - minOvr);
  const ages = history.map(h => h.age);
  const minAge = Math.min(...ages), maxAge = Math.max(...ages);
  const ageRange = Math.max(1, maxAge - minAge);
  const x = (age: number) => PAD_X + ((age - minAge) / ageRange) * (W - PAD_X * 2);
  const y = (ovr: number) => H - PAD_Y - ((ovr - minOvr) / range) * (H - PAD_Y * 2);
  const pts = history.map(h => `${x(h.age).toFixed(1)},${y(h.ovr).toFixed(1)}`).join(' ');
  const peak = history.reduce((a, b) => (b.ovr > a.ovr ? b : a), history[0]);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', height: 'auto', display: 'block' }} role="img" aria-label="生涯 OVR 轨迹">
      <line x1={PAD_X} y1={y(minOvr)} x2={W - PAD_X} y2={y(minOvr)} stroke={BORDER} strokeWidth="1" />
      <line x1={PAD_X} y1={y(maxOvr)} x2={W - PAD_X} y2={y(maxOvr)} stroke={BORDER} strokeWidth="1" strokeDasharray="3 3" />
      <text x={PAD_X - 6} y={y(minOvr) + 3} textAnchor="end" style={{ fill: TEXT_MUTED, fontSize: 10 }}>{minOvr}</text>
      <text x={PAD_X - 6} y={y(maxOvr) + 3} textAnchor="end" style={{ fill: TEXT_MUTED, fontSize: 10 }}>{maxOvr}</text>
      <text x={PAD_X} y={H - 4} style={{ fill: TEXT_MUTED, fontSize: 10 }}>{minAge}岁</text>
      <text x={W - PAD_X} y={H - 4} textAnchor="end" style={{ fill: TEXT_MUTED, fontSize: 10 }}>{maxAge}岁</text>
      <polyline points={pts} fill="none" stroke={ACCENT_BLUE} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
      <circle cx={x(peak.age)} cy={y(peak.ovr)} r="4" fill={ACCENT} />
      <text x={x(peak.age)} y={y(peak.ovr) - 8} textAnchor="middle" style={{ fill: ACCENT, fontSize: 10 }}>峰值 {peak.ovr}</text>
    </svg>
  );
}

// （aggregateByStage 已下沉 utils/careerStats，组件内不再维护）

function getOvrColor(ovr: number): string {
  if (ovr >= 90) return '#fbbf24';
  if (ovr >= 80) return '#a78bfa';
  if (ovr >= 70) return '#00d4ff';
  if (ovr >= 60) return '#4ade80';
  return '#94a3b8';
}

function getPeakOvr(history: SeasonRecord[]): number {
  if (history.length === 0) return 0;
  return Math.max(...history.map(s => s.ovr));
}

/** 提取去重的效力球队列表（按首次出场顺序）+ 累计数据 + 是否夺冠 */
// （已下沉 utils/careerStats.getUniqueTeamsWithStats，组件内不再维护）

function getTeamInitial(name: string): string {
  const trimmed = name.replace(/（.*?）/g, '').trim();
  if (!trimmed) return '?';
  // 中文：取首字；英文：取首字母
  const first = trimmed.charAt(0);
  if (/[\u4e00-\u9fa5]/.test(first)) return first;
  return trimmed[0]?.toUpperCase() ?? '?';
}

/** 球队卡片配色（按联赛） */
function getTeamAccent(stage: CareerStage): { bg: string; text: string } {
  switch (stage) {
    case 'nba':
    case 'nbaRookie':
      return { bg: 'linear-gradient(135deg, #1d4ed8, #1e40af)', text: '#dbeafe' };
    case 'cba':
    case 'youth_2nd':
      return { bg: 'linear-gradient(135deg, #b91c1c, #7f1d1d)', text: '#fee2e2' };
    case 'euroleague':
      return { bg: 'linear-gradient(135deg, #6d28d9, #4338ca)', text: '#ede9fe' };
    case 'college':
      return { bg: 'linear-gradient(135deg, #047857, #065f46)', text: '#d1fae5' };
    case 'highSchool':
      return { bg: 'linear-gradient(135deg, #c2410c, #9a3412)', text: '#ffedd5' };
    default:
      return { bg: 'linear-gradient(135deg, #475569, #1f2937)', text: '#e2e8f0' };
  }
}

// ========== 通用子组件（用于核心数据区） ==========
const Card: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div style={{
    background: GLASS_BG,
    border: '1px solid var(--border-color)',
    borderRadius: RADIUS_SM,
    overflow: 'hidden',
  }}>
    {children}
  </div>
);

const SectionTitle: React.FC<{ icon: string; title: string; subtitle?: string }> = ({ icon, title, subtitle }) => (
  <div style={{
    display: 'flex',
    alignItems: 'baseline',
    gap: 8,
    margin: '14px 4px 8px',
  }}>
    <span style={{ fontSize: 14 }}>{icon}</span>
    <span style={{
      fontSize: 13,
      fontWeight: 700,
      color: WARNING,
      letterSpacing: 0.5,
    }}>{title}</span>
    {subtitle && (
      <span style={{ fontSize: 11, color: TEXT_MUTED }}>· {subtitle}</span>
    )}
  </div>
);

const StatCell: React.FC<{
  value: string;
  label: string;
  color?: string;
  small?: boolean;
}> = ({ value, label, color = ACCENT, small = false }) => (
  <div style={{ textAlign: 'center' }}>
    <div style={{
      fontSize: small ? 16 : 22,
      fontWeight: 900,
      color,
      lineHeight: 1.2,
    }}>{value}</div>
    <div style={{
      fontSize: small ? 10 : 11,
      color: TEXT_MUTED,
      marginTop: small ? 2 : 4,
    }}>{label}</div>
  </div>
);

// ========== 球队卡片（方案 B · 浅色版：浅玻璃 + 巨型半透明 logo 水印） ==========
const TeamCard: React.FC<{
  teamName: string;
  stage: CareerStage;
  games: number;
  points: number;
  assists: number;
  rebounds: number;
  championships: number;
  seasons?: number;
  ageRange?: string;
  seasonNumbers: number[];
  position: string;          // PG/SG/SF/PF/C（外线 vs 内线）
  honors: HonorEntry[];     // 仅用于在该球队的赛季范围内聚合荣誉
}> = ({ teamName, stage, games, points, assists, rebounds, championships, seasons, ageRange, seasonNumbers, position, honors }) => {
  const logo = getTeamLogo(teamName, stage);
  const accent = getTeamAccent(stage);
  const league = getLeagueIcon(stage === 'nbaRookie' ? 'nba' : stage);
  // 主色对（球队双色 → 卡片浅渐变 + 主装饰色）
  const colorPair: [string, string] = logo?.color ?? (['#475569', '#475569']);
  const primary = colorPair[0];
  // 把主色调成很浅的版本用于卡片背景（左浅右浅，带淡渐变）
  const tintPrimary = withAlpha(primary, 0.10);
  const tintSecondary = withAlpha(primary, 0.04);
  const tintBorder = withAlpha(primary, 0.18);

  // 当年在此球队的赛季集合 → 聚合该球队的荣誉数量
  const teamSeasons = new Set(seasonNumbers);
  let mvp = 0, fmvp = 0, champ = 0;
  for (const h of honors) {
    if (!teamSeasons.has(h.season)) continue;
    if (h.title.includes('总决赛MVP')) fmvp++;
    else if (h.title.includes('常规赛MVP') || h.title.endsWith('MVP')) mvp++;
    else if (h.title.includes('总冠军')) champ++;
  }
  const awards = [
    fmvp > 0 ? { icon: '🏆', label: 'FMVP', n: fmvp, color: '#f59e0b' } : null,
    champ > 0 ? { icon: '🏆', label: '总冠军', n: champ, color: '#fbbf24' } : null,
    mvp > 0 ? { icon: '🥇', label: 'MVP', n: mvp, color: '#a855f7' } : null,
  ].filter(Boolean) as { icon: string; label: string; n: number; color: string }[];

  // 外线（PG/SG/SF）→ 助攻；内线（PF/C）→ 篮板
  const isGuard = position === 'PG' || position === 'SG' || position === 'SF';
  const thirdLabel = isGuard ? '助攻' : '篮板';
  const thirdValue = isGuard ? assists : rebounds;

  return (
    <div style={{
      position: 'relative',
      background: `linear-gradient(160deg, ${tintPrimary} 0%, ${tintSecondary} 100%)`,
      border: `1px solid ${tintBorder}`,
      borderRadius: 14,
      padding: '20px 16px 14px',
      textAlign: 'center',
      overflow: 'hidden',
      boxShadow: championships > 0
        ? '0 8px 24px -10px rgba(251, 191, 36, 0.45), 0 0 0 1px rgba(251,191,36,0.25)'
        : '0 6px 16px -10px rgba(15, 23, 42, 0.18)',
      display: 'flex',
      flexDirection: 'column',
      gap: 6,
    }}>
      {/* 联赛角标（右上角）—— 绝对定位脱离布局流 */}
      <div style={{
        position: 'absolute',
        top: 10,
        right: 12,
        fontSize: 11,
        display: 'flex',
        alignItems: 'center',
        gap: 4,
        color: withAlpha(primary, 0.85),
        fontWeight: 600,
        zIndex: 2,
      }}>
        <Icon src={league.file ? `/assets/icons/leagues/${league.file}.png` : undefined} emoji={league.emoji} size={14} round />
        <span>{league.label}</span>
      </div>

      {/* 队徽 —— 裸图直接展示（无圆、无白底），统一尺寸 */}
      <div style={{ marginTop: 4, marginBottom: 4, height: 78, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <Icon
          src={logo?.file}
          fallback={getTeamInitial(teamName)}
          size={78}
          bare
          fg={accent.text}
          style={{ filter: `drop-shadow(0 4px 12px ${withAlpha(primary, 0.35)})` }}
          alt={teamName}
          title={teamName}
        />
      </div>

      {/* 队名 */}
      <div style={{
        fontSize: 15,
        fontWeight: 700,
        color: 'var(--text-primary)',
        lineHeight: 1.2,
        marginTop: 2,
      }}>{teamName}</div>
      {/* 年龄段 / 赛季数 */}
      <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
        {ageRange ? `${ageRange} · ` : ''}{seasons ? `${seasons} 个赛季` : ''}
      </div>

      {/* 数据行（按位置分组：外线 vs 内线） */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(3, 1fr)',
        gap: 6,
        margin: '10px 0 8px',
        width: '100%',
      }}>
        <StatCell value={games.toLocaleString()} label="出场" color="var(--text-primary)" small />
        <StatCell value={points.toLocaleString()} label="总得分" color={primary} small />
        <StatCell value={thirdValue.toLocaleString()} label={thirdLabel} color="var(--text-primary)" small />
      </div>

      {/* 奖杯胶囊行：FMVP / 总冠军 / MVP */}
      {awards.length > 0 ? (
        <div style={{
          display: 'flex',
          justifyContent: 'center',
          gap: 6,
          flexWrap: 'wrap',
          marginTop: 2,
        }}>
          {awards.map((a) => (
            <div key={a.label} style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 4,
              padding: '3px 9px',
              background: withAlpha(a.color, 0.14),
              border: `1px solid ${withAlpha(a.color, 0.35)}`,
              color: withAlpha(a.color, 0.95),
              borderRadius: 999,
              fontSize: 11,
              fontWeight: 700,
            }}>
              <span style={{ fontSize: 12 }}>{a.icon}</span>
              <span>{a.label} ×{a.n}</span>
            </div>
          ))}
        </div>
      ) : (
        // 无荣誉时仍给一个轻量占位，保持卡片视觉平衡
        <div style={{ height: 22 }} />
      )}
    </div>
  );
};

// 把 hex 转 rgba 字符串（透明度）—— 用于卡片背景/水印着色
function withAlpha(hex: string, a: number): string {
  const m = hex.replace('#', '');
  const r = parseInt(m.substring(0, 2), 16);
  const g = parseInt(m.substring(2, 4), 16);
  const b = parseInt(m.substring(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${a})`;
}

function getTierColor(tier: number): string {
  const colors: Record<number, string> = {
    1: '#ffd700', // 金色（G.O.A.T.）—— 更亮的纯金
    2: '#ff5757', // 亮红（划时代超巨，比原深红更亮）
    3: '#a78bfa', // 紫色（历史名宿，从原 T2 调换）
  };
  return colors[tier] || '#64748b';
}

/**
 * 2026-08-27 修复：玩家 Tier 与历史榜融合——按分数够到的最高真实巨星 Tier 判定。
 * 原 getPlayerTier 阈值（9500=T1）与榜单标定（T1 仅乔丹 19800）两套体系冲突，
 * 导致 11158 分玩家被排进 T1 组、压在 15600 分的詹姆斯（T2）前面（问题 8）。
 * 新规则：分数 ≥ 某 legend 的分数即继承其 Tier（取最高），未够到任何 legend 则 0。
 */
function getPlayerTierFromBoard(score: number): number {
  let tier = 0;
  for (const legend of NBA_LEGENDS_LEADERBOARD) {
    if (score >= legend.score && legend.tier > tier) {
      tier = legend.tier;
    }
  }
  return tier;
}

// ========== 榜单卡片阶梯式梯队主题 ==========
interface LeaderboardCard {
  name: string;
  score: number;
  tier: number;
  isPlayer: boolean;
  displayRank: string | number;
}

interface TierTheme {
  background: string;
  border: string;
  textColor: string;
  scoreColor: string;
  rankColor: string;
  glow?: string;
  scale: number;
  crown: boolean;
}

const TIER_ROW_LABELS: Record<number, string> = {
  1: 'Tier 1 · G.O.A.T. 总统山',
  2: 'Tier 2 · 划时代超巨',
  3: 'Tier 3 · 历史名宿',
};

function getTierTheme(tier: number): TierTheme {
  if (tier === 1) {
    // G.O.A.T.：高亮纯金 + 强炫光（更亮眼的金色）
    return {
      background: 'linear-gradient(135deg, #fff7cc 0%, #ffe066 35%, #ffd700 65%, #f5b400 100%)',
      border: '1.5px solid rgba(255, 255, 255, 0.85)',
      textColor: '#4a2e00',
      scoreColor: '#8a5a00',
      rankColor: '#6b4500',
      glow: '0 0 22px rgba(255, 215, 0, 0.85), 0 0 10px rgba(255, 240, 150, 0.7)',
      scale: 1.0,
      crown: true,
    };
  }
  if (tier === 2) {
    // 划时代超巨：亮红（比原 T3 深红更亮，由 #7f1d1d 改为 #ff5757→#ef4444→#dc2626）
    return {
      background: 'linear-gradient(135deg, #ff5757 0%, #ef4444 55%, #b91c1c 100%)',
      border: '1px solid rgba(255, 87, 87, 0.7)',
      textColor: '#ffffff',
      scoreColor: '#ffe4e6',
      rankColor: '#fecaca',
      glow: '0 0 16px rgba(255, 87, 87, 0.6)',
      scale: 1.0,
      crown: false,
    };
  }
  if (tier === 3) {
    // 历史名宿：紫色（原 T2 配色 + 炫光增强）
    return {
      background: 'linear-gradient(135deg, #a855f7 0%, #6366f1 55%, #4338ca 100%)',
      border: '1px solid rgba(196, 181, 253, 0.55)',
      textColor: '#ffffff',
      scoreColor: '#e9d5ff',
      rankColor: '#ddd6fe',
      glow: '0 0 14px rgba(168, 85, 247, 0.45)',
      scale: 1.0,
      crown: false,
    };
  }
  // tier 0（落榜玩家）
  return {
    background: 'rgba(31, 41, 55, 0.55)',
    border: '1px solid rgba(100, 116, 139, 0.35)',
    textColor: '#6b7280',
    scoreColor: '#4b5563',
    rankColor: '#6b7280',
    scale: 1.0,
    crown: false,
  };
}

const LeaderboardCardItem: React.FC<{ entry: LeaderboardCard }> = ({ entry }) => {
  const theme = getTierTheme(entry.tier);
  const isPlayer = entry.isPlayer;
  const isUnranked = entry.tier === 0;

  return (
    <div className={isPlayer ? 'lb-player-highlight' : undefined} style={{
      background: theme.background,
      border: isPlayer ? '4px solid #4ade80' : theme.border,
      borderRadius: RADIUS_SM,
      padding: '9px 6px 11px',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      position: 'relative',
      height: 92,
      width: 98,
      flexShrink: 0,
      boxSizing: 'border-box',
      boxShadow: theme.glow,
      transition: 'all 0.2s',
      opacity: isUnranked ? 0.7 : 1,
    }}>
      {/* 排名：右上角小字 */}
      <span style={{
        position: 'absolute',
        top: 4,
        right: 8,
        fontSize: 10,
        fontWeight: 700,
        color: theme.rankColor,
        letterSpacing: 0.5,
      }}>
        {entry.displayRank}
      </span>

      {/* 球员名称：高亮大字 */}
      <div style={{
        fontSize: 12,
        fontWeight: isPlayer ? 800 : 700,
        color: theme.textColor,
        textAlign: 'center',
        marginBottom: 2,
        lineHeight: 1.25,
        wordBreak: 'keep-all',
        overflow: 'hidden',
        maxWidth: '100%',
      }}>
        {theme.crown ? '👑 ' : ''}{entry.name}
      </div>

      {/* 积分数值 */}
      <div style={{
        fontSize: 11,
        color: theme.scoreColor,
        fontWeight: 500,
        whiteSpace: 'nowrap',
      }}>
        {entry.score.toLocaleString()} 分
      </div>

      {/* 未上榜玩家副标题 */}
      {isUnranked && (
        <div style={{
          fontSize: 9,
          color: theme.rankColor,
          marginTop: 3,
          textAlign: 'center',
          lineHeight: 1.3,
        }}>
          未跻身历史前 30 名
        </div>
      )}
    </div>
  );
};

export const Retirement: React.FC = () => {
  const player = useGameStore(s => s.player);
  const setScreen = useGameStore(s => s.setScreen);
  const restartCareer = useGameStore(s => s.restartCareer);
  const setSummaryCardFallback = useGameStore(s => s.setSummaryCardFallback);
  const runSeed = useGameStore(s => s.runSeed);
  // 折叠状态（必须在所有 early-return 之前声明以满足 Rules of Hooks）
  const [showOtherLeagues, setShowOtherLeagues] = useState(false);
  const [showHistoryTable, setShowHistoryTable] = useState(false);
  // 本页 mount 时自动归档本次生涯。useRef 锁定「同一段生涯只入档一次」。
  // 当前 entry 的 id 同时供「查看总结卡」按钮跳转 SummaryCard 用。
  const currentArchiveIdRef = useRef<string | null>(null);
  const [currentArchiveId, setCurrentArchiveId] = useState<string | null>(null);

  useEffect(() => {
    if (!player) return;
    const ending: CareerEnding = player.careerEnding === 'screw'
      ? 'screw'
      : player.careerEnding === 'obscurity'
        ? 'obscurity'
        : 'normal';
    const historyLen = player.careerHistory?.length ?? 0;
    const age = player.age ?? 0;
    const id = makeArchiveId(player.id, ending, historyLen, age);
    // 幂等：同 id 已存在则跳过
    const already = loadArchive().some(e => e.id === id);
    if (!already) {
      // 计算 peakOvr（与下方同源：getPeakOvr(history)）
      const peakOvr = getPeakOvr(player.careerHistory ?? []);
      // 2026-08-27 修复：入档的「赛季数/俱乐部数」只统计职业阶段（高中/大学不算），
      // 否则总结卡/归档卡会把清华附中、NCAA 大学也算成"效力俱乐部"。
      const proHistory = (player.careerHistory ?? []).filter(r => PRO_STAGES.includes(r.stage));
      const teamMap = new Map<string, { name: string; league: string }>();
      for (const r of proHistory) {
        const key = `${r.stage}::${r.teamName}`;
        if (!teamMap.has(key)) teamMap.set(key, { name: r.teamName, league: r.stage });
      }
      const teams = Array.from(teamMap.values());
      const { grade, comment } = getFinalGrade(player);
      // 称号：取 finalGrade.comment 短版（按句号/逗号/分号切），空则用 OVR+ending 兜底
      let alias = ending === 'screw'
        ? '打螺丝'
        : ending === 'obscurity'
          ? '寂寂无名'
          : (comment.split(/[，。；,;]/)[0] || `OVR ${Math.round(player.ovr)}`);
      if (alias.length > 8) alias = alias.slice(0, 8) + '…';
      // era = 玩家生涯次序：当前归档前已有 N 段，本次是第 N+1 世。
      // 在 appendArchive 之前读 list（因为 appendArchive 会改变长度），保证新档 = 第 1 世、第 2 世依此类推。
      const listBefore = loadArchive();
      const era = listBefore.length + 1;
      const entry: CareerArchiveEntry = {
        id,
        timestamp: Date.now(),
        name: player.name,
        peakOvr: Math.round(peakOvr),
        finalOvr: Math.round(player.ovr),
        age,
        seasons: proHistory.length,
        teamCount: teams.length,
        teams,
        alias,
        evaluation: grade,
        ending,
        era,
        seed: runSeed || String(player.id ?? ''),
        snapshot: JSON.stringify(player),
      };
      appendArchive(entry);
    }
    currentArchiveIdRef.current = id;
    setCurrentArchiveId(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []); // 仅 mount 一次；player 由 store 提供，依赖关系已通过 player.id 隐含

  if (!player) {
    return (
      <div style={{
        minHeight: '100vh',
        background: BG_PRIMARY,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontFamily: "'Noto Sans SC', sans-serif",
        color: TEXT_MUTED,
      }}>
        未找到球员数据
      </div>
    );
  }

  const ending = player.careerEnding ?? null;

  // ===== 特殊结局（意外结算）：打螺丝 / 寂寂无名 共用同一页面，苹果浅色风 =====
  if (ending === 'screw' || ending === 'obscurity') {
    const isScrew = ending === 'screw';

    // 寂寂无名：本可去的好大学（取当年录取通知里声望最高、且实际可达的一所）
    const reachable = isScrew
      ? []
      : player.collegeOffers.filter((o) => o.admitByCultural || o.admitByOvr);
    const bestOffer = reachable.length
      ? reachable.reduce((best, o) => (o.college.prestige > best.college.prestige ? o : best))
      : null;

    // 叙事文案
    const paragraphs: string[] = isScrew
      ? [
          '篮球别打了，书也别读了。',
          '你高中毕业时 OVR 与文化分都够不上任何大学，于是打包行李，进厂拧螺丝了。',
        ]
      : [
          '你在单招体考中出现严重失误，与心仪的名校擦肩而过，最终被分流进了一所无人问津的野鸡大学。',
          '每逢 NBA 比赛夜，你总爱窝在宿舍那台雪花屏的电视机前，看着勒布朗、库里、约基奇们在聚光灯下飞天遁地、炸裂全场。屏幕里他们是万众欢呼的超级巨星，屏幕外的你，也曾无数次幻想自己身披战袍、站在那片木地板中央的模样。',
          '可体育单招的考场上，那次致命的失误，让一切止步于此——你与自己的巅峰，只差那么一次全力以赴。',
        ];

    const destiny = isScrew ? '流水线' : '野鸡大学';

    const statDefs = [
      { label: '最终归宿', value: destiny, color: 'var(--danger)' },
      { label: '篮球生涯长度', value: '0 个赛季', color: 'var(--text-muted)' },
      { label: '文化分', value: Math.round(player.culturalScore).toString(), color: 'var(--accent)' },
      { label: 'OVR', value: Math.round(player.ovr).toString(), color: 'var(--accent)' },
    ];

    return (
      <div className="main-menu">
        <div
          className="card big-modal animate-in"
          style={{ maxWidth: 620, width: '100%', textAlign: 'center' }}
        >
          <div className="big-modal-head">
            <div className="big-modal-emoji">{isScrew ? '🔧' : '📺'}</div>
            <h2>{isScrew ? '打螺丝去吧' : '寂寂无名'}</h2>
            <div className="big-modal-sub">
              {isScrew ? '高中毕业双线不达标，生涯戛然而止' : '体考严重失误，去了一所野鸡大学'}
            </div>
          </div>

          {/* 身份告别行：姓名 · 位置 · 毕业高中 */}
          <div
            style={{
              marginTop: 4,
              padding: '8px 0',
              borderTop: '1px solid var(--border-color)',
              borderBottom: '1px solid var(--border-color)',
              fontSize: 13,
              color: 'var(--text-secondary)',
            }}
          >
            {player.name} · {player.position} · {player.highSchool?.name ?? '高中'}毕业
          </div>

          <div style={{ textAlign: 'left', marginTop: 16 }}>
            {paragraphs.map((p, i) => (
              <p
                key={i}
                className="big-modal-desc"
                style={{ marginBottom: i === paragraphs.length - 1 ? 0 : 12 }}
              >
                {p}
              </p>
            ))}
          </div>

          {bestOffer && (
            <div
              className="card"
              style={{
                marginTop: 18,
                textAlign: 'left',
                background: 'rgba(255, 59, 48, 0.06)',
                border: '1px solid rgba(255, 59, 48, 0.25)',
                borderRadius: 'var(--radius-sm)',
              }}
            >
              <span style={{ fontSize: 14, color: 'var(--danger)', lineHeight: 1.6 }}>
                你本可被 <b style={{ color: '#d70015' }}>{bestOffer.college.name}</b> 录取。
              </span>
            </div>
          )}

          <div className="stats-grid" style={{ marginTop: 24, gridTemplateColumns: 'repeat(2, 1fr)' }}>
            {statDefs.map((s, i) => (
              <div key={i} className="stat-item">
                <div className="stat-value" style={{ color: s.color, whiteSpace: 'nowrap' }}>{s.value}</div>
                <div className="stat-label">{s.label}</div>
              </div>
            ))}
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 10, marginTop: 28 }}>
            <button className="btn btn-secondary btn-lg" onClick={() => restartCareer()}>
              重新开始
            </button>
            <button
              className="btn btn-primary btn-lg"
              disabled={!currentArchiveId}
              onClick={() => {
                if (!currentArchiveId) return;
                setSummaryCardFallback('retirement');
                setScreen('summaryCard');
              }}
              style={{ background: currentArchiveId ? 'linear-gradient(135deg,#ffd700,#f5b400)' : undefined, color: currentArchiveId ? '#3a2a00' : undefined, fontWeight: 700 }}
            >
              📇 查看总结卡
            </button>
            <button className="btn btn-primary btn-lg" onClick={() => setScreen('mainMenu')}>
              返回主菜单
            </button>
          </div>
        </div>
      </div>
    );
  }

  const titleText = '生涯结束';
  const subtitleText = '你的篮球故事到此落幕';

  const history = player.careerHistory;
  const peakOvr = getPeakOvr(history);

  // 按联赛分组聚合（每个联赛独立展示，不混在一起）
  const stageAggs = aggregateByStage(player);

  // NBA 为主的数据聚合 + 其他联赛分组（用于折叠展开）
  const nbaAgg = stageAggs.find(g => g.group === 'NBA') ?? null;
  const otherAggs = stageAggs.filter(g => g.group !== 'NBA');

  // 效力过的球队列表
  const teamList = getUniqueTeamsWithStats(history);

  // 累计总得分（所有联赛）—— 用于截图1风格的"总计"段（NBA 为主）
  const lifeTotals = (() => {
    let games = 0, points = 0, rebounds = 0, assists = 0, steals = 0, blocks = 0;
    for (const sr of history) {
      games += sr.games;
      points += sr.ppg * sr.games;
      rebounds += sr.rpg * sr.games;
      assists += sr.apg * sr.games;
      steals += sr.spg * sr.games;
      blocks += sr.bpg * sr.games;
    }
    return { games, points, rebounds, assists, steals, blocks };
  })();

  // ========== 生涯荣誉（按联赛分开展示） ==========
  // 每个联赛独立 push 一组荣誉
  const achievementsByStage: { group: string; items: string[] }[] = [];
  for (const agg of stageAggs) {
    const items: string[] = [];
    if (agg.championships > 0) items.push(`🏆 ${agg.championships} 次总冠军`);
    if (agg.fmvpCount > 0) items.push(`🏆 ${agg.fmvpCount} 次总决赛 MVP`);
    if (agg.mvpCount > 0) items.push(`🏆 ${agg.mvpCount} 次常规赛 MVP`);
    if (agg.amvpCount > 0) items.push(`⭐ ${agg.amvpCount} 次全明星赛 MVP`);
    if (agg.dpoyCount > 0) items.push(`🛡️ ${agg.dpoyCount} 次最佳防守球员`);
    if (agg.allNBAFirst > 0) items.push(`🌟 ${agg.allNBAFirst} 次最佳阵容一阵`);
    if (agg.allNBASecond > 0) items.push(`🌟 ${agg.allNBASecond} 次最佳阵容二阵`);
    if (agg.allDefensive > 0) items.push(`🛡️ ${agg.allDefensive} 次最佳防守阵容`);
    if (agg.scoringTitles > 0) items.push(`🔥 ${agg.scoringTitles} 次得分王`);
    if (agg.allStarSelections > 0) items.push(`⭐ ${agg.allStarSelections} 次全明星`);
    if (items.length > 0) achievementsByStage.push({ group: agg.group, items });
  }
  // 汇总高阶成就（不绑联赛）—— 故意不在荣誉区显示，这些属于说明性文案（参考用户原话）
  // 而非真实荣誉，因此 highLevel 字段保留以备其他位置使用（如归档 alias 之前备用），但此处不渲染。
  // 真正属于"荣誉"的，由 achievementsByStage 按联赛分组渲染。

  // ========== 荣誉积分制（Legacy Score） ==========
  const legacyScore = calculateLegacyScore(player);

  const playerTier = getPlayerTierFromBoard(legacyScore);

  const { grade: finalGrade, comment: finalComment } = getFinalGrade(player);
  const gradeColor = getGradeColor(finalGrade);

  // ========== 历史地位排行榜：构建上榜数组与落榜数组（DOM 隔离） ==========
  // 前 30 名上榜球员（tier 1/2/3）
  const rankedCards: LeaderboardCard[] = [];
  // 落榜玩家（legacyScore < 6600，独立渲染在 <hr /> 之后）
  const unrankedCards: LeaderboardCard[] = [];

  if (legacyScore >= 6600) {
    // 玩家上榜：合并、按分数降序排列、取前 30 名
    const combined: LegendRank[] = [
      ...NBA_LEGENDS_LEADERBOARD,
      { name: player.name, score: Math.round(legacyScore), tier: playerTier },
    ];
    combined.sort((a, b) => b.score - a.score);
    combined.slice(0, 30).forEach((entry, idx) => {
      rankedCards.push({
        name: entry.name,
        score: entry.score,
        tier: entry.tier,
        isPlayer: entry.name === player.name,
        displayRank: idx + 1,
      });
    });
  } else {
    // 玩家未上榜：前 30 位历史巨星不变
    NBA_LEGENDS_LEADERBOARD.forEach((entry, idx) => {
      rankedCards.push({
        name: entry.name,
        score: entry.score,
        tier: entry.tier,
        isPlayer: false,
        displayRank: idx + 1,
      });
    });
    // 落榜玩家：追加到数组最末尾（push），绝不 unshift 置顶
    unrankedCards.push({
      name: player.name,
      score: Math.round(legacyScore),
      tier: 0,
      isPlayer: true,
      displayRank: 'N/A',
    });
  }

  return (
    <div className="main-menu">
      {/* 顶部条：返回主菜单 */}
      <div style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'flex-end',
        maxWidth: 900,
        margin: '0 auto',
        padding: '20px 20px 0',
      }}>
        <button className="btn btn-secondary btn-sm" onClick={() => setScreen('mainMenu')}>
          ← 返回主菜单
        </button>
      </div>

      {/* 主内容 */}
      <div style={{
        maxWidth: 900,
        margin: '0 auto',
        padding: '24px 20px 40px',
      }}>
        {/* 标题 */}
        <div className="animate-in" style={{ textAlign: 'center', marginBottom: 40 }}>
          <div style={{ fontSize: 64, marginBottom: 16 }}>🏀</div>
          <h1 style={{
            fontSize: 42,
            fontWeight: 900,
            margin: 0,
            background: `linear-gradient(135deg, ${ACCENT}, ${ACCENT_BLUE})`,
            WebkitBackgroundClip: 'text',
            WebkitTextFillColor: 'transparent',
            backgroundClip: 'text',
          }}>
            {titleText}
          </h1>
          <p style={{ fontSize: 16, color: TEXT_SECONDARY, marginTop: 8 }}>
            {subtitleText}
          </p>
        </div>

        {/* 球员概要卡片 */}
        <div className="animate-slide-up" style={{
          position: 'relative',
          padding: 32,
          borderRadius: RADIUS,
          background: `linear-gradient(135deg, ${GLASS_BG}, ${GLASS_BG}) padding-box, linear-gradient(135deg, #a855f7 0%, #ff6b35 50%, #00d4ff 100%) border-box`,
          border: '1.5px solid transparent',
          backdropFilter: 'blur(12px)',
          textAlign: 'center',
          marginBottom: 24,
          boxShadow: '0 0 30px rgba(168, 85, 247, 0.22), 0 0 60px rgba(255, 107, 53, 0.12), 0 0 90px rgba(0, 212, 255, 0.06), inset 0 0 0 1px rgba(255, 255, 255, 0.04)',
        }}>
          <div style={{
            fontSize: 28,
            fontWeight: 900,
            color: TEXT_PRIMARY,
            marginBottom: 4,
          }}>
            {player.name}
          </div>
          <div style={{ fontSize: 14, color: TEXT_SECONDARY, marginBottom: 16 }}>
            #{player.jerseyNumber} · {player.position} · {player.origin.name} · {player.age}岁退役
          </div>

          {/* 巅峰 OVR（跨阶段全联赛取最高） */}
          <div style={{
            display: 'inline-block',
            padding: '12px 32px',
            background: 'rgba(255, 255, 255, 0.05)',
            borderRadius: RADIUS_SM,
            marginBottom: 20,
          }}>
            <div style={{ fontSize: 32, fontWeight: 900, color: getOvrColor(peakOvr) }}>
              {peakOvr}
            </div>
            <div style={{ fontSize: 11, color: TEXT_MUTED, marginTop: 4 }}>巅峰 OVR（跨阶段最高）</div>
          </div>

          {/* 美高生涯总结行（仅美国路线，复用 glass 卡片样式） */}
          {player.usRecruit && (player.usRecruit.peakStarRating >= 2 || player.usRecruit.eliteInvitations.length > 0) && (() => {
            const u = player.usRecruit!;
            const starLabel =
              u.peakStarRating >= 5 ? '五星高中生'
              : u.peakStarRating >= 4 ? '四星高中生'
              : u.peakStarRating >= 3 ? '三星高中生'
              : u.peakStarRating >= 2 ? '二星高中生' : null;
            const eliteName: Record<string, string> = { mcdonalds: '麦当劳全明星', hoopSummit: 'Hoop Summit', jordanClassic: '乔丹经典赛' };
            const elite = u.eliteInvitations.map(e => eliteName[e]).filter(Boolean).join(' · ');
            const parts: string[] = [];
            if (starLabel) parts.push(starLabel);
            if (u.rank247 != null) parts.push(`全美 #${u.rank247}`);
            if (elite) parts.push(elite);
            if (parts.length === 0) return null;
            return (
              <div style={{
                display: 'inline-block',
                padding: '8px 20px',
                background: 'rgba(255, 255, 255, 0.05)',
                borderRadius: RADIUS_SM,
                marginBottom: 20,
                fontSize: 13,
                color: TEXT_SECONDARY,
              }}>
                高中生涯：{parts.join(' · ')}
              </div>
            );
          })()}

          {/* === 生涯 OVR 轨迹 + 成长型揭示 === */}
          <div style={{ textAlign: 'left', marginBottom: 16 }}>
            <SectionTitle icon="📈" title="生涯能力轨迹" subtitle="从初登赛场到退役的 OVR 变化" />
            <Card>
              <OvrTrajectory history={history} />
              {player.growthArchetype && (
                <div style={{ textAlign: 'center', padding: '4px 8px 14px', fontSize: 13, color: TEXT_SECONDARY }}>
                  生涯定型：{ARCHETYPE_LABEL[player.growthArchetype]}
                </div>
              )}
            </Card>
          </div>

          {/* === 半场均 + 总计（参考截图1：橙标题 + 蓝数字） === */}
          <div style={{ textAlign: 'left', marginBottom: 16 }}>
            {nbaAgg ? (
              <>
                <SectionTitle icon="🏀" title="NBA 生涯场均" subtitle={`${nbaAgg.seasons} 个赛季 · ${nbaAgg.totalGames} 场`} />
                <Card>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 12, padding: '14px 8px' }}>
                    <StatCell value={nbaAgg.ppg.toFixed(1)} label="得分" color={ACCENT_BLUE} />
                    <StatCell value={nbaAgg.rpg.toFixed(1)} label="篮板" color={ACCENT_BLUE} />
                    <StatCell value={nbaAgg.apg.toFixed(1)} label="助攻" color={ACCENT_BLUE} />
                    <StatCell value={nbaAgg.spg.toFixed(1)} label="抢断" color={ACCENT_BLUE} />
                    <StatCell value={nbaAgg.bpg.toFixed(1)} label="盖帽" color={ACCENT_BLUE} />
                  </div>
                </Card>

                <SectionTitle icon="📊" title="NBA 生涯总计" />
                <Card>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', gap: 8, padding: '14px 8px' }}>
                    <StatCell value={nbaAgg.totalGames.toLocaleString()} label="出场" color={ACCENT_BLUE} />
                    <StatCell value={nbaAgg.totalPoints.toLocaleString()} label="总得分" color={ACCENT_BLUE} />
                    <StatCell value={nbaAgg.totalRebounds.toLocaleString()} label="总篮板" color={ACCENT_BLUE} />
                    <StatCell value={nbaAgg.totalAssists.toLocaleString()} label="总助攻" color={ACCENT_BLUE} />
                    <StatCell value={nbaAgg.totalSteals.toLocaleString()} label="总抢断" color={ACCENT_BLUE} />
                    <StatCell value={nbaAgg.totalBlocks.toLocaleString()} label="总盖帽" color={ACCENT_BLUE} />
                  </div>
                </Card>
              </>
            ) : (
              <Card>
                <div style={{ padding: 18, textAlign: 'center', color: TEXT_MUTED, fontSize: 13 }}>
                  你未进入 NBA 联赛，NBA 生涯数据无统计。<br />
                  <span style={{ fontSize: 11, opacity: 0.7 }}>以下为跨阶段累计（合计 {lifeTotals.games} 场 · {Math.round(lifeTotals.points).toLocaleString()} 分）</span>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8, padding: '14px 8px', borderTop: '1px solid var(--border-color)' }}>
                  <StatCell value={lifeTotals.games.toString()} label="出场" color={ACCENT_BLUE} />
                  <StatCell value={Math.round(lifeTotals.points).toLocaleString()} label="总得分" color={ACCENT_BLUE} />
                  <StatCell value={Math.round(lifeTotals.assists).toLocaleString()} label="总助攻" color={ACCENT_BLUE} />
                </div>
              </Card>
            )}

            {/* 折叠按钮：查看其他联赛数据 */}
            {otherAggs.length > 0 && (
              <button
                onClick={() => setShowOtherLeagues(v => !v)}
                style={{
                  marginTop: 14,
                  width: '100%',
                  padding: '10px 14px',
                  background: 'rgba(255, 255, 255, 0.04)',
                  border: '1px dashed var(--border-color)',
                  borderRadius: RADIUS_SM,
                  color: TEXT_SECONDARY,
                  fontSize: 13,
                  fontFamily: "'Noto Sans SC', sans-serif",
                  cursor: 'pointer',
                  transition: 'all 0.2s',
                }}
              >
                {showOtherLeagues ? '收起其他联赛数据 ▲' : `📂 查看其他联赛数据（${otherAggs.length} 个联赛） ▼`}
              </button>
            )}

            {/* 折叠内容：其他联赛明细 */}
            {showOtherLeagues && (
              <div style={{ marginTop: 12 }}>
                {otherAggs.map(agg => (
                  <div key={agg.group} style={{ marginBottom: 12 }}>
                    <div style={{
                      fontSize: 12,
                      fontWeight: 700,
                      color: ACCENT,
                      marginBottom: 6,
                      padding: '0 4px',
                    }}>
                      🏀 {agg.group}（{agg.seasons} 个赛季 · {agg.totalGames} 场）
                    </div>
                    <Card>
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 8, padding: '10px 6px' }}>
                        <StatCell small value={agg.ppg.toFixed(1)} label="场均得分" color={WARNING} />
                        <StatCell small value={agg.rpg.toFixed(1)} label="场均篮板" color={WARNING} />
                        <StatCell small value={agg.apg.toFixed(1)} label="场均助攻" color={WARNING} />
                        <StatCell small value={agg.totalPoints.toLocaleString()} label="总得分" color={WARNING} />
                        <StatCell small value={agg.totalAssists.toLocaleString()} label="总助攻" color={WARNING} />
                      </div>
                    </Card>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* 最终评价（带炫光） */}
          <div style={{
            position: 'relative',
            padding: '20px 28px',
            borderRadius: RADIUS,
            background: `linear-gradient(135deg, ${gradeColor}22, ${gradeColor}05)`,
            border: `1.5px solid ${gradeColor}`,
            boxShadow: `0 0 24px ${gradeColor}55, 0 0 60px ${gradeColor}22`,
            display: 'inline-block',
            minWidth: 320,
          }}>
            <div style={{
              position: 'absolute',
              inset: 0,
              borderRadius: RADIUS,
              background: `radial-gradient(ellipse at center, ${gradeColor}33 0%, transparent 70%)`,
              pointerEvents: 'none',
            }} />
            <div style={{ position: 'relative' }}>
              <div style={{
                fontSize: 56,
                fontWeight: 900,
                color: gradeColor,
                marginBottom: 4,
                textShadow: `0 0 18px ${gradeColor}88`,
              }}>
                {finalGrade}
              </div>
              <div style={{ fontSize: 13, color: TEXT_SECONDARY, lineHeight: 1.6, marginBottom: 8 }}>
                {finalComment}
              </div>
              <div style={{ fontSize: 12, color: TEXT_MUTED }}>
                荣誉积分：{legacyScore.toFixed(0)}
              </div>
            </div>
          </div>
        </div>

        {/* ========== 效力过的球队（截图2 风格） ========== */}
        {teamList.length > 0 && (
          <div className="animate-in" style={{
            background: GLASS_BG,
            border: `1px solid ${GLASS_BORDER}`,
            borderRadius: RADIUS,
            padding: 24,
            backdropFilter: 'blur(12px)',
            marginBottom: 24,
          }}>
            <h3 style={{
              fontSize: 16,
              fontWeight: 700,
              color: TEXT_PRIMARY,
              marginBottom: 16,
            }}>
              🏟️ 效力过的球队
            </h3>
            <div style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
              gap: 14,
              alignItems: 'stretch',
            }}>
              {teamList.map((t, i) => (
                <TeamCard
                  key={`${t.teamName}-${t.stage}-${i}`}
                  teamName={t.teamName}
                  stage={t.stage}
                  games={t.games}
                  points={t.points}
                  assists={t.assists}
                  rebounds={t.rebounds}
                  championships={t.championships}
                  seasons={t.seasons}
                  ageRange={t.ageRange}
                  seasonNumbers={t.seasonNumbers}
                  position={player.position}
                  honors={player.honors}
                />
              ))}
            </div>
          </div>
        )}

        {/* ========== 历史地位排行榜（新增） ========== */}
        <div className="animate-in" style={{
          background: GLASS_BG,
          border: `1px solid ${GLASS_BORDER}`,
          borderRadius: RADIUS,
          padding: 24,
          backdropFilter: 'blur(12px)',
          marginBottom: 24,
        }}>
          <div style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: 16,
            flexWrap: 'wrap',
            gap: 8,
          }}>
            <h3 style={{
              fontSize: 16,
              fontWeight: 700,
              color: TEXT_PRIMARY,
              margin: 0,
            }}>
              🏆 NBA 历史地位排行榜
            </h3>
            <div style={{
              fontSize: 12,
              color: getTierColor(playerTier),
              fontWeight: 600,
              padding: '4px 12px',
              border: `1px solid ${getTierColor(playerTier)}`,
              borderRadius: RADIUS_SM,
              background: `${getTierColor(playerTier)}18`,
            }}>
              {getTierLabel(playerTier)}
            </div>
          </div>
          <div style={{ overflowX: 'auto' }}>
            {/* ===== 前 30 名上榜球员：按 Tier 阶梯分组渲染（1 → 2 → 3） ===== */}
            {[1, 2, 3].map(tier => {
              const cards = rankedCards.filter(c => c.tier === tier);
              if (cards.length === 0) return null;
              const tierColor = getTierColor(tier);
              return (
                <div key={tier} style={{
                  display: 'flex',
                  flexDirection: 'row',
                  alignItems: 'flex-start',
                  marginBottom: 12,
                  gap: 10,
                }}>
                  {/* 行首 Tier 标签 */}
                  <div style={{
                    width: 76,
                    flexShrink: 0,
                    background: `${tierColor}18`,
                    border: `1px solid ${tierColor}44`,
                    borderRadius: RADIUS_SM,
                    textAlign: 'center',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}>
                    <div style={{ fontSize: 11, fontWeight: 700, color: tierColor, lineHeight: 1.3 }}>
                      {TIER_ROW_LABELS[tier]}
                    </div>
                    <div style={{ fontSize: 9, color: tierColor, marginTop: 2, opacity: 0.7 }}>
                      {cards.length}人
                    </div>
                  </div>

                  {/* 该 Tier 的球员卡片行：左对齐 + 固定等宽卡，人数从上到下递增 → 倒直角梯形（左直边、右斜边） */}
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, justifyContent: 'flex-start', flex: 1 }}>
                    {cards.map((entry) => (
                      <LeaderboardCardItem key={entry.isPlayer ? 'player' : entry.name} entry={entry} />
                    ))}
                  </div>
                </div>
              );
            })}

            {/* ===== 落榜玩家：<hr /> 分割线 + 独立成行渲染（排位 N/A） ===== */}
            {unrankedCards.length > 0 && (
              <>
                <hr style={{
                  border: 'none',
                  borderTop: '1px dashed rgba(255, 255, 255, 0.15)',
                  margin: '8px 0 14px',
                }} />
                <div style={{
                  display: 'flex',
                  flexDirection: 'row',
                  alignItems: 'stretch',
                  gap: 10,
                }}>
                  <div style={{
                    width: 76,
                    flexShrink: 0,
                    padding: '8px 6px',
                    background: 'rgba(100, 100, 100, 0.15)',
                    border: '1px solid rgba(150, 150, 150, 0.25)',
                    borderRadius: RADIUS_SM,
                    textAlign: 'center',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}>
                    <div style={{ fontSize: 11, fontWeight: 700, color: TEXT_MUTED, lineHeight: 1.3 }}>
                      未上榜
                    </div>
                    <div style={{ fontSize: 9, color: TEXT_MUTED, marginTop: 2, opacity: 0.7 }}>
                      N/A
                    </div>
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, justifyContent: 'flex-start', flex: 1 }}>
                    {unrankedCards.map((entry) => (
                      <LeaderboardCardItem key={entry.name} entry={entry} />
                    ))}
                  </div>
                </div>
              </>
            )}
          </div>
        </div>

        {/* 生涯荣誉（按联赛分组：打过哪个联赛就显示哪个联赛的荣誉） */}
        {achievementsByStage.length > 0 && (
          <div className="animate-in" style={{
            background: GLASS_BG,
            border: `1px solid ${GLASS_BORDER}`,
            borderRadius: RADIUS,
            padding: 24,
            backdropFilter: 'blur(12px)',
            marginBottom: 24,
          }}>
            <h3 style={{
              fontSize: 16,
              fontWeight: 700,
              color: TEXT_PRIMARY,
              marginBottom: 16,
            }}>
              🏆 生涯荣誉
            </h3>
            {achievementsByStage.map((stage) => (
              <div key={stage.group} style={{ marginBottom: 14 }}>
                <div style={{
                  fontSize: 12,
                  fontWeight: 700,
                  color: ACCENT_BLUE,
                  marginBottom: 8,
                  padding: '0 4px',
                }}>
                  🏀 {stage.group} 联赛荣誉
                </div>
                <div style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))',
                  gap: 8,
                }}>
                  {stage.items.map((ach, i) => (
                    <div key={`${stage.group}-${i}`} style={{
                      padding: '8px 14px',
                      background: 'rgba(255, 255, 255, 0.04)',
                      border: `1px solid ${BORDER}`,
                      borderRadius: RADIUS_SM,
                      fontSize: 13,
                      color: TEXT_PRIMARY,
                      fontWeight: 500,
                    }}>
                      {ach}
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* 生涯数据表（折叠） */}
        {history.length > 0 && (
          <div className="animate-in" style={{
            background: GLASS_BG,
            border: `1px solid ${GLASS_BORDER}`,
            borderRadius: RADIUS,
            padding: 24,
            backdropFilter: 'blur(12px)',
            marginBottom: 24,
          }}>
            <div style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginBottom: showHistoryTable ? 16 : 0,
              flexWrap: 'wrap',
              gap: 8,
            }}>
              <h3 style={{
                fontSize: 16,
                fontWeight: 700,
                color: TEXT_PRIMARY,
                margin: 0,
              }}>
                📊 生涯数据总览
              </h3>
              <button
                onClick={() => setShowHistoryTable(v => !v)}
                style={{
                  padding: '8px 18px',
                  borderRadius: RADIUS_SM,
                  border: showHistoryTable ? '1px solid var(--accent)' : '1px solid var(--border-color)',
                  background: showHistoryTable ? 'rgba(255, 107, 53, 0.12)' : 'rgba(255, 255, 255, 0.04)',
                  color: showHistoryTable ? ACCENT : TEXT_SECONDARY,
                  fontSize: 13,
                  fontWeight: 600,
                  fontFamily: "'Noto Sans SC', sans-serif",
                  cursor: 'pointer',
                  transition: 'all 0.2s',
                }}
              >
                {showHistoryTable ? '收起 ▲' : '查看生涯数据 ▼'}
              </button>
            </div>
            {showHistoryTable && (
              <div style={{ overflowX: 'auto' }}>
                <table style={{
                  width: '100%',
                  borderCollapse: 'collapse',
                  fontSize: 13,
                }}>
                  <thead>
                    <tr>
                      <th style={thStyle}>赛季</th>
                      <th style={thStyle}>年龄</th>
                      <th style={thStyle}>阶段</th>
                      <th style={thStyle}>球队</th>
                      <th style={thStyleNum}>场次</th>
                      <th style={thStyleNum}>场均得分</th>
                      <th style={thStyleNum}>场均篮板</th>
                      <th style={thStyleNum}>场均助攻</th>
                      <th style={thStyleNum}>场均抢断</th>
                      <th style={thStyleNum}>场均盖帽</th>
                      <th style={thStyleNum}>OVR</th>
                    </tr>
                  </thead>
                  <tbody>
                    {history.map((s, i) => (
                      <tr key={i}>
                        <td style={{ ...tdStyle, fontWeight: 700, color: TEXT_PRIMARY }}>
                          {s.season}
                        </td>
                        <td style={tdStyle}>{s.age}</td>
                        <td style={tdStyle}>{s.stage === 'college' ? (player.origin?.region === 'usa' ? '大学/NCAA' : '大学/CUBA') : STAGE_NAMES[s.stage]}</td>
                        <td style={tdStyle}>{s.teamName}</td>
                        <td style={tdStyleNum}>{s.games}</td>
                        <td style={{ ...tdStyleNum, fontWeight: 700, color: ACCENT }}>
                          {s.ppg.toFixed(1)}
                        </td>
                        <td style={tdStyleNum}>{s.rpg.toFixed(1)}</td>
                        <td style={tdStyleNum}>{s.apg.toFixed(1)}</td>
                        <td style={tdStyleNum}>{s.spg.toFixed(1)}</td>
                        <td style={tdStyleNum}>{s.bpg.toFixed(1)}</td>
                        <td style={{ ...tdStyleNum, fontWeight: 700, color: getOvrColor(s.ovr) }}>
                          {s.ovr}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* 返回按钮 + 查看总结卡 */}
        <div className="animate-in" style={{
          display: 'grid',
          gridTemplateColumns: '1fr 1fr',
          gap: 12,
          marginTop: 32,
          maxWidth: 560,
          marginLeft: 'auto',
          marginRight: 'auto',
        }}>
          <button
            disabled={!currentArchiveId}
            onClick={() => {
              if (!currentArchiveId) return;
              setSummaryCardFallback('retirement');
              setScreen('summaryCard');
            }}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
              padding: '16px 24px',
              border: 'none',
              borderRadius: RADIUS,
              fontFamily: "'Noto Sans SC', sans-serif",
              fontSize: 16,
              fontWeight: 700,
              cursor: currentArchiveId ? 'pointer' : 'not-allowed',
              background: currentArchiveId ? 'linear-gradient(135deg,#ffd700,#f5b400)' : 'rgba(120,120,128,0.2)',
              color: currentArchiveId ? '#3a2a00' : 'rgba(60,60,67,0.5)',
              boxShadow: currentArchiveId ? '0 4px 16px rgba(255,215,0,0.4)' : 'none',
              transition: 'all 0.2s',
            }}
          >
            📇 查看总结卡
          </button>
          <button
            onClick={() => setScreen('mainMenu')}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
              padding: '16px 40px',
              border: 'none',
              borderRadius: RADIUS,
              fontFamily: "'Noto Sans SC', sans-serif",
              fontSize: 16,
              fontWeight: 600,
              cursor: 'pointer',
              background: ACCENT,
              color: '#fff',
              boxShadow: '0 4px 16px rgba(255, 107, 53, 0.3)',
              transition: 'all 0.2s',
            }}
            onMouseEnter={e => {
              (e.currentTarget as HTMLButtonElement).style.background = '#ff8c5a';
              (e.currentTarget as HTMLButtonElement).style.boxShadow = '0 6px 20px rgba(255, 107, 53, 0.4)';
              (e.currentTarget as HTMLButtonElement).style.transform = 'scale(1.02)';
            }}
            onMouseLeave={e => {
              (e.currentTarget as HTMLButtonElement).style.background = ACCENT;
              (e.currentTarget as HTMLButtonElement).style.boxShadow = '0 4px 16px rgba(255, 107, 53, 0.3)';
              (e.currentTarget as HTMLButtonElement).style.transform = 'scale(1)';
            }}
          >
            返回主菜单
          </button>
        </div>
      </div>
    </div>
  );
};

const thStyle: React.CSSProperties = {
  padding: '10px 12px',
  textAlign: 'left',
  color: 'var(--text-muted)',
  fontWeight: 600,
  fontSize: 12,
  borderBottom: '1px solid var(--border-color)',
  whiteSpace: 'nowrap',
};

// 数字列专用样式：右对齐 + 最小宽度，保证与列标题对齐
const thStyleNum: React.CSSProperties = {
  ...thStyle,
  textAlign: 'right',
  minWidth: 64,
};

const tdStyle: React.CSSProperties = {
  padding: '10px 12px',
  borderBottom: '1px solid var(--border-color)',
  color: 'var(--text-secondary)',
  whiteSpace: 'nowrap',
};

const tdStyleNum: React.CSSProperties = {
  ...tdStyle,
  textAlign: 'right',
};