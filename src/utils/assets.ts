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
  p.ovr = calcOVR(p.attributes);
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
