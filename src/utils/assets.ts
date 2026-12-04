// ========== 资产 / 录取入学公式（DECOUPLING 批2 裁剪项） ==========
// 原 gameStore.buyAsset / sellAsset / acceptCollegeOffer 内联公式下沉为纯函数，
// store 只做副作用（notification/set）与前置校验（资金/是否已拥有）。
import type { Player, CollegeOffer, Asset, CoreAttribute } from '../types';
import { calcOVR } from '../config/game-data';
import { clamp } from './random';
import { getEventAttrCapFactor } from './progression';
import { clonePlayer } from './playerClone';

/** 入学：设置 college/careerStage + 应用大学属性加成 + 奖学金（纯函数，返回新 player） */
export function applyCollegeEnrollment(player: Player, offer: CollegeOffer): Player {
  const p = clonePlayer(player);
  p.college = offer.college;
  p.collegeName = offer.college.name;
  p.teamName = offer.college.name;
  p.careerStage = 'college';
  p.collegeOffers = [];
  for (const [attr, bonus] of Object.entries(offer.college.bonuses)) {
    if (bonus && p.attributes[attr as CoreAttribute] !== undefined) {
      // 事件 attr 软上限（POTENTIAL_SOFT_CAP）：正 bonus 乘衰减系数（低潜高中生在录取时点可能已触顶，规则必须一致）
      const applied = bonus > 0 ? Math.round(bonus * getEventAttrCapFactor(p)) : bonus;
      if (applied !== 0) {
        p.attributes[attr as CoreAttribute] = clamp(p.attributes[attr as CoreAttribute] + applied, 1, 99);
      }
    }
  }
  p.ovr = calcOVR(p.attributes, p.position);
  if (offer.scholarship) p.wealth += 50000;
  return p;
}

/** 投入退役基金（纯函数）：扣 wealth + 累加 retirementFund */
export function investRetirementFund(player: Player, amount: number): Player {
  const p = clonePlayer(player);
  p.wealth -= amount;
  p.retirementFund += amount;
  return p;
}

/** 购买资产（纯函数）：扣首付 + 入资产列表 */
export function purchaseAsset(player: Player, assetDef: Asset): Player {
  const p = clonePlayer(player);
  p.wealth -= assetDef.upfrontCost;
  p.assets.push({ ...assetDef });
  return p;
}

/** 出售资产返还金额（纯函数）：70% 首付 */
export function calculateAssetRefund(assetDef: Asset): number {
  return Math.round(assetDef.upfrontCost * 0.7);
}

// ===== 资产解锁（2026-12-04 可玩性改造，反馈 #4「购买没有门槛和阶段感」） =====
export interface AssetLockState {
  unlocked: boolean;
  /** 未解锁时展示给玩家的原因；已解锁为 null */
  reason: string | null;
}

/**
 * 判断一件资产当前是否可购买。
 * 三个维度共同构成"阶段感"：赛季进度（unlockSeason）、社会声望（unlockFame）、
 * 真实合同收入（unlockCareerEarnings）—— 后者保证玩家不能靠事件掉钱跳过职业成长曲线。
 */
export function getAssetLockState(player: Player, asset: Asset): AssetLockState {
  const minSeason = asset.unlockSeason ?? 0;
  const minFame = asset.unlockFame ?? 0;
  const minEarnings = asset.unlockCareerEarnings ?? 0;
  const season = player.currentSeason ?? 0;
  const fame = player.metaAttributes?.fame ?? 0;
  const earnings = player.careerEarnings ?? 0;

  const missing: string[] = [];
  if (season < minSeason) missing.push(`生涯第 ${minSeason + 1} 季`);
  if (fame < minFame) missing.push(`名气 ≥ ${minFame}`);
  if (earnings < minEarnings) missing.push(`生涯薪资 ≥ ${Math.round(minEarnings / 10000)}万`);

  return missing.length === 0
    ? { unlocked: true, reason: null }
    : { unlocked: false, reason: missing.join(' · ') };
}
