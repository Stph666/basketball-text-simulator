import React, { useState, useEffect } from 'react';
import { useGameStore } from '../../store/gameStore';
import { useShallow } from 'zustand/react/shallow';
import {
  CORE_ATTRIBUTES, CORE_ATTRIBUTE_NAMES, META_ATTRIBUTE_NAMES,
  CBA_TEAMS, NBA_TEAMS, EUROLEAGUE_TEAMS, AVAILABLE_ASSETS, COLLEGES_US,
} from '../../config/game-data';
import type { CoreAttribute, MetaAttribute, CareerStage, TrainingFocusCategory } from '../../types';
import { TRAINING_FOCUS_CATEGORIES, TRAINING_FOCUS_NAMES } from '../../types';
import { EventCard } from '../ui/EventCard';
import { describeCompetitionResult } from '../../utils/seasonCompetition';
import { calculateTeamChampionProb } from '../../utils/simulation';
import { formatWealth } from '../../utils/format';
import { sumTrainingFocus } from '../../utils/training';
import { sumAssetAnnualCost, sumAssetDividend } from '../../utils/careerStats';
import { getAssetLockState } from '../../utils/assets';
import { calculateMoraleMultiplier } from '../../utils/progression';
import type { LastEventResult } from '../../utils/careerCore';
import { getPotentialGrade } from '../../utils/player';

const POSITION_EMOJI: Record<string, string> = {
  PG: '🏃', SG: '🎯', SF: '⚡', PF: '💪', C: '🏔️',
};

const STAGE_NAMES: Record<CareerStage, string> = {
  highSchool: '高中',
  college: '大学',
  youth_2nd: 'CBA二队',
  cba: 'CBA职业',
  draft: '选秀',
  nbaRookie: 'NBA新秀',
  nba: 'NBA',
  euroleague: '欧洲联赛',
  freeAgent: '自由球员',
  retired: '退役',
};

// ========== 新闻简报分类（2026-08-25 引入） ==========
// 设计目的：让滚动播报按消息类型差异化展示（奖项金色、数据蓝色、新闻灰色、荣誉分隔行）。
// 扩展方式：newsBriefing 是 string[]，输出方在 generateNewsBriefing 末尾按需追加带 emoji 前缀的文本，
// 本函数按 emoji 命中规则做轻量分类。**新增类型只需在 NEWS_TYPE_RULES 加一行**：
//   - 包含某 emoji → 匹配对应 type/icon
//   - 形如 `--- XXX ---` → 视为分隔行（section header）
type NewsType = 'award' | 'data' | 'news' | 'section';

interface NewsItem {
  type: NewsType;
  icon: string;
  text: string;
}

const NEWS_TYPE_RULES: Array<{ emoji: string; type: NewsType; icon: string }> = [
  { emoji: '🏆', type: 'award', icon: '🏆' },
  { emoji: '📊', type: 'data', icon: '📊' },
  { emoji: '🎓', type: 'data', icon: '🎓' },
  { emoji: '💰', type: 'data', icon: '💰' },
];

function classifyNewsItem(raw: string): NewsItem {
  const text = raw.trim();
  // 分隔行：`--- XXX ---` 形式
  if (/^---/.test(text) && /---$/.test(text)) {
    return { type: 'section', icon: '📌', text: text.replace(/^---\s*|\s*---$/g, '') };
  }
  // 按 emoji 前缀匹配分类
  for (const rule of NEWS_TYPE_RULES) {
    if (text.includes(rule.emoji)) {
      return { type: rule.type, icon: rule.icon, text };
    }
  }
  // 默认：普通新闻
  return { type: 'news', icon: '📰', text };
}

function getAttrColor(v: number) {
  if (v >= 80) return '#34c759';
  if (v >= 60) return '#ff9f0a';
  if (v >= 40) return '#ff6b35';
  return '#ff3b30';
}

function getOvrColor(v: number) {
  if (v >= 90) return '#fbbf24';
  if (v >= 80) return '#a78bfa';
  if ( v >= 70) return '#0071e3';
  if ( v >= 60) return '#34c759';
  return '#86868b';
}

function formatSalary(s: number) {
  if (s >= 1_000_000) return `$${(s / 1_000_000).toFixed(1)}M`;
  if (s >= 1_000)     return `$${(s / 1_000).toFixed(0)}K`;
  return `$${s}`;
}

// formatWealth 已统一收敛到 utils/format（DECOUPLING 批1）
// ============================================================
// 阶段弹窗 1:精力分配(高中校园线首次进入)
// ============================================================
const EnergyFocusModal: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const player = useGameStore(s => s.player)!;
  const setEnergyFocus = useGameStore(s => s.setEnergyFocus);
  const [picked, setPicked] = useState<'academic' | 'balanced' | 'hoops'>(player.energyFocus);

  const options: { key: 'academic' | 'balanced' | 'hoops'; label: string; desc: string; color: string }[] = [
    { key: 'academic', label: '偏文化课',  desc: '文化分 +30% · 训练效率 -25%', color: '#a78bfa' },
    { key: 'balanced', label: '均衡发展',  desc: '文化分与训练保持正常效率',     color: '#34c759' },
    { key: 'hoops',    label: '偏篮球训练', desc: '训练效率 +30% · 文化分 -25%', color: '#ff6b35' },
  ];

  return (
    <div className="phase-modal-overlay" onClick={onClose}>
      <div className="phase-modal" onClick={e => e.stopPropagation()}>
        <div className="phase-modal-head">
          <div className="phase-modal-emoji">📚</div>
          <h3>本学年精力分配</h3>
          <p>进入高中阶段,先决定这一年怎么用你的精力。一年只能选一次。</p>
        </div>
        <div className="phase-options">
          {options.map(opt => {
            const active = picked === opt.key;
            return (
              <button
                key={opt.key}
                className={`phase-option ${active ? 'active' : ''}`}
                onClick={() => setPicked(opt.key)}
                style={{ '--opt-color': opt.color } as React.CSSProperties}
              >
                <div className="phase-option-label">{opt.label}</div>
                <div className="phase-option-desc">{opt.desc}</div>
              </button>
            );
          })}
        </div>
        <div className="phase-modal-foot">
          <button
            className="btn btn-primary btn-lg"
            onClick={() => { setEnergyFocus(picked); onClose(); }}
          >
            确认分配
          </button>
        </div>
      </div>
    </div>
  );
};

// ============================================================
// 阶段弹窗 2:训练侧重(任何职业阶段首次进入)
// ============================================================
const TrainingFocusModal: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const trainingFocus = useGameStore(s => s.trainingFocus);
  const updateTrainingFocus = useGameStore(s => s.updateTrainingFocus);
  const [local, setLocal] = useState<Record<TrainingFocusCategory, number>>(trainingFocus);

  const total = sumTrainingFocus(local);
  const remaining = 100 - total;
  const canSave = total === 100;

  const handleAdjust = (cat: TrainingFocusCategory, delta: number) => {
    const next = local[cat] + delta;
    if (next < 0 || next > 100) return;
    const trial: Record<TrainingFocusCategory, number> = { ...local, [cat]: next };
    if (sumTrainingFocus(trial) > 100) return;
    setLocal(trial);
  };

  const colors: Record<TrainingFocusCategory, string> = {
    skills: '#0071e3', athleticism: '#34c759', defense: '#a78bfa', rest: '#ff9f0a',
  };

  return (
    <div className="phase-modal-overlay" onClick={onClose}>
      <div className="phase-modal phase-modal-wide" onClick={e => e.stopPropagation()}>
        <div className="phase-modal-head">
          <div className="phase-modal-emoji">🏋️</div>
          <h3>本阶段训练侧重</h3>
          <p>把 100 点精力分配到 4 个训练类别。本阶段内可随时再调整,不影响赛程。</p>
        </div>
        <div className="tf-list">
          {TRAINING_FOCUS_CATEGORIES.map(cat => {
            const w = local[cat];
            return (
              <div key={cat} className="tf-row">
                <span className="tf-label">{TRAINING_FOCUS_NAMES[cat]}</span>
                <button className="tf-btn" onClick={() => handleAdjust(cat, -5)}>−</button>
                <div className="tf-track">
                  <div className="tf-fill" style={{ width: `${w}%`, background: colors[cat] }} />
                </div>
                <span className="tf-value">{w}</span>
                <button className="tf-btn" onClick={() => handleAdjust(cat, 5)}>+</button>
              </div>
            );
          })}
        </div>
        <div className={`tf-remaining ${remaining === 0 ? 'zero' : ''}`}>
          剩余可分配: <b>{remaining}</b>
        </div>
        <div className="phase-modal-foot">
          <button
            className="btn btn-primary btn-lg"
            disabled={!canSave}
            onClick={() => { updateTrainingFocus(local); onClose(); }}
          >
            保存侧重
          </button>
        </div>
      </div>
    </div>
  );
};

// ============================================================
// 资产配置面板(常驻入口:左侧栏"个人财富"按钮主动打开,不再阶段强制弹窗)
// ============================================================
const AssetPanel: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const player = useGameStore(s => s.player)!;
  const buyAsset = useGameStore(s => s.buyAsset);
  const sellAsset = useGameStore(s => s.sellAsset);
  const [fundInput, setFundInput] = useState('');

  // 打开资产面板时锁定背景滚动,关闭后恢复(防止滚动穿透到主界面)
  useEffect(() => {
    document.body.classList.add('modal-open');
    return () => { document.body.classList.remove('modal-open'); };
  }, []);

  const totalAnnual = sumAssetAnnualCost(player.assets);
  const totalDividend = sumAssetDividend(player.assets);
  const fundAmount = Math.floor(Number(fundInput) * 10000); // 万 → 元

  // 退役基金单独处理（不在 assets 数组，用 retirementFund 累计）
  const retirementDef = AVAILABLE_ASSETS.find(a => a.type === 'retirement');

  return (
    <div className="phase-modal-overlay" onClick={onClose}>
      <div className="phase-modal phase-modal-wide" onClick={e => e.stopPropagation()}>
        <div className="phase-modal-head">
          <div className="phase-modal-emoji">💼</div>
          <h3>资产配置</h3>
          <p>管理名下资产。首付一次性扣除，维护费每年赛季结算自动缴纳，有分红的资产会持续返现。</p>
          <div className="phase-modal-wealth">
            当前资金: <b>{formatWealth(player.wealth)}</b>
            {totalAnnual > 0 && (
              <span className="ar-annual"> · 年维护 <b>-{formatWealth(totalAnnual)}</b></span>
            )}
            {totalDividend > 0 && (
              <span className="ar-annual ar-dividend"> · 年分红 <b>+{formatWealth(totalDividend)}</b></span>
            )}
          </div>
        </div>

        {/* 退役规划基金（玩家主动投入） */}
        {retirementDef && (
          <div className="ar-section ar-retirement">
            <div className="ar-section-title">退役规划基金</div>
            <div className="ar-retirement-row">
              <div className="ar-retirement-info">
                <div>{retirementDef.desc}</div>
                <div className="ar-retirement-current">
                  已累计: <b>{formatWealth(player.retirementFund)}</b>（年化 5%，退役时一次性返还）
                </div>
              </div>
              <div className="ar-retirement-actions">
                <input
                  className="ar-fund-input"
                  type="number"
                  min="0"
                  placeholder="投入金额（万）"
                  value={fundInput}
                  onChange={e => setFundInput(e.target.value)}
                />
                <button
                  className="btn btn-sm btn-success"
                  disabled={!fundAmount || player.wealth < fundAmount}
                  onClick={() => { buyAsset('retirement_fund', fundAmount); setFundInput(''); }}
                >
                  {player.wealth < fundAmount ? '资金不足' : '投入'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* 已购资产（含出售） */}
        {player.assets.length > 0 && (
          <div className="ar-section">
            <div className="ar-section-title">已购资产</div>
            {player.assets.map(a => (
              <div key={a.id} className="ar-owned">
                <div className="ar-owned-info">
                  <span className="ar-owned-name">{a.name}</span>
                  <span className="ar-cost">
                    {a.annualCost > 0 ? `-${formatWealth(a.annualCost)}/年` : '无维护'}
                    {a.dividend ? ` · +${formatWealth(a.dividend)}/年` : ''}
                  </span>
                </div>
                {a.sellable && (
                  <button
                    className="btn btn-sm btn-secondary"
                    onClick={() => sellAsset(a.id)}
                  >
                    出售
                  </button>
                )}
              </div>
            ))}
          </div>
        )}

        {/* 资产商店 */}
        <div className="ar-section">
          <div className="ar-section-title">资产商店</div>
          {AVAILABLE_ASSETS.filter(a => a.type !== 'retirement').map(asset => {
            const owned = player.assets.some(a => a.id === asset.id);
            const canAfford = player.wealth >= asset.upfrontCost;
            // 2026-12-04 可玩性改造（反馈 #4）：资产有阶段门槛，未达成的显示锁定原因
            const lock = getAssetLockState(player, asset);
            const buyable = !owned && canAfford && lock.unlocked;
            return (
              <div key={asset.id} className={`ar-item ${owned ? 'owned' : ''} ${!buyable && !owned ? 'locked' : ''}`}>
                <div className="ar-item-row">
                  <div>
                    <div className="ar-item-name">
                      {asset.name}
                      {asset.perkDesc && (
                        <span className="ar-item-perk">{asset.perkDesc}</span>
                      )}
                    </div>
                    <div className="ar-item-desc">{asset.desc}</div>
                    <div className="ar-item-costs">
                      首付 <b>{formatWealth(asset.upfrontCost)}</b>
                      <span className="ar-cost-sep">·</span>
                      维护 <b>{asset.annualCost > 0 ? formatWealth(asset.annualCost) + '/年' : '无'}</b>
                      {asset.dividend ? (
                        <>
                          <span className="ar-cost-sep">·</span>
                          分红 <b className="ar-dividend">+{formatWealth(asset.dividend)}/年</b>
                        </>
                      ) : null}
                    </div>
                    {!owned && !lock.unlocked && (
                      <div className="ar-item-lock">🔒 解锁条件：{lock.reason}</div>
                    )}
                  </div>
                  <button
                    className={`btn btn-sm ${buyable ? 'btn-success' : 'btn-secondary'}`}
                    disabled={!buyable}
                    onClick={() => buyAsset(asset.id)}
                  >
                    {owned ? '已拥有' : !lock.unlocked ? '未解锁' : !canAfford ? '资金不足' : '购买'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        <div className="phase-modal-foot">
          <button className="btn btn-secondary btn-lg" onClick={onClose}>
            关闭
          </button>
        </div>
      </div>
    </div>
  );
};

// ============================================================
// 阶段触发器:监听 careerStage 变化,在合适时机弹 modal
// ============================================================
const PhaseTrigger: React.FC = () => {
  const player = useGameStore(s => s.player);
  const [modal, setModal] = useState<'energy' | 'training' | 'asset' | null>(null);
  const [dismissed, setDismissed] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (!player) return;
    if (player.careerStage === 'retired') return;
    if (modal) return;

    // 高中校园线（仅国内）→ 精力分配。美国高中无文化分概念，不弹此 modal（Phase 0 修复）
    if (player.careerStage === 'highSchool' && player.developmentRoute === 'campus' && player.origin.region === 'china') {
      const key = `energy-${player.currentSeason}`;
      if (!dismissed.has(key)) {
        setModal('energy');
        return;
      }
    }

    // 任何职业阶段(非高中且非退役) → 训练侧重
    const professionalStages: CareerStage[] = ['college', 'youth_2nd', 'cba', 'nbaRookie', 'nba', 'euroleague', 'freeAgent'];
    if (professionalStages.includes(player.careerStage)) {
      const key = `training-${player.careerStage}`;
      if (!dismissed.has(key)) {
        setModal('training');
        return;
      }
    }
  }, [player?.careerStage, player?.currentSeason, modal, dismissed]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!modal) return null;

  const close = () => {
    setDismissed(prev => {
      const next = new Set(prev);
      if (modal === 'energy')   next.add(`energy-${player!.currentSeason}`);
      if (modal === 'training') next.add(`training-${player!.careerStage}`);
      return next;
    });
    setModal(null);
  };

  if (modal === 'energy')   return <EnergyFocusModal   onClose={close} />;
  if (modal === 'training') return <TrainingFocusModal onClose={close} />;
  return null;
};

// ============================================================
// 主组件
// ============================================================
export const CareerHub: React.FC = () => {
  const {
    player, activeEvent, yearEvents, eventIndex, allEventsResolved,
    lastEventResult,
    stageTransition, draftResult, showDraft, showFreeAgency,
    seasonJustCompleted, seasonResult,
    showCollegeOffers, showCbaYouth,
    newsBriefing, seasonHonorsPopup, awardRaces,
    startCareer, advanceSeason, handleDraft,
    acceptOffer, setScreen, handleFreeAgency,
    acceptCollegeOffer, acceptCollegeOfferById, setVerbalCommitment, clearVerbalCommitment,
    acceptFallbackCollege, endCareerScrew, chooseCbaYouthTeam,
    clearDraftResult, dismissSeasonHonors, retire,
  } = useGameStore(useShallow(s => ({
    player: s.player, activeEvent: s.activeEvent, yearEvents: s.yearEvents, eventIndex: s.eventIndex, allEventsResolved: s.allEventsResolved,
    lastEventResult: s.lastEventResult,
    stageTransition: s.stageTransition, draftResult: s.draftResult, showDraft: s.showDraft, showFreeAgency: s.showFreeAgency,
    seasonJustCompleted: s.seasonJustCompleted, seasonResult: s.seasonResult,
    showCollegeOffers: s.showCollegeOffers, showCbaYouth: s.showCbaYouth,
    newsBriefing: s.newsBriefing, seasonHonorsPopup: s.seasonHonorsPopup, awardRaces: s.awardRaces,
    startCareer: s.startCareer, advanceSeason: s.advanceSeason, handleDraft: s.handleDraft,
    acceptOffer: s.acceptOffer, setScreen: s.setScreen, handleFreeAgency: s.handleFreeAgency,
    acceptCollegeOffer: s.acceptCollegeOffer, acceptCollegeOfferById: s.acceptCollegeOfferById,
    setVerbalCommitment: s.setVerbalCommitment, clearVerbalCommitment: s.clearVerbalCommitment,
    acceptFallbackCollege: s.acceptFallbackCollege, endCareerScrew: s.endCareerScrew, chooseCbaYouthTeam: s.chooseCbaYouthTeam,
    clearDraftResult: s.clearDraftResult, dismissSeasonHonors: s.dismissSeasonHonors, retire: s.retire,
  })));

  const [recruitOpen, setRecruitOpen] = useState(false);

  const [showAssetPanel, setShowAssetPanel] = useState(false);

  /**
   * 已读过的「事件结果」对象引用。store 的 advanceSeason 不会清空 lastEventResult，
   * 若不记住已读结果，推进新赛季后会把上一季最后一条结果重新弹出来。
   * 用对象引用比较（每次 resolveEvent 都会生成新对象），比字符串指纹更精确。
   */
  const [dismissedResult, setDismissedResult] = useState<LastEventResult | null>(null);

  // 是否处于其它模态流程（选秀/报价/自由市场/转会等），用于避免事件弹窗叠层
  const busy = !!player && (
    showFreeAgency || player.isFreeAgent ||
    showDraft || showCollegeOffers || showCbaYouth ||
    stageTransition || !!draftResult
  );

  // 与下面各 render 函数的显示条件严格一一对应（防止遮罩层空着却挡住页面）
  const hasFlowModal = !!player && (
    (showCollegeOffers && !!player.collegeOffers) ||
    (recruitOpen && !!player.usRecruit) ||
    showDraft || !!draftResult || showCbaYouth ||
    (showFreeAgency || (player.isFreeAgent && !player.contract)) ||
    (stageTransition && !showDraft && !showFreeAgency && !showCollegeOffers && !showCbaYouth)
  );

  /**
   * 阶段弹窗（PhaseTrigger 的精力分配/训练重点、资产配置面板）是否正在显示。
   * 这些都渲染在 DOM 里而不是 store 里，用 MutationObserver 观察 `.phase-modal-overlay`
   * 是否挂载，避免「精力分配」和「事件」两个模态同时叠在屏幕上。
   */
  const [phaseModalOpen, setPhaseModalOpen] = useState(false);
  useEffect(() => {
    const sync = () => setPhaseModalOpen(!!document.querySelector('.phase-modal-overlay'));
    sync();
    const observer = new MutationObserver(sync);
    observer.observe(document.body, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, []);

  // 事件模态：有事件待选择，或有结果待确认（且不是已读结果）
  // 与「赛季荣誉」「阶段弹窗」互斥，避免多层模态叠加
  const showEventModal = !busy && !hasFlowModal && !phaseModalOpen
    && !(seasonHonorsPopup && seasonHonorsPopup.length > 0)
    && (!!activeEvent || (!!lastEventResult && lastEventResult !== dismissedResult));

  // 模态打开时锁背景滚动（复用全局 body.modal-open）
  useEffect(() => {
    if (!showEventModal) return;
    document.body.classList.add('modal-open');
    return () => {
      document.body.classList.remove('modal-open');
    };
  }, [showEventModal]);

  if (!player) return null;

  const positionEmoji = POSITION_EMOJI[player.position] || '🏀';
  const stageName = player.careerStage === 'college'
    ? (player.origin?.region === 'usa' ? '大学/NCAA' : '大学/CUBA')
    : STAGE_NAMES[player.careerStage];
  const ovrColor = getOvrColor(player.ovr);
  const routeName = player.developmentRoute === 'campus' ? '校园线'
                  : player.developmentRoute === 'youthTraining' ? '青训线' : '';

  const isNbaStage = player.careerStage === 'nbaRookie' || player.careerStage === 'nba';
  const seasonLabel = isNbaStage ? `NBA 第 ${player.currentSeason + 1} 年` : `第 ${player.currentSeason + 1} 年`;

  const totalEvents = yearEvents.length;
  const completedEvents = eventIndex;

  return (
    <div className="career-hub-screen">
      {seasonHonorsPopup && seasonHonorsPopup.length > 0 && (
        <div className="honors-overlay">
          <div className="honors-modal animate-in">
            <div style={{ fontSize: 48 }}>🏆</div>
            <h3>赛季荣誉</h3>
            <div className="honors-list">
              {seasonHonorsPopup.map((h, i) => (
                <div key={i} className="honors-item">{h.title}</div>
              ))}
            </div>
            {/* 2026-12-05 奖项评选明细：告诉你"在和谁争、差多少分"，
                而不是只丢一个结果。借鉴 PP 的全联盟排名揭晓节奏。 */}
            {awardRaces && awardRaces.length > 0 && (
              <div style={{ marginTop: 14, textAlign: 'left' }}>
                <div style={{ fontSize: 12, opacity: 0.6, marginBottom: 6 }}>
                  本赛季联盟评选（共 {awardRaces[0]?.poolSize ?? 0} 名候选人）
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                  {awardRaces.map(r => {
                    const inRace = r.userRank > 0;
                    const topGap = r.top[0] && !r.top[0].isUser
                      ? +(r.top[0].score - r.userScore).toFixed(1)
                      : 0;
                    return (
                      <div key={r.key} style={{
                        display: 'flex', alignItems: 'center', gap: 8,
                        padding: '6px 9px', borderRadius: 8,
                        background: r.won ? 'rgba(255, 200, 60, 0.16)' : 'rgba(255,255,255,0.05)',
                        border: r.won ? '1px solid rgba(255, 200, 60, 0.45)' : '1px solid transparent',
                      }}>
                        <span style={{ fontSize: 12, width: 96, flexShrink: 0, opacity: 0.85, whiteSpace: 'nowrap' }}>{r.label}</span>
                        <span style={{
                          fontSize: 12, fontWeight: 700, whiteSpace: 'nowrap',
                          color: r.won ? '#ffd166' : inRace ? 'var(--text)' : 'rgba(255,255,255,0.35)',
                        }}>
                          {inRace ? `#${r.userRank}` : '未进榜'}
                        </span>
                        {inRace && topGap > 0 && (
                          <span style={{ fontSize: 11, opacity: 0.55, whiteSpace: 'nowrap' }}>
                            差 {topGap} 分
                          </span>
                        )}
                        {r.won && <span style={{ fontSize: 11, color: '#ffd166', whiteSpace: 'nowrap' }}>获奖</span>}
                        {r.top[0] && (
                          <span style={{
                            fontSize: 11, opacity: 0.45, marginLeft: 'auto', minWidth: 0,
                            overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                          }}>
                            {r.top[0].name}
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
            <button className="btn btn-primary btn-lg" onClick={dismissSeasonHonors}>确认</button>
          </div>
        </div>
      )}

      {/* 阶段触发器挂载点 */}
      <PhaseTrigger />

      {/* 资产配置面板(主动打开,非强制弹窗) */}
      {showAssetPanel && <AssetPanel onClose={() => setShowAssetPanel(false)} />}

      <div className="career-hub-grid">
        {/* ===================== 左:球员档案 ===================== */}
        <aside className="career-sidebar">
          {/* 球员卡 */}
          <div className="card player-card-v2">
            <div className="pc-top">
              <div className="pc-avatar">{positionEmoji}</div>
              <div>
                <div className="ovr-badge-v2" style={{ background: `linear-gradient(135deg, ${ovrColor}, ${ovrColor}99)` }}>
                  <div className="ovr-label">OVR</div>
                  <div className="ovr-num">{player.ovr}</div>
                </div>
                <div
                  className="chip"
                  title="OVR 到达上限后，成长与事件属性收益衰减；季后赛蜕变等稀有事件可拔高上限"
                  style={{ marginTop: 6, cursor: 'help' }}
                >
                  上限 {player.potential} · {getPotentialGrade(player.potential)}
                  {player.potentialGrown ? ` · 已练出 +${player.potentialGrown}` : ''}
                </div>
              </div>
            </div>
            <div className="pc-name">
              {player.name}
              <span className="pc-jersey">#{player.jerseyNumber} · {player.position}</span>
            </div>
            <div className="pc-meta">
              {player.age} 岁 · {player.teamName || '自由身'}
            </div>
            <div className="pc-chips">
              <span className="chip chip-accent">{stageName}</span>
              {routeName && <span className="chip">{routeName}</span>}
              {player.careerStage === 'highSchool' && player.origin.region === 'china' && (
                <span className="chip chip-purple">文化 {Math.round(player.culturalScore)}</span>
              )}
            </div>
            {/* 美国高中路线：招募状态胶囊（星级 + 247排名 + Offer 数） */}
            {player.careerStage === 'highSchool' && player.origin.region === 'usa' && player.usRecruit && (
              <div className="pc-chips" style={{ marginTop: 8 }}>
                <span className="chip chip-gold">
                  {player.usRecruit.starRating ? `${'⭐'.repeat(player.usRecruit.starRating)} ${player.usRecruit.starRating}星高中生` : '未评级'}
                </span>
                {player.usRecruit.rank247 != null && (
                  <span className="chip chip-purple">247Sports 全美 #{player.usRecruit.rank247}</span>
                )}
                <span className="chip">已收 {player.usRecruit.receivedOffers.length} 份 Offer</span>
              </div>
            )}
            {player.careerStage === 'highSchool' && player.origin.region === 'usa' && player.usRecruit && (
              <button className="btn btn-secondary btn-sm" style={{ marginTop: 8 }} onClick={() => setRecruitOpen(true)}>
                🎓 查看招募（{player.usRecruit.receivedOffers.length}）
              </button>
            )}
            {player.contract && (
              <div className="pc-contract">
                {formatSalary(player.contract.salaryPerYear)}/年 · 余{player.contract.remainingYears}年{player.contract.isRookie ? ' · 新秀' : ''}
              </div>
            )}
            {player.draftPosition !== null && (
              <div className="chip chip-gold" style={{ marginTop: 8 }}>第 {player.draftPosition} 顺位</div>
            )}
          </div>

          {/* 速查数字格 */}
          <div className="card stat-quick">
            <StatCell label="出场" value={player.careerHistory.length > 0 ? player.careerHistory.reduce((a, s) => a + s.games, 0) : 0} />
            <StatCell label="场均得分" value={player.careerHistory.length > 0 ? player.careerHistory[player.careerHistory.length - 1].ppg : 0} digits={1} />
            <StatCell label="总得分" value={player.careerHistory.reduce((a, s) => a + s.ppg * s.games, 0)} digits={0} />
          </div>

          {/* meta 三条 */}
          <div className="card meta-card">
            <div className="card-title">人生状态</div>
            {(['fame', 'health', 'morale', 'purity'] as MetaAttribute[]).map(attr => {
              const val = player.metaAttributes[attr];
              const color = attr === 'fame' ? '#fbbf24' : attr === 'health' ? '#34c759'
                          : attr === 'morale' ? '#0071e3' : '#a78bfa';
              // 士气：显式标出训练效率倍率。士气对成长的影响藏在引擎里
              // （≥80 → ×1.2，<40 → ×0.7），只显示数字玩家无法理解其价值。
              const moraleMult = attr === 'morale' ? calculateMoraleMultiplier(player) : 1;
              return (
                <div
                  key={attr}
                  className="meta-bar-row"
                  title={attr === 'morale'
                    ? '士气影响训练效率：≥80 时 ×1.2，<40 时 ×0.7，40~80 为 ×1.0'
                    : undefined}
                >
                  <span className="meta-bar-label">{META_ATTRIBUTE_NAMES[attr]}</span>
                  <div className="meta-bar-track">
                    <div className="meta-bar-fill" style={{ width: `${val}%`, background: color }} />
                  </div>
                  <span className="meta-bar-value">
                    {Math.round(val)}
                    {attr === 'morale' && moraleMult !== 1 && (
                      <em
                        style={{
                          marginLeft: 4,
                          fontStyle: 'normal',
                          fontWeight: 600,
                          color: moraleMult > 1 ? '#34c759' : '#ff3b30',
                        }}
                      >
                        ×{moraleMult}
                      </em>
                    )}
                  </span>
                </div>
              );
            })}
            <div className="meta-bar-row meta-bar-wealth">
              <span className="meta-bar-label">个人财富</span>
              <span className="meta-bar-wealth-val">{formatWealth(player.wealth)}</span>
            </div>
            <button className="asset-entry-btn" onClick={() => setShowAssetPanel(true)}>
              💼 资产配置{player.assets.length > 0 ? ` · 持有 ${player.assets.length} 项` : ''}
            </button>
          </div>

          {/* 六维属性 */}
          <div className="card attr-card">
            <div className="card-title">六维属性</div>
            {CORE_ATTRIBUTES.map((attr: CoreAttribute) => {
              const val = player.attributes[attr];
              return (
                <div key={attr} className="attr-row">
                  <span className="attr-label">{CORE_ATTRIBUTE_NAMES[attr]}</span>
                  <div className="attr-track">
                    <div className="attr-fill" style={{ width: `${val}%`, background: getAttrColor(val) }} />
                  </div>
                  <span className="attr-value">{Math.round(val)}</span>
                </div>
              );
            })}
          </div>

          {/* 奖杯柜 */}
          <div className="card trophy-card">
            <div className="card-title">奖杯柜</div>
            {player.careerStats.championships +
             player.careerStats.mvpCount +
             player.careerStats.allStarSelections +
             player.careerStats.allNBAFirst +
             player.careerStats.dpoyCount +
             player.careerStats.scoringTitles === 0 ? (
              <div className="trophy-empty">
                <div className="trophy-emoji">🏆</div>
                <div>奖杯柜是空的</div>
              </div>
            ) : (
              <div className="trophy-list">
                {player.careerStats.championships > 0    && <span className="chip chip-gold">🏆×{player.careerStats.championships}</span>}
                {player.careerStats.mvpCount > 0          && <span className="chip chip-gold">MVP×{player.careerStats.mvpCount}</span>}
                {player.careerStats.allStarSelections>0  && <span className="chip">⭐×{player.careerStats.allStarSelections}</span>}
                {player.careerStats.allNBAFirst > 0      && <span className="chip">一阵×{player.careerStats.allNBAFirst}</span>}
                {player.careerStats.dpoyCount > 0        && <span className="chip">DPOY×{player.careerStats.dpoyCount}</span>}
                {player.careerStats.scoringTitles > 0    && <span className="chip">得分王×{player.careerStats.scoringTitles}</span>}
              </div>
            )}
          </div>

          {/* 重开 */}
          <button className="card restart-card" onClick={() => setScreen('mainMenu')}>
            <span className="restart-emoji">🔁</span>
            <div>
              <div className="restart-title">从头来过</div>
              <div className="restart-desc">暂停当前生涯,回到主菜单新建角色</div>
            </div>
          </button>
        </aside>

        {/* ===================== 右:主流程 ===================== */}
        <main className="career-main">
          {/* 工具栏:阶段 + 主操作 */}
          <div className="toolbar card">
            <div className="toolbar-left">
              <div className="toolbar-stage">
                <span className="toolbar-stage-name">{stageName}</span>
                <span className="toolbar-season">{seasonLabel}</span>
              </div>
              {player.careerStage !== 'retired' && (
                <div className="toolbar-events">
                  <span className="events-dot">
                    {activeEvent ? `事件 ${completedEvents + 1}/${totalEvents || 1}` :
                     allEventsResolved ? '事件清空' : '准备中'}
                  </span>
                  {totalEvents > 0 && (
                    <div className="toolbar-progress">
                      <div className="toolbar-progress-fill"
                        style={{ width: `${totalEvents === 0 ? 0 : (completedEvents / totalEvents) * 100}%` }} />
                    </div>
                  )}
                </div>
              )}
            </div>
            <div className="toolbar-right">
              {player.careerStage !== 'retired' && !busy && allEventsResolved && !activeEvent && (
                <>
                  <button className="btn btn-primary btn-xl career-hub-glow"
                    onClick={advanceSeason}>
                    推进赛季 →
                  </button>
                  <button className="btn btn-danger btn-sm"
                    onClick={() => { if (window.confirm('确定要宣布退役吗？此操作不可撤销。')) retire(); }}>
                    退役
                  </button>
                </>
              )}
              {player.careerStage === 'retired' && (
                <button className="btn btn-primary btn-xl"
                  onClick={() => setScreen('retirement')}>
                  查看退役结算
                </button>
              )}
            </div>
          </div>

          {/* 各种 modal 状态卡片 — 2026-12 改造：固定单页后这些卡片不再占文档流，
              而是浮在固定遮罩层上（避免撑高 career-main 把页面顶出滚动条） */}
          {hasFlowModal && (
            <div className="career-flow-overlay">
              <div className="career-flow-stack">
                {renderCollegeOffers(player, showCollegeOffers, acceptCollegeOffer, acceptCollegeOfferById, acceptFallbackCollege, endCareerScrew)}
                {renderRecruitPanel(player, recruitOpen, () => setRecruitOpen(false), setVerbalCommitment, clearVerbalCommitment)}
                {renderCbaYouthSelection(player, showCbaYouth, CBA_TEAMS, chooseCbaYouthTeam)}
                {renderStageTransition(player, stageTransition, showDraft, showFreeAgency, showCollegeOffers, showCbaYouth, startCareer)}
                {renderDraft(showDraft, player, handleDraft)}
                {renderDraftResult(draftResult, player, clearDraftResult, formatSalary)}
                {renderFreeAgency(player, showFreeAgency || (player.isFreeAgent && !player.contract), NBA_TEAMS, EUROLEAGUE_TEAMS, CBA_TEAMS,
                                  acceptOffer, formatSalary, handleFreeAgency)}
              </div>
            </div>
          )}

          {/* 赛季结果 */}
          {seasonJustCompleted && seasonResult && !stageTransition && (
            <div className="card season-summary animate-in">
              <div className="ss-head">
                <div>
                  <div className="ss-title">第 {seasonResult.season} 赛季结束</div>
                  <div className="ss-meta">
                    {seasonResult.teamName} · {seasonResult.stage === 'college' ? (player.origin?.region === 'usa' ? '大学/NCAA' : '大学/CUBA') : STAGE_NAMES[seasonResult.stage]} · {seasonResult.age} 岁 · {seasonResult.games} 场
                  </div>
                </div>
              </div>
              <div className="stats-grid">
                <StatCell label="得分" value={seasonResult.ppg} digits={1} />
                <StatCell label="篮板" value={seasonResult.rpg} digits={1} />
                <StatCell label="助攻" value={seasonResult.apg} digits={1} />
                <StatCell label="抢断" value={seasonResult.spg} digits={1} />
                <StatCell label="盖帽" value={seasonResult.bpg} digits={1} />
                <StatCell label="投篮%" value={`${(seasonResult.fgPct * 100).toFixed(1)}%`} />
                <StatCell label="三分%" value={`${(seasonResult.threePct * 100).toFixed(1)}%`} />
                <StatCell label="罚球%" value={`${(seasonResult.ftPct * 100).toFixed(1)}%`} />
              </div>
              {player.seasonCompetitions && player.seasonCompetitions.length > 0 && (
                <div className="ss-competitions">
                  <div className="card-title">本季赛事</div>
                  <div className="ss-comp-row">
                    {player.seasonCompetitions.map((c) => (
                      <div key={c.competitionId} className={`ss-comp-chip ss-comp-${c.status}`}>
                        <span className="ss-comp-name">{c.name}</span>
                        <span className="ss-comp-result">{describeCompetitionResult(c)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              {player.seasonFeedback.length > 0 && (
                <div className="ss-feedback">
                  <div className="card-title">教练反馈</div>
                  {player.seasonFeedback.map((fb, i) => (
                    <div key={i} className="ss-feedback-item">{fb}</div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* 新闻简报 — 滚动播报样式（2026-08-25 改造） */}
          {newsBriefing && newsBriefing.length > 0 && !busy && (
            <div className="card news-card news-ticker animate-in">
              <div className="news-ticker-head">
                <span className="news-ticker-title">📰 赛季简报</span>
                <span className="news-ticker-count">{newsBriefing.length} 条</span>
              </div>
              <div className="news-ticker-list">
                {newsBriefing.map((n, i) => {
                  const item = classifyNewsItem(n);
                  return (
                    <div key={i} className={`news-ticker-item news-ticker-item--${item.type}`}>
                      <span className="news-ticker-icon">{item.icon}</span>
                      <span className="news-ticker-text">{item.text}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* 生涯历史 */}
          {player.careerHistory.length > 0 && (
            <div className="card history-card">
              <div className="card-title">生涯数据</div>
              <div className="history-table-wrap">
                <table className="history-table">
                  <thead>
                    <tr>
                      <th>赛季</th>
                      <th>年龄</th>
                      <th>球队</th>
                      <th>场</th>
                      <th>得分</th>
                      <th>篮板</th>
                      <th>助攻</th>
                      <th>OVR</th>
                    </tr>
                  </thead>
                  <tbody>
                    {player.careerHistory.map((s, i) => (
                      <tr key={i}>
                        <td className="ht-strong">S{s.season}</td>
                        <td>{s.age}</td>
                        <td>{s.teamName}</td>
                        <td>{s.games}</td>
                        <td className="ht-strong">{s.ppg.toFixed(1)}</td>
                        <td>{s.rpg.toFixed(1)}</td>
                        <td>{s.apg.toFixed(1)}</td>
                        <td className="ht-strong" style={{ color: getOvrColor(s.ovr) }}>{s.ovr}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* 事件模态：有事件待选 / 有结果待确认时从屏幕中央弹出，不再常驻占用版面 */}
      {showEventModal && (
        <div className="event-modal-overlay">
          <div className="event-modal" role="dialog" aria-modal="true">
            <EventCard
              key={activeEvent ? `event-${activeEvent.id}` : 'event-result'}
              onResultDismiss={() => setDismissedResult(lastEventResult)}
            />
          </div>
        </div>
      )}
    </div>
  );
};

// ============================================================
// 子组件:速查数字格
// ============================================================
const StatCell: React.FC<{ label: string; value: number | string; digits?: number }> = ({ label, value, digits = 0 }) => {
  const display = typeof value === 'number'
    ? (Number.isInteger(value) ? value.toString() : value.toFixed(digits))
    : value;
  return (
    <div className="stat-cell">
      <div className="stat-cell-val">{display}</div>
      <div className="stat-cell-label">{label}</div>
    </div>
  );
};

// ============================================================
// 各种 modal 卡片(放在主流程栏下方,与事件区独立)
// ============================================================
function renderCollegeOffers(
  player: any,
  showCollegeOffers: boolean,
  accept: (i: number) => void,
  acceptById: (id: string) => void,
  fallback: () => void,
  endCareerScrew: () => void,
) {
  if (!showCollegeOffers || !player.collegeOffers) return null;
  const ovr = Math.round(player.ovr);
  const culturalScore = Math.round(player.culturalScore);
  const isUS = player.origin?.region === 'usa';

  // 保底底线（仅国内）：OVR≥40 且 文化分>360。低于底线 = 双线不达标，去打螺丝。
  const belowFloor = !isUS && (ovr < 40 || culturalScore <= 360);

  // ===== 低于保底底线：直接打螺丝结局 =====
  if (belowFloor) {
    return (
      <div className="card big-modal animate-in">
        <div className="big-modal-head">
          <div className="big-modal-emoji">🔧</div>
          <h2>此路不通</h2>
          <div className="big-modal-sub">
            OVR <b>{ovr}</b> · 文化分 <b>{culturalScore}</b>（体考单招需 OVR≥40 且 文化分&gt;360）
          </div>
        </div>
        <div className="offer-desc" style={{ fontSize: 16, lineHeight: 1.8, textAlign: 'center', margin: '8px 0 20px' }}>
          篮球别打了，书也别读了，<b style={{ color: '#ff3b30' }}>打螺丝去吧</b>。
        </div>
        <button className="btn btn-primary btn-lg" onClick={endCareerScrew}>
          认命，打螺丝去吧
        </button>
      </div>
    );
  }

  return (
    <div className="card big-modal animate-in">
      <div className="big-modal-head">
        <div className="big-modal-emoji">📨</div>
        <h2>{isUS ? 'NCAA 邀请名单' : '大学录取通知书'}</h2>
        <div className="big-modal-sub">
          {isUS
            ? <>OVR <b>{ovr}</b>（NCAA 走 OVR 单一通道）</>
            : <>OVR <b>{ovr}</b> · 文化分 <b>{culturalScore}</b>（满足任一通道即可录取）</>}
        </div>
      </div>
      <div className="offer-list">
        {player.collegeOffers.map((offer: any, i: number) => {
          const culturalReq = offer.culturalReq ?? 400;
          const ovrReq = offer.ovrReq ?? 50;
          const culturalFloor = offer.culturalFloor ?? 360;
          // 双通道判定（与 generateCollegeOffers 一致；2026-08-27 美高彻底隔离文化分：
          // byCultural 恒 false、byOvr 只看 OVR，不出现"文化录取/双通道"标签）
          const byCultural = !isUS && culturalScore >= culturalReq;
          const byOvr = ovr >= ovrReq && (isUS || culturalScore >= culturalFloor);
          const eligible = byCultural || byOvr;
          const cDiff = culturalScore - culturalReq;
          const oDiff = ovr - ovrReq;
          // 标签：走哪个通道被录
          let diffLabel: string;
          let diffColor: string;
          if (!eligible) {
            diffLabel = !byCultural && !byOvr
              ? (culturalScore < culturalReq && culturalScore < culturalFloor
                  ? `文化分差 ${Math.max(Math.abs(cDiff), culturalReq - culturalScore)}`
                  : `OVR差 ${Math.abs(oDiff)}`)
              : (!byCultural ? `文化分差 ${Math.abs(cDiff)}` : `OVR差 ${Math.abs(oDiff)}`);
            diffColor = '#ff3b30';
          } else if (offer.scholarship) {
            diffLabel = '双通道';
            diffColor = '#34c759';
          } else if (byCultural) {
            diffLabel = '文化录取';
            diffColor = '#0071e3';
          } else {
            diffLabel = 'OVR录取';
            diffColor = '#ff9f0a';
          }

          return (
            <div key={i} className={`offer-card ${eligible ? '' : 'disabled'}`}>
              <div className="offer-card-row">
                <div className="offer-name">{offer.college.name}</div>
                <span className="chip" style={{ background: `${diffColor}22`, color: diffColor, borderColor: `${diffColor}44` }}>
                  {diffLabel}
                </span>
                <span className="chip chip-gold">⭐{'★'.repeat(Math.min(offer.college.prestige, 5))}</span>
              </div>
              <div className="offer-meta">
                {!isUS && (
                  <span>文化通道: 文化线 <b style={{ color: '#1d1d1f' }}>{culturalReq}</b> <span style={{ color: byCultural ? '#34c759' : '#ff3b30' }}>(你 {culturalScore})</span></span>
                )}
                <span>OVR通道: 需 OVR <b style={{ color: '#1d1d1f' }}>{ovrReq}</b> <span style={{ color: byOvr ? '#34c759' : '#ff9f0a' }}>(你 {ovr})</span></span>
                {offer.scholarship && <span style={{ color: '#fbbf24', fontWeight: 700 }}>🏅 奖学金</span>}
              </div>
              <div className="offer-desc">{offer.college.desc}</div>
              {eligible ? (
                <button className="btn btn-primary btn-sm" onClick={() => accept(i)}>接受并入学</button>
              ) : (
                <button className="btn btn-secondary btn-sm" disabled>{diffLabel}</button>
              )}
            </div>
          );
        })}
      </div>
      {player.usRecruit?.verbalCommitment && (() => {
        const cid = player.usRecruit.verbalCommitment;
        const idx = player.collegeOffers.findIndex((o: any) => o.college.id === cid);
        if (idx < 0) return null;
        const c = player.collegeOffers[idx].college;
        return (
          <div style={{ margin: '4px 0 16px', padding: '12px 14px', borderRadius: 12, background: 'rgba(52,199,89,0.12)', border: '1px solid rgba(52,199,89,0.4)' }}>
            <div style={{ fontSize: 14, marginBottom: 8 }}>🤝 你已口头承诺 <b>{c.name}</b>，可一键履行承诺直接入学：</div>
            <button className="btn btn-primary btn-sm" onClick={() => acceptById(cid)}>履行承诺，入读 {c.name}</button>
          </div>
        );
      })()}
      {!isUS && (
        <button
          className="btn btn-secondary"
          onClick={fallback}
          title="放弃前面有名字的大学，主动走体考单招——单招体考严重失误，去野鸡大学寂寂无名（直接终结生涯）"
        >
          选择体考单招
        </button>
      )}
    </div>
  );
}

// 美国高中招募面板（可重复打开）：查看滚动收到的 NCAA Offer，进行口头承诺 / 反悔。
// 仅在美高美国路线使用；与高三末的正式签约（renderCollegeOffers）解耦，签约日会回读 verbalCommitment。
function renderRecruitPanel(
  player: any,
  open: boolean,
  onClose: () => void,
  onCommit: (collegeId: string) => void,
  onDecommit: () => void,
) {
  if (!open || !player.usRecruit) return null;
  const us = player.usRecruit;
  const offers = us.receivedOffers as Array<{ collegeId: string; receivedAt: number; status: string }>;

  return (
    <div className="card big-modal animate-in">
      <div className="big-modal-head">
        <div className="big-modal-emoji">🎓</div>
        <h2>NCAA 招募动态</h2>
        <div className="big-modal-sub">
          已收到 <b>{offers.length}</b> 份 Offer{us.verbalCommitment ? ' · 已口头承诺' : ''}
        </div>
      </div>
      {offers.length === 0 ? (
        <div className="offer-desc" style={{ textAlign: 'center', padding: '20px 0' }}>
          暂时还没有大学向你发出招募邀请。提升实力与曝光，名校的橄榄枝迟早会来。
        </div>
      ) : (
        <div className="offer-list">
          {offers.map((o, i) => {
            const college = COLLEGES_US.find(c => c.id === o.collegeId);
            if (!college) return null;
            const isCommitted = us.verbalCommitment === o.collegeId;
            const canCommit = o.status === 'pending' && !us.verbalCommitment;
            return (
              <div key={i} className={`offer-card ${isCommitted ? 'offer-card-committed' : ''}`}>
                <div className="offer-card-row">
                  <div className="offer-name">{college.name}</div>
                  <span className="chip" style={{ background: '#ffd60a22', color: '#b58800', borderColor: '#ffd60a44' }}>
                    ⭐{'★'.repeat(Math.min(college.prestige, 5))}
                  </span>
                  <span className="chip">{o.status === 'verbal' ? '已口头承诺' : '待定'}</span>
                </div>
                <div className="offer-meta">
                  <span>收到于第 {o.receivedAt} 季</span>
                  {isCommitted && <span style={{ color: '#34c759', fontWeight: 700 }}>🤝 已口头承诺（可反悔）</span>}
                </div>
                {isCommitted ? (
                  <button className="btn btn-secondary btn-sm" onClick={onDecommit}>反悔，解除承诺</button>
                ) : canCommit ? (
                  <button className="btn btn-primary btn-sm" onClick={() => onCommit(o.collegeId)}>口头承诺这所学校</button>
                ) : null}
              </div>
            );
          })}
        </div>
      )}
      <button className="btn btn-secondary" onClick={onClose} style={{ marginTop: 12 }}>关闭</button>
    </div>
  );
}

function renderCbaYouthSelection(player: any, showCbaYouth: boolean, teams: any[], choose: (id: string) => void) {
  if (!showCbaYouth) return null;
  const eligible = teams.filter(t => t.rating <= player.ovr + 20).sort((a, b) => b.rating - a.rating);
  return (
    <div className="card big-modal animate-in">
      <div className="big-modal-head">
        <div className="big-modal-emoji">🏀</div>
        <h2>选择 CBA 青训队</h2>
        <div className="big-modal-sub">基于你的 OVR {player.ovr},以下球队向你发出了邀请</div>
      </div>
      <div className="offer-list">
        {eligible.map((t: any) => (
          <div key={t.id} className="offer-card" onClick={() => choose(t.id)}>
            <div className="offer-card-row">
              <div className="offer-name">{t.city}{t.name}</div>
              <span className="chip" style={{ background: `${getOvrColor(t.rating)}22`, color: getOvrColor(t.rating), borderColor: `${getOvrColor(t.rating)}44` }}>
                实力 {t.rating}
              </span>
            </div>
            <div className="offer-meta">
              <span>风格: <b>{t.playStyle}</b></span>
              <span>需求: <b style={{ color: '#0071e3' }}>{t.needs.join('、')}</b></span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function renderStageTransition(
  player: any, stageTransition: boolean, showDraft: boolean,
  showFreeAgency: boolean, showCollegeOffers: boolean, showCbaYouth: boolean,
  start: () => void,
) {
  if (!stageTransition || showDraft || showFreeAgency || showCollegeOffers || showCbaYouth) return null;
  let title = '新阶段', desc = '新的征程即将开始！', emoji = '🏀';
  if (player.careerStage === 'college') {
    const isUS = player.origin?.region === 'usa';
    title = isUS ? '进入 NCAA！' : '进入大学/CUBA！';
    desc = `恭喜！你被 ${player.collegeName} 录取了。${player.college?.desc ?? ''}`;
    emoji = '🎓';
  } else if (player.careerStage === 'youth_2nd') {
    title = '加入 CBA 二队！';
    desc = `你已加入 ${player.teamName},职业篮球之路从这里开始。`;
    emoji = '🏀';
  } else if (player.careerStage === 'cba') {
    title = '升入 CBA 一线队！';
    desc = `恭喜！你正式升入 ${player.teamName} 一线队。`;
    emoji = '⭐';
  } else if (player.careerStage === 'draft') {
    title = 'NBA 选秀大会';
    desc = '篮球生涯迎来关键时刻。';
    emoji = '🏀';
  } else if (player.careerStage === 'retired') {
    title = '退役';
    desc = '你决定结束辉煌的篮球生涯。';
    emoji = '👋';
  }
  return (
    <div className="card big-modal active animate-in">
      <div className="big-modal-head">
        <div className="big-modal-emoji" style={{ fontSize: 56 }}>{emoji}</div>
        <h2 style={{ color: '#ff6b35' }}>{title}</h2>
        <p className="big-modal-desc">{desc}</p>
      </div>
      <button className="btn btn-primary btn-xl career-hub-glow" onClick={start}>
        进入下一阶段 →
      </button>
    </div>
  );
}

function renderDraft(show: boolean, player: any, handle: () => void) {
  if (!show) return null;
  return (
    <div className="card big-modal animate-in">
      <div className="big-modal-head">
        <div className="big-modal-emoji" style={{ fontSize: 56 }}>🏀</div>
        <h2>NBA 选秀大会</h2>
        <div className="big-modal-sub">OVR <b>{player.ovr}</b> · 名气 <b>{Math.round(player.metaAttributes.fame)}</b></div>
        <p className="big-modal-desc">选秀顺位将综合你的能力值和名气决定。</p>
      </div>
      <button className="btn btn-primary btn-xl career-hub-glow" onClick={handle}>
        参加选秀 →
      </button>
    </div>
  );
}

function renderDraftResult(d: any, player: any, close: () => void, fmt: (s: number) => string) {
  if (!d) return null;
  const label = d.position <= 5 ? '乐透高顺位！' : d.position <= 14 ? '乐透区！' : d.position <= 30 ? '首轮秀' : '次轮秀';
  const color = d.position <= 5 ? '#fbbf24' : d.position <= 14 ? '#a78bfa' : '#0071e3';
  return (
    <div className="card big-modal active animate-in">
      <div className="big-modal-head">
        <div className="big-modal-emoji" style={{ fontSize: 56 }}>🎉</div>
        <span className="chip" style={{ background: `${color}22`, color, borderColor: `${color}44`, fontSize: 14 }}>{label}</span>
        <h2>第 {d.position} 顺位</h2>
        <div className="big-modal-sub" style={{ fontSize: 18, fontWeight: 700, color: '#ff6b35' }}>
          {d.city}{d.team} 选中了你！
        </div>
        {player.contract && (
          <div className="contract-detail">
            <div>{player.contract.length} 年新秀合同</div>
            <div className="contract-salary">{fmt(player.contract.salaryPerYear)}/年</div>
            <div className="contract-total">总价值 {fmt(player.contract.salaryPerYear * player.contract.length)}</div>
          </div>
        )}
      </div>
      <button className="btn btn-secondary btn-lg" onClick={close}>知道了</button>
    </div>
  );
}

function renderFreeAgency(
  player: any, show: boolean,
  NBA_TEAMS: any[], EUROLEAGUE_TEAMS: any[], CBA_TEAMS: any[],
  accept: (i: number) => void, fmt: (s: number) => string,
  refresh: () => void,
) {
  if (!show) return null;
  const offers = player.teamOffers;

  const colors: Record<string, string> = { nba: '#0071e3', euroleague: '#a78bfa', cba: '#fbbf24' };
  const labels: Record<string, string> = { nba: 'NBA', euroleague: '欧洲联赛', cba: 'CBA' };

  function teamRating(name: string, league: string) {
    const list = league === 'nba' ? NBA_TEAMS : league === 'euroleague' ? EUROLEAGUE_TEAMS : CBA_TEAMS;
    return list.find(t => name.includes(t.name))?.rating ?? 70;
  }

  // 兜底：无任何报价时也渲染面板（避免空数组直接 return null 导致玩家卡死无选项）
  if (!offers || offers.length === 0) {
    const used = player.freeAgentRefreshUsed;
    return (
      <div className="card big-modal animate-in">
        <div className="big-modal-head">
          <div className="big-modal-emoji" style={{ fontSize: 56 }}>💰</div>
          <h2>全球自由球员市场</h2>
          <div className="big-modal-sub">目前暂时没有球队向你发出报价</div>
          <p className="big-modal-desc">可以寻找一次机会，或继续打磨实力等待下一份合同。</p>
        </div>
        {used ? (
          <div className="free-agent-refresh-hint">本自由球员周期已用过刷新机会，可继续推进赛季打磨实力。</div>
        ) : (
          <button className="btn btn-primary btn-xl career-hub-glow" onClick={refresh}>
            刷新自由市场 →
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="card big-modal animate-in">
      <div className="big-modal-head">
        <div className="big-modal-emoji" style={{ fontSize: 56 }}>💰</div>
        <h2>全球自由球员市场</h2>
        <div className="big-modal-sub">以下球队向你发出了报价</div>
      </div>
      <div className="offer-list">
        {offers.map((o: any, i: number) => {
          const rating = teamRating(o.teamName, o.league);
          // 2026-08-27 修复：原 UI 公式 50+(rating-70)*0.8 导致所有队都显示 50-68% 且与实际结算脱钩。
          // 改为与赛季结算同源的 calculateTeamChampionProb（玩家 OVR 主导 + 强队加成）。
          const champP = Math.round(calculateTeamChampionProb(player.ovr, rating) * 100);
          return (
            <div key={i} className="offer-card" onClick={() => accept(i)}>
              <div className="offer-card-row">
                <div className="offer-name">{o.teamName}</div>
                <span className="chip" style={{ background: `${colors[o.league] || '#86868b'}22`, color: colors[o.league], borderColor: `${colors[o.league]}44` }}>
                  {labels[o.league] || o.league}
                </span>
              </div>
              <div className="offer-meta">
                <span>报价: <b style={{ color: '#34c759' }}>{fmt(o.salary)}/{o.years}年</b></span>
                <span>角色: <b style={{ color: '#0071e3' }}>{o.role}</b></span>
                <span style={{ color: '#34c759', fontWeight: 700 }}>保障合同</span>
                <span>夺冠概率: <b style={{ color: '#fbbf24' }}>{champP}%</b></span>
              </div>
            </div>
          );
        })}
      </div>
      {player.freeAgentRefreshUsed ? (
        <div className="free-agent-refresh-hint" style={{ marginTop: 16 }}>
          本自由球员周期已刷新过一次（每周期限 1 次），确认签约或继续推进赛季。
        </div>
      ) : (
        <button className="btn btn-secondary btn-lg" onClick={refresh} style={{ marginTop: 16 }}>
          刷新自由市场（寻找更多机会，本周期剩 1 次）
        </button>
      )}
    </div>
  );
}
