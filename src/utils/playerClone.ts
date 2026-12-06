// ========== 球员深克隆（DECOUPLING 批3：从 careerCore 移出，供 careerCore/careerTransitions/store 共享，避免循环依赖） ==========
import type { Player } from '../types';

/** 深克隆玩家（复制所有可变嵌套结构，保证纯函数不污染入参）。 */
export function clonePlayer(player: Player): Player {
  return {
    ...player,
    attributes: { ...player.attributes },
    metaAttributes: { ...player.metaAttributes },
    careerStats: { ...player.careerStats },
    careerHistory: [...player.careerHistory],
    achievements: [...player.achievements],
    honors: [...player.honors],
    teamOffers: [...player.teamOffers],
    assets: [...player.assets],
    tags: [...player.tags],
    collegeOffers: [...player.collegeOffers],
    seasonFeedback: [...player.seasonFeedback],
    storyFlags: player.storyFlags ? { ...player.storyFlags } : undefined,
    titles: player.titles ? [...player.titles] : undefined,
    usRecruit: player.usRecruit ? {
      ...player.usRecruit,
      receivedOffers: [...player.usRecruit.receivedOffers],
      eliteInvitations: [...player.usRecruit.eliteInvitations],
    } : undefined,
    contract: player.contract ? { ...player.contract } : null,
  };
}
