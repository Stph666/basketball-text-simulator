import type { Player, PlayerTag } from '../types';

/**
 * 计算球员标签（纯函数，不依赖任何外部状态）
 * 在 advanceSeason 赛季末结算节点调用，通过 Zustand set 更新 player.tags
 */
export function calculatePlayerTags(player: Player): PlayerTag[] {
  const tags: PlayerTag[] = [];
  const nbaSeasons = player.careerStats.nbaSeasonsPlayed;
  const isNba = player.careerStage === 'nba' || player.careerStage === 'nbaRookie';

  // TAG_SUPERSTAR: OVR >= 88 且在 NBA 阶段
  if (isNba && player.ovr >= 88) {
    tags.push('TAG_SUPERSTAR');
  }

  // TAG_ROOKIE: NBA球龄 < 3 且在 NBA 阶段
  if (isNba && nbaSeasons < 3) {
    tags.push('TAG_ROOKIE');
  }

  // TAG_VETERAN: NBA球龄 >= 10 且在 NBA 阶段
  if (isNba && nbaSeasons >= 10) {
    tags.push('TAG_VETERAN');
  }

  // TAG_INJURY_PRONE: 健康值 < 40
  if (player.metaAttributes.health < 40) {
    tags.push('TAG_INJURY_PRONE');
  }

  return tags;
}