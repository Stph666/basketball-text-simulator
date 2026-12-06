// ============================================================
// 事件规范检查器（validate-events）
// 运行：npx tsx src/scripts/validate-events.ts
// 作用：在扩到上百个事件前，自动化拦截"字段缺失 / dynamicProb 漏 return / feedback 缺失 / 覆盖空洞"
//       —— 详见 specs/EVENT_SPEC.md
// 不修改任何游戏逻辑，纯静态 + 动态校验。
// ============================================================

import type { Player, GameEvent, CareerStage, EventEffect } from '../types';
import { EVENT_LIBRARY } from '../config/events';
import { HONOR_TITLES } from '../config/honors';
import { createTestPlayer } from './simulator/testData';
import { calcOVR } from '../config/game-data';

// ========== 白名单 ==========
const VALID_CATEGORIES = new Set(['discipline', 'opportunity', 'match', 'daily', 'career']);
const VALID_RARITIES = new Set(['common', 'uncommon', 'rare', 'epic', 'legendary']);
const VALID_EFFECT_TYPES = new Set([
  'attr', 'meta', 'wealth', 'careerStage', 'injury', 'teamChange',
  'marketValue', 'culturalScore', 'lifestyleModifier', 'playoff_boost', 'potential', 'honor',
  // Phase A2/B 新增的进程驱动 / 封星 effect 类型（与 types/index.ts 的 EventEffect 联合类型对齐）
  'usRecruit', 'declareDraft', 'eliteInvitation', 'seasonCompetition',
  // 跨赛季剧情旗标（2026-12-06）：写入 player.storyFlags，供后续赛季的 condition 读取
  'storyFlag',
]);
// attr 单事件增减上限（绝对值）
const ATTR_MAX_DELTA = 5;
// 物理删除的孤立通道（保留但建议谨慎）：culturalScore / lifestyleModifier / playoff_boost

// honor effect 的 target 白名单（硬错误）：HONOR_TITLES 的 key 名 + 既有 NBA 短 target（careerEffects honor case 硬编码分支）。
// 拦截拼写错误（如 target:'cba_amvp'）与误用（如 CBA 事件沿用 NBA 短 target 'champion'）。
const VALID_HONOR_TARGETS = new Set<string>([
  ...Object.keys(HONOR_TITLES),
  'champion', 'fmvp', 'mvp', 'allstar', 'amvp', 'allNBASecond', 'allDefensive',
]);

// ========== 错误 / 警告收集 ==========
const errors: string[] = [];
const warnings: string[] = [];
function err(ev: GameEvent, msg: string): void { errors.push(`[${ev.id}] ${msg}`); }
function warn(ev: GameEvent, msg: string): void { warnings.push(`[${ev.id}] ${msg}`); }

// ========== 构造多阶段 mock player ==========
function makeMockPlayer(stage: CareerStage): Player {
  const p = createTestPlayer();
  p.careerStage = stage;
  p.age = stage === 'highSchool' ? 16 : stage === 'college' ? 20 : stage === 'youth_2nd' ? 19 : stage === 'cba' ? 25 : 22;
  // 推高数值以尽量满足 condition / dynamicProb 的分支
  for (const k of Object.keys(p.attributes) as (keyof typeof p.attributes)[]) {
    p.attributes[k] = 80;
  }
  p.ovr = calcOVR(p.attributes, p.position);
  p.metaAttributes.fame = 90;
  p.metaAttributes.morale = 80;
  p.metaAttributes.purity = 80;
  p.metaAttributes.health = 80;
  p.marketability = 50;
  p.discipline = 70;
  p.stamina = 100;
  p.wealth = 2000000;
  p.marketValue = 5000000;
  p.potential = 90;
  p.contract = { teamId: 'x', teamName: 'Mock', length: 3, remainingYears: 1, salaryPerYear: 5000000, guaranteed: true, isRookie: false, hasBirdRights: false };
  p.tags = [];
  p.background = 'street';
  return p;
}

const MOCK_STAGES: CareerStage[] = ['highSchool', 'college', 'youth_2nd', 'cba', 'nbaRookie', 'nba'];

// ========== 单个 effect 的白名单与数值检查 ==========
// 布尔标记型 meta target：value=1 表示设为 true，0 表示清除。
// 这类 effect 不参与数值基调统计（详见 EventCard.tsx 的 META_FLAG_TARGETS）。
const META_FLAG_TARGETS = new Set(['playoffEliminated']);

function checkEffect(ev: GameEvent, eff: EventEffect, kind: 'success' | 'failure'): void {
  if (!VALID_EFFECT_TYPES.has(eff.type)) {
    err(ev, `effect.type 非法: "${eff.type}"（${kind}）`);
    return;
  }
  // honor target 白名单硬错误：拦截拼写错误与误用（如 CBA 事件沿用 NBA 短 target）
  if (eff.type === 'honor' && typeof eff.target === 'string' && !VALID_HONOR_TARGETS.has(eff.target)) {
    err(ev, `honor effect 的 target 非法: "${eff.target}"（${kind}）——必须是 HONOR_TITLES 的 key 名或既有 NBA 短 target（champion/fmvp/mvp/allstar/amvp/allNBASecond/allDefensive）`);
  }
  if (eff.type === 'attr') {
    const delta = Math.abs(Number(eff.value) || 0);
    if (delta > ATTR_MAX_DELTA) {
      warn(ev, `attr 增减 ${delta} 超过建议上限 ${ATTR_MAX_DELTA}（${kind}）`);
    }
  }
  // 布尔标记型 meta target：value 必须是 0 或 1，禁用作"数值加减"。
  // 否则会被 EventCard.getResultTone 的基调统计误读为正向收益（导致失败显示"收获颇丰"）。
  if (eff.type === 'meta' && typeof eff.target === 'string' && META_FLAG_TARGETS.has(eff.target)) {
    const v = Number(eff.value);
    if (v !== 0 && v !== 1) {
      err(ev, `布尔标记型 meta target "${eff.target}" 的 value 必须是 0 或 1（当前 ${v}）。请确认你想表达的是"标记为 ${v ? 'true' : 'false'}"还是数值加减值——后者请改用其他 target（如 fame/morale/health）。`);
    }
  }
  if (!eff.feedback || eff.feedback.trim().length === 0) {
    // failureEffects 允许无 feedback（用默认文案），但 success effects 强烈建议有
    if (kind === 'success') {
      warn(ev, `success effect(${eff.type}/${eff.target}) 缺少 feedback 叙事`);
    }
  }
}

// ========== 事件链校验：nextEventId 必须指向真实事件、不自指、阶段需有交集、不得成环 ==========
const EVENT_BY_ID = new Map(EVENT_LIBRARY.map(e => [e.id, e]));

function checkEventChain(ev: GameEvent): void {
  if (!ev.nextEventId) return;
  if (ev.nextEventId === ev.id) {
    err(ev, `nextEventId 指向了自己，会形成自环`);
    return;
  }
  const target = EVENT_BY_ID.get(ev.nextEventId);
  if (!target) {
    err(ev, `nextEventId "${ev.nextEventId}" 不存在于事件库`);
    return;
  }
  const sharedStage = target.stage.some(st => ev.stage.includes(st));
  if (!sharedStage) {
    warn(ev, `nextEventId "${target.id}" 与本源事件的 stage 无交集（${ev.stage.join('/')} vs ${target.stage.join('/')}），结算时会被阶段校验拦截`);
  }
  // 环检测：沿 nextEventId 走最多 16 步
  let cur: GameEvent | undefined = target;
  for (let i = 0; i < 16 && cur; i++) {
    if (cur.id === ev.id) {
      err(ev, `nextEventId 链路成环（${ev.id} → ... → ${ev.id}）`);
      return;
    }
    cur = cur.nextEventId ? EVENT_BY_ID.get(cur.nextEventId) : undefined;
  }
}

// ========== 主校验 ==========
function validateEvent(ev: GameEvent): void {
  // 1. 身份组必填
  if (!ev.id || typeof ev.id !== 'string') err(ev, '缺少 id');
  if (!ev.name) err(ev, '缺少 name');
  if (!ev.description) err(ev, '缺少 description');
  if (!VALID_CATEGORIES.has(ev.category)) err(ev, `category 非法: "${ev.category}"`);
  if (!VALID_RARITIES.has(ev.rarity)) err(ev, `rarity 非法: "${ev.rarity}"`);
  if (!Array.isArray(ev.stage) || ev.stage.length === 0) err(ev, 'stage 必须是非空数组');
  if (!Array.isArray(ev.choices) || ev.choices.length < 2) err(ev, 'choices 至少 2 个（双路线模板）');

  // 2. id 命名规范：{stage}_{region?}_{slug}
  if (ev.id && !/^[a-z0-9_]+$/.test(ev.id)) {
    warn(ev, `id "${ev.id}" 建议使用小写+下划线命名规范`);
  }

  // 3. choices 校验
  for (const ch of ev.choices) {
    if (ch.probability === undefined && !ch.dynamicProb) {
      err(ev, 'choice 缺少 probability 或 dynamicProb');
    }
    // 3.1 孤儿 feedback 字段拦截：choice.feedback 是 TypeScript 未约束的死字段，
    //     引擎（resolveEventCore）只消费 effect.feedback，孤儿反馈永远不显示。
    //     见 specs/EVENT_SPEC.md §六。
    if ((ch as any).feedback !== undefined) {
      err(ev, `choice 上存在孤儿 feedback 字段（值=${JSON.stringify((ch as any).feedback).slice(0, 40)}...）——请移入对应 effect 的 feedback，或删除`);
    }
    // 动态跑 dynamicProb（多阶段 mock，捕获漏 return / 抛错 / 非有限数）
    if (ch.dynamicProb) {
      for (const stage of MOCK_STAGES) {
        const p = makeMockPlayer(stage);
        let raw: unknown;
        try {
          raw = ch.dynamicProb(p);
        } catch (e) {
          err(ev, `dynamicProb 在阶段 ${stage} 抛错: ${(e as Error).message}`);
          break;
        }
        if (typeof raw !== 'number' || !Number.isFinite(raw)) {
          err(ev, `dynamicProb 在阶段 ${stage} 返回非有限数（漏写 return?）: ${String(raw)}`);
          break;
        }
        if (raw < 0 || raw > 1) {
          warn(ev, `dynamicProb 在阶段 ${stage} 超出 [0,1]: ${raw}`);
        }
      }
    }
    // effects / failureEffects 检查
    const effs = Array.isArray(ch.effects) ? ch.effects : [];
    for (const e of effs) checkEffect(ev, e, 'success');
    for (const e of (ch.failureEffects || [])) checkEffect(ev, e, 'failure');
  }

  // 4. condition 动态执行（捕获抛错）
  if (ev.condition) {
    for (const stage of MOCK_STAGES) {
      try {
        ev.condition(makeMockPlayer(stage));
      } catch (e) {
        err(ev, `condition 在阶段 ${stage} 抛错: ${(e as Error).message}`);
        break;
      }
    }
  }
}

// ========== 覆盖检查：stage × category 组合 ==========
function checkCoverage(): void {
  const buckets: Record<string, number> = {};
  for (const ev of EVENT_LIBRARY) {
    for (const st of ev.stage) {
      const key = `${st} / ${ev.category}`;
      buckets[key] = (buckets[key] || 0) + 1;
    }
  }
  // 对职业阶段要求每 category 至少 1 个（防止某槽位池枯竭）
  const proStages: CareerStage[] = ['nba', 'nbaRookie', 'cba', 'youth_2nd', 'college', 'highSchool'];
  const cats = ['daily', 'career', 'match', 'opportunity'];
  for (const st of proStages) {
    for (const c of cats) {
      const key = `${st} / ${c}`;
      if (!buckets[key]) {
        warn({ id: 'COVERAGE' } as GameEvent, `覆盖空洞：阶段 ${st} 的 ${c} 分类 0 事件`);
      }
    }
  }
}

// ========== 入口 ==========
function main(): void {
  console.log('============================================================');
  console.log(`  事件规范检查 | 事件总数: ${EVENT_LIBRARY.length}`);
  console.log('============================================================');

  for (const ev of EVENT_LIBRARY) {
    validateEvent(ev);
    checkEventChain(ev);
  }
  checkCoverage();

  console.log(`\n[结果] 错误: ${errors.length} | 警告: ${warnings.length}`);
  if (warnings.length > 0) {
    console.log('--- 警告 ---');
    for (const w of warnings) console.log('  ⚠ ' + w);
  }
  if (errors.length > 0) {
    console.log('--- 错误（必须修复）---');
    for (const e of errors) console.log('  ✗ ' + e);
    console.log('\n校验失败，请修复上述错误。');
    process.exit(1);
  } else {
    console.log('\n✓ 全部事件通过规范检查。');
  }
}

main();
