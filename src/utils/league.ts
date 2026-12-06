// ========== 联盟赛季数据生成（2026-12-05） ==========
// 目的：让"奖项候选池"有真实的竞争对手。
//
// 在这之前，`calculateSeasonAwards` 是纯粹的黑箱：玩家 OVR 到线就掷骰子，
// 屏幕上直接跳出"你获得了 MVP"，没有任何人跟你竞争，也就没有任何紧张感。
// PP（Perfect Player）的做法是：先把全联盟 500 多人的赛季数据算出来，
// 排序、投票、再告诉你"你排第几、差多少票"。
//
// 这里用 `NBA_ROSTER`（525 人，来自 PP 公开的 2K 名单）作为联盟底层，
// 按 OVR 生成每人一条赛季数据线，再把玩家自己插进去一起排序。
// 所有随机都走项目的种子 PRNG，同种子 = 同一份联盟数据。

import type { Player, SeasonRecord } from '../types';
import { clamp, randomNormal } from './random';
import { NBA_ROSTER, type RosterPlayer } from '../config/league-roster';

/** 一条联盟球员赛季数据线 */
export interface LeagueSeasonLine {
  name: string;
  team: string;
  pos: string;
  ovr: number;
  ppg: number;
  rpg: number;
  apg: number;
  spg: number;
  bpg: number;
  /** 是否玩家本人 */
  isUser: boolean;
}

/** 位置对篮板的乘数（与 simulation.ts 保持一致的量级） */
const REB_MULT: Record<string, number> = { PG: 0.45, SG: 0.55, SF: 0.85, PF: 1.15, C: 1.35 };
/** 位置对助攻的乘数 */
const AST_MULT: Record<string, number> = { PG: 1.35, SG: 0.95, SF: 0.85, PF: 0.65, C: 0.55 };

/**
 * 生成全联盟赛季数据。
 * @param player 玩家（用于插入自己那条线）
 * @param sr     玩家本赛季数据
 * @param size   返回条数上限（0 = 全部）
 */
export function generateLeagueLines(player: Player, sr: SeasonRecord, size = 0): LeagueSeasonLine[] {
  const lines: LeagueSeasonLine[] = [];

  for (const p of NBA_ROSTER) {
    lines.push(rosterLine(p));
  }

  // 玩家自己：只有当他在 NBA 且本赛季有出场时才插入
  const isNba = player.careerStage === 'nba' || player.careerStage === 'nbaRookie';
  if (isNba && sr.games > 0) {
    lines.push({
      name: player.name,
      team: player.teamName || '自由球员',
      pos: player.position,
      ovr: sr.ovr,
      ppg: sr.ppg,
      rpg: sr.rpg,
      apg: sr.apg,
      spg: sr.spg,
      bpg: sr.bpg,
      isUser: true,
    });
  }

  // 按 OVR 降序（稳定的初始顺序，后续各奖项自己排序）
  lines.sort((a, b) => b.ovr - a.ovr);
  return size > 0 ? lines.slice(0, size) : lines;
}

/** 把 2K 名单里的一行，折算成本项目的赛季数据线 */
function rosterLine(p: RosterPlayer): LeagueSeasonLine {
  // 2K 名单是 2025-26 的静态快照，直接用会让"每一年联盟都一样"，
  // 所以给每人加一点赛季级噪声：同一个人不同赛季的数据会有起伏。
  const noise = (amp: number) => randomNormal(0, amp);
  const ovr = clamp(p.ovr + noise(1.6), 60, 99);

  // 得分：OVR 是主干，投篮两项决定外线/内线的额外加成
  const shooting = (p.a[0] + p.a[1]) / 2;   // threePT, MID
  const finishing = (p.a[2] + p.a[3]) / 2;  // FIN, DNK
  const scoringSkill = (shooting + finishing) / 2;
  // 标定目标：联盟第一得分王 30~33 分、中位球员 8~10 分、边缘球员 2~4 分。
  // 早期版本用 (ovr-58)*0.82，结果全联盟 50 多人都顶到 36 分上限，榜单毫无区分度。
  // 用幂函数而不是线性：线性会让所有 90+ OVR 球员一起顶到上限（榜单前 8 全是 34 分），
  // 幂函数下 98 → 32 分、92 → 25 分、85 → 17 分、75 → 9 分，层次才出得来。
  const ppg = clamp(
    Math.pow(clamp((ovr - 62) / 36, 0, 1), 1.4) * 28
      + (scoringSkill - 62) * 0.14
      + noise(2.2),
    0.8, 36,
  );

  const pos = p.pos;
  // 篮板/助攻/抢断/盖帽全部改用与 simulation.ts 一致的 curve 形态：
  // 线性公式会死在"中位球员"这一档（实测旧版 median 篮板 1.4、助攻 1.4，全场都是角色球员）。
  const curve = (skill: number) => Math.pow(clamp((skill - 28) / 71, 0, 1), 1.55);
  const A = (i: number) => clamp(p.a[i] ?? 50, 1, 99);

  const isBig = pos === 'C' || pos === 'PF';
  const isGuard = pos === 'PG' || pos === 'SG';

  const reboundSkill = A(9) /* REB */ * 0.62 + A(7) /* IDEF */ * 0.20 + A(11) /* STR */ * 0.18;
  const playmakingSkill = A(5) /* PAS */ * 0.75 + A(4) /* HAN */ * 0.25;
  const perimeterDefense = A(6) /* PDEF */ * 0.55 + A(10) /* ATH */ * 0.25 + A(5) /* PAS */ * 0.20;
  const interiorDefense = A(7) /* IDEF */ * 0.55 + A(10) /* ATH */ * 0.25 + A(2) /* FIN */ * 0.20;

  const rpg = clamp(
    (curve(reboundSkill) * 10.6 + 1.2) * (REB_MULT[pos] ?? 1) + noise(0.9),
    0.3, 15,
  );
  const apg = clamp(
    (curve(playmakingSkill) * 9.2 + 0.4) * (AST_MULT[pos] ?? 1) + noise(0.7),
    0.2, 12,
  );
  const spg = clamp(
    (0.2 + curve(perimeterDefense) * 2.2) * (isGuard ? 1.20 : isBig ? 0.55 : 1.0) + noise(0.15),
    0.1, 3.3,
  );
  const bpg = clamp(
    (0.06 + curve(interiorDefense) * 2.45) * (isBig ? 1.25 : pos === 'SF' ? 0.45 : 0.20) + noise(0.10),
    0.05, 3.6,
  );

  return {
    name: p.name,
    team: p.team,
    pos,
    ovr: Math.round(ovr * 10) / 10,
    ppg: Math.round(ppg * 10) / 10,
    rpg: Math.round(rpg * 10) / 10,
    apg: Math.round(apg * 10) / 10,
    spg: Math.round(spg * 10) / 10,
    bpg: Math.round(bpg * 10) / 10,
    isUser: false,
  };
}
