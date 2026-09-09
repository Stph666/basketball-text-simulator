// ========== 生涯总结文案池（SummaryCard 结局模块专用） ==========
// 用户原话："这里放不下几个字，这里需要单独设计总结，我打算设计一二十种总结文案"。
// 因此按 evaluation（最终评级）+ ending（结局类型）给出独立的、面向读者的短句文案。
//
// 关键约束：
// 1. **不复用 Retirement 结算页的 comment**（那是长段总结，这里只放 1-2 句短句）；
// 2. **稳定挑选**：用 djb2 哈希(entry.id) 取模，保证同一段生涯反复查看时挑到同一句；
// 3. **扩展位**：新增文案只需在对应 grade 数组末尾添加，无需改任何调用点。
// 4. **按 evaluation 分组**：A+/A 名人堂，B+/B 合格首发，C+/C 第六人，D/E 边缘——
//    覆盖用户预期"一二十种"，实际目前 18+ 句（含两条特殊结局）。

import type { CareerArchiveEntry } from '../types';

/** 评价 grade → 短句池。evaluation 在 CareerArchiveEntry 中是 string，这里 Record<string,...> 容错。 */
const NORMAL_POOL: Record<string, string[]> = {
  'A+': [
    '你被写进了篮球史这本书的某一页，每个看球的人都能叫出你的名字。',
    '你的号码会被一支球队永远封存——哪怕那支球队现在还有别人在打球。',
    '多年以后，新一代的孩子们还会指着你高光集锦里的某一帧，说："这就是他"。',
  ],
  'A': [
    '你的铜像、你的球衣、你的集锦，静静地陈列在某个名人堂里。',
    '多年以后，新秀们还会翻开你的比赛录像带，一帧一帧地研究。',
    '你的名字会被后人反复提起来——和那些你从未交手过的传奇们放在同一句话里。',
  ],
  'B+': [
    '你是那种所有球迷都认识、所有教练都想要的球员。',
    '当你站上罚球线的时候，全场屏息——这就是你这一整个生涯攒下来的分量。',
    '你有不少自己的故事，也时不时会被讲给别人的故事里。',
  ],
  'B': [
    '你成了那个会被反复提起的名字。',
    '你的名字印在了某支队伍的史册角落里，一直没掉下去过。',
    '有人会记得你最闪亮的那一夜，更多人只是淡淡地说"哦，他打过球"。',
  ],
  'C+': [
    '大多数夜晚，你穿着队服坐在替补席末端——身边是更年轻、跑得更快的队友。',
    '你偶尔会首发，偶尔会被人记住一整晚；剩下的，是板凳、训练、还有沉默。',
    '你打过几场很漂亮的比赛，但未必有人把它收进集锦里。',
  ],
  'C': [
    '你穿过的那些队服，未必能拼出一段完整的故事。',
    '有人偶尔会提起你，更多的人已经忘了你。',
    '你属于那个联盟——但你从未真正属于过哪一支球队的核心。',
  ],
  'D': [
    '你在这个联盟里待过；但大多数人没听过你的名字。',
    '一段几乎没有注脚的旅程。',
  ],
  'E': [
    '它没有故事，也没有结尾——只有开始。',
    '某一天的清晨，你把那双球鞋收进了柜子最深处，再没拿出来过。',
  ],
};

/** 特殊结局：screw（打螺丝）。 */
const SCREW_POOL: string[] = [
  '篮球别打了。书也别读了。\n进厂拧螺丝的那一天，你的篮球生涯一并结束了。',
];

/** 特殊结局：obscurity（野鸡大学）。 */
const OBSCURITY_POOL: string[] = [
  '毕业、离校、各奔东西。\n你看着电视里那个被叫作"超巨"的背影——他也曾从你站过的那块场地起步。',
  '在宿舍那台雪花屏电视机前的那些夜晚，你曾这样想过吗——\n如果当初多训练一个冬天。',
];

/** djb2 哈希（与 utils/archive.ts 的 makeArchiveId 同款）。用于稳定挑选。 */
function stableHash(s: string): number {
  let hash = 5381;
  for (let i = 0; i < s.length; i++) {
    hash = ((hash << 5) + hash) + s.charCodeAt(i);
    hash |= 0;
  }
  return hash >>> 0;
}

/**
 * 从 entry 派生一句"独立设计的"短句总结。
 * 同一 entry.id 一定挑到同一句（稳定的）。
 * 扩展：直接编辑本文件 NORMAL_POOL / SCREW_POOL / OBSCURITY_POOL 即可。
 */
export function pickEndingSummary(entry: CareerArchiveEntry): string {
  const { ending, evaluation, id } = entry;
  if (ending === 'screw') {
    return SCREW_POOL[stableHash(id) % SCREW_POOL.length];
  }
  if (ending === 'obscurity') {
    return OBSCURITY_POOL[stableHash(id) % OBSCURITY_POOL.length];
  }
  // 常规结局：按 evaluation 选取对应 grade 池；未知 grade → fallback 到 'B'
  const pool = NORMAL_POOL[evaluation] ?? NORMAL_POOL['B'];
  return pool[stableHash(id) % pool.length];
}
