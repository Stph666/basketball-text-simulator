import type { Player, UsRecruitState, EliteEvent } from '../types';
import { COLLEGES_US, getCollegeTier } from '../config/game-data';
import { clamp } from './random';

// ========== 美国高中招募：评级 / 滚动 Offer / 称号（纯函数，无副作用） ==========
// 设计见 specs/US_HIGHSCHOOL_REDESIGN.md §2.2 / §2.4 / §2.7
// 用户拍板（§7）：Q2=5/4/3/2+无星级；Q4=四星或五星+OVR>66 可 One-and-Done；
//                Q5=滚动 Offer 只美国路线；Q3=轻量 titles 承载称号。

/** 初始招募状态（美国高中路线创建角色时调用） */
export function createUsRecruit(): UsRecruitState {
  return {
    starRating: null,
    rank247: null,
    peakStarRating: 0,
    receivedOffers: [],
    verbalCommitment: null,
    signedCollegeId: null,
    eliteInvitations: [],
    unlockedStar: 2,
  };
}

/** 院校录取梯队（已下沉到 config/game-data.getCollegeTier，DECOUPLING 批4），此处从 game-data import 使用 */

/**
 * 每赛季末调用（仅美国高中路线）：根据 OVR + fame + 商业价值 + 学校声望
 * 更新 starRating / rank247，并刷新生涯称号 titles。
 */
export function updateHsRating(player: Player): void {
  if (player.origin.region !== 'usa') return;
  if (player.careerStage !== 'highSchool') return;
  if (!player.usRecruit) return;

  const ovr = player.ovr;

  // —— 星级 OVR 门槛（必要条件，用户拍板 2026-08-25）——
  // 2★: OVR≥50（到分即评，无条件）
  // 3★: OVR≥56 / 4★: OVR≥62 / 5★: OVR≥68（OVR 只是必要条件，正式授予需封星事件解锁 unlockedStar）
  const OVR_STAR = { 5: 68, 4: 62, 3: 56, 2: 50 } as const;

  // 高一（currentSeason < 1，护底）不参与评级
  if (player.currentSeason < 1) {
    player.usRecruit.starRating = null;
    player.usRecruit.rank247 = null;
    return;
  }

  // 候选星级：仅看 OVR 是否满足门槛（必要条件层）
  let candidate: 2 | 3 | 4 | 5 | null = null;
  if (ovr >= OVR_STAR[5]) candidate = 5;
  else if (ovr >= OVR_STAR[4]) candidate = 4;
  else if (ovr >= OVR_STAR[3]) candidate = 3;
  else if (ovr >= OVR_STAR[2]) candidate = 2;
  else candidate = null;

  // 最终星级：用 unlockedStar（封星事件解锁的可评上限）做 cap。
  // 2★ 无条件授予；3/4/5★ 需封星事件解锁（任一全美直播比赛打出代表作即按当时 OVR 档位放开，可跳级）。
  const cap = player.usRecruit.unlockedStar ?? 2;
  const finalStar = candidate !== null && candidate > cap ? cap : candidate;

  player.usRecruit.starRating = finalStar;
  if (finalStar !== null) {
    player.usRecruit.peakStarRating = Math.max(player.usRecruit.peakStarRating, finalStar);
  }

  // rank247：仅上榜后（高二 currentSeason>=2）才有值；按 OVR 反推名次带
  // 5★→[1,35] / 4★→[35,150] / 3★→[150,800] / 2★→[800,1200]
  const rank = finalStar === null ? null
    : player.currentSeason < 2 ? null
    : ovr >= OVR_STAR[5] ? clamp(Math.round(35 - (ovr - OVR_STAR[5]) * 1.5), 1, 35)
    : ovr >= OVR_STAR[4] ? Math.round(35 + (OVR_STAR[5] - ovr) / 6 * 115)
    : ovr >= OVR_STAR[3] ? Math.round(150 + (OVR_STAR[4] - ovr) / 6 * 650)
    : Math.round(800 + (OVR_STAR[3] - ovr) / 6 * 400);
  player.usRecruit.rank247 = rank == null ? null : clamp(rank, 1, 1200);

  updateRecruitTitles(player);
}

/**
 * 每赛季末调用（仅美国路线，Q5）：根据当前 starRating + 学年滚动新增 Offer。
 * 高一（currentSeason<2）不收 Offer；顶级院校需 4★ 起。
 */
export function updateReceivedOffers(player: Player): void {
  if (player.origin.region !== 'usa') return; // Q5：只美国路线
  if (!player.usRecruit) return;

  const { starRating, receivedOffers } = player.usRecruit;
  const season = player.currentSeason;
  const received = new Set(receivedOffers.map(o => o.collegeId));

  for (const college of COLLEGES_US) {
    if (received.has(college.id)) continue;

    const tier = getCollegeTier(college);
    const s = starRating ?? 0;
    let willOffer = false;
    if (tier === 3) willOffer = s >= 2 && season >= 2;        // 中段院校：2★ + 高二
    else if (tier === 2) willOffer = s >= 3 && season >= 2;  // 强校：3★ + 高二
    else willOffer = s >= 4 && season >= 2;                  // 顶级（杜克/肯塔基等）：4★ + 高二

    if (willOffer) {
      receivedOffers.push({
        collegeId: college.id,
        receivedAt: season,
        status: 'pending',
      });
    }
  }
}

/** 依据 peakStarRating / rank247 去重累积生涯称号（titles） */
export function updateRecruitTitles(player: Player): void {
  if (!player.usRecruit) return;
  const { rank247, starRating, peakStarRating } = player.usRecruit;
  const titles = player.titles ?? (player.titles = []);
  const add = (t: string) => { if (!titles.includes(t)) titles.push(t); };

  if (peakStarRating >= 3) add('三星高中生');
  if (peakStarRating >= 4) add('四星高中生');
  if (peakStarRating >= 5) add('五星高中生');
  if (rank247 === 1 && starRating === 5) add('全美第一高中生');
}

/** 顶级赛事邀请（Phase 5 使用，这里先提供写入入口） */
export function addEliteInvitation(player: Player, event: EliteEvent): void {
  if (!player.usRecruit) return;
  if (!player.usRecruit.eliteInvitations.includes(event)) {
    player.usRecruit.eliteInvitations.push(event);
  }
}
