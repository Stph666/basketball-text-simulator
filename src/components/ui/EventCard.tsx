import React, { useState, useCallback, useEffect, useRef } from 'react';
import { useGameStore } from '../../store/gameStore';
import { CORE_ATTRIBUTE_NAMES } from '../../types';
import type { EventEffect } from '../../types';

const ACCENT = '#ff6b35';
const ACCENT_BLUE = '#00d4ff';
const SUCCESS = '#4ade80';
const WARNING = '#fbbf24';
const DANGER = '#ef4444';
const TEXT_PRIMARY = '#f1f5f9';
const TEXT_SECONDARY = '#94a3b8';
const TEXT_MUTED = '#64748b';
const BORDER = 'rgba(255, 255, 255, 0.1)';
const RADIUS = 12;

const RARITY_COLORS: Record<string, string> = {
  common: '#94a3b8',
  uncommon: '#4ade80',
  rare: '#00d4ff',
  epic: '#a78bfa',
  legendary: '#fbbf24',
};

const RARITY_NAMES: Record<string, string> = {
  common: '普通',
  uncommon: '罕见',
  rare: '稀有',
  epic: '史诗',
  legendary: '传说',
};

const CATEGORY_NAMES: Record<string, string> = {
  on_court: '场上',
  off_court: '场下',
  health: '健康',
  career: '生涯',
  financial: '经济',
  media: '媒体',
  team: '球队',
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

export const EventCard: React.FC = () => {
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
      <div key={`result-${lastEventResult.eventName}-${cardKey}`} style={{
        background: 'rgba(15, 20, 35, 0.9)',
        border: `1px solid ${toneMeta.color}44`,
        borderRadius: RADIUS,
        padding: '20px 24px',
        marginBottom: 16,
        animation: `ecSlideIn 0.35s ease-out`,
        animationFillMode: 'both',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 14 }}>
          <span style={{ fontSize: 24 }}>
            {toneMeta.icon}
          </span>
          <div>
            <div style={{ fontSize: 16, fontWeight: 700, color: TEXT_PRIMARY }}>
              {lastEventResult.eventName} — 结果
            </div>
            <div style={{ fontSize: 13, color: TEXT_SECONDARY, marginTop: 2 }}>
              你选择了「{lastEventResult.choiceText}」
            </div>
          </div>
          <span style={{
            marginLeft: 'auto',
            fontSize: 11,
            fontWeight: 700,
            padding: '2px 10px',
            borderRadius: 6,
            background: `${toneMeta.color}22`,
            color: toneMeta.color,
            border: `1px solid ${toneMeta.color}44`,
            whiteSpace: 'nowrap',
          }}>
            {toneMeta.label}
          </span>
        </div>

        <div style={{ marginBottom: 16 }}>
          {lastEventResult.effects.length > 0 ? (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {lastEventResult.effects.map((eff, i) => {
                const isNeg = eff.includes('⚠️') || eff.includes('惩罚') || eff.includes('不尽如人意') || /-\d/.test(eff);
                const isPos = /\+\d/.test(eff);
                let effColor: string;
                if (isNeg) effColor = DANGER;
                else if (isPos) effColor = SUCCESS;
                else effColor = TEXT_SECONDARY;
                return (
                  <span key={i} style={{
                    padding: '4px 10px',
                    borderRadius: 6,
                    fontSize: 12,
                    fontWeight: 500,
                    background: `${effColor}18`,
                    border: `1px solid ${effColor}28`,
                    color: effColor,
                  }}>
                    {eff}
                  </span>
                );
              })}
            </div>
          ) : !lastEventResult.success ? (
            <span style={{ fontSize: 13, color: TEXT_MUTED, fontStyle: 'italic' }}>
              挑战失败，未获得任何加成
            </span>
          ) : (
            <span style={{ fontSize: 13, color: TEXT_MUTED }}>无显著变化</span>
          )}
        </div>

        {lastEventResult.feedbacks && lastEventResult.feedbacks.length > 0 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4, marginBottom: 16 }}>
            {lastEventResult.feedbacks.map((fb, i) => (
              <span key={i} style={{
                padding: '6px 12px',
                borderRadius: 6,
                fontSize: 12,
                fontWeight: 500,
                background: 'rgba(167, 139, 250, 0.12)',
                border: '1px solid rgba(167, 139, 250, 0.25)',
                color: '#a78bfa',
                lineHeight: 1.5,
              }}>
                {fb}
              </span>
            ))}
          </div>
        )}

        {!allEventsResolved && (
          <button
            onClick={handleNextEvent}
            style={{
              width: '100%',
              padding: '10px 0',
              background: `${ACCENT}22`,
              border: `1px solid ${ACCENT}44`,
              borderRadius: 8,
              color: ACCENT,
              fontSize: 14,
              fontWeight: 600,
              cursor: 'pointer',
              transition: 'all 0.2s',
              fontFamily: "'Noto Sans SC', sans-serif",
            }}
            onMouseEnter={e => {
              (e.currentTarget as HTMLButtonElement).style.background = `${ACCENT}33`;
            }}
            onMouseLeave={e => {
              (e.currentTarget as HTMLButtonElement).style.background = `${ACCENT}22`;
            }}
          >
            继续 →
          </button>
        )}
        {allEventsResolved && (
          <div style={{
            textAlign: 'center',
            padding: '10px',
            color: TEXT_MUTED,
            fontSize: 13,
            fontStyle: 'italic',
          }}>
            本年度事件已全部处理，请推进赛季
          </div>
        )}
      </div>
    );
  }

  // --- 事件选择卡片 ---
  if (!activeEvent) return null;

  const rarityColor = RARITY_COLORS[activeEvent.rarity] || RARITY_COLORS.common;
  const rarityName = RARITY_NAMES[activeEvent.rarity] || activeEvent.rarity;
  const categoryName = CATEGORY_NAMES[activeEvent.category] || activeEvent.category;

  return (
    <div
      key={cardKey}
      style={{
        background: 'rgba(15, 20, 35, 0.9)',
        border: `1px solid ${rarityColor}33`,
        borderRadius: RADIUS,
        padding: '20px 24px',
        marginBottom: 16,
        animation: `ecSlideIn 0.35s ease-out`,
        animationFillMode: 'both',
      }}
    >
      <div style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: 12,
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span style={{ fontSize: 22 }}>
            {activeEvent.isGood ? '🎉' : '⚠️'}
          </span>
          <span style={{
            fontSize: 11,
            fontWeight: 600,
            padding: '2px 8px',
            borderRadius: 8,
            background: `${ACCENT_BLUE}22`,
            border: `1px solid ${ACCENT_BLUE}44`,
            color: ACCENT_BLUE,
          }}>
            {categoryName}
          </span>
        </div>
        <span style={{
          fontSize: 11,
          fontWeight: 700,
          padding: '3px 10px',
          borderRadius: 8,
          background: `${rarityColor}22`,
          border: `1px solid ${rarityColor}44`,
          color: rarityColor,
        }}>
          {rarityName}
        </span>
      </div>

      {(() => {
        const phase = activeEvent.gamePhase;
        if (!phase) return null;
        const PHASE_META: Record<string, { label: string; color: string }> = {
          hs_season: { label: '冬季校队', color: ACCENT_BLUE },
          hs_aau: { label: '夏季 AAU', color: ACCENT },
          regular_season: { label: '常规赛', color: TEXT_SECONDARY },
          playoffs: { label: '季后赛', color: WARNING },
          offseason: { label: '休赛期', color: TEXT_MUTED },
        };
        const meta = PHASE_META[phase];
        if (!meta) return null;
        return (
          <div style={{
            display: 'inline-flex', alignItems: 'center', gap: 6,
            padding: '3px 10px', borderRadius: 999, marginBottom: 10,
            fontSize: 12, fontWeight: 600, color: meta.color,
            border: `1px solid ${meta.color}`, background: 'transparent',
          }}>
            {meta.label}
          </div>
        );
      })()}

      <div style={{
        fontSize: 18,
        fontWeight: 700,
        color: TEXT_PRIMARY,
        marginBottom: 8,
        lineHeight: 1.4,
      }}>
        {activeEvent.name}
      </div>

      <div style={{
        fontSize: 13,
        color: TEXT_SECONDARY,
        marginBottom: 16,
        lineHeight: 1.6,
      }}>
        {activeEvent.description}
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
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
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '12px 16px',
                background: !meetsRequirements
                  ? 'rgba(255, 255, 255, 0.02)'
                  : isSelected
                    ? 'rgba(255, 107, 53, 0.12)'
                    : 'rgba(255, 255, 255, 0.05)',
                border: `1px solid ${!meetsRequirements ? 'rgba(255, 255, 255, 0.04)' : BORDER}`,
                borderRadius: 8,
                color: !meetsRequirements ? TEXT_MUTED : TEXT_PRIMARY,
                fontFamily: "'Noto Sans SC', sans-serif",
                fontSize: 13,
                fontWeight: 500,
                cursor: meetsRequirements ? 'pointer' : 'not-allowed',
                textAlign: 'left' as const,
                transition: 'all 0.2s',
                opacity: !meetsRequirements ? 0.45 : 1,
              }}
              onMouseEnter={e => {
                if (meetsRequirements) {
                  (e.currentTarget as HTMLButtonElement).style.borderColor = ACCENT;
                  (e.currentTarget as HTMLButtonElement).style.background = 'rgba(255, 107, 53, 0.08)';
                }
              }}
              onMouseLeave={e => {
                if (meetsRequirements) {
                  (e.currentTarget as HTMLButtonElement).style.borderColor = BORDER;
                  (e.currentTarget as HTMLButtonElement).style.background = 'rgba(255, 255, 255, 0.05)';
                }
              }}
            >
              <span style={{ flex: 1, marginRight: 12 }}>
                {typeof choice.text === 'function' ? (player ? choice.text(player) : '') : choice.text}
              </span>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
                {!meetsRequirements && (
                  <span style={{ fontSize: 11, color: DANGER, fontWeight: 600 }}>
                    需要 {missingAttrs.join(', ')}
                  </span>
                )}
                <span style={{
                  fontSize: 11,
                  fontWeight: 700,
                  padding: '2px 8px',
                  borderRadius: 6,
                  background: `${probColor}22`,
                  color: probColor,
                  border: `1px solid ${probColor}44`,
                  whiteSpace: 'nowrap',
                }}>
                  {displayProb}
                </span>
                {meetsRequirements && (
                  <span style={{ color: TEXT_MUTED, fontSize: 12 }}>→</span>
                )}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};