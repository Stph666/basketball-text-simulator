// ============================================================
// 决策代理（Agent）—— 批量模拟的决策大脑
// 统一接口 AgentStrategy，支持训练侧重注入与事件选项决策
// ============================================================

import type { Player, GameEvent, EventChoice, EventEffect, TrainingFocusCategory } from '../../types';

// ========== 统一接口 ==========
export interface AgentStrategy {
  name: string;
  /** 训练侧重注入（可选）：返回四项权重（总和应为 100），未实现时保持默认分配 */
  getTrainingFocus?: (player: Player) => Record<TrainingFocusCategory, number>;
  /** 事件选项决策：返回选项索引（0-based） */
  chooseOption: (event: GameEvent, player: Player) => number;
}

// ========== 工具函数 ==========

/** 安全求值选项的 effects（支持动态函数），返回纯数据数组 */
function resolveEffects(choice: EventChoice, player: Player): EventEffect[] {
  return typeof choice.effects === 'function' ? choice.effects(player) : choice.effects;
}

/** 从 EventEffect 提取受影响的属性键名（用于权重查表） */
function getEffectKey(effect: EventEffect): string {
  // meta 类效果：target 即为属性名（health / fame / morale / discipline / stamina / marketability）
  if (effect.type === 'meta' || effect.type === 'attr') {
    return effect.target;
  }
  // 其余类型：用 type 本身作为键（potential / wealth / marketValue / ...）
  return effect.type;
}

/** 计算成功率：兼容 0~1 浮点数与 1~100 百分制，dynamicProb 优先，兜底 0.5 */
function resolveSuccessProb(choice: EventChoice, player: Player): number {
  if (choice.dynamicProb) {
    const raw = choice.dynamicProb(player);
    const prob = raw > 1 ? raw / 100 : raw;
    return Math.max(0, Math.min(1, prob));
  }
  let prob = choice.probability ?? 0.5;
  if (prob > 1) prob = prob / 100;
  return Math.max(0, Math.min(1, prob));
}

// ============================================================
// RandomAgent —— 随机型：原生 Math.random 返回合法索引
// ============================================================
export class RandomAgent implements AgentStrategy {
  name = 'random';

  chooseOption(event: GameEvent, _player: Player): number {
    const len = event.choices.length;
    if (len <= 0) return 0;
    return Math.floor(Math.random() * len);
  }
}

// ============================================================
// ProPlayerAgent —— 职业型：平滑演进的训练侧重 + 稳健权重决策
// ============================================================
export class ProPlayerAgent implements AgentStrategy {
  name = 'pro';

  /** 稳健权重表：未在表中定义的属性效果赋予 0.5 默认权重 */
  private readonly weightMap: Record<string, number> = {
    potential: 4.5,
    discipline: 3.5,
    ovr: 3.5,
    health: 3,
    morale: 2.5,
    fame: 1,
  };

  private readonly defaultWeight = 0.5;

  /** 平滑演进模型：随年龄增长从"技巧+身体"转向"防守+恢复" */
  getTrainingFocus(player: Player): Record<TrainingFocusCategory, number> {
    const age = player.age;
    if (age <= 23) {
      return { skills: 40, athleticism: 35, defense: 15, rest: 10 };
    } else if (age <= 29) {
      return { skills: 35, athleticism: 30, defense: 25, rest: 10 };
    } else {
      return { skills: 25, athleticism: 15, defense: 30, rest: 30 };
    }
  }

  /** 计算单个效果的加权收益 */
  private scoreEffect(effect: EventEffect): number {
    const numVal = typeof effect.value === 'number' ? effect.value : 0;
    const key = getEffectKey(effect);
    const weight = this.weightMap[key] ?? this.defaultWeight;
    return numVal * weight;
  }

  /** 计算一个选项的总收益分（成功效果 + 失败效果的期望值） */
  private scoreChoice(choice: EventChoice, player: Player): number {
    const successEffects = resolveEffects(choice, player);
    let successScore = 0;
    for (const eff of successEffects) {
      successScore += this.scoreEffect(eff);
    }

    let failureScore = 0;
    const failureEffects = choice.failureEffects && choice.failureEffects.length > 0
      ? choice.failureEffects
      : [{ type: 'meta' as const, target: 'morale', value: -2 }];
    for (const eff of failureEffects) {
      failureScore += this.scoreEffect(eff);
    }

    const prob = resolveSuccessProb(choice, player);
    return prob * successScore + (1 - prob) * failureScore;
  }

  chooseOption(event: GameEvent, player: Player): number {
    let bestIdx = 0;
    let bestScore = -Infinity;

    for (let i = 0; i < event.choices.length; i++) {
      const score = this.scoreChoice(event.choices[i], player);
      if (score > bestScore) {
        bestScore = score;
        bestIdx = i;
      }
    }
    return bestIdx;
  }
}

// ============================================================
// MinMaxAgent —— 功利型：权重映射 + 兜底，选总收益最大项
// ============================================================
export class MinMaxAgent implements AgentStrategy {
  name = 'minmax';

  /** 权重映射表：属性键 → 权重 */
  private readonly weightMap: Record<string, number> = {
    potential: 5,
    ovr: 4,
    health: 2,
    fame: 1,
    discipline: 1,
  };

  /** 未知属性的兜底权重 */
  private readonly defaultWeight = 0.5;

  /** 计算单个效果的加权收益 */
  private scoreEffect(effect: EventEffect): number {
    const numVal = typeof effect.value === 'number' ? effect.value : 0;
    const key = getEffectKey(effect);
    const weight = this.weightMap[key] ?? this.defaultWeight;
    return numVal * weight;
  }

  /** 计算一个选项的总收益分（成功效果 + 失败效果的期望值） */
  private scoreChoice(choice: EventChoice, player: Player): number {
    const successEffects = resolveEffects(choice, player);
    let successScore = 0;
    for (const eff of successEffects) {
      successScore += this.scoreEffect(eff);
    }

    let failureScore = 0;
    const failureEffects = choice.failureEffects && choice.failureEffects.length > 0
      ? choice.failureEffects
      : [{ type: 'meta' as const, target: 'morale', value: -2 }];
    for (const eff of failureEffects) {
      failureScore += this.scoreEffect(eff);
    }

    const prob = resolveSuccessProb(choice, player);
    return prob * successScore + (1 - prob) * failureScore;
  }

  chooseOption(event: GameEvent, player: Player): number {
    let bestIdx = 0;
    let bestScore = -Infinity;

    for (let i = 0; i < event.choices.length; i++) {
      const score = this.scoreChoice(event.choices[i], player);
      if (score > bestScore) {
        bestScore = score;
        bestIdx = i;
      }
    }
    return bestIdx;
  }
}

// ============================================================
// SelfDestructAgent —— 摆烂型：永远选扣减 discipline/morale
// 或附带最大负面影响的选项，探测下限兜底机制
// ============================================================
export class SelfDestructAgent implements AgentStrategy {
  name = 'selfdestruct';

  /** 计算选项的"破坏分"：越负面分越高 */
  private scoreDestruction(choice: EventChoice, player: Player): number {
    const effects = resolveEffects(choice, player);
    let destructionScore = 0;

    for (const eff of effects) {
      const numVal = typeof eff.value === 'number' ? eff.value : 0;
      // 直接扣减 discipline / morale 的效果得最高优先
      if ((eff.type === 'meta') && (eff.target === 'discipline' || eff.target === 'morale')) {
        destructionScore += Math.abs(numVal) * 3;
      }
      // 伤病效果：高度破坏性
      if (eff.type === 'injury') {
        destructionScore += 20;
      }
      // 通用：负值效果增加破坏分，正值效果减少
      destructionScore -= numVal;
    }

    // 同时检查 failureEffects：如果失败效果更破坏性，加分
    if (choice.failureEffects) {
      for (const eff of choice.failureEffects) {
        const numVal = typeof eff.value === 'number' ? eff.value : 0;
        destructionScore += Math.abs(Math.min(0, numVal)) * 0.5;
      }
    }

    return destructionScore;
  }

  chooseOption(event: GameEvent, player: Player): number {
    let bestIdx = 0;
    let bestScore = -Infinity;

    for (let i = 0; i < event.choices.length; i++) {
      const score = this.scoreDestruction(event.choices[i], player);
      if (score > bestScore) {
        bestScore = score;
        bestIdx = i;
      }
    }
    return bestIdx;
  }
}

// ========== Agent 工厂 ==========
export function createAgent(strategy: string): AgentStrategy {
  switch (strategy.toLowerCase()) {
    case 'random':
      return new RandomAgent();
    case 'pro':
      return new ProPlayerAgent();
    case 'minmax':
      return new MinMaxAgent();
    case 'selfdestruct':
    case 'self-destruct':
      return new SelfDestructAgent();
    default:
      throw new Error(`未知策略: ${strategy}（可选: random | pro | minmax | selfdestruct）`);
  }
}
