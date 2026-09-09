// ========== 新闻简报生成（DECOUPLING 批3：从 careerCore 拆分） ==========
import type { Player, SeasonRecord } from '../types';
import { describeCompetitionResult } from './seasonCompetition';

export function generateNewsBriefing(player: Player, sr: SeasonRecord): string[] {
  const { name } = player;
  const { ppg, rpg, apg, games, season } = sr;
  const ovr = player.ovr;

  const items: string[] = [];

  items.push(
    `${name} 第${season}赛季出战 ${games} 场，场均 ${ppg.toFixed(1)} 分 ${rpg.toFixed(1)} 篮板 ${apg.toFixed(1)} 助攻。`
  );

  const ppgRank = Math.max(1, Math.round(60 - ppg * 2.5));
  items.push(
    `${name} 本赛季场均 ${ppg.toFixed(1)} 分，排名联盟第 ${ppgRank} 位。`
  );

  if (ovr >= 80) {
    items.push(`${name} 延续了超级巨星级别的水准，稳居联盟顶级球员行列。`);
  } else if (ovr >= 70) {
    items.push(`${name} 展现出了全明星级别的实力，已经成为球队不可或缺的核心。`);
  } else if (ovr >= 60) {
    items.push(`${name} 稳步成长，逐渐在球队中确立了自己的稳定位置。`);
  }

  if (apg >= 5) {
    items.push(`${name} 本赛季场均 ${apg.toFixed(1)} 次助攻，展现了出色的组织串联能力。`);
  }
  if (rpg >= 8) {
    items.push(`${name} 本赛季场均 ${rpg.toFixed(1)} 篮板，内线存在感十足。`);
  }

  if (ppg >= 25) {
    items.push(`${name} 是本赛季得分榜的有力竞争者，场均 ${ppg.toFixed(1)} 分的火力让对手防不胜防。`);
  }

  // 赛季主体赛事战绩（Phase A2）：本季征战的赛事与结果，写入简报。
  // C4：简报在赛季流水线内生成、早于本季赛事规划，消费的是【上季】战绩（决赛 resolve 晚于简报），文案用「上赛季」。
  if (player.seasonCompetitions && player.seasonCompetitions.length > 0) {
    for (const comp of player.seasonCompetitions) {
      items.push(`${name} 上赛季在${comp.name}中${describeCompetitionResult(comp)}。`);
    }
  }

  return items.slice(0, 6);
}
