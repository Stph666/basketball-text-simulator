import React, { useState, useCallback, useEffect, useRef } from 'react';
import { useGameStore } from '../../store/gameStore';
import { CORE_ATTRIBUTE_NAMES } from '../../types';
import type { EventEffect } from '../../types';

/**
 * 2026-12 浅色主题重做：整卡改为白底深字，颜色统一收在这里，
 * 通过 tint() 生成胶囊底色/描边，避免再出现写死的深色 rgba。
 */
const ACCENT = '#ff6b35';
const ACCENT_BLUE = '#0071e3';
const SUCCESS = '#1f9d4d';
const WARNING = '#b26a00';
const DANGER = '#d92d20';
const TEXT_SECONDARY = '#515154';
const TEXT_MUTED = '#86868b';

/** #rrggbb → rgba()，用于生成浅色可读的胶囊底色与描边 */
function tint(hex: string, alpha: number): string {
  const h = hex.replace('#', '');
  const full = h.length === 3 ? h.split('').map(c => c + c).join('') : h;
  const n = Number.parseInt(full, 16);
  if (!Number.isFinite(n)) return `rgba(0, 0, 0, ${alpha})`;
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

const RARITY_COLORS: Record<string, string> = {
  common: '#86868b',
  uncommon: '#1f9d4d',
  rare: '#0071e3',
  epic: '#8944ab',
  legendary: '#b8860b',
};

const RARITY_NAMES: Record<string, string> = {
  common: '普通',
  uncommon: '罕见',
  rare: '稀有',
  epic: '史诗',
  legendary: '传说',
};

/** 事件分类（EventCategory 现行值：discipline/match/opportunity/daily/career） */
const CATEGORY_NAMES: Record<string, string> = {
  discipline: '纪律',
  match: '比赛',
  opportunity: '机会',
  daily: '日常',
  career: '生涯',
};

/**
 * 结果基调：根据实际生效效果判定真实收益/损失，杜绝"纯负面却显示成功"的认知撕裂。
 *
 * 关键：某些 meta target 是"布尔标记型"——value=1 仅代表设为 true 而非数值加减值
 * （如 `playoffEliminated` 标记本季季后赛已淘汰）。若参与数值统计会把 value=1 误判成
 * 正向收益，导致失败场景显示"收获颇丰"。这里用白名单排除。
 *
 * 注意：如未来新增同类标记型 target（伤病报销、禁赛、退役等），应一并加入。
 */
type ResultTone = 'positive' | 'negative' | 'neutral';

const META_FLAG_TARGETS: ReadonlySet<string> = new Set(['playoffEliminated']);

function getResultTone(appliedEffects: EventEffect[] | undefined, success: boolean): ResultTone {
  const effects = (appliedEffects ?? []).filter(e => {
    // 布尔标记型 effect（如季后赛淘汰标记）的 value=1 不参与数值基调统计
    if (e.type === 'meta' && typeof e.target === 'string' && META_FLAG_TARGETS.has(e.target)) {
      return false;
    }
    return true;
  });
  const numeric = effects.map(e => (typeof e.value === 'number' ? e.value : 0));

  // 2026-08-27 修复：失败场景基调负面——failureEffects 里的"保底正值"（如合同年失败仍拿小合同 +15 万）
  // 不应让整张卡显示"收获颇丰"。仅当失败且确无任何负值（纯保底无损失，极罕见）才退化为中性。
  if (!success) {
    if (numeric.some(v => v < 0)) return 'negative';
    return effects.length > 0 ? 'neutral' : 'negative';
  }

  // 纯负面：剔除标记型后所有生效效果均为负值（如伤病事件成功仍是损失，保持"结果不利"）
  const allNegative = effects.length > 0 && numeric.every(v => v < 0);
  // 至少一个正向收益（同样不含标记型 effect）
  const hasPositive = numeric.some(v => v > 0);

  if (allNegative) return 'negative';
  if (hasPositive) return 'positive';
  // 空结果或全零：成功则为中性
  return 'neutral';
}

const RESULT_TONE_META: Record<ResultTone, { color: string; icon: string; label: string }> = {
  positive: { color: SUCCESS, icon: '✅', label: '收获颇丰' },
  negative: { color: DANGER, icon: '⚠️', label: '结果不利' },
  neutral: { color: TEXT_MUTED, icon: '➖', label: '无显著变化' },
};

/** 事件所处阶段（gamePhase）标签 */
const PHASE_META: Record<string, { label: string; color: string }> = {
  hs_season: { label: '冬季校队', color: ACCENT_BLUE },
  hs_aau: { label: '夏季 AAU', color: ACCENT },
  regular_season: { label: '常规赛', color: TEXT_SECONDARY },
  playoffs: { label: '季后赛', color: WARNING },
  offseason: { label: '休赛期', color: TEXT_MUTED },
};

export interface EventCardProps {
  /**
   * 事件结果卡在「本年度事件已全部处理」时需要玩家确认一次以关闭模态框，
   * 否则模态会一直挡着「推进赛季」按钮。由外层 CareerHub 记录已读结果。
   */
  onResultDismiss?: () => void;
}

export const EventCard: React.FC<EventCardProps> = ({ onResultDismiss }) => {
  const activeEvent = useGameStore(s => s.activeEvent);
  const lastEventResult = useGameStore(s => s.lastEventResult);
  const resolveEvent = useGameStore(s => s.resolveEvent);
  const nextEvent = useGameStore(s => s.nextEvent);
  const allEventsResolved = useGameStore(s => s.allEventsResolved);
  const player = useGameStore(s => s.player);

  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  // 用单一 state 管理卡片的 key（用于触发重渲染动画）
  const [cardKey, setCardKey] = useState(0);
  // 用 ref 追踪上一次渲染的事件 ID，避免重复触发动画
  const lastEventIdRef = useRef<string | null>(null);

  // 核心：仅当 activeEvent 的 id 真正变化时才更新 key 和重置选中态
  // 避免因 store 引用变化导致的虚假"变化"
  useEffect(() => {
    const currentId = activeEvent?.id ?? null;
    if (currentId !== lastEventIdRef.current) {
      lastEventIdRef.current = currentId;
      if (currentId) {
        setSelectedIndex(null);
        setCardKey(k => k + 1);
      }
    }
  }, [activeEvent]);

  const handleChoice = useCallback((index: number) => {
    setSelectedIndex(index);
    // 2026-08-25 修复：原代码用 requestAnimationFrame 包裹 resolveEvent，导致部分设备上
    // 状态切换有 1 帧延迟，玩家快速连点时多次点击落到同一选项上感觉"点不动"。
    // 直接同步触发 store 更新，确保点击后下一帧立即切到结果展示卡。
    resolveEvent(index);
  }, [resolveEvent]);

  const handleNextEvent = useCallback(() => {
    if (allEventsResolved) return;
    setSelectedIndex(null);
    // 2026-08-25 同步：与 handleChoice 一致，移除 rAF 包裹，缩短响应延迟。
    nextEvent();
  }, [nextEvent, allEventsResolved]);

  // --- 无内容时不渲染 ---
  if (!activeEvent && !lastEventResult) return null;

  // --- 事件结果展示（当没有活跃事件但有结果时） ---
  if (!activeEvent && lastEventResult) {
    const tone = getResultTone(lastEventResult.appliedEffects, lastEventResult.success);
    const toneMeta = RESULT_TONE_META[tone];

    return (
      <div key={`result-${lastEventResult.eventName}-${cardKey}`} className="ev-card ev-result">
        <div className="ev-head">
          <span className="ev-emoji">{toneMeta.icon}</span>
          <div className="ev-head-text">
            <div className="ev-title">{lastEventResult.eventName} — 结果</div>
            <div className="ev-sub">你选择了「{lastEventResult.choiceText}」</div>
          </div>
          <span
            className="ev-badge"
            style={{
              background: tint(toneMeta.color, 0.12),
              borderColor: tint(toneMeta.color, 0.28),
              color: toneMeta.color,
            }}
          >
            {toneMeta.label}
          </span>
        </div>

        <div className="ev-effects">
          {lastEventResult.effects.length > 0 ? (
            <div className="ev-chip-row">
              {lastEventResult.effects.map((eff, i) => {
                const isNeg = eff.includes('⚠️') || eff.includes('惩罚') || eff.includes('不尽如人意') || /-\d/.test(eff);
                const isPos = /\+\d/.test(eff);
                const effColor = isNeg ? DANGER : isPos ? SUCCESS : TEXT_SECONDARY;
                return (
                  <span
                    key={i}
                    className="ev-chip"
                    style={{
                      background: tint(effColor, 0.1),
                      borderColor: tint(effColor, 0.22),
                      color: effColor,
                    }}
                  >
                    {eff}
                  </span>
                );
              })}
            </div>
          ) : !lastEventResult.success ? (
            <span className="ev-empty-text">挑战失败，未获得任何加成</span>
          ) : (
            <span className="ev-empty-text">无显著变化</span>
          )}
        </div>

        {lastEventResult.feedbacks && lastEventResult.feedbacks.length > 0 && (
          <div className="ev-feedbacks">
            {lastEventResult.feedbacks.map((fb, i) => (
              <span key={i} className="ev-feedback">
                {fb}
              </span>
            ))}
          </div>
        )}

        {!allEventsResolved ? (
          <button className="ev-next-btn" onClick={handleNextEvent}>
            继续 →
          </button>
        ) : (
          <>
            <div className="ev-done-hint">本年度事件已全部处理，请推进赛季</div>
            {onResultDismiss && (
              <button className="ev-next-btn" onClick={onResultDismiss}>
                知道了
              </button>
            )}
          </>
        )}
      </div>
    );
  }

  // --- 事件选择卡片 ---
  if (!activeEvent) return null;

  const rarityColor = RARITY_COLORS[activeEvent.rarity] || RARITY_COLORS.common;
  const rarityName = RARITY_NAMES[activeEvent.rarity] || activeEvent.rarity;
  const categoryName = CATEGORY_NAMES[activeEvent.category] || activeEvent.category;
  const phaseMeta = activeEvent.gamePhase ? PHASE_META[activeEvent.gamePhase] : undefined;

  return (
    <div key={cardKey} className="ev-card ev-choice-card">
      <div className="ev-head">
        <div className="ev-head-left">
          <span className="ev-emoji">{activeEvent.isGood ? '🎉' : '⚠️'}</span>
          <span
            className="ev-badge"
            style={{
              background: tint(ACCENT_BLUE, 0.1),
              borderColor: tint(ACCENT_BLUE, 0.24),
              color: ACCENT_BLUE,
            }}
          >
            {categoryName}
          </span>
          {phaseMeta && (
            <span
              className="ev-badge"
              style={{
                background: tint(phaseMeta.color, 0.08),
                borderColor: tint(phaseMeta.color, 0.22),
                color: phaseMeta.color,
              }}
            >
              {phaseMeta.label}
            </span>
          )}
        </div>
        <span
          className="ev-badge"
          style={{
            background: tint(rarityColor, 0.1),
            borderColor: tint(rarityColor, 0.26),
            color: rarityColor,
          }}
        >
          {rarityName}
        </span>
      </div>

      <div className="ev-title ev-title-lg">{activeEvent.name}</div>
      <div className="ev-desc">{activeEvent.description}</div>

      <div className="ev-choices">
        {activeEvent.choices.map((choice, i) => {
          // 条件判断：condition 为 false 则隐藏选项
          if (choice.condition && player && !choice.condition(player)) {
            return null;
          }

          let meetsRequirements = true;
          const missingAttrs: string[] = [];
          if (choice.requirements && player) {
            for (const req of choice.requirements) {
              if (player.attributes[req.attr] < req.min) {
                meetsRequirements = false;
                missingAttrs.push(`${CORE_ATTRIBUTE_NAMES[req.attr]}≥${req.min}`);
              }
            }
          }

          // 动态概率：dynamicProb 优先，否则降级为静态 probability。
          // 2026-12-04：判定层已去掉隐藏的 +10% 乐观偏置（见 utils/eventProb.ts），
          // 展示值现在就是真实成功率。这里只做 0~1 归一化与百分数写法兼容。
          const rawProb = choice.dynamicProb && player
            ? choice.dynamicProb(player)
            : (choice.probability ?? 0);
          const normalizedProb = Number.isFinite(rawProb)
            ? (rawProb > 1 ? rawProb / 100 : rawProb)
            : 1;
          const displayProbNum = Math.max(0, Math.min(1, normalizedProb));
          const displayProb = `${Math.round(displayProbNum * 100)}%`;
          const probColor = displayProbNum >= 0.7 ? SUCCESS : displayProbNum >= 0.4 ? WARNING : DANGER;
          const isSelected = selectedIndex === i;

          return (
            <button
              key={i}
              onClick={() => {
                if (meetsRequirements) handleChoice(i);
              }}
              disabled={!meetsRequirements}
              className={`ev-choice${isSelected ? ' ev-choice--selected' : ''}${!meetsRequirements ? ' ev-choice--locked' : ''}`}
            >
              <span className="ev-choice-text">
                {typeof choice.text === 'function' ? (player ? choice.text(player) : '') : choice.text}
              </span>
              <div className="ev-choice-side">
                {!meetsRequirements && (
                  <span className="ev-req">需要 {missingAttrs.join(', ')}</span>
                )}
                <span
                  className="ev-prob"
                  style={{
                    background: tint(probColor, 0.1),
                    borderColor: tint(probColor, 0.24),
                    color: probColor,
                  }}
                >
                  {displayProb}
                </span>
                {meetsRequirements && <span className="ev-arrow">→</span>}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};
