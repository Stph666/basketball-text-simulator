import React, { useState, useMemo, useCallback, useEffect } from 'react';
import { useGameStore } from '../../store/gameStore';
import {
  ORIGINS, POSITIONS, FAMILIES,
  HIGH_SCHOOLS_CN, HIGH_SCHOOLS_US,
  BODY_STANDARDS, getBodyBuild, APE_INDEX_MEAN, APE_INDEX_RANGE,
  calcOVR, getSchoolStars,
  YOUTH_CLUBS_CN,
} from '../../config/game-data';
import type { Origin, Position, Family, HighSchool, YouthClub, CoreAttribute, GrowthArchetype } from '../../types';
import { CORE_ATTRIBUTES, CORE_ATTRIBUTE_NAMES } from '../../types';
import { getPotentialGrade } from '../../utils/player';
import { computeInitialAttributes, computePotentialFromBuild, rollGrowthArchetype, rollPotentialFromSeed } from '../../utils/playerFactory';
import {
  startClassicBuild, pickClassicCard, rerollClassicCards,
  classicPicksToAttributes, classicPicksToPotential,
  CLASSIC_ROUND_ORDER,
  type ClassicBuildState,
} from '../../utils/classicBuild';

// ======== 样式常量（苹果浅色主题：与 index.css :root token 对齐） ========
const ACCENT = 'var(--accent)';
const ACCENT_HOVER = 'var(--accent-hover)';
const ACCENT_BLUE = 'var(--accent-blue)';
const SUCCESS = 'var(--success)';
const WARNING = 'var(--warning)';
const DANGER = 'var(--danger)';
const TEXT_PRIMARY = 'var(--text-primary)';
const TEXT_SECONDARY = 'var(--text-secondary)';
const TEXT_MUTED = 'var(--text-muted)';
const BG_CARD = 'var(--bg-card)';
const BG_SELECTED = 'var(--accent-soft)';
const BORDER = 'var(--border-color)';
const BORDER_ACCENT = 'var(--accent)';
const RADIUS = 18;
const RADIUS_SM = 12;

// 成长曲线文案（2026-12-04 可玩性改造）：潜力已确定，玩家只需选择"什么时候兑现"
const GROWTH_LABEL: Record<GrowthArchetype, string> = {
  early: '早熟',
  standard: '标准',
  late: '晚熟',
};
const GROWTH_DESC: Record<GrowthArchetype, string> = {
  early: '18-22 岁冲得最快，但 26 岁后基本定型，巅峰来得早、去得也早。',
  standard: '均衡兑现，25-30 岁达到巅峰，最稳的一条路。',
  late: '22 岁前涨得慢，容易被人看轻；24-34 岁持续走高，大器晚成。',
};
const GLASS_BG = 'var(--bg-card)';
const GLASS_BORDER = 'var(--border-color)';

// ======== 等级颜色映射 ========
const GRADE_COLORS: Record<string, string> = {
  S: '#fbbf24',
  A: '#4ade80',
  B: '#00d4ff',
  C: '#94a3b8',
  D: '#ef4444',
};

// ======== 属性颜色映射 ========
const ATTR_COLORS: Record<CoreAttribute, string> = {
  shooting: '#ff6b35',
  finishing: '#ef4444',
  athleticism: '#4ade80',
  ballControl: '#00d4ff',
  defense: '#6366f1',
  playmaking: '#fbbf24',
};

// ======== 步骤定义 ========
interface StepDef {
  title: string;
  desc: string;
  icon: string;
}

const STEPS: StepDef[] = [
  { title: '出身选择', desc: '选择你的篮球起点', icon: '🌍' },
  { title: '位置选择', desc: '选择你在球场上的位置', icon: '🏀' },
  { title: '基本信息', desc: '设定你的名字和号码', icon: '📝' },
  { title: '身体建模', desc: '塑造你的身体天赋', icon: '📏' },
  { title: '发展路线', desc: '初中阶段：选择校园篮球还是职业青训', icon: '🛤️' },
  { title: '高中选择', desc: '选择你的高中起点', icon: '🏫' },
  { title: '家庭背景', desc: '选择你的家庭背景', icon: '👨‍👩‍👦' },
  { title: '篮球启蒙', desc: '你的篮球之路从何开始', icon: '🔥' },
  { title: '确认创建', desc: '确认并开始你的生涯', icon: '✅' },
];

// ======== 组件 ========
export const CharacterCreation: React.FC = () => {
  const createPlayer = useGameStore(s => s.createPlayer);
  const setScreen = useGameStore(s => s.setScreen);

  // ===== 状态 =====
  const [step, setStep] = useState(0);
  const [origin, setOrigin] = useState<Origin>(ORIGINS[0]);
  const [position, setPosition] = useState<Position>(POSITIONS[0]);
  const [name, setName] = useState('马焦');
  const [jerseyNumber, setJerseyNumber] = useState(23);
  const [handedness, setHandedness] = useState<'left' | 'right'>('right');
  const [height, setHeight] = useState(188);
  const [weight, setWeight] = useState(82);
  const [wingspan, setWingspan] = useState(193);
  const [highSchool, setHighSchool] = useState<HighSchool>(HIGH_SCHOOLS_CN[0]);
  const [family, setFamily] = useState<Family>(FAMILIES[0]);
  const [developmentRoute, setDevelopmentRoute] = useState<'campus' | 'youthTraining'>('campus');
  const [youthClub, setYouthClub] = useState<YouthClub>(YOUTH_CLUBS_CN[0]);
  const [background, setBackground] = useState<'street' | 'academy'>('street');
  // ===== 经典模式（抽卡建号）状态 =====
  // 首页「开始生涯 · 抽卡」会通过 pendingBuildMode 预选模式，进页面即消费
  const [buildMode, setBuildMode] = useState<'custom' | 'classic'>(
    () => useGameStore.getState().pendingBuildMode ?? 'custom',
  );
  const [classic, setClassic] = useState<ClassicBuildState | null>(null);
  const [classicFlash, setClassicFlash] = useState<string | null>(null);

  // 成长型预 roll（2026-12-04 可玩性改造）：潜力已改为由建模 + 出身确定，不再随机；
  // 这里只预 roll「成长型」这一个随机项（早熟/标准/晚熟），且不再提供重摇。
  const [growthArchetypePreset, setGrowthArchetypePreset] = useState<GrowthArchetype>(() => rollGrowthArchetype());
  // 随机种子（2026-12-04 种子闭环）：留空 = 开新种子；填入归档里复制的种子 = 复现同一段生涯
  const [seedInput, setSeedInput] = useState(() => useGameStore.getState().pendingSeed ?? '');

  // ===== 派生数据 =====
  const availableHighSchools = origin.region === 'china' ? HIGH_SCHOOLS_CN : HIGH_SCHOOLS_US;
  const bodyStandard = BODY_STANDARDS[position.id] || BODY_STANDARDS.PG;
  // 臂展 ape 模型（POTENTIAL_SOFT_CAP §5.2）：滑杆边界 [height+0, height+25]，默认 height+位置均值差
  const apeMin = height + APE_INDEX_RANGE.min;
  const apeMax = height + APE_INDEX_RANGE.max;
  const apeDefault = height + (APE_INDEX_MEAN[position.id] ?? 8);
  const bodyBuild = useMemo(
    () => getBodyBuild(height, weight, wingspan, position.id),
    [height, weight, wingspan, position.id],
  );

  // 按地区分组：中国在前，美国在后
  const sortedOrigins = useMemo(() => {
    const china = ORIGINS.filter(o => o.region === 'china');
    const usa = ORIGINS.filter(o => o.region === 'usa');
    return [...china, ...usa];
  }, []);

  // ===== 位置切换时重置身体数据 =====
  const handlePositionChange = (p: Position) => {
    setPosition(p);
    const std = BODY_STANDARDS[p.id] || BODY_STANDARDS.PG;
    setHeight(std.avgHeight);
    setWeight(std.avgWeight);
    setWingspan(std.avgHeight + (APE_INDEX_MEAN[p.id] ?? 8));
  };

  // ===== 出身切换时重置高中 =====
  const handleOriginChange = (o: Origin) => {
    setOrigin(o);
    const hsList = o.region === 'china' ? HIGH_SCHOOLS_CN : HIGH_SCHOOLS_US;
    setHighSchool(hsList[0]);
  };

  // ===== 预览初始属性 =====
  // DECOUPLING 批2：与实战同源（playerFactory.computeInitialAttributes，withRandom=false 确定性预览）
  const previewAttrs = useMemo(() => {
    return computeInitialAttributes({ origin, position, family, highSchool, youthClub }, bodyBuild, false);
  }, [origin, position, family, highSchool, youthClub, bodyBuild]);

  const previewOVR = useMemo(() => calcOVR(previewAttrs, position.id), [previewAttrs, position.id]);

  // 潜力预览（2026-12-04 可玩性改造）：潜力完全由建模 + 出身 + 启蒙决定，玩家所见即所得。
  // bodyBuild 依赖身高/体重/臂展，所以拖动滑杆时潜力会实时变化 —— 这就是"建模决定天赋"。
  const previewPotential = useMemo(
    () => computePotentialFromBuild(background, bodyBuild, origin),
    [background, bodyBuild, origin],
  );

  // 成长型预 roll（2026-12-04）：填了种子时由种子确定性推导，保证同种子复现
  useEffect(() => {
    const s = seedInput.trim();
    if (!s) return;
    setGrowthArchetypePreset(rollPotentialFromSeed(s, background, bodyBuild, origin).growthArchetype);
  }, [seedInput, background, bodyBuild, origin]);

  // 首页带来的建号模式是一次性的：消费掉，避免下次「开始生涯」还停在抽卡模式
  useEffect(() => {
    const pending = useGameStore.getState().pendingBuildMode;
    if (pending) useGameStore.getState().setPendingBuildMode(null);
  }, []);

  // 重新随机成长型（2026-12-04）：潜力不再可变，只允许换曲线形状（早熟/标准/晚熟）
  const handleRerollGrowth = () => {
    if (seedInput.trim()) return;
    setGrowthArchetypePreset(rollGrowthArchetype());
  };

  // ===== 创建球员 =====
  const handleCreate = () => {
    if (!name.trim()) {
      alert('请输入球员姓名');
      return;
    }
    createPlayer({
      name: name.trim(),
      jerseyNumber,
      handedness,
      origin,
      position,
      family,
      highSchool: origin.region === 'china' && developmentRoute === 'youthTraining' ? null : highSchool,
      youthClub: origin.region === 'china' && developmentRoute === 'youthTraining' ? youthClub : null,
      height,
      weight,
      wingspan,
      developmentRoute: origin.region === 'china' ? developmentRoute : 'campus',
      background,
      // 2026-12-04 可玩性改造：潜力由建模 + 出身 + 启蒙确定（不再是随机 roll），
      // 有种子时成长型也由种子推导，保证「同种子 = 同一生涯」。
      // 2026-12-04 经典模式：抽卡模式下属性与潜力来自抽卡结果，preset 用抽卡算出的潜力。
      ...(buildMode === 'classic' && classic?.done
        ? {
            buildMode: 'classic' as const,
            classicAttributes: classicPicksToAttributes(classic.picks),
            preset: {
              potential: classicPicksToPotential(classic.picks),
              growthArchetype: seedInput.trim()
                ? rollPotentialFromSeed(seedInput.trim(), background, bodyBuild, origin).growthArchetype
                : growthArchetypePreset,
            },
          }
        : {
            buildMode: 'custom' as const,
            preset: {
              potential: previewPotential,
              growthArchetype: seedInput.trim()
                ? rollPotentialFromSeed(seedInput.trim(), background, bodyBuild, origin).growthArchetype
                : growthArchetypePreset,
            },
          }),
      // 空串交给 store 生成新种子；非空则原样使用（同种子=同生涯）
      seed: seedInput.trim() || undefined,
    });
  };

  // ===== 步骤导航辅助 =====
  // 计算当前可见步骤列表（根据地区和路线动态隐藏）
  const visibleSteps = useMemo(() => {
    const isCN = origin.region === 'china';
    // 动态替换步骤标题：青训路线显示"青训俱乐部"而非"高中选择"
    const steps = STEPS.map(s => {
      if (s.title === '高中选择' && developmentRoute === 'youthTraining') {
        return { ...s, title: '青训俱乐部', desc: '选择你的职业青训俱乐部', icon: '🏟️' };
      }
      return s;
    });
    if (!isCN) {
      return steps.filter(s => s.title !== '发展路线');
    }
    return steps;
  }, [origin.region, developmentRoute]);

  // 将原始 step 索引映射到可见步骤中的实际索引
  const actualStep = useMemo(() => {
    // 找到当前 step 对应在 visibleSteps 中的位置
    // 先找出当前 step 对应的 STEPS 标题
    const currentTitle = STEPS[step]?.title;
    return visibleSteps.findIndex(s => s.title === currentTitle);
  }, [step, visibleSteps]);

  // 获取下一步的原始 step 索引
  const getNextStep = useCallback((currentStep: number): number => {
    const isCN = origin.region === 'china';
    if (currentStep === 3) {
      // 身体建模后：CN 去路线选择(4)，US 去高中选择(5)
      return isCN ? 4 : 5;
    }
    if (currentStep === 4) {
      // 路线选择后：campus 去高中选择(5)，youth 去家庭背景(6)
      if (developmentRoute === 'youthTraining') return 6;
      return 5;
    }
    return currentStep + 1;
  }, [origin.region, developmentRoute]);

  // 获取上一步的原始 step 索引
  const getPrevStep = useCallback((currentStep: number): number => {
    const isCN = origin.region === 'china';
    if (currentStep === 5 && !isCN) {
      // 美国高中选择的上一步：身体建模(3)
      return 3;
    }
    if (currentStep === 5 && isCN && developmentRoute === 'campus') {
      // 中国校园高中选择的上一步：路线选择(4)
      return 4;
    }
    if (currentStep === 6) {
      // 家庭背景的上一步
      if (isCN && developmentRoute === 'youthTraining') return 4;
      if (isCN && developmentRoute === 'campus') return 5;
      return 5; // US
    }
    if (currentStep === 7) {
      // 篮球启蒙的上一步：家庭背景(6)
      return 6;
    }
    if (currentStep === 8) {
      // 确认创建的上一步：篮球启蒙(7)
      return 7;
    }
    return currentStep - 1;
  }, [origin.region, developmentRoute]);

  // ===== 渲染函数 =====

  // 步骤指示器
  const renderStepIndicator = () => {
    return (
    <div style={{
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 0,
      marginBottom: 32,
      padding: '0 16px',
    }}>
      {visibleSteps.map((s, i) => {
        const isDone = i < actualStep;
        const isActive = i === actualStep;
        const isUpcoming = i > actualStep;

        let dotBg = BORDER;
        let dotBorder = BORDER;
        let dotColor = TEXT_MUTED;
        let lineBg = BORDER;

        if (isDone) {
          dotBg = SUCCESS;
          dotBorder = SUCCESS;
          dotColor = '#000';
          lineBg = SUCCESS;
        } else if (isActive) {
          dotBg = ACCENT;
          dotBorder = ACCENT;
          dotColor = '#fff';
          lineBg = BORDER;
        }

        const dotSize = isActive ? 36 : 28;

        return (
          <React.Fragment key={i}>
            {/* 连接线 */}
            {i > 0 && (
              <div style={{
                flex: 1,
                height: 3,
                background: lineBg,
                borderRadius: 2,
                margin: '0 4px',
                maxWidth: 40,
              }} />
            )}
            {/* 步骤点 */}
            <div style={{
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              cursor: 'pointer',
              opacity: isUpcoming ? 0.4 : 1,
              transition: 'all 0.3s',
            }}
              onClick={() => { if (i < actualStep) { /* 找到对应原始 step */ const targetStep = STEPS.findIndex(st => st.title === s.title); if (targetStep >= 0) setStep(targetStep); } }}
              title={s.title}
            >
              <div style={{
                width: dotSize,
                height: dotSize,
                borderRadius: '50%',
                background: dotBg,
                border: `2px solid ${dotBorder}`,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: isActive ? 16 : 13,
                fontWeight: 700,
                color: dotColor,
                transition: 'all 0.3s',
                flexShrink: 0,
              }}>
                {isDone ? '\u2713' : i + 1}
              </div>
              {isActive && (
                <span style={{
                  fontSize: 12,
                  fontWeight: 600,
                  color: ACCENT,
                  whiteSpace: 'nowrap',
                }}>
                  {s.title}
                </span>
              )}
            </div>
          </React.Fragment>
        );
      })}
    </div>
  );
  };

  // 玻璃卡片样式
  const glassCard: React.CSSProperties = {
    background: GLASS_BG,
    border: `1px solid ${GLASS_BORDER}`,
    borderRadius: RADIUS,
    padding: 20,
    backdropFilter: 'blur(12px)',
  };

  // 选项卡片公共样式
  const getOptionCardStyle = (selected: boolean): React.CSSProperties => ({
    padding: 16,
    background: selected ? BG_SELECTED : BG_CARD,
    border: `2px solid ${selected ? BORDER_ACCENT : BORDER}`,
    borderRadius: RADIUS,
    cursor: 'pointer',
    transition: 'all 0.2s',
    textAlign: 'center' as const,
  });

  // ===== Step 0: 出身选择 =====
  const renderOriginStep = () => (
    <div className="creation-step animate-in" style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div>
        <h2 style={{ fontSize: 24, marginBottom: 8, color: TEXT_PRIMARY }}>🌍 出身选择</h2>
        <p style={{ color: TEXT_SECONDARY, fontSize: 14 }}>
          出身决定初始属性加成、财富和升学路径
        </p>
      </div>

      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fill, minmax(160px, 1fr))',
        gap: 12,
      }}>
        {sortedOrigins.map((o, idx) => {
          const selected = origin.id === o.id;
          const isFirstUSA = o.region === 'usa' && (idx === 0 || sortedOrigins[idx - 1].region === 'china');
          return (
            <React.Fragment key={o.id}>
              {isFirstUSA && (
                <div style={{
                  gridColumn: '1 / -1',
                  padding: '8px 0 4px',
                  marginTop: 4,
                  borderTop: `1px solid ${BORDER}`,
                  fontSize: 12,
                  color: TEXT_MUTED,
                  fontWeight: 600,
                  textTransform: 'uppercase',
                  letterSpacing: 2,
                }}>
                  🌎 海外出身
                </div>
              )}
              <div
                style={getOptionCardStyle(selected)}
                onClick={() => handleOriginChange(o)}
                onMouseEnter={e => {
                  if (!selected) (e.currentTarget as HTMLElement).style.borderColor = ACCENT;
                }}
                onMouseLeave={e => {
                  if (!selected) (e.currentTarget as HTMLElement).style.borderColor = BORDER;
                }}
              >
                <div style={{ fontSize: 22, fontWeight: 700, color: TEXT_PRIMARY, marginBottom: 4 }}>
                  {o.name}
                </div>
                <div style={{ fontSize: 12, color: TEXT_MUTED, lineHeight: 1.5, marginBottom: 10 }}>
                  {o.desc}
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, justifyContent: 'center' }}>
                  <span style={{
                    fontSize: 11,
                    padding: '2px 8px',
                    borderRadius: 10,
                    background: 'rgba(74,222,128,0.15)',
                    color: SUCCESS,
                    fontWeight: 600,
                  }}>
                    能力+{o.abilityBonus}（六维+{(o.abilityBonus*1.6).toFixed(1)}）
                  </span>
                  <span style={{
                    fontSize: 11,
                    padding: '2px 8px',
                    borderRadius: 10,
                    background: 'rgba(251,191,36,0.15)',
                    color: WARNING,
                    fontWeight: 600,
                  }}>
                    财富+{(o.wealthBonus*2.5).toFixed(0)}万
                  </span>
                  <span style={{
                    fontSize: 11,
                    padding: '2px 8px',
                    borderRadius: 10,
                    background: 'rgba(0,212,255,0.15)',
                    color: ACCENT_BLUE,
                    fontWeight: 600,
                  }}>
                    人脉+{o.connectionBonus}（名气+{o.connectionBonus*2}）
                  </span>
                </div>
                <div style={{ marginTop: 8 }}>
                  <span style={{
                    fontSize: 11,
                    padding: '2px 10px',
                    borderRadius: 10,
                    background: o.region === 'china' ? 'rgba(255,107,53,0.15)' : 'rgba(99,102,241,0.15)',
                    color: o.region === 'china' ? ACCENT : '#6366f1',
                    fontWeight: 600,
                  }}>
                    {o.region === 'china' ? '国内高中→CUBA' : '美高→NCAA'}
                  </span>
                </div>
              </div>
            </React.Fragment>
          );
        })}
      </div>

          </div>
  );

  // ===== Step 1: 位置选择 =====
  const renderPositionStep = () => (
    <div className="creation-step animate-in" style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div>
        <h2 style={{ fontSize: 24, marginBottom: 8, color: TEXT_PRIMARY }}>🏀 位置选择</h2>
        <p style={{ color: TEXT_SECONDARY, fontSize: 14 }}>
          不同位置有不同的属性偏向和身体标准
        </p>
      </div>

      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))',
        gap: 12,
      }}>
        {POSITIONS.map(p => {
          const selected = position.id === p.id;
          return (
            <div
              key={p.id}
              style={getOptionCardStyle(selected)}
              onClick={() => handlePositionChange(p)}
              onMouseEnter={e => {
                if (!selected) (e.currentTarget as HTMLElement).style.borderColor = ACCENT;
              }}
              onMouseLeave={e => {
                if (!selected) (e.currentTarget as HTMLElement).style.borderColor = BORDER;
              }}
            >
              <div style={{ fontSize: 36, marginBottom: 8 }}>{p.icon}</div>
              <div style={{ fontSize: 16, fontWeight: 700, color: TEXT_PRIMARY, marginBottom: 4 }}>
                {p.name}
              </div>
              <div style={{ fontSize: 12, color: TEXT_MUTED, lineHeight: 1.5, marginBottom: 12 }}>
                {p.desc}
              </div>
              {/* 属性偏移 */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4, alignItems: 'flex-start' }}>
                {CORE_ATTRIBUTES.map(attr => {
                  const val = p.offsets[attr];
                  if (val === 0) return null;
                  const isPos = val > 0;
                  return (
                    <div key={attr} style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      width: '100%',
                      fontSize: 12,
                    }}>
                      <span style={{ color: TEXT_MUTED }}>{CORE_ATTRIBUTE_NAMES[attr]}</span>
                      <span style={{
                        color: isPos ? SUCCESS : DANGER,
                        fontWeight: 700,
                      }}>
                        {isPos ? '+' : ''}{val}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

          </div>
  );

  // ===== Step 2: 基本信息 =====
  const renderNameStep = () => (
    <div className="creation-step animate-in" style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      <div>
        <h2 style={{ fontSize: 24, marginBottom: 8, color: TEXT_PRIMARY }}>📝 基本信息</h2>
        <p style={{ color: TEXT_SECONDARY, fontSize: 14 }}>
          设定你的球员姓名、球衣号码和惯用手
        </p>
      </div>

      {/* 姓名 */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <label style={{ fontSize: 14, fontWeight: 600, color: TEXT_SECONDARY }}>球员姓名</label>
        <input
          type="text"
          value={name}
          onChange={e => setName(e.target.value)}
          placeholder="输入你的名字..."
          maxLength={10}
          style={{
            padding: '14px 16px',
            background: BG_CARD,
            border: `2px solid ${BORDER}`,
            borderRadius: RADIUS,
            color: TEXT_PRIMARY,
            fontSize: 16,
            fontFamily: 'inherit',
            outline: 'none',
            transition: 'border-color 0.2s',
          }}
          onFocus={e => { (e.target as HTMLInputElement).style.borderColor = ACCENT; }}
          onBlur={e => { (e.target as HTMLInputElement).style.borderColor = BORDER; }}
        />
      </div>

      {/* 球衣号码 */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <label style={{ fontSize: 14, fontWeight: 600, color: TEXT_SECONDARY }}>
          球衣号码 <span style={{ color: TEXT_MUTED, fontWeight: 400 }}>（0-99）</span>
        </label>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <button
            style={{
              width: 40, height: 40, borderRadius: '50%',
              background: BG_CARD, border: `1px solid ${BORDER}`,
              color: TEXT_PRIMARY, fontSize: 20, cursor: 'pointer',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
            }}
            onClick={() => setJerseyNumber(Math.max(0, jerseyNumber - 1))}
          >
            -
          </button>
          <input
            type="number"
            min={0}
            max={99}
            value={jerseyNumber}
            onChange={e => {
              const v = parseInt(e.target.value) || 0;
              setJerseyNumber(Math.min(99, Math.max(0, v)));
            }}
            style={{
              width: 100,
              height: 56,
              textAlign: 'center',
              background: `linear-gradient(135deg, ${ACCENT}, ${ACCENT_HOVER})`,
              border: 'none',
              borderRadius: RADIUS,
              color: '#fff',
              fontSize: 28,
              fontWeight: 900,
              fontFamily: 'inherit',
              outline: 'none',
            }}
          />
          <button
            style={{
              width: 40, height: 40, borderRadius: '50%',
              background: BG_CARD, border: `1px solid ${BORDER}`,
              color: TEXT_PRIMARY, fontSize: 20, cursor: 'pointer',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
            }}
            onClick={() => setJerseyNumber(Math.min(99, jerseyNumber + 1))}
          >
            +
          </button>
        </div>
        {/* 快捷号码 */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 4 }}>
          {[0, 1, 3, 8, 11, 23, 24, 30, 34, 77, 99].map(n => (
            <button
              key={n}
              onClick={() => setJerseyNumber(n)}
              style={{
                padding: '6px 14px',
                background: jerseyNumber === n ? ACCENT : BG_CARD,
                border: `1px solid ${jerseyNumber === n ? ACCENT : BORDER}`,
                borderRadius: RADIUS_SM,
                color: jerseyNumber === n ? '#fff' : TEXT_SECONDARY,
                fontSize: 13,
                fontWeight: 600,
                cursor: 'pointer',
                fontFamily: 'inherit',
                transition: 'all 0.2s',
              }}
            >
              #{n}
            </button>
          ))}
        </div>
      </div>

      {/* 惯用手 */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <label style={{ fontSize: 14, fontWeight: 600, color: TEXT_SECONDARY }}>惯用手</label>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
          <div
            style={getOptionCardStyle(handedness === 'right')}
            onClick={() => setHandedness('right')}
          >
            <div style={{ fontSize: 28, marginBottom: 6 }}>✋</div>
            <div style={{ fontSize: 15, fontWeight: 700, color: TEXT_PRIMARY }}>右手</div>
            <div style={{ fontSize: 12, color: TEXT_MUTED, marginTop: 4 }}>
              大多数球员的选择
            </div>
          </div>
          <div
            style={getOptionCardStyle(handedness === 'left')}
            onClick={() => setHandedness('left')}
          >
            <div style={{ fontSize: 28, marginBottom: 6 }}>🤚</div>
            <div style={{ fontSize: 15, fontWeight: 700, color: TEXT_PRIMARY }}>左手</div>
            <div style={{ fontSize: 12, color: TEXT_MUTED, marginTop: 4 }}>
              左撇子，防守更难预测
            </div>
          </div>
        </div>
      </div>

          </div>
  );

  // ===== Step 3: 身体建模 =====
  // ===== 经典模式：抽卡建号渲染（借鉴 Perfect Player 的 build 玩法） =====
  const CLASSIC_ATTR_LABEL: Record<CoreAttribute, string> = {
    shooting: '投射', finishing: '终结', athleticism: '运动',
    ballControl: '持球', defense: '防守', playmaking: '组织',
  };

  const ensureClassic = useCallback((): ClassicBuildState => {
    if (classic) return classic;
    const fresh = startClassicBuild(position.id);
    setClassic(fresh);
    return fresh;
  }, [classic, position.id]);

  const handleClassicPick = (idx: number) => {
    const st = ensureClassic();
    const card = st.cards[idx];
    const next = pickClassicCard(st, idx, position.id);
    setClassic(next);
    if (card) setClassicFlash(`锁定「${CLASSIC_ATTR_LABEL[CLASSIC_ROUND_ORDER[st.round]]}」${card.value}`);
    setTimeout(() => setClassicFlash(null), 1200);
  };

  const handleClassicReroll = () => {
    const st = ensureClassic();
    if (st.rerollsLeft <= 0) return;
    setClassic(rerollClassicCards(st, position.id));
  };

  const handleModeSwitch = (mode: 'custom' | 'classic') => {
    setBuildMode(mode);
    if (mode === 'classic' && !classic) {
      setClassic(startClassicBuild(position.id));
    }
  };

  const renderClassicStep = () => {
    const st = ensureClassic();
    const attr = CLASSIC_ROUND_ORDER[st.round];
    const done = st.done;
    const attrs = classicPicksToAttributes(st.picks);
    const pot = classicPicksToPotential(st.picks);

    return (
      <div className="creation-step animate-in" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div>
          <h2 style={{ fontSize: 24, marginBottom: 8, color: TEXT_PRIMARY }}>🎴 抽卡建号（经典模式）</h2>
          <p style={{ color: TEXT_SECONDARY, fontSize: 14, lineHeight: 1.6 }}>
            每轮抽 5 名球员，挑一张，把他的一项能力<b>扣到你身上</b>。抽到什么就是什么——
            可能开局就是超巨胚子，也可能一手烂牌。{done ? '' : `还剩 ${CLASSIC_ROUND_ORDER.length - st.round} 轮。`}
          </p>
        </div>

        {/* 已锁定的属性 */}
        <div style={{ ...glassCard, padding: 16 }}>
          <div style={{ fontSize: 12, color: TEXT_MUTED, marginBottom: 10, letterSpacing: 1 }}>
            已锁定 {st.picks.length}/{CLASSIC_ROUND_ORDER.length}
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
            {CORE_ATTRIBUTES.map(a => {
              const picked = st.picks.find(p => p.attr === a);
              return (
                <div key={a} style={{
                  padding: '8px 10px',
                  borderRadius: RADIUS_SM,
                  background: picked ? 'rgba(255,107,53,0.10)' : 'rgba(255,255,255,0.04)',
                  border: `1px solid ${picked ? BORDER_ACCENT : BORDER}`,
                }}>
                  <div style={{ fontSize: 11, color: TEXT_MUTED }}>{CLASSIC_ATTR_LABEL[a]}</div>
                  <div style={{ fontSize: 20, fontWeight: 800, color: picked ? ACCENT : TEXT_MUTED }}>
                    {picked ? picked.card.value : '—'}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {!done && (
          <>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div style={{ fontSize: 14, color: TEXT_PRIMARY, fontWeight: 700 }}>
                第 {st.round + 1} 轮 · 正在抽 <span style={{ color: ACCENT }}>{CLASSIC_ATTR_LABEL[attr]}</span>
              </div>
              <button
                onClick={handleClassicReroll}
                disabled={st.rerollsLeft <= 0}
                style={{
                  padding: '6px 14px', fontSize: 12, borderRadius: 20,
                  border: `1px solid ${BORDER}`,
                  background: st.rerollsLeft > 0 ? BG_CARD : 'transparent',
                  color: st.rerollsLeft > 0 ? TEXT_PRIMARY : TEXT_MUTED,
                  cursor: st.rerollsLeft > 0 ? 'pointer' : 'not-allowed',
                }}
              >
                🎲 换一批（剩 {st.rerollsLeft}）
              </button>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: 10 }}>
              {st.cards.map((card, i) => (
                <button
                  key={i}
                  onClick={() => handleClassicPick(i)}
                  style={{
                    textAlign: 'left',
                    padding: 12,
                    borderRadius: RADIUS_SM,
                    border: `1px solid ${card.legend ? '#fbbf24' : BORDER}`,
                    background: card.legend ? 'rgba(251,191,36,0.10)' : BG_CARD,
                    cursor: 'pointer',
                    fontFamily: 'inherit',
                    transition: 'transform .15s, box-shadow .15s',
                  }}
                  onMouseEnter={e => { (e.currentTarget as HTMLElement).style.transform = 'translateY(-3px)'; }}
                  onMouseLeave={e => { (e.currentTarget as HTMLElement).style.transform = 'none'; }}
                >
                  <div style={{ fontSize: 13, fontWeight: 700, color: TEXT_PRIMARY, marginBottom: 2 }}>
                    {card.legend ? '★ ' : ''}{card.player.name}
                  </div>
                  <div style={{ fontSize: 11, color: TEXT_MUTED, marginBottom: 8 }}>
                    {card.player.pos}{card.player.pos2 ? `/${card.player.pos2}` : ''} · OVR {card.player.ovr}
                  </div>
                  <div style={{ fontSize: 22, fontWeight: 900, color: ACCENT }}>
                    {card.value}
                  </div>
                  <div style={{ fontSize: 10, color: TEXT_MUTED }}>
                    原始 {card.rawValue}
                    {card.penalty < 0.999 ? ` ×${card.penalty.toFixed(2)}` : ''}
                  </div>
                </button>
              ))}
            </div>
            {classicFlash && (
              <div style={{ fontSize: 13, color: SUCCESS, fontWeight: 700 }}>✅ {classicFlash}</div>
            )}
          </>
        )}

        {done && (
          <div style={{ ...glassCard, padding: 20, textAlign: 'center' }}>
            <div style={{ fontSize: 13, color: TEXT_MUTED, marginBottom: 6 }}>抽卡完成 · 初始 OVR</div>
            <div style={{ fontSize: 44, fontWeight: 900, color: ACCENT }}>{calcOVR(attrs, position.id)}</div>
            <div style={{ fontSize: 13, color: TEXT_SECONDARY, marginTop: 6 }}>
              潜力上限 <b style={{ color: ACCENT }}>{pot} · {getPotentialGrade(pot)}</b>
            </div>
          </div>
        )}
      </div>
    );
  };

  const renderBodyStep = () => {
    const gradeColor = GRADE_COLORS[bodyBuild.grade] || GRADE_COLORS.C;

    // 2026-12-04 经典模式：本步顶部先让玩家二选一（自建 / 抽卡），再渲染对应内容
    const modeSwitcher = (
      <div style={{
        display: 'flex', gap: 10, padding: 6,
        background: 'rgba(255,255,255,0.05)', borderRadius: RADIUS_SM,
        border: `1px solid ${BORDER}`,
      }}>
        {([
          ['custom', '🧬 自建模式', '按身高/臂展/体重算出属性，可预期'],
          ['classic', '🎴 经典模式', '抽卡决定属性，抽到什么是什么'],
        ] as const).map(([mode, label, desc]) => (
          <button
            key={mode}
            onClick={() => handleModeSwitch(mode)}
            style={{
              flex: 1, padding: '10px 12px', borderRadius: 10,
              border: `1px solid ${buildMode === mode ? BORDER_ACCENT : 'transparent'}`,
              background: buildMode === mode ? 'rgba(255,107,53,0.14)' : 'transparent',
              color: buildMode === mode ? ACCENT : TEXT_SECONDARY,
              cursor: 'pointer', fontFamily: 'inherit', textAlign: 'left',
            }}
          >
            <div style={{ fontSize: 14, fontWeight: 800 }}>{label}</div>
            <div style={{ fontSize: 11, color: TEXT_MUTED, marginTop: 2 }}>{desc}</div>
          </button>
        ))}
      </div>
    );

    if (buildMode === 'classic') {
      return (
        <div className="creation-step animate-in" style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          <div>
            <h2 style={{ fontSize: 24, marginBottom: 8, color: TEXT_PRIMARY }}>📏 塑造你的球员</h2>
            <p style={{ color: TEXT_SECONDARY, fontSize: 14, lineHeight: 1.6 }}>
              两种建号方式共用同一套后续规则，选一个你喜欢的
            </p>
          </div>
          {modeSwitcher}
          {renderClassicStep()}
        </div>
      );
    }

    return (
      <div className="creation-step animate-in" style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
        <div>
          <h2 style={{ fontSize: 24, marginBottom: 8, color: TEXT_PRIMARY }}>📏 身体建模</h2>
          <p style={{ color: TEXT_SECONDARY, fontSize: 14, lineHeight: 1.6 }}>
            拖动滑块调整身体数据，右侧实时显示建模评价
          </p>
        </div>
        {modeSwitcher}

        <div style={{
          display: 'grid',
          gridTemplateColumns: '1fr 280px',
          gap: 20,
        }}>
          {/* 左侧：滑块面板 */}
          <div style={{ ...glassCard, display: 'flex', flexDirection: 'column', gap: 24 }}>
            {/* 位置参考信息 */}
            <div style={{
              padding: '12px 16px',
              background: 'rgba(255,107,53,0.08)',
              border: `1px solid ${BORDER_ACCENT}`,
              borderRadius: RADIUS_SM,
              fontSize: 13,
              color: TEXT_SECONDARY,
              lineHeight: 1.6,
            }}>
              <strong style={{ color: ACCENT }}>{position.name}</strong> 身体参考标准：
              身高 {bodyStandard.minHeight}-{bodyStandard.maxHeight}cm（平均 {bodyStandard.avgHeight}cm），
              体重 {bodyStandard.minWeight}-{bodyStandard.maxWeight}kg（平均 {bodyStandard.avgWeight}kg），
              臂展 = 身高 +0~25cm（同位置均值 +{APE_INDEX_MEAN[position.id] ?? 8}cm）
            </div>

            {/* 身高滑块 */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: 14, fontWeight: 600, color: TEXT_SECONDARY }}>身高</span>
                <span style={{
                  fontSize: 20,
                  fontWeight: 900,
                  color: ACCENT,
                }}>
                  {height} <span style={{ fontSize: 13, fontWeight: 500, color: TEXT_MUTED }}>cm</span>
                </span>
              </div>
              <div style={{ position: 'relative' }}>
                <input
                  type="range"
                  min={bodyStandard.minHeight}
                  max={bodyStandard.maxHeight}
                  value={height}
                  onChange={e => {
                    const h = Number(e.target.value);
                    setHeight(h);
                    setWingspan(prev => Math.max(
                      h + APE_INDEX_RANGE.min,
                      Math.min(h + APE_INDEX_RANGE.max, prev),
                    ));
                  }}
                  style={{
                    width: '100%',
                    height: 8,
                    WebkitAppearance: 'none',
                    appearance: 'none',
                    background: `linear-gradient(90deg, ${ACCENT} 0%, ${ACCENT} ${((height - bodyStandard.minHeight) / (bodyStandard.maxHeight - bodyStandard.minHeight)) * 100}%, rgba(255,255,255,0.1) ${((height - bodyStandard.minHeight) / (bodyStandard.maxHeight - bodyStandard.minHeight)) * 100}%, rgba(255,255,255,0.1) 100%)`,
                    borderRadius: 4,
                    outline: 'none',
                    cursor: 'pointer',
                  }}
                />
                {/* 平均值标记 */}
                <div style={{
                  position: 'absolute',
                  bottom: -18,
                  left: `${((bodyStandard.avgHeight - bodyStandard.minHeight) / (bodyStandard.maxHeight - bodyStandard.minHeight)) * 100}%`,
                  transform: 'translateX(-50%)',
                  fontSize: 10,
                  color: TEXT_MUTED,
                  whiteSpace: 'nowrap',
                }}>
                  <div style={{
                    width: 2,
                    height: 8,
                    background: TEXT_MUTED,
                    margin: '0 auto 2px',
                  }} />
                  平均 {bodyStandard.avgHeight}
                </div>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: TEXT_MUTED, marginTop: 6 }}>
                <span>{bodyStandard.minHeight}cm</span>
                <span>{bodyStandard.maxHeight}cm</span>
              </div>
            </div>

            {/* 体重滑块 */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: 14, fontWeight: 600, color: TEXT_SECONDARY }}>体重</span>
                <span style={{
                  fontSize: 20,
                  fontWeight: 900,
                  color: ACCENT,
                }}>
                  {weight} <span style={{ fontSize: 13, fontWeight: 500, color: TEXT_MUTED }}>kg</span>
                </span>
              </div>
              <div style={{ position: 'relative' }}>
                <input
                  type="range"
                  min={bodyStandard.minWeight}
                  max={bodyStandard.maxWeight}
                  value={weight}
                  onChange={e => setWeight(Number(e.target.value))}
                  style={{
                    width: '100%',
                    height: 8,
                    WebkitAppearance: 'none',
                    appearance: 'none',
                    background: `linear-gradient(90deg, ${ACCENT} 0%, ${ACCENT} ${((weight - bodyStandard.minWeight) / (bodyStandard.maxWeight - bodyStandard.minWeight)) * 100}%, rgba(255,255,255,0.1) ${((weight - bodyStandard.minWeight) / (bodyStandard.maxWeight - bodyStandard.minWeight)) * 100}%, rgba(255,255,255,0.1) 100%)`,
                    borderRadius: 4,
                    outline: 'none',
                    cursor: 'pointer',
                  }}
                />
                <div style={{
                  position: 'absolute',
                  bottom: -18,
                  left: `${((bodyStandard.avgWeight - bodyStandard.minWeight) / (bodyStandard.maxWeight - bodyStandard.minWeight)) * 100}%`,
                  transform: 'translateX(-50%)',
                  fontSize: 10,
                  color: TEXT_MUTED,
                  whiteSpace: 'nowrap',
                }}>
                  <div style={{ width: 2, height: 8, background: TEXT_MUTED, margin: '0 auto 2px' }} />
                  平均 {bodyStandard.avgWeight}
                </div>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: TEXT_MUTED, marginTop: 6 }}>
                <span>{bodyStandard.minWeight}kg</span>
                <span>{bodyStandard.maxWeight}kg</span>
              </div>
            </div>

            {/* 臂展滑块 */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: 14, fontWeight: 600, color: TEXT_SECONDARY }}>臂展</span>
                <span style={{ fontSize: 20, fontWeight: 900, color: ACCENT }}>
                  {wingspan} <span style={{ fontSize: 13, fontWeight: 500, color: TEXT_MUTED }}>cm</span>
                  <span style={{
                    fontSize: 12,
                    fontWeight: 600,
                    color: wingspan > height ? SUCCESS : wingspan < height ? DANGER : TEXT_MUTED,
                    marginLeft: 6,
                  }}>
                    (+{wingspan - height}cm)
                  </span>
                </span>
              </div>
              <div style={{ position: 'relative' }}>
                <input
                  type="range"
                  min={apeMin}
                  max={apeMax}
                  value={wingspan}
                  onChange={e => setWingspan(Number(e.target.value))}
                  style={{
                    width: '100%',
                    height: 8,
                    WebkitAppearance: 'none',
                    appearance: 'none',
                    background: `linear-gradient(90deg, ${ACCENT} 0%, ${ACCENT} ${((wingspan - apeMin) / (apeMax - apeMin)) * 100}%, rgba(255,255,255,0.1) ${((wingspan - apeMin) / (apeMax - apeMin)) * 100}%, rgba(255,255,255,0.1) 100%)`,
                    borderRadius: 4,
                    outline: 'none',
                    cursor: 'pointer',
                  }}
                />
                <div style={{
                  position: 'absolute',
                  bottom: -18,
                  left: `${((apeDefault - apeMin) / (apeMax - apeMin)) * 100}%`,
                  transform: 'translateX(-50%)',
                  fontSize: 10,
                  color: TEXT_MUTED,
                  whiteSpace: 'nowrap',
                }}>
                  <div style={{ width: 2, height: 8, background: TEXT_MUTED, margin: '0 auto 2px' }} />
                  默认 +{apeDefault - height}cm
                </div>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: TEXT_MUTED, marginTop: 6 }}>
                <span>同身高 {apeMin}cm</span>
                <span>+{APE_INDEX_RANGE.max}cm（{apeMax}cm）</span>
              </div>
            </div>
          </div>

          {/* 右侧：建模评价面板 */}
          <div style={{
            ...glassCard,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 12,
            position: 'sticky',
            top: 20,
            height: 'fit-content',
          }}>
            <div style={{
              fontSize: 13,
              fontWeight: 600,
              color: TEXT_MUTED,
              textTransform: 'uppercase',
              letterSpacing: 2,
            }}>
              建模评价
            </div>

            {/* 等级 */}
            <div style={{
              width: 80,
              height: 80,
              borderRadius: '50%',
              background: `radial-gradient(circle, ${gradeColor}33, ${gradeColor}11)`,
              border: `4px solid ${gradeColor}`,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: 40,
              fontWeight: 900,
              color: gradeColor,
              boxShadow: `0 0 30px ${gradeColor}33`,
            }}>
              {bodyBuild.grade}
            </div>

            {/* 建模名称 */}
            <div style={{
              fontSize: 18,
              fontWeight: 700,
              color: TEXT_PRIMARY,
              textAlign: 'center',
            }}>
              {bodyBuild.name}
            </div>

            {/* 描述 */}
            <div style={{
              fontSize: 13,
              color: TEXT_SECONDARY,
              textAlign: 'center',
              lineHeight: 1.6,
            }}>
              {bodyBuild.description}
            </div>

            {/* 建模 -> 潜力 的直接影响（2026-12-04 可玩性改造，反馈 #6）
                以前这里的等级只是一句评语，S 级身形和 D 级身形在数值上毫无区别；
                现在综合分直接折成潜力，玩家捏身体时能当场看到上限变化。 */}
            <div style={{
              width: '100%',
              padding: '10px 12px',
              borderRadius: RADIUS_SM,
              background: bodyBuild.potentialBonus >= 0 ? 'rgba(74,222,128,0.10)' : 'rgba(239,68,68,0.10)',
              border: `1px solid ${bodyBuild.potentialBonus >= 0 ? 'rgba(74,222,128,0.28)' : 'rgba(239,68,68,0.28)'}`,
              textAlign: 'center',
            }}>
              <div style={{ fontSize: 12, color: TEXT_MUTED, marginBottom: 2 }}>
                建模对潜力的影响
              </div>
              <div style={{
                fontSize: 18,
                fontWeight: 800,
                color: bodyBuild.potentialBonus >= 0 ? SUCCESS : DANGER,
              }}>
                {bodyBuild.potentialBonus >= 0 ? '+' : ''}{bodyBuild.potentialBonus} 潜力上限
              </div>
              <div style={{ fontSize: 11, color: TEXT_MUTED, marginTop: 2 }}>
                综合评分 {bodyBuild.totalScore.toFixed(2)} · S +10 / A +6 / B +2 / C -2 / D -8
              </div>
            </div>

            {/* 属性效果 */}
            {Object.keys(bodyBuild.effects).length > 0 && (
              <div style={{ width: '100%' }}>
                <div style={{
                  fontSize: 12,
                  fontWeight: 600,
                  color: TEXT_MUTED,
                  marginBottom: 8,
                  textAlign: 'center',
                  textTransform: 'uppercase',
                  letterSpacing: 1,
                }}>
                  属性影响
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {Object.entries(bodyBuild.effects).map(([attr, val]) => {
                    const isPositive = (val as number) > 0;
                    return (
                      <div key={attr} style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        padding: '6px 12px',
                        background: isPositive ? 'rgba(74,222,128,0.08)' : 'rgba(239,68,68,0.08)',
                        borderRadius: RADIUS_SM,
                      }}>
                        <span style={{ fontSize: 13, color: TEXT_SECONDARY }}>
                          {CORE_ATTRIBUTE_NAMES[attr as CoreAttribute] || attr}
                        </span>
                        <span style={{
                          fontSize: 13,
                          fontWeight: 700,
                          color: isPositive ? SUCCESS : DANGER,
                        }}>
                          {isPositive ? '+' : ''}{val}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>

      </div>
    );
  };

  // ===== Step 5: 青训俱乐部选择（仅中国青训路线） =====
  const renderYouthClubStep = () => (
    <div className="creation-step animate-in" style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div>
        <h2 style={{ fontSize: 24, marginBottom: 8, color: TEXT_PRIMARY }}>🏟️ 青训俱乐部</h2>
        <p style={{ color: TEXT_SECONDARY, fontSize: 14 }}>
          选择你要加入的CBA青训俱乐部。不同俱乐部有不同的训练特色和培养体系。
        </p>
      </div>

      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))',
        gap: 12,
      }}>
        {YOUTH_CLUBS_CN.map(yc => {
          const selected = youthClub.id === yc.id;
          return (
            <div
              key={yc.id}
              style={getOptionCardStyle(selected)}
              onClick={() => setYouthClub(yc)}
              onMouseEnter={e => {
                if (!selected) (e.currentTarget as HTMLElement).style.borderColor = ACCENT;
              }}
              onMouseLeave={e => {
                if (!selected) (e.currentTarget as HTMLElement).style.borderColor = BORDER;
              }}
            >
              <div style={{ fontSize: 15, fontWeight: 700, color: TEXT_PRIMARY, marginBottom: 2 }}>
                {yc.name}
              </div>
              <div style={{ fontSize: 11, color: ACCENT, marginBottom: 6 }}>
                所属：{yc.parentClub}
              </div>
              <div style={{ fontSize: 12, color: TEXT_MUTED, lineHeight: 1.5, marginBottom: 8 }}>
                {yc.desc}
              </div>
              {/* 声望星级 */}
              <div style={{ marginBottom: 8 }}>
                {Array.from({ length: 5 }, (_, i) => (
                  <span key={i} style={{
                    fontSize: 14,
                    color: i < getSchoolStars(yc) ? WARNING : 'rgba(255,255,255,0.1)',
                    marginRight: 1,
                  }}>
                    ★
                  </span>
                ))}
                <span style={{ fontSize: 11, color: TEXT_MUTED, marginLeft: 4 }}>
                  {getSchoolStars(yc)}/5
                </span>
              </div>
              {/* 加成 */}
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, justifyContent: 'center' }}>
                {Object.entries(yc.bonuses).map(([attr, val]) => (
                  <span key={attr} style={{
                    fontSize: 11,
                    padding: '2px 8px',
                    borderRadius: 10,
                    background: 'rgba(74,222,128,0.15)',
                    color: SUCCESS,
                    fontWeight: 600,
                  }}>
                    {CORE_ATTRIBUTE_NAMES[attr as CoreAttribute] || attr} +{val}
                  </span>
                ))}
              </div>
            </div>
          );
        })}
      </div>

          </div>
  );

  // ===== Step 5: 高中选择 =====
  const renderHighSchoolStep = () => (
    <div className="creation-step animate-in" style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div>
        <h2 style={{ fontSize: 24, marginBottom: 8, color: TEXT_PRIMARY }}>🏫 高中选择</h2>
        <p style={{ color: TEXT_SECONDARY, fontSize: 14 }}>
          {origin.region === 'china'
            ? '国内篮球名校，不同学校有不同的训练特色'
            : '美国篮球名校，这里是通往NCAA的跳板'}
        </p>
      </div>

      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))',
        gap: 12,
      }}>
        {availableHighSchools.map(hs => {
          const selected = highSchool.id === hs.id;
          return (
            <div
              key={hs.id}
              style={getOptionCardStyle(selected)}
              onClick={() => setHighSchool(hs)}
              onMouseEnter={e => {
                if (!selected) (e.currentTarget as HTMLElement).style.borderColor = ACCENT;
              }}
              onMouseLeave={e => {
                if (!selected) (e.currentTarget as HTMLElement).style.borderColor = BORDER;
              }}
            >
              <div style={{ fontSize: 15, fontWeight: 700, color: TEXT_PRIMARY, marginBottom: 4 }}>
                {hs.name}
              </div>
              <div style={{ fontSize: 12, color: TEXT_MUTED, lineHeight: 1.5, marginBottom: 8 }}>
                {hs.desc}
              </div>
              {/* 声望星级 */}
              <div style={{ marginBottom: 8 }}>
                {Array.from({ length: 5 }, (_, i) => (
                  <span key={i} style={{
                    fontSize: 14,
                    color: i < getSchoolStars(hs) ? WARNING : 'rgba(255,255,255,0.1)',
                    marginRight: 1,
                  }}>
                    ★
                  </span>
                ))}
                <span style={{ fontSize: 11, color: TEXT_MUTED, marginLeft: 4 }}>
                  {getSchoolStars(hs)}/5
                </span>
              </div>
              {/* 加成 */}
              {Object.keys(hs.bonuses).length > 0 && (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, justifyContent: 'center' }}>
                  {Object.entries(hs.bonuses).map(([attr, val]) => (
                    <span key={attr} style={{
                      fontSize: 11,
                      padding: '2px 8px',
                      borderRadius: 10,
                      background: 'rgba(74,222,128,0.15)',
                      color: SUCCESS,
                      fontWeight: 600,
                    }}>
                      {CORE_ATTRIBUTE_NAMES[attr as CoreAttribute] || attr} +{val}
                    </span>
                  ))}
                </div>
              )}
              {Object.keys(hs.bonuses).length === 0 && (
                <div style={{ fontSize: 11, color: TEXT_MUTED, fontStyle: 'italic' }}>
                  无特殊加成
                </div>
              )}
            </div>
          );
        })}
      </div>

          </div>
  );

  // ===== Step 6: 家庭背景 =====
  const renderFamilyStep = () => (
    <div className="creation-step animate-in" style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div>
        <h2 style={{ fontSize: 24, marginBottom: 8, color: TEXT_PRIMARY }}>👨‍👩‍👦 家庭背景</h2>
        <p style={{ color: TEXT_SECONDARY, fontSize: 14 }}>
          家庭背景影响初始属性、心理状态和财富
        </p>
      </div>

      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))',
        gap: 12,
      }}>
        {FAMILIES.map(f => {
          const selected = family.id === f.id;
          const hasBonuses = Object.keys(f.bonuses).length > 0;
          const hasMetaBonuses = Object.keys(f.metaBonuses).length > 0;
          return (
            <div
              key={f.id}
              style={getOptionCardStyle(selected)}
              onClick={() => setFamily(f)}
              onMouseEnter={e => {
                if (!selected) (e.currentTarget as HTMLElement).style.borderColor = ACCENT;
              }}
              onMouseLeave={e => {
                if (!selected) (e.currentTarget as HTMLElement).style.borderColor = BORDER;
              }}
            >
              <div style={{ fontSize: 16, fontWeight: 700, color: TEXT_PRIMARY, marginBottom: 4 }}>
                {f.name}
              </div>
              <div style={{ fontSize: 12, color: TEXT_MUTED, lineHeight: 1.5, marginBottom: 10 }}>
                {f.desc}
              </div>

              {/* 属性加成 */}
              {hasBonuses && (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, justifyContent: 'center', marginBottom: 6 }}>
                  {Object.entries(f.bonuses).map(([attr, val]) => (
                    <span key={attr} style={{
                      fontSize: 11,
                      padding: '2px 8px',
                      borderRadius: 10,
                      background: 'rgba(74,222,128,0.15)',
                      color: SUCCESS,
                      fontWeight: 600,
                    }}>
                      {CORE_ATTRIBUTE_NAMES[attr as CoreAttribute] || attr} +{val}
                    </span>
                  ))}
                </div>
              )}

              {/* 元属性加成 */}
              {hasMetaBonuses && (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, justifyContent: 'center', marginBottom: 6 }}>
                  {Object.entries(f.metaBonuses).map(([meta, val]) => {
                    const metaNames: Record<string, string> = {
                      fame: '名气', health: '健康', morale: '士气', purity: '清白',
                    };
                    return (
                      <span key={meta} style={{
                        fontSize: 11,
                        padding: '2px 8px',
                        borderRadius: 10,
                        background: 'rgba(0,212,255,0.15)',
                        color: ACCENT_BLUE,
                        fontWeight: 600,
                      }}>
                        {metaNames[meta] || meta} +{val}
                      </span>
                    );
                  })}
                </div>
              )}

              {/* 财富加成 */}
              <div style={{ marginTop: 4 }}>
                <span style={{
                  fontSize: 11,
                  padding: '2px 10px',
                  borderRadius: 10,
                  background: f.wealthBonus >= 0 ? 'rgba(251,191,36,0.15)' : 'rgba(239,68,68,0.15)',
                  color: f.wealthBonus >= 0 ? WARNING : DANGER,
                  fontWeight: 600,
                }}>
                  财富 {f.wealthBonus >= 0 ? '+' : ''}{f.wealthBonus}
                </span>
              </div>
            </div>
          );
        })}
      </div>

          </div>
  );

  // ===== Step 7: 篮球启蒙 =====
  const renderBasketball启蒙Step = () => (
    <div className="creation-step animate-in" style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div>
        <h2 style={{ fontSize: 24, marginBottom: 8, color: TEXT_PRIMARY }}>🔥 你的篮球启蒙</h2>
        <p style={{ color: TEXT_SECONDARY, fontSize: 14 }}>
          选择你的篮球成长路径，这将影响你的潜力与基础属性
        </p>
      </div>

      <div style={{
        display: 'grid',
        gridTemplateColumns: '1fr 1fr',
        gap: 16,
      }}>
        {/* 打野球（街头背景） */}
        <div
          style={getOptionCardStyle(background === 'street')}
          onClick={() => { setBackground('street'); setGrowthArchetypePreset(rollGrowthArchetype()); }}
          onMouseEnter={e => {
            if (background !== 'street') (e.currentTarget as HTMLElement).style.borderColor = ACCENT;
          }}
          onMouseLeave={e => {
            if (background !== 'street') (e.currentTarget as HTMLElement).style.borderColor = BORDER;
          }}
        >
          <div style={{ fontSize: 36, marginBottom: 8 }}>🏀</div>
          <div style={{ fontSize: 18, fontWeight: 700, color: TEXT_PRIMARY, marginBottom: 6 }}>
            街头野球
          </div>
          <div style={{ fontSize: 13, color: TEXT_SECONDARY, lineHeight: 1.6, marginBottom: 14 }}>
            打野球：你在街头粗糙的沥青球场上与成年人肉搏，野蛮生长。你拥有极佳的创造力，但对战术纪律嗤之以鼻。
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, justifyContent: 'center' }}>
            <span style={{ fontSize: 11, padding: '3px 10px', borderRadius: 10, background: 'rgba(74,222,128,0.15)', color: SUCCESS, fontWeight: 600 }}>
              潜力 +7
            </span>
            <span style={{ fontSize: 11, padding: '3px 10px', borderRadius: 10, background: 'rgba(74,222,128,0.15)', color: SUCCESS, fontWeight: 600 }}>
              运动 +5
            </span>
            <span style={{ fontSize: 11, padding: '3px 10px', borderRadius: 10, background: 'rgba(239,68,68,0.15)', color: DANGER, fontWeight: 600 }}>
              自律 -10
            </span>
          </div>
        </div>

        {/* 篮球培训（学院背景） */}
        <div
          style={getOptionCardStyle(background === 'academy')}
          onClick={() => { setBackground('academy'); setGrowthArchetypePreset(rollGrowthArchetype()); }}
          onMouseEnter={e => {
            if (background !== 'academy') (e.currentTarget as HTMLElement).style.borderColor = ACCENT;
          }}
          onMouseLeave={e => {
            if (background !== 'academy') (e.currentTarget as HTMLElement).style.borderColor = BORDER;
          }}
        >
          <div style={{ fontSize: 36, marginBottom: 8 }}>📚</div>
          <div style={{ fontSize: 18, fontWeight: 700, color: TEXT_PRIMARY, marginBottom: 6 }}>
            学院派
          </div>
          <div style={{ fontSize: 13, color: TEXT_SECONDARY, lineHeight: 1.6, marginBottom: 14 }}>
            篮球培训：你从小接受严苛的学院派战术训练，视纪律为生命。基础扎实，但缺乏一些野性。
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, justifyContent: 'center' }}>
            <span style={{ fontSize: 11, padding: '3px 10px', borderRadius: 10, background: 'rgba(239,68,68,0.15)', color: DANGER, fontWeight: 600 }}>
              潜力 -3
            </span>
            <span style={{ fontSize: 11, padding: '3px 10px', borderRadius: 10, background: 'rgba(74,222,128,0.15)', color: SUCCESS, fontWeight: 600 }}>
              自律 +15
            </span>
            <span style={{ fontSize: 11, padding: '3px 10px', borderRadius: 10, background: 'rgba(0,212,255,0.15)', color: ACCENT_BLUE, fontWeight: 600 }}>
              士气 +10
            </span>
          </div>
        </div>
      </div>

          </div>
  );

  // ===== Step 4: 发展路线选择（仅中国地区） =====
  const renderRouteStep = () => {
    const isCampus = developmentRoute === 'campus';

    return (
      <div className="creation-step animate-in" style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
        <div>
          <h2 style={{ fontSize: 24, marginBottom: 8, color: TEXT_PRIMARY }}>🛤️ 发展路线</h2>
          <p style={{ color: TEXT_SECONDARY, fontSize: 14 }}>
            在初中阶段，你就要做出关键决定——走校园篮球路线还是职业青训路线。这将决定你高中毕业后的去向。
          </p>
        </div>

        <div style={{ display: 'flex', gap: 16 }}>
          {/* 校园路线 */}
          <button
            onClick={() => setDevelopmentRoute('campus')}
            style={{
              ...glassCard,
              flex: 1,
              padding: 28,
              cursor: 'pointer',
              border: `2px solid ${isCampus ? ACCENT : 'rgba(255,255,255,0.1)'}`,
              background: isCampus ? 'rgba(0,212,255,0.08)' : 'rgba(255,255,255,0.03)',
              textAlign: 'center',
              transition: 'all 0.2s',
            }}
            onMouseEnter={e => {
              e.currentTarget.style.borderColor = 'rgba(0,212,255,0.5)';
              e.currentTarget.style.background = 'rgba(0,212,255,0.05)';
            }}
            onMouseLeave={e => {
              e.currentTarget.style.borderColor = isCampus ? ACCENT : 'rgba(255,255,255,0.1)';
              e.currentTarget.style.background = isCampus ? 'rgba(0,212,255,0.08)' : 'rgba(255,255,255,0.03)';
            }}
          >
            <div style={{ fontSize: 42, marginBottom: 12 }}>🎓</div>
            <div style={{ fontSize: 20, fontWeight: 700, marginBottom: 8, color: '#00d4ff' }}>校园篮球</div>
            <div style={{ fontSize: 13, color: TEXT_SECONDARY, lineHeight: 1.7 }}>
              CUBA大学联赛 → NBA选秀<br />
              需要文化分达标才能被录取<br />
              可获得大学文凭和人脉资源<br />
              训练体系更全面
            </div>
          </button>

          {/* 青训路线 */}
          <button
            onClick={() => setDevelopmentRoute('youthTraining')}
            style={{
              ...glassCard,
              flex: 1,
              padding: 28,
              cursor: 'pointer',
              border: `2px solid ${!isCampus ? ACCENT : 'rgba(255,255,255,0.1)'}`,
              background: !isCampus ? 'rgba(255,107,53,0.08)' : 'rgba(255,255,255,0.03)',
              textAlign: 'center',
              transition: 'all 0.2s',
            }}
            onMouseEnter={e => {
              e.currentTarget.style.borderColor = 'rgba(255,107,53,0.5)';
              e.currentTarget.style.background = 'rgba(255,107,53,0.05)';
            }}
            onMouseLeave={e => {
              e.currentTarget.style.borderColor = !isCampus ? ACCENT : 'rgba(255,255,255,0.1)';
              e.currentTarget.style.background = !isCampus ? 'rgba(255,107,53,0.08)' : 'rgba(255,255,255,0.03)';
            }}
          >
            <div style={{ fontSize: 42, marginBottom: 12 }}>🏀</div>
            <div style={{ fontSize: 20, fontWeight: 700, marginBottom: 8, color: '#ff6b35' }}>职业青训</div>
            <div style={{ fontSize: 13, color: TEXT_SECONDARY, lineHeight: 1.7 }}>
              CBA青年队 → CBA联赛 → NBA<br />
              无需文化分，更早职业化<br />
              身体对抗和防守训练密集<br />
              签约金和薪资更早到手
            </div>
          </button>
        </div>

      </div>
    );
  };

  // ===== Step 7: 确认创建 =====
  const renderConfirmStep = () => {
    const gradeColor = GRADE_COLORS[bodyBuild.grade] || GRADE_COLORS.C;
    // 经典模式：确认页展示抽卡得到的属性与潜力
    const isClassic = buildMode === 'classic' && !!classic?.done;
    const shownAttrs = isClassic ? classicPicksToAttributes(classic!.picks) : previewAttrs;
    const shownPotential = isClassic ? classicPicksToPotential(classic!.picks) : previewPotential;

    return (
      <div className="creation-step animate-in" style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
        <div>
          <h2 style={{ fontSize: 24, marginBottom: 8, color: TEXT_PRIMARY }}>✅ 确认创建</h2>
          <p style={{ color: TEXT_SECONDARY, fontSize: 14 }}>
            确认你的球员信息，一切就绪后开始你的篮球生涯
          </p>
        </div>

        {/* 球员概览 */}
        <div style={{
          ...glassCard,
          textAlign: 'center',
          padding: 32,
        }}>
          <div style={{
            width: 80,
            height: 80,
            borderRadius: '50%',
            background: `linear-gradient(135deg, ${ACCENT}, ${ACCENT_BLUE})`,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: 36,
            margin: '0 auto 12px',
          }}>
            {position.icon}
          </div>
          <div style={{ fontSize: 24, fontWeight: 900, color: TEXT_PRIMARY, marginBottom: 4 }}>
            {name || '未命名球员'}
          </div>
          <div style={{ fontSize: 14, color: TEXT_SECONDARY, marginBottom: 4 }}>
            #{jerseyNumber} · {position.name} · {handedness === 'right' ? '右手' : '左手'}
          </div>
          <div style={{ fontSize: 13, color: TEXT_MUTED }}>
            {origin.name} · {family.name} · {highSchool ? highSchool.name : '职业青训'}
          </div>
        </div>

        {/* 详细信息网格 */}
        <div style={{
          display: 'grid',
          gridTemplateColumns: '1fr 1fr',
          gap: 12,
        }}>
          {/* 基本信息 */}
          <div style={glassCard}>
            <div style={{
              fontSize: 13,
              fontWeight: 600,
              color: TEXT_MUTED,
              textTransform: 'uppercase',
              letterSpacing: 1,
              marginBottom: 12,
            }}>
              基本信息
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {[
                ['出身', origin.name],
                ['地区', origin.region === 'china' ? '中国' : '美国'],
                ['路径', origin.region === 'china' ? '国内高中 → CUBA → NBA' : '美高 → NCAA → NBA'],
                ['位置', position.name],
                ['高中', highSchool ? highSchool.name : '职业青训（无高中）'],
                ['家庭', family.name],
              ].map(([label, value]) => (
                <div key={label} style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ fontSize: 13, color: TEXT_MUTED }}>{label}</span>
                  <span style={{ fontSize: 13, color: TEXT_PRIMARY, fontWeight: 600 }}>{value}</span>
                </div>
              ))}
            </div>
          </div>

          {/* 身体数据 */}
          <div style={glassCard}>
            <div style={{
              fontSize: 13,
              fontWeight: 600,
              color: TEXT_MUTED,
              textTransform: 'uppercase',
              letterSpacing: 1,
              marginBottom: 12,
            }}>
              身体数据
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {[
                ['身高', `${height}cm`],
                ['体重', `${weight}kg`],
                ['臂展', `${wingspan}cm (+${wingspan - height}cm)`],
                ['建模', bodyBuild.name],
                ['等级', bodyBuild.grade],
                ['评价', bodyBuild.description],
              ].map(([label, value]) => (
                <div key={label} style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ fontSize: 13, color: TEXT_MUTED }}>{label}</span>
                  <span style={{
                    fontSize: 13,
                    color: label === '等级' ? gradeColor : TEXT_PRIMARY,
                    fontWeight: 600,
                  }}>
                    {value}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* 属性预览 */}
        <div style={glassCard}>
          <div style={{
            fontSize: 13,
            fontWeight: 600,
            color: TEXT_MUTED,
            textTransform: 'uppercase',
            letterSpacing: 1,
            marginBottom: 12,
          }}>
            初始属性预览
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {CORE_ATTRIBUTES.map(attr => {
              const val = shownAttrs[attr];
              const pct = (val / 99) * 100;
              return (
                <div key={attr} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <span style={{
                    width: 50,
                    fontSize: 13,
                    color: TEXT_SECONDARY,
                    textAlign: 'right',
                    flexShrink: 0,
                  }}>
                    {CORE_ATTRIBUTE_NAMES[attr]}
                  </span>
                  <div style={{
                    flex: 1,
                    height: 8,
                    background: 'rgba(255,255,255,0.1)',
                    borderRadius: 4,
                    overflow: 'hidden',
                  }}>
                    <div style={{
                      height: '100%',
                      width: `${pct}%`,
                      borderRadius: 4,
                      background: ATTR_COLORS[attr],
                      transition: 'width 0.5s ease',
                    }} />
                  </div>
                  <span style={{
                    width: 30,
                    fontSize: 13,
                    fontWeight: 700,
                    color: ATTR_COLORS[attr],
                    textAlign: 'left',
                    flexShrink: 0,
                  }}>
                    {val}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* 潜力评级 */}
        <div style={{
          ...glassCard,
          textAlign: 'center',
          padding: 20,
        }}>
          <div style={{ fontSize: 12, color: TEXT_MUTED, marginBottom: 4, textTransform: 'uppercase', letterSpacing: 1 }}>
            潜力评级
          </div>
          <div style={{
            fontSize: 42,
            fontWeight: 900,
            color: ACCENT,
          }}>
            {shownPotential} · {getPotentialGrade(shownPotential)}
          </div>
          <button
            onClick={handleRerollGrowth}
            disabled={!!seedInput.trim()}
            style={{
              marginTop: 8,
              padding: '6px 14px',
              fontSize: 12,
              borderRadius: 20,
              border: `1px solid ${BORDER}`,
              background: seedInput.trim() ? 'transparent' : BG_CARD,
              color: seedInput.trim() ? TEXT_MUTED : TEXT_PRIMARY,
              cursor: seedInput.trim() ? 'not-allowed' : 'pointer',
            }}
          >
            {seedInput.trim() ? '🔒 种子已锁定成长曲线' : `🎲 换一个成长曲线（当前：${GROWTH_LABEL[growthArchetypePreset]}）`}
          </button>
          <div style={{ fontSize: 11, color: TEXT_MUTED, marginTop: 6, lineHeight: 1.5 }}>
            潜力 = 建模天赋 + 出身能力 + 篮球启蒙，<strong>不靠随机</strong>；拖动身高/臂展/体重会实时改变它
          </div>
          <div style={{ fontSize: 11, color: TEXT_MUTED, marginTop: 4, lineHeight: 1.5 }}>
            成长曲线只决定你什么时候兑现：{GROWTH_DESC[growthArchetypePreset]}
          </div>
        </div>

        {/* OVR 综合能力 */}
        <div style={{
          ...glassCard,
          textAlign: 'center',
          padding: 20,
        }}>
          <div style={{ fontSize: 12, color: TEXT_MUTED, marginBottom: 4, textTransform: 'uppercase', letterSpacing: 1 }}>
            OVR 综合能力
          </div>
          <div style={{
            fontSize: 42,
            fontWeight: 900,
            background: `linear-gradient(135deg, ${ACCENT}, ${ACCENT_BLUE})`,
            WebkitBackgroundClip: 'text',
            WebkitTextFillColor: 'transparent',
            backgroundClip: 'text',
          }}>
            {previewOVR}
          </div>
          <div style={{ fontSize: 11, color: TEXT_MUTED }}>
            / 99
          </div>
        </div>

        {/* 身体建模效果 */}
        {Object.keys(bodyBuild.effects).length > 0 && (
          <div style={{
            ...glassCard,
            padding: 16,
          }}>
            <div style={{
              fontSize: 12,
              fontWeight: 600,
              color: TEXT_MUTED,
              marginBottom: 8,
              textTransform: 'uppercase',
              letterSpacing: 1,
            }}>
              身体建模效果
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {Object.entries(bodyBuild.effects).map(([attr, val]) => {
                const isPositive = (val as number) > 0;
                return (
                  <span key={attr} style={{
                    fontSize: 12,
                    padding: '4px 12px',
                    borderRadius: 10,
                    background: isPositive ? 'rgba(74,222,128,0.15)' : 'rgba(239,68,68,0.15)',
                    color: isPositive ? SUCCESS : DANGER,
                    fontWeight: 600,
                  }}>
                    {CORE_ATTRIBUTE_NAMES[attr as CoreAttribute] || attr} {isPositive ? '+' : ''}{val}
                  </span>
                );
              })}
            </div>
          </div>
        )}

        {/* 随机种子（种子闭环） */}
        <div style={{ ...glassCard, padding: 16 }}>
          <div style={{
            fontSize: 12,
            fontWeight: 600,
            color: TEXT_MUTED,
            marginBottom: 8,
            textTransform: 'uppercase',
            letterSpacing: 1,
          }}>
            随机种子 · 可选
          </div>
          <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
            <input
              value={seedInput}
              onChange={e => setSeedInput(e.target.value)}
              placeholder="留空 = 全新随机生涯；粘贴种子 = 复现该生涯"
              style={{
                flex: 1,
                padding: '10px 14px',
                borderRadius: RADIUS_SM,
                border: `1px solid ${BORDER}`,
                background: 'rgba(0,0,0,0.2)',
                color: TEXT_PRIMARY,
                fontSize: 13,
                fontFamily: 'inherit',
                outline: 'none',
              }}
            />
            {seedInput.trim() ? (
              <button
                onClick={() => setSeedInput('')}
                style={{
                  padding: '8px 14px',
                  fontSize: 12,
                  borderRadius: RADIUS_SM,
                  border: `1px solid ${BORDER}`,
                  background: 'transparent',
                  color: TEXT_SECONDARY,
                  cursor: 'pointer',
                  fontFamily: 'inherit',
                }}
              >
                清空
              </button>
            ) : null}
          </div>
          <div style={{ fontSize: 11, color: TEXT_MUTED, marginTop: 8, lineHeight: 1.6 }}>
            同一串种子 + 同一套选择 = 同一段生涯。退役后的总结卡会显示本段种子，可复制后在这里复现。
          </div>
        </div>

        {/* 按钮 */}
        <div style={{ display: 'flex', justifyContent: 'center', gap: 12 }}>
          <button
            onClick={handleCreate}
            style={{
              padding: '16px 48px',
              background: `linear-gradient(135deg, ${ACCENT}, ${ACCENT_HOVER})`,
              border: 'none',
              borderRadius: RADIUS,
              color: '#fff',
              fontSize: 18,
              fontWeight: 700,
              cursor: 'pointer',
              fontFamily: 'inherit',
              boxShadow: `0 4px 20px rgba(255,107,53,0.4)`,
              transition: 'all 0.2s',
            }}
            onMouseEnter={e => {
              (e.currentTarget as HTMLElement).style.transform = 'scale(1.03)';
              (e.currentTarget as HTMLElement).style.boxShadow = '0 6px 30px rgba(255,107,53,0.5)';
            }}
            onMouseLeave={e => {
              (e.currentTarget as HTMLElement).style.transform = 'scale(1)';
              (e.currentTarget as HTMLElement).style.boxShadow = '0 4px 20px rgba(255,107,53,0.4)';
            }}
          >
            🏀 开始生涯！
          </button>
        </div>
      </div>
    );
  };

  // ===== 顶部条（含返回与步骤计数） =====
  const renderTopBar = () => (
    <div style={{
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      maxWidth: 900,
      margin: '0 auto',
      padding: '20px 20px 0',
    }}>
      <button
        className="btn btn-secondary btn-sm"
        onClick={() => setScreen('mainMenu')}
      >
        返回主菜单
      </button>
      <div style={{ fontSize: 12, color: TEXT_MUTED, fontWeight: 500, letterSpacing: 0.5 }}>
        第 {actualStep + 1} / {visibleSteps.length} 步
      </div>
    </div>
  );

  // ===== 底部导航条（上一步 / 继续） ===== step 0-7 用，step 8 自带「开始生涯」按钮
  const isFirstStep = step === 0;
  const isLastStep = step === 8;
  const renderBottomNav = () => {
    if (isLastStep) return null;
    return (
      <div style={{
        position: 'sticky',
        bottom: 0,
        left: 0,
        right: 0,
        marginTop: 28,
        padding: '16px 20px',
        background: 'rgba(245, 245, 247, 0.85)',
        backdropFilter: 'blur(12px)',
        borderTop: '1px solid var(--border-color)',
        display: 'flex',
        gap: 12,
        justifyContent: 'space-between',
        zIndex: 5,
      }}>
        <button
          className="btn btn-secondary btn-lg"
          onClick={() => setStep(getPrevStep(step))}
          disabled={isFirstStep}
          style={{ flex: 1, maxWidth: 240, opacity: isFirstStep ? 0.4 : 1 }}
        >
          ← 上一步
        </button>
        <button
          className="btn btn-primary btn-lg"
          onClick={() => {
            // 2026-12-04 经典模式：没抽完卡不允许进入下一步，避免"半套属性"建号
            if (step === 3 && buildMode === 'classic' && !classic?.done) {
              setClassicFlash('请先把 6 轮抽卡完成');
              setTimeout(() => setClassicFlash(null), 1500);
              return;
            }
            setStep(getNextStep(step));
          }}
          style={{ flex: 1, maxWidth: 360 }}
        >
          继续 →
        </button>
      </div>
    );
  };

  // ===== 主渲染 =====
  return (
    <div className="main-menu">
      {renderTopBar()}

      {/* 主内容 */}
      <div style={{
        maxWidth: 900,
        margin: '0 auto',
        padding: '24px 20px 40px',
      }}>
        {/* 步骤指示器 */}
        {renderStepIndicator()}

        {/* 步骤内容 */}
        {step === 0 && renderOriginStep()}
        {step === 1 && renderPositionStep()}
        {step === 2 && renderNameStep()}
        {step === 3 && renderBodyStep()}
        {step === 4 && origin.region === 'china' && renderRouteStep()}
        {step === 5 && (developmentRoute === 'youthTraining' ? renderYouthClubStep() : renderHighSchoolStep())}
        {step === 6 && renderFamilyStep()}
        {step === 7 && renderBasketball启蒙Step()}
        {step === 8 && renderConfirmStep()}

        {/* 底部导航（最后一步自带按钮，不显示） */}
        {renderBottomNav()}
      </div>
    </div>
  );
};