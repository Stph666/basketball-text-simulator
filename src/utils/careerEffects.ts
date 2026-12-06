// ========== 事件效果结算（DECOUPLING 批3：从 careerCore 拆分） ==========
// applyEventEffect（17 case 效果落地）+ handleSpecialEventSideEffects（荣誉对齐 + 自律沉淀）。
// 域文件只被 careerCore 编排引用；不引用 careerCore 避免循环。
import type {
  Player, EventEffect, CoreAttribute, MetaAttribute, CareerStage, EliteEvent,
} from '../types';
import { clamp, random, shuffle } from './random';
import { getEventAttrCapFactor } from './progression';
import { HONOR_TITLES } from '../config/honors';
import type { HonorTitleKey } from '../config/honors';
import { COLLEGES_US, getCollegeTier } from '../config/game-data';
import { addEliteInvitation } from './usRecruit';
import { findSeasonCompetition } from './seasonCompetition';

/** 荣誉计数器（careerStats 里可 ++ 的 10 个荣誉字段，不含场均/出场等） */
type HonorCounter = 'championships' | 'allStarSelections' | 'allNBAFirst' | 'allNBASecond' | 'allDefensive'
  | 'mvpCount' | 'fmvpCount' | 'amvpCount' | 'dpoyCount' | 'scoringTitles';

/** honor 表项：match 去重宽片段 + exclude 排除词（仅 allstar）+ titleKey/league/counter */
interface HonorRule {
  match: string;
  exclude?: string;
  titleKey: HonorTitleKey;
  league: string;
  counter?: HonorCounter;
}

/** 显式 honor 分支表（11 个既有分支 + 4 个补齐的 NBA key 名分支）。
 *  查不到表项的 target 回落到通用分支（LEAGUE_BY_KEY_PREFIX 前缀推 league，只写 honors 不 ++）。 */
const HONOR_RULES: Record<string, HonorRule> = {
  // ===== NBA 短 target（既有 7 个，行为原样保留） =====
  champion: { match: '总冠军', titleKey: 'nbaChampion', league: 'NBA', counter: 'championships' },
  fmvp: { match: '总决赛MVP', titleKey: 'nbaFmvp', league: 'NBA' },
  mvp: { match: '常规赛MVP', titleKey: 'nbaMvp', league: 'NBA', counter: 'mvpCount' },
  allstar: { match: 'NBA全明星', exclude: 'MVP', titleKey: 'nbaAllStar', league: 'NBA', counter: 'allStarSelections' },
  amvp: { match: '全明星赛MVP', titleKey: 'nbaAmvp', league: 'NBA', counter: 'amvpCount' },
  allNBASecond: { match: '最佳阵容二阵', titleKey: 'nbaAllNBASecond', league: 'NBA', counter: 'allNBASecond' },
  allDefensive: { match: '最佳防守阵容', titleKey: 'nbaAllDefensive', league: 'NBA', counter: 'allDefensive' },
  // ===== NBA key 名（补齐 4 个此前无分支、静默不落地的） =====
  nbaAllNBAFirst: { match: '最佳阵容一阵', titleKey: 'nbaAllNBAFirst', league: 'NBA', counter: 'allNBAFirst' },
  nbaDpoy: { match: '最佳防守球员', titleKey: 'nbaDpoy', league: 'NBA', counter: 'dpoyCount' },
  nbaScoringTitle: { match: '得分王', titleKey: 'nbaScoringTitle', league: 'NBA', counter: 'scoringTitles' },
  nbaAssistTitle: { match: '助攻王', titleKey: 'nbaAssistTitle', league: 'NBA' },
  // ===== 非 NBA（既有 4 个，只写 honors 不 ++） =====
  chblChampion: { match: '耐高总冠军', titleKey: 'chblChampion', league: 'CHBL' },
  chblAllStar: { match: '耐高全明星', titleKey: 'chblAllStar', league: 'CHBL' },
  usStateChampion: { match: '州锦标赛冠军', titleKey: 'usStateChampion', league: 'HS-US' },
  aauChampion: { match: 'AAU 俱乐部联赛冠军', titleKey: 'aauChampion', league: 'HS-US' },
};

/** HONORS_EXPANSION v1.1：由 honor target（= HONOR_TITLES key 名）前缀推导联赛名 */
function LEAGUE_BY_KEY_PREFIX(target: string): string | undefined {
  if (target.startsWith('cba')) return 'CBA';
  if (target.startsWith('euro')) return 'EuroLeague';
  if (target.startsWith('ncaa')) return 'NCAA';
  if (target.startsWith('cuba')) return 'CUBA';
  if (target.startsWith('chbl')) return 'CHBL';
  if (target === 'usStateChampion' || target === 'aauChampion') return 'HS-US';
  return undefined;
}

export function applyEventEffect(player: Player, effect: EventEffect): void {
  const prob = effect.probability ?? 1.0;
  if (random() > prob) return;

  const numVal = typeof effect.value === 'number' ? effect.value : 0;

  switch (effect.type) {
    case 'attr': {
      let attr = effect.target as string;
      // height 直接修改 player.height，不经过 attributes（不进 OVR，软上限豁免）
      if (attr === 'height') {
        player.height = clamp(player.height + numVal, 170, 230);
        break;
      }
      // 将遗留的非标准属性名映射到核心属性
      // 2026-08-27 修复：补齐 rebounding/basketballIQ——原遗漏导致这些 attr effect 静默不落地（如 AAU 名帅考察的奖励凭空消失）
      const attrMap: Record<string, CoreAttribute> = {
        'teamwork': 'playmaking',
        'rebound': 'defense',
        'rebounding': 'defense',
        'basketballIQ': 'playmaking',
      };
      const mapped = attrMap[attr] || attr;
      if (player.attributes[mapped as CoreAttribute] !== undefined) {
        // 事件 attr 软上限（POTENTIAL_SOFT_CAP）：正值乘衰减系数，负值（惩罚/伤病）全额保留
        const applied = numVal > 0 ? Math.round(numVal * getEventAttrCapFactor(player)) : numVal;
        if (applied !== 0) {
          player.attributes[mapped as CoreAttribute] = clamp(player.attributes[mapped as CoreAttribute] + applied, 1, 99);
        }
      }
      break;
    }
    case 'meta': {
      const meta = effect.target as string;

      // 直接处理 Player 顶层字段：discipline（自律度）、marketability（商业价值）和 stamina（体力）
      if (meta === 'discipline') {
        player.discipline = clamp(player.discipline + numVal, 0, 100);
        break;
      }
      if (meta === 'marketability') {
        player.marketability = clamp(player.marketability + numVal, 0, 100);
        break;
      }
      if (meta === 'stamina') {
        player.stamina = clamp(player.stamina + numVal, 0, 100);
        break;
      }

      // 将遗留的非标准 meta 名映射到标准 meta 属性（如有新增在此扩展）
      const metaMap: Record<string, MetaAttribute> = {};
      const mapped = metaMap[meta] || meta;
      if (player.metaAttributes[mapped as MetaAttribute] !== undefined) {
        player.metaAttributes[mapped as MetaAttribute] = clamp(player.metaAttributes[mapped as MetaAttribute] + numVal, 0, 100);
      }
      break;
    }
    case 'wealth': {
      // 单位约定：value=1 表示 1 万元（落地 = numVal * 10000 元）。
      // 与 marketValue（value=1 表示 10 万元）形成"万元"语义阶梯，避免金额/百分比混用。
      player.wealth = Math.max(0, player.wealth + numVal * 10000);
      break;
    }
    case 'careerStage': {
      player.careerStage = effect.value as CareerStage;
      break;
    }
    case 'injury': {
      player.injuryStatus = effect.target;
      player.injuryRecoveryWeeks = numVal;
      player.metaAttributes.health = clamp(player.metaAttributes.health - 10, 0, 100);
      player.attributes.athleticism = clamp(player.attributes.athleticism - Math.ceil(numVal / 10), 1, 99);
      break;
    }
    case 'marketValue': {
      player.marketValue = Math.max(0, player.marketValue + numVal * 100000);
      break;
    }
    case 'teamChange': {
      player.teamName = effect.value as string;
      break;
    }
    case 'culturalScore': {
      player.culturalScore = clamp(player.culturalScore + numVal, 0, 100);
      break;
    }
    case 'lifestyleModifier': {
      player.lifestyleModifier = clamp(player.lifestyleModifier + numVal, 0, 100);
      break;
    }
    case 'playoff_boost': {
      player.seasonPlayoffBoost = clamp(player.seasonPlayoffBoost + numVal, 0, 1);
      break;
    }
    case 'potential': {
      player.potential = clamp(player.potential + numVal, 60, 99);
      break;
    }
    case 'honor': {
      // 荣誉落地：把全明星 / 总冠军 / FMVP / MVP 等写入 player.honors 与 careerStats。
      // 与 calculateSeasonAwards 的自动授予形成"去重 + 事件覆盖"关系——
      // 赛季结算先自动发（保底），事件成功时确保补发、失败时由后置钩子移除本季荣誉，保证文案与结果一致。
      // 2026-08-25 修复：原代码此处误用 updatedPlayer（applyEventEffect 参数是 player），
      // 导致任何 honor 类型 effect 在事件结算时直接 ReferenceError，
      // 这也是 nba_mvp 事件成功时未写入荣誉的根因之一。同时补 mvp target 分支。
      const season = player.currentSeason;
      const seasonLabel = `第${season}赛季`;
      const target = effect.target as string;
      const rule = HONOR_RULES[target];
      if (rule) {
        // 表驱动：去重（match 宽片段 + exclude 排除词）→ push honors → ++counter（有则加）
        const title = HONOR_TITLES[rule.titleKey];
        const exists = player.honors.some(h => {
          if (rule.exclude && h.title.includes(rule.exclude)) return false;
          return h.title.includes(rule.match) && h.season === season;
        });
        if (!exists) {
          player.honors.push({ title: `${seasonLabel} ${title}`, league: rule.league, season });
          if (rule.counter) player.careerStats[rule.counter] = (player.careerStats[rule.counter] || 0) + 1;
        }
      } else {
        // 通用分支：非 NBA 联赛荣誉（CBA/欧洲/NCAA/CUBA 等）。
        // target = HONOR_TITLES 的 key 名，league 由前缀推导；只写 honors 列表，不写 ① careerStats 计数器。
        const league = LEAGUE_BY_KEY_PREFIX(target);
        const title = league ? (HONOR_TITLES as Record<string, string>)[target] : undefined;
        if (league && title) {
          const exists = player.honors.some(h => h.title.includes(title) && h.season === season);
          if (!exists) {
            player.honors.push({ title: `${seasonLabel} ${title}`, league, season });
          }
        }
      }
      break;
    }
    case 'usRecruit': {
      // 美国高中招募专用效果：口头承诺 / 反悔，直接改写 player.usRecruit。
      // target: 'verbalCommit' = 承诺给当前最佳 pending Offer（按梯队+声望排序）；
      //         'decommit'    = 撤销当前口头承诺，回到 pending。
      if (!player.usRecruit) break;
      const us = player.usRecruit;
      const action = effect.target as string;
      if (action === 'verbalCommit') {
        const pendings = us.receivedOffers.filter(o => o.status === 'pending');
        if (pendings.length === 0) break;
        const best = pendings.reduce((bestSoFar, o) => {
          const cb = COLLEGES_US.find(c => c.id === o.collegeId);
          const cbBest = COLLEGES_US.find(c => c.id === bestSoFar.collegeId);
          const tb = cb ? getCollegeTier(cb) : 9;
          const tBest = cbBest ? getCollegeTier(cbBest) : 9;
          if (tb !== tBest) return tb < tBest ? o : bestSoFar;
          return (cb?.prestige ?? 0) > (cbBest?.prestige ?? 0) ? o : bestSoFar;
        });
        best.status = 'verbal';
        us.verbalCommitment = best.collegeId;
        // 其他口头承诺态重置为 pending，避免重复锁定
        us.receivedOffers.forEach(o => { if (o !== best && o.status === 'verbal') o.status = 'pending'; });
      } else if (action === 'decommit') {
        const id = us.verbalCommitment;
        if (id) {
          const o = us.receivedOffers.find(o => o.collegeId === id);
          if (o) o.status = 'pending';
          us.verbalCommitment = null;
        }
      } else if (action === 'unlockStar') {
        // 封星事件：解锁到"玩家当前 OVR 候选档位"（非链式，可跳级）。
        // OVR≥68→5 / ≥62→4 / ≥56→3 / 否则 2；取 max 不倒退。
        const ovr = player.ovr;
        const cand = ovr >= 68 ? 5 : ovr >= 62 ? 4 : ovr >= 56 ? 3 : 2;
        us.unlockedStar = Math.max(us.unlockedStar ?? 2, cand) as 2 | 3 | 4 | 5;
      }
      break;
    }
    case 'eliteInvitation': {
      // 顶级赛事邀请（麦当劳 / Hoop Summit / 乔丹经典赛）：写入 player.usRecruit.eliteInvitations。
      // 专用字段，不混入 player.honors（honors 是赛季/联赛限定的 NBA/CBA 成就，避免分组污染）。
      if (!player.usRecruit) break;
      addEliteInvitation(player, effect.target as EliteEvent);
      break;
    }
    case 'declareDraft': {
      // One-and-Done：玩家宣布参加 NBA 选秀，跳过剩余大学赛季
      player.declaredForDraft = true;
      break;
    }
    case 'seasonCompetition': {
      // 封星 / 总决赛节点事件写回赛事战绩：champion=夺冠 / finalist=亚军（进决赛未夺冠）/ eliminated=更早出局。
      // 由 advanceSeasonCompetitions 预结算前序阶段，决赛结果在此由封星事件 resolve 覆盖写回。
      const comp = findSeasonCompetition(player, effect.target as string);
      if (!comp) break;
      const res = effect.value as 'champion' | 'finalist' | 'eliminated';
      comp.status = res;
      comp.currentStageIndex = comp.stages.length - 1;
      break;
    }
    case 'storyFlag': {
      // 跨赛季剧情旗标（2026-12-06）：value 累加，供后续事件的 condition 读取。
      // 只写普通对象，随 player 一起 JSON 序列化进存档；playerClone 已同步拷贝该字段。
      const flags = player.storyFlags ?? (player.storyFlags = {});
      flags[effect.target] = (flags[effect.target] ?? 0) + numVal;
      if (flags[effect.target] < 0) flags[effect.target] = 0;
      break;
    }
  }
}

/** 季后赛关键战后置钩子：标记淘汰 & 荣誉事件覆盖 & 休赛期自律随机增益 */
export function handleSpecialEventSideEffects(player: Player, eventId: string, isSuccess: boolean, choiceIndex: number): void {
  const playoffClutchEvents = ['nba_championship', 'nba_playoff_hero', 'playoff_finals_defense'];

  // 1. 季后赛关键战失败：直接在 player 顶层标记淘汰
  if (playoffClutchEvents.includes(eventId) && !isSuccess) {
    player.playoffEliminated = true;
  }

  // 2. 荣誉事件与赛季自动荣誉的覆盖对齐（消除"事件描述 vs 赛季结果"矛盾）：
  //    赛季结算时已先自动发过全明星/总冠军（保底），这里按事件结果校正——
  //    入选/夺冠成功确保荣誉落地，落选/失冠移除本季对应荣誉。
  const season = player.currentSeason;
  const removeSeasonHonor = (keyword: string) => {
    const idx = player.honors.findIndex(h => h.title.includes(keyword) && h.season === season);
    if (idx >= 0) {
      const removed = player.honors[idx];
      player.honors.splice(idx, 1);
      if (removed.title.includes('总冠军')) player.careerStats.championships = Math.max(0, (player.careerStats.championships ?? 0) - 1);
      if (removed.title.includes('全明星')) player.careerStats.allStarSelections = Math.max(0, (player.careerStats.allStarSelections ?? 0) - 1);
    }
  };
  const ensureSeasonHonor = (title: string, statKey: 'championships' | 'allStarSelections') => {
    const exists = player.honors.some(h => h.title === title && h.season === season);
    if (!exists) {
      player.honors.push({ title, league: 'NBA', season });
      player.careerStats[statKey] = (player.careerStats[statKey] ?? 0) + 1;
    }
  };
  // 2026-08-27 修复：失冠必须同时移除本季 FMVP（FMVP 依赖总冠军），
  // 否则"自动结算发冠军+FMVP → 事件失败移除冠军 → 剩 FMVP"会导致 FMVP > 总冠军 的荒谬统计（问题 8）。
  const removeChampionAndFmvp = () => {
    removeSeasonHonor('总冠军');
    removeSeasonHonor('总决赛MVP');
  };
  const seasonLabel = `第${season}赛季`;

  if (eventId === 'nba_allstar_snub') {
    // 落选全明星：移除本季自动发放的全明星荣誉，确保"落选"名副其实
    removeSeasonHonor('全明星');
  } else if (eventId === 'nba_allstar' && isSuccess) {
    // 入选全明星并争夺MVP成功：确保拿到全明星（自动未发时补发）
    ensureSeasonHonor(`${seasonLabel} ${HONOR_TITLES.nbaAllStar}`, 'allStarSelections');
  } else if (eventId === 'nba_championship') {
    if (isSuccess) {
      // 总决赛夺冠：确保总冠军落地（FMVP 已通过 honor effect 落地，此处仅去重补发总冠军）
      ensureSeasonHonor(`${seasonLabel} ${HONOR_TITLES.nbaChampion}`, 'championships');
    } else {
      // 抢七饮恨：移除本季自动总冠军与 FMVP（若有），与"痛失总冠军"文案一致
      removeChampionAndFmvp();
    }
  } else if (eventId === 'playoff_finals_defense') {
    if (isSuccess) {
      ensureSeasonHonor(`${seasonLabel} ${HONOR_TITLES.nbaChampion}`, 'championships');
    } else {
      removeChampionAndFmvp();
    }
  } else if (eventId === 'nba_playoff_hero' && !isSuccess) {
    // 关键球偏出、分区决赛出局：移除本季自动总冠军与 FMVP（若有），与"争冠征程戛然而止"一致
    removeChampionAndFmvp();
  } else if (eventId === 'nba_mvp' && !isSuccess) {
    // 2026-08-27 修复：MVP 冲刺失败 → 移除本季自动结算的常规赛MVP，与"MVP 被抢走"文案一致（问题 7 脱钩修复）
    removeSeasonHonor('常规赛MVP');
  } else if (eventId === 'nba_allstar_game_mvp' && !isSuccess) {
    // 2026-08-27 修复：AMVP 冲击失败 → 移除本季自动结算的全明星赛MVP，与"没拿到 AMVP"文案一致
    removeSeasonHonor('全明星赛MVP');
  }

  // 3. 休赛期自律沉淀：确定性随机增益与惩罚
  if (eventId === 'offseason_discipline_test') {
    const coreAttrs: CoreAttribute[] = ['shooting', 'defense', 'playmaking', 'athleticism'];

    if (choiceIndex === 0) {
      // 苦练：根据 purity 决定随机挑选 1~2 项核心属性提升 1~3 点
      const purity = player.metaAttributes?.purity ?? 50;
      const pickCount = purity >= 70 ? 2 : 1;
      const shuffled = shuffle(coreAttrs);
      const picked = shuffled.slice(0, pickCount);
      for (const attr of picked) {
        const boost = 1 + Math.floor(random() * 3); // 1~3
        // 事件 attr 软上限：每点 boost 单独乘衰减系数（顺序应用，OVR 逐点现算）
        const applied = Math.round(boost * getEventAttrCapFactor(player));
        if (applied !== 0) {
          player.attributes[attr] = clamp(player.attributes[attr] + applied, 1, 99);
        }
      }
    } else if (choiceIndex === 1) {
      // 放纵：随机挑选 1 项属性扣除 1 点
      const randomAttr = coreAttrs[Math.floor(random() * coreAttrs.length)];
      player.attributes[randomAttr] = clamp(player.attributes[randomAttr] - 1, 1, 99);
    }
  }
}
