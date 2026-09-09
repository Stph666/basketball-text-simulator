// ========== 升学/选秀/自由市场公式（DECOUPLING 批3：从 careerCore 拆分） ==========
// calculateDraftPosition（选秀顺位）/ COMPETITION_BONUS（录取轻加成）/ generateCollegeOffers / generateFreeAgentOffers。
import type { Player, CollegeOffer, TeamOffer } from '../types';
import { NBA_TEAMS, COLLEGES_CN, COLLEGES_US, CBA_TEAMS, EUROLEAGUE_TEAMS } from '../config/game-data';
import { HONOR_TITLES } from '../config/honors';
import { clamp, randomNormal } from './random';

export function calculateDraftPosition(player: Player): { position: number; team: { id: string; name: string; city: string } } {
  const marketScore = Math.min(20, player.marketValue / 500000);
  const draftScore =
    player.ovr * 0.7 +
    player.metaAttributes.fame * 0.2 +
    marketScore * 0.5 +
    randomNormal(0, 8);

  let position: number;
  if (draftScore >= 80) {
    position = Math.max(1, Math.round(5 - (draftScore - 80) / 5 + randomNormal(0, 1.5)));
  } else if (draftScore >= 65) {
    position = Math.max(6, Math.round(14 - (draftScore - 65) / 3 + randomNormal(0, 2)));
  } else if (draftScore >= 50) {
    position = Math.max(15, Math.round(30 - (draftScore - 50) / 2 + randomNormal(0, 3)));
  } else {
    position = Math.min(60, Math.round(31 + (50 - draftScore) / 1.5 + randomNormal(0, 5)));
  }

  position = clamp(position, 1, 60);

  const sortedTeams = [...NBA_TEAMS].sort((a, b) => a.rating - b.rating);
  const teamIdx = Math.min(
    Math.floor((position - 1) / 2) + Math.floor(randomNormal(0, 1.5)),
    sortedTeams.length - 1,
  );
  const team = sortedTeams[clamp(teamIdx, 0, sortedTeams.length - 1)];

  return {
    position,
    team: { id: team.id, name: team.name, city: team.city },
  };
}

// ========== 大学录取生成（双通道：文化通道 / OVR篮球通道） ==========
// Phase C 轻加成（D3 拍板：主看 OVR，赛事成绩只是加分项）：
// 高中赛事荣誉 → competitionBonus，有效 OVR = ovr + bonus，只作用于 byOvr 通道与 scholarship 判定；
// 文化分通道（byCultural / culturalFloor）一律不动。每类荣誉只计一次，跨类可叠加，总加成 cap +4。
const COMPETITION_BONUS_TABLE: ReadonlyArray<{ keyword: string; bonus: number }> = [
  { keyword: HONOR_TITLES.chblChampion, bonus: 3 },
  { keyword: HONOR_TITLES.usStateChampion, bonus: 3 },
  { keyword: HONOR_TITLES.aauChampion, bonus: 2 },
  { keyword: HONOR_TITLES.chblAllStar, bonus: 1 },
];
const COMPETITION_BONUS_CAP = 4;

function getCompetitionBonus(player: Player): number {
  const hit = new Set<string>();
  let bonus = 0;
  for (const h of player.honors) {
    for (const row of COMPETITION_BONUS_TABLE) {
      if (!hit.has(row.keyword) && h.title.includes(row.keyword)) {
        hit.add(row.keyword);
        bonus += row.bonus;
      }
    }
  }
  return Math.min(bonus, COMPETITION_BONUS_CAP);
}

export function generateCollegeOffers(player: Player): CollegeOffer[] {
  const pool = player.origin.region === 'china' ? COLLEGES_CN : COLLEGES_US;
  const offers: CollegeOffer[] = [];
  const competitionBonus = getCompetitionBonus(player);
  const effectiveOvr = player.ovr + competitionBonus;

  for (const college of pool) {
    // 优先用每所院校显式设定的双通道门槛；未设定则按 admissionTier 推导（兼容 US 院校）
    const tier =
      college.admissionTier ??
      (college.prestige >= 8 ? 1 : college.prestige >= 7 ? 2 : 3);

    let culturalReq: number;
    let ovrReq: number;
    let culturalFloor: number;

    if (college.culturalReq != null && college.ovrReq != null) {
      culturalReq = college.culturalReq;
      ovrReq = college.ovrReq;
      culturalFloor = college.culturalFloor ?? 400;
    } else if (tier === 1) {
      culturalReq = 600; ovrReq = 58; culturalFloor = 400;
    } else if (tier === 2) {
      culturalReq = 530; ovrReq = 50; culturalFloor = 380;
    } else {
      culturalReq = 420; ovrReq = 42; culturalFloor = 360;
    }

    // 美国 NCAA：只走 OVR 单一通道，文化分不参与
    if (player.origin.region === 'usa') {
      culturalReq = 0;
      culturalFloor = 0;
    }

    // 双通道判定（C2：byOvr 用有效 OVR = ovr + 荣誉轻加成；文化分通道不动）
    // 2026-08-27：美高彻底隔离文化分——不走文化通道（byCultural 恒 false），
    // byOvr 无文化底线（原 culturalFloor=0 使 culturalScore>=0 恒 true，被误读为"文化通道恒开、不看 OVR 全给 offer"）。
    const isUS = player.origin.region === 'usa';
    const byCultural = !isUS && player.culturalScore >= culturalReq;
    const byOvr = effectiveOvr >= ovrReq && (isUS || player.culturalScore >= culturalFloor);
    if (!byCultural && !byOvr) continue;

    // 奖学金：美高只走 OVR 单通道；中国线需双通道都满足
    const scholarship = isUS ? byOvr : byCultural && byOvr;

    offers.push({
      college,
      scholarship,
      tier,
      culturalReq,
      ovrReq,
      culturalFloor,
      admitByCultural: byCultural,
      admitByOvr: byOvr,
    });
  }

  offers.sort((a, b) => {
    if (a.tier !== b.tier) return a.tier - b.tier;
    return b.college.prestige - a.college.prestige;
  });

  return offers;
}

// ========== 自由球员市场 ==========
/**
 * 自由球员报价：按「联赛水平最低线」过滤。
 *   - NBA 最低线 70（毕业缓冲 67）；欧洲联赛 65（缓冲 62）；CBA 50（缓冲 48）。
 * 玩家 OVR 达不到某联赛最低线，则该联赛完全不出现报价。
 * freshGraduate=true 时最低线下调 2–3 分，给新人留口子。
 */
export function generateFreeAgentOffers(player: Player, freshGraduate = false): TeamOffer[] {
  const offers: TeamOffer[] = [];
  const ovr = player.ovr;

  const NBA_MIN = freshGraduate ? 67 : 70;
  const EURO_MIN = freshGraduate ? 62 : 65;
  const CBA_MIN = freshGraduate ? 48 : 50;

  const calcSalary = (league: 'nba' | 'euroleague' | 'cba'): number => {
    let base: number;
    if (league === 'nba') {
      if (ovr >= 80) base = 35000000 + (ovr - 80) * 2000000;
      else if (ovr >= 65) base = 8000000 + (ovr - 65) * 1800000;
      else base = 2000000 + ovr * 50000;
      return clamp(Math.round((base + randomNormal(0, base * 0.1)) / 100000) * 100000, 2000000, 60000000);
    } else if (league === 'euroleague') {
      base = ovr >= 75 ? 4000000 + (ovr - 75) * 300000 : 1000000 + ovr * 50000;
      return clamp(Math.round((base + randomNormal(0, base * 0.1)) / 100000) * 100000, 500000, 15000000);
    } else {
      base = ovr >= 70 ? 2000000 + (ovr - 70) * 200000 : 500000 + ovr * 30000;
      return clamp(Math.round((base + randomNormal(0, base * 0.1)) / 100000) * 100000, 300000, 8000000);
    }
  };

  const calcYears = (): number => {
    if (ovr >= 85) return 3 + Math.floor(Math.random() * 3);
    if (ovr >= 75) return 2 + Math.floor(Math.random() * 3);
    return 1 + Math.floor(Math.random() * 3);
  };

  const getRole = (): string => {
    if (ovr >= 88) return '核心球员';
    if (ovr >= 80) return '首发主力';
    if (ovr >= 70) return '轮换球员';
    if (ovr >= 60) return '替补';
    return '板凳末端';
  };

  const role = getRole();

  const pickBestFit = (
    teams: { name: string; city?: string; country?: string; rating: number }[],
    league: 'nba' | 'euroleague' | 'cba',
    count: number,
  ): void => {
    const ranked = [...teams]
      .sort((a, b) => Math.abs(a.rating - ovr) - Math.abs(b.rating - ovr));
    for (const t of ranked.slice(0, count)) {
      const name = league === 'nba' ? `${t.city}${t.name}` : `${t.name}${t.country ? `（${t.country}）` : ''}`;
      offers.push({ teamName: name, league, salary: calcSalary(league), years: calcYears(), role });
    }
  };

  if (ovr >= NBA_MIN) {
    const pool = NBA_TEAMS.filter(t => t.rating >= NBA_MIN);
    pickBestFit(pool, 'nba', ovr >= 75 ? 3 : 2);
  }
  if (ovr >= EURO_MIN) {
    const pool = EUROLEAGUE_TEAMS.filter(t => t.rating >= EURO_MIN);
    pickBestFit(pool, 'euroleague', 2);
  }
  if (ovr >= CBA_MIN) {
    const pool = CBA_TEAMS.filter(t => t.rating >= CBA_MIN);
    pickBestFit(pool, 'cba', ovr >= 70 ? 2 : 1);
  }

  offers.sort((a, b) => b.salary - a.salary);
  return offers;
}
