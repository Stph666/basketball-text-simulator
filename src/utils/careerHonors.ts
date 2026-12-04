// ========== 赛季荣誉结算（DECOUPLING 批3：从 careerCore 拆分） ==========
// calculateSeasonAwards：仅 NBA 阶段自动授予荣誉（MVP/全明星/最佳阵容/防守荣誉/AMVP/得分王/助攻王/DPOY/总冠军+FMVP）。
import type { Player, SeasonRecord, HonorEntry } from '../types';
import { NBA_TEAMS } from '../config/game-data';
import { calculateTeamChampionProb } from './simulation';
import { clamp, random } from './random';
import { HONOR_TITLES } from '../config/honors';
import type { AwardRace } from './awards';

/** 荣誉计数器（careerStats 里可 ++ 的荣誉字段） */
type HonorCounter = 'championships' | 'allStarSelections' | 'allNBAFirst' | 'allNBASecond' | 'allDefensive'
  | 'mvpCount' | 'amvpCount' | 'dpoyCount' | 'scoringTitles';

/** 结算授予去重：player.honors 已有同 title+season 则跳过（不 push 不 ++）。
 *  修复 H1「事件先授予 → 结算再授予」重复计数（事件侧 honor case 有去重、结算侧此前无）。 */
function pushIfAbsent(
  honors: HonorEntry[],
  player: Player,
  fullTitle: string,
  league: string,
  season: number,
  counter?: HonorCounter,
): void {
  if (player.honors.some(h => h.title === fullTitle && h.season === season)) return;
  honors.push({ title: fullTitle, league, season });
  if (counter) player.careerStats[counter] = (player.careerStats[counter] || 0) + 1;
}

export function calculateSeasonAwards(player: Player, sr: SeasonRecord, races?: AwardRace[]): HonorEntry[] {
  const honors: HonorEntry[] = [];
  const isNba = player.careerStage === 'nba' || player.careerStage === 'nbaRookie';
  if (!isNba) return honors;

  const ovr = sr.ovr;
  const ppg = sr.ppg;
  const apg = sr.apg;
  const spg = sr.spg;
  const bpg = sr.bpg;
  const seasonLabel = `第${sr.season}赛季`;

  // 2026-12-05：优先用「联盟排名」判定，排名进不了名单就一定拿不到奖。
  // 没传 races 时（老测试/单测）退回原来的概率逻辑，保证 HonorsCheck 等套件不受影响。
  const race = (key: string) => races?.find(r => r.key === key);
  const raceWon = (key: string): boolean | null => {
    const r = race(key);
    if (!races) return null;
    return r ? r.won : false;
  };

  const mvpWon = raceWon('mvp');
  if (mvpWon === null ? (ovr >= 88 && ppg >= 25 && random() < clamp((ovr - 85) * 0.10, 0, 0.95)) : mvpWon) {
    pushIfAbsent(honors, player, `${seasonLabel} ${HONOR_TITLES.nbaMvp}`, 'NBA', sr.season, 'mvpCount');
  }

  const allStarWon = raceWon('allStar');
  if (allStarWon === null ? ((ovr >= 85 || ppg >= 22) && random() < 0.80) : allStarWon) {
    pushIfAbsent(honors, player, `${seasonLabel} ${HONOR_TITLES.nbaAllStar}`, 'NBA', sr.season, 'allStarSelections');
  }

  const firstTeamWon = raceWon('allNBAFirst');
  if (firstTeamWon === null ? (ovr >= 88 && random() < 0.70) : firstTeamWon) {
    pushIfAbsent(honors, player, `${seasonLabel} ${HONOR_TITLES.nbaAllNBAFirst}`, 'NBA', sr.season, 'allNBAFirst');
  }

  // 最佳阵容二阵（未拿一阵的强力球员，ovr 80-87 段）
  const secondTeamWon = raceWon('allNBASecond');
  if (secondTeamWon === null ? (ovr >= 80 && ovr < 88 && random() < 0.55) : secondTeamWon) {
    pushIfAbsent(honors, player, `${seasonLabel} ${HONOR_TITLES.nbaAllNBASecond}`, 'NBA', sr.season, 'allNBASecond');
  }

  // 最佳防守阵容（2026-08-27 修复：原门槛 78+45% 太低，防守 80 都年年入选。
  // 改为防守 85 起才有获奖可能（概率随属性递增），95+ 才基本每季入选）
  const defAttr = player.attributes.defense ?? 0;
  const allDefWon = raceWon('allDefensive');
  if (allDefWon === null ? (defAttr >= 85 && random() < (defAttr >= 95 ? 0.95 : (defAttr - 85) * 0.06)) : allDefWon) {
    pushIfAbsent(honors, player, `${seasonLabel} ${HONOR_TITLES.nbaAllDefensive}`, 'NBA', sr.season, 'allDefensive');
  }

  // 全明星赛 MVP（2026-08-27 修复：必须本季入选全明星才有资格——原逻辑 ovr>=88 就
  // 50% 独立随机发，导致"没进全明星也拿 AMVP"且与事件结果完全脱节）
  // 2026-08-30 H1 配套：本季入选全明星 = 结算侧新授予（honors）+ 事件侧已授予（player.honors）并集，
  // 否则全明星被去重跳过时，事件侧授予的全明星会漏判，导致 AMVP 资格误失效。
  const isAllStarThisSeason =
    honors.some(h => h.title.includes('NBA全明星') && !h.title.includes('MVP') && h.season === sr.season) ||
    player.honors.some(h => h.title.includes('NBA全明星') && !h.title.includes('MVP') && h.season === sr.season);
  if (isAllStarThisSeason && ovr >= 88 && random() < 0.50) {
    pushIfAbsent(honors, player, `${seasonLabel} ${HONOR_TITLES.nbaAmvp}`, 'NBA', sr.season, 'amvpCount');
  }

  const scoringWon = raceWon('scoringTitle');
  if (scoringWon === null ? (ppg >= 28 && random() < 0.85) : scoringWon) {
    pushIfAbsent(honors, player, `${seasonLabel} ${HONOR_TITLES.nbaScoringTitle}`, 'NBA', sr.season, 'scoringTitles');
  }

  const assistWon = raceWon('assistTitle');
  if (assistWon === null ? (apg >= 10 && random() < 0.85) : assistWon) {
    pushIfAbsent(honors, player, `${seasonLabel} ${HONOR_TITLES.nbaAssistTitle}`, 'NBA', sr.season);
  }

  // 最佳防守球员 DPOY（2026-08-27 修复：原 85+60% 太宽松，防守 90 也年年拿。
  // 改为防守 85 起才有获奖可能，95+ 也仅 60%（联盟最高防守荣誉，需攻防表现俱佳））
  const dpoyWon = raceWon('dpoy');
  if (dpoyWon === null ? ((spg + bpg >= 2.0) && defAttr >= 85 && random() < (defAttr >= 95 ? 0.60 : (defAttr - 85) * 0.03)) : dpoyWon) {
    pushIfAbsent(honors, player, `${seasonLabel} ${HONOR_TITLES.nbaDpoy}`, 'NBA', sr.season, 'dpoyCount');
  }

  if (ovr >= 85) {
    // 季后赛事件淘汰标记：命中后本赛季强制不分配总冠军荣誉
    const isPlayoffEliminated = Boolean(player.playoffEliminated ?? false);
    if (!isPlayoffEliminated) {
      // 2026-08-27：夺冠概率统一走 simulation.calculateTeamChampionProb（与自由球员展示同源，杜绝"显示与实际脱钩"）
      const team = NBA_TEAMS.find(t => player.teamName.includes(t.name));
      const champProb = calculateTeamChampionProb(ovr, team?.rating ?? 70);
      if (random() < champProb) {
        pushIfAbsent(honors, player, `${seasonLabel} ${HONOR_TITLES.nbaChampion}`, 'NBA', sr.season, 'championships');
        if (ovr >= 88 || random() < 0.60) {
          pushIfAbsent(honors, player, `${seasonLabel} ${HONOR_TITLES.nbaFmvp}`, 'NBA', sr.season);
        }
      }
    }
  }

  return honors;
}
