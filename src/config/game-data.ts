import type { Origin, Position, Family, HighSchool, College, NBATeam, CbaTeam, EuroleagueTeam, YouthClub, GameConfig, BodyBuild, CoreAttribute, Asset } from '../types';
import { clamp } from '../utils/random';
export { CORE_ATTRIBUTES, CORE_ATTRIBUTE_NAMES, META_ATTRIBUTE_NAMES } from '../types';

// ======== 出身 ========
export const ORIGINS: Origin[] = [
  { id: 'liaoning', name: '辽宁', desc: '篮球大省，从小打比赛长大，身体对抗意识强', abilityBonus: 3, wealthBonus: 0, connectionBonus: 2, region: 'china' },
  { id: 'guangdong', name: '广东', desc: '南方篮球强省，赛事多球探多，技术打磨细致', abilityBonus: 2, wealthBonus: 2, connectionBonus: 1, region: 'china' },
  { id: 'beijing', name: '北京', desc: '首都资源，从小接触顶尖训练和教练', abilityBonus: 2, wealthBonus: 3, connectionBonus: 3, region: 'china' },
  { id: 'shanghai', name: '上海', desc: '国际化大都市，训练理念先进，视野开阔', abilityBonus: 2, wealthBonus: 3, connectionBonus: 2, region: 'china' },
  { id: 'shandong', name: '山东', desc: '篮球人才辈出，身高优势明显，内线传统深厚', abilityBonus: 3, wealthBonus: 0, connectionBonus: 1, region: 'china' },
  { id: 'henan', name: '河南', desc: '人多竞争激烈，能冒头的都有一股狠劲', abilityBonus: 2, wealthBonus: 0, connectionBonus: 2, region: 'china' },
  { id: 'sichuan', name: '四川', desc: '西南新势力，机会多，但篮球资源相对匮乏', abilityBonus: 1, wealthBonus: 1, connectionBonus: 4, region: 'china' },
  { id: 'usa', name: '美国', desc: '篮球王国，从高中联赛到NCAA，天赋得到最大释放', abilityBonus: 5, wealthBonus: 3, connectionBonus: 3, region: 'usa' },
];

// ======== 位置 ========
export const POSITIONS: Position[] = [
  { id: 'PG', name: '控球后卫', icon: '🏃', desc: '球队大脑，掌控节奏，串联进攻', offsets: { shooting: 5, finishing: -8, athleticism: 2, ballControl: 10, defense: -2, playmaking: 10 } },
  { id: 'SG', name: '得分后卫', icon: '🎯', desc: '得分利器，投射精准，突破犀利', offsets: { shooting: 8, finishing: -3, athleticism: 3, ballControl: 5, defense: -3, playmaking: 0 } },
  { id: 'SF', name: '小前锋', icon: '⚡', desc: '全能战士，攻防兼备，多面手', offsets: { shooting: 3, finishing: 2, athleticism: 5, ballControl: 0, defense: 3, playmaking: 2 } },
  { id: 'PF', name: '大前锋', icon: '💪', desc: '内线中坚，篮板强悍，防守坚固', offsets: { shooting: -5, finishing: 8, athleticism: 3, ballControl: -5, defense: 8, playmaking: -3 } },
  { id: 'C', name: '中锋', icon: '🏔️', desc: '禁区霸主，护框威慑，篮下统治', offsets: { shooting: -10, finishing: 10, athleticism: 1, ballControl: -8, defense: 10, playmaking: -5 } },
];

// ======== 身体建模标准（基于位置） ========
export interface BodyStandard {
  avgHeight: number;   // 平均身高cm
  minHeight: number;
  maxHeight: number;
  avgWeight: number;   // 平均体重kg
  minWeight: number;
  maxWeight: number;
  avgWingspan: number; // 平均臂展cm
  minWingspan: number;
  maxWingspan: number;
}

export const BODY_STANDARDS: Record<string, BodyStandard> = {
  // NBA 2024-25 官方体测 + Combine 实测锚点（P2.5–P97.5，剔除河村/埃迪级极端值）
  PG: { avgHeight: 191, minHeight: 183, maxHeight: 199, avgWeight: 88, minWeight: 75, maxWeight: 101, avgWingspan: 199, minWingspan: 189, maxWingspan: 209 },
  SG: { avgHeight: 195, minHeight: 187, maxHeight: 203, avgWeight: 95, minWeight: 81, maxWeight: 109, avgWingspan: 204, minWingspan: 194, maxWingspan: 214 },
  SF: { avgHeight: 200, minHeight: 191, maxHeight: 209, avgWeight: 101, minWeight: 85, maxWeight: 117, avgWingspan: 210, minWingspan: 199, maxWingspan: 221 },
  PF: { avgHeight: 204, minHeight: 195, maxHeight: 213, avgWeight: 108, minWeight: 90, maxWeight: 126, avgWingspan: 215, minWingspan: 203, maxWingspan: 227 },
  C:  { avgHeight: 210, minHeight: 201, maxHeight: 219, avgWeight: 115, minWeight: 95, maxWeight: 135, avgWingspan: 222, minWingspan: 209, maxWingspan: 235 },
};

// 臂展差（ape = wingspan − height）的位置均值与滑杆范围（POTENTIAL_SOFT_CAP §5.2 ape 模型）
// minWingspan/maxWingspan 字段仅作数据参考；滑杆边界由本常量给出。
export const APE_INDEX_MEAN: Record<string, number> = { PG: 8, SG: 9, SF: 10, PF: 11, C: 12 };
export const APE_INDEX_RANGE = { min: 0, max: 25 };

// ======== 家庭背景 ========
export const FAMILIES: Family[] = [
  { id: 'basketball', name: '篮球世家', desc: '父母都是职业球员，从小耳濡目染', bonuses: { shooting: 2, ballControl: 2 }, metaBonuses: { fame: 5, morale: 3 }, wealthBonus: 5 },
  { id: 'normal', name: '普通家庭', desc: '平凡但充满爱和支持，心态最稳', bonuses: {}, metaBonuses: { morale: 5, health: 3 }, wealthBonus: 0 },
  { id: 'poor', name: '贫寒出身', desc: '在逆境中成长，意志力超群', bonuses: { athleticism: 2, defense: 2 }, metaBonuses: { morale: 8 }, wealthBonus: -5 },
  { id: 'rich', name: '富裕家庭', desc: '有最好的训练资源和营养条件', bonuses: { shooting: 1, playmaking: 1, ballControl: 1 }, metaBonuses: { fame: 5 }, wealthBonus: 10 },
  { id: 'single', name: '单亲家庭', desc: '独立坚韧，更早懂事', bonuses: { defense: 2, athleticism: 1 }, metaBonuses: { morale: 10 }, wealthBonus: -3 },
  { id: 'sports', name: '体育世家', desc: '家族有运动传统，基因优秀', bonuses: { athleticism: 3, finishing: 1 }, metaBonuses: { fame: 3, health: 3 }, wealthBonus: 3 },
];

// ======== 高中（国内） ========
export const HIGH_SCHOOLS_CN: HighSchool[] = [
  { id: 'hs_tsinghua', name: '清华附中', desc: '国内篮球名校，学术体育双优，体系成熟', bonuses: { shooting: 2, playmaking: 1 }, region: 'china', prestige: 95, baseAcademic: 600, academicGrowth: 35 },
  { id: 'hs_huipu',    name: '回浦中学',   desc: '浙江篮球传统校，打法硬朗，防守凶悍',         bonuses: { defense: 2, athleticism: 1 },  region: 'china', prestige: 80, baseAcademic: 460, academicGrowth: 18 },
  { id: 'hs_nanjing',  name: '南京九中',   desc: '江苏篮球名校，后卫培养基地',                 bonuses: { ballControl: 2, playmaking: 1 }, region: 'china', prestige: 60, baseAcademic: 500, academicGrowth: 22 },
  { id: 'hs_shenyang', name: '沈阳二中',   desc: '辽宁篮球摇篮，出产后卫和锋线',               bonuses: { shooting: 1, ballControl: 2 },   region: 'china', prestige: 60, baseAcademic: 500, academicGrowth: 22 },
  { id: 'hs_guangming',name: '东莞光明中学', desc: '广东篮球强校，赛事经验丰富',               bonuses: { athleticism: 2, finishing: 1 },  region: 'china', prestige: 40, baseAcademic: 380, academicGrowth: 10 },
  { id: 'hs_general',  name: '普通高中',   desc: '普通高中，靠自己的努力打出一片天',           bonuses: {},                                region: 'china', prestige: 20, baseAcademic: 520, academicGrowth: 25 },
  { id: 'hs_shandong', name: '山东省实验', desc: '山东篮球传统校，内线球员的摇篮',             bonuses: { finishing: 2, defense: 1 },      region: 'china', prestige: 60, baseAcademic: 500, academicGrowth: 22 },
];

// ======== 高中（美国） ========
export const HIGH_SCHOOLS_US: HighSchool[] = [
  { id: 'hs_montverde',    name: '蒙特沃德学院',   desc: '全美第一高中，产出了多位NBA状元，曝光度拉满', bonuses: { athleticism: 2, shooting: 1, finishing: 1 }, region: 'usa', prestige: 100 },
  { id: 'hs_oakhill',      name: '橡树山学院',     desc: '传奇篮球高中，卡梅隆·安东尼母校，对抗强度极高', bonuses: { finishing: 2, athleticism: 2 },              region: 'usa', prestige: 90 },
  { id: 'hs_img',          name: 'IMG学院',        desc: '现代化训练体系，运动科学支持，全面发展',         bonuses: { athleticism: 2, ballControl: 1, playmaking: 1 }, region: 'usa', prestige: 90 },
  { id: 'hs_sierracanyon', name: '塞拉峡谷高中',   desc: '洛杉矶名校，球星子女聚集地，社交网络顶级',       bonuses: { shooting: 2, playmaking: 1 },                  region: 'usa', prestige: 80 },
  { id: 'hs_general_us',   name: '普通美国高中',   desc: '普通公立高中，靠自己打出名堂',                   bonuses: {},                                             region: 'usa', prestige: 40 },
];

// ======== 大学（CUBA） ========
// 双通道门槛：culturalReq=文化通道门槛(文化分达即录)；ovrReq=OVR篮球通道门槛(达且文化≥最低线即录)
// 数值锚定现实：OVR 以 NBA 尺度，高中毕业顶天六十多，国内顶级约五十多(CBA 最高七十出头)
export const COLLEGES_CN: College[] = [
  { id: 'col_pku', name: '北京大学', desc: 'CUBA传统强队，学术与篮球并重', bonuses: { shooting: 2, playmaking: 1 }, region: 'china', prestige: 8, admissionTier: 1, culturalReq: 685, ovrReq: 52 },
  { id: 'col_tsinghua', name: '清华大学', desc: 'CUBA霸主，体系成熟，曝光度高', bonuses: { shooting: 1, ballControl: 2 }, region: 'china', prestige: 9, admissionTier: 1, culturalReq: 685, ovrReq: 52 },
  { id: 'col_gdufs', name: '广东工业大学', desc: 'CUBA劲旅，陈国豪母校，内线培养强', bonuses: { finishing: 2, defense: 1 }, region: 'china', prestige: 8, admissionTier: 3, culturalReq: 580, ovrReq: 47 },
  { id: 'col_xiamen', name: '厦门大学', desc: '东南赛区强队，快节奏打法', bonuses: { athleticism: 2, ballControl: 1 }, region: 'china', prestige: 7, admissionTier: 2, culturalReq: 630, ovrReq: 45 },
  { id: 'col_zju', name: '浙江大学', desc: 'CUBA豪强，攻防兼备', bonuses: { defense: 1, playmaking: 1 }, region: 'china', prestige: 7, admissionTier: 2, culturalReq: 660, ovrReq: 48 },
  { id: 'col_general', name: '普通本科', desc: '普通本科的篮球队，靠自己打出身价', bonuses: {}, region: 'china', prestige: 4, admissionTier: 3, culturalReq: 500, ovrReq: 42 },
];

// ======== 大学（NCAA） ========
export const COLLEGES_US: College[] = [
  { id: 'col_duke', name: '杜克大学', desc: '蓝魔军团，老K教练体系，产出了无数NBA巨星', bonuses: { shooting: 2, playmaking: 2 }, region: 'usa', prestige: 10, admissionTier: 1 },
  { id: 'col_kentucky', name: '肯塔基大学', desc: '野猫队，One-and-Done天堂，天赋怪物集中营', bonuses: { athleticism: 2, finishing: 2 }, region: 'usa', prestige: 10, admissionTier: 1 },
  { id: 'col_unc', name: '北卡罗来纳大学', desc: '飞人乔丹母校，后卫培养圣地', bonuses: { ballControl: 2, shooting: 1, playmaking: 1 }, region: 'usa', prestige: 9, admissionTier: 1 },
  { id: 'col_ucla', name: 'UCLA', desc: '洛杉矶名校，11座NCAA冠军，曝光度拉满', bonuses: { shooting: 1, athleticism: 1, defense: 1 }, region: 'usa', prestige: 9, admissionTier: 1 },
  { id: 'col_kansas', name: '堪萨斯大学', desc: '松鸦鹰队，内线培养传统深厚', bonuses: { finishing: 2, defense: 2 }, region: 'usa', prestige: 8, admissionTier: 1 },
  { id: 'col_general_us', name: '普通NCAA院校', desc: '普通D1院校，靠自己打出身价', bonuses: {}, region: 'usa', prestige: 4, admissionTier: 3, ovrReq: 0 },
];

// ======== NBA球队（基于2025-26赛季现实） ========
export const NBA_TEAMS: NBATeam[] = [
  { id: 'bos', name: '凯尔特人', city: '波士顿', rating: 92, champOdds: 0.18, playStyle: '五外空间+无限换防', needs: ['射手', '防守锋线'] },
  { id: 'okc', name: '雷霆', city: '俄克拉荷马', rating: 90, champOdds: 0.15, playStyle: '年轻风暴+快节奏', needs: ['内线', '射手'] },
  { id: 'den', name: '掘金', city: '丹佛', rating: 88, champOdds: 0.12, playStyle: '约基奇体系+高位策应', needs: ['3D后卫', '替补中锋'] },
  { id: 'dal', name: '独行侠', city: '达拉斯', rating: 87, champOdds: 0.10, playStyle: '东契奇单核+挡拆体系', needs: ['防守锋线', '射手'] },
  { id: 'mil', name: '雄鹿', city: '密尔沃基', rating: 86, champOdds: 0.08, playStyle: '字母哥冲击+防守反击', needs: ['射手', '控卫'] },
  { id: 'nyk', name: '尼克斯', city: '纽约', rating: 85, champOdds: 0.07, playStyle: '铁血防守+阵地战', needs: ['得分手', '组织者'] },
  { id: 'min', name: '森林狼', city: '明尼苏达', rating: 84, champOdds: 0.06, playStyle: '双塔+爱德华兹单打', needs: ['控卫', '射手'] },
  { id: 'mem', name: '灰熊', city: '孟菲斯', rating: 83, champOdds: 0.05, playStyle: '青春风暴+防守反击', needs: ['射手', '老将'] },
  { id: 'lal', name: '湖人', city: '洛杉矶', rating: 82, champOdds: 0.05, playStyle: '巨星篮球+挡拆', needs: ['射手', '防守中锋'] },
  { id: 'gsw', name: '勇士', city: '金州', rating: 81, champOdds: 0.04, playStyle: '传切体系+三分风暴', needs: ['内线', '防守锋线'] },
  { id: 'phx', name: '太阳', city: '菲尼克斯', rating: 80, champOdds: 0.04, playStyle: '布克+杜兰特中距离', needs: ['控卫', '防守中锋'] },
  { id: 'phi', name: '76人', city: '费城', rating: 79, champOdds: 0.04, playStyle: '恩比德体系+阵地战', needs: ['控卫', '射手'] },
  { id: 'cle', name: '骑士', city: '克利夫兰', rating: 78, champOdds: 0.03, playStyle: '双塔+后场双枪', needs: ['防守锋线'] },
  { id: 'ind', name: '步行者', city: '印第安纳', rating: 77, champOdds: 0.03, playStyle: '哈利伯顿快节奏', needs: ['防守中锋', '3D锋线'] },
  { id: 'sac', name: '国王', city: '萨克拉门托', rating: 76, champOdds: 0.03, playStyle: '萨博尼斯高位策应', needs: ['防守锋线', '射手'] },
  { id: 'mia', name: '热火', city: '迈阿密', rating: 75, champOdds: 0.03, playStyle: '铁血文化+区域联防', needs: ['得分手', '控卫'] },
  { id: 'orl', name: '魔术', city: '奥兰多', rating: 74, champOdds: 0.02, playStyle: '班凯罗+瓦格纳双核', needs: ['控卫', '射手'] },
  { id: 'hou', name: '火箭', city: '休斯顿', rating: 73, champOdds: 0.02, playStyle: '年轻球员+快节奏', needs: ['老将', '防守中锋'] },
  { id: 'atl', name: '老鹰', city: '亚特兰大', rating: 72, champOdds: 0.02, playStyle: '特雷杨挡拆体系', needs: ['防守锋线', '中锋'] },
  { id: 'tor', name: '猛龙', city: '多伦多', rating: 70, champOdds: 0.01, playStyle: '长人阵+防守反击', needs: ['得分手', '控卫'] },
  { id: 'sas', name: '马刺', city: '圣安东尼奥', rating: 69, champOdds: 0.01, playStyle: '文班亚马体系+波波维奇', needs: ['控卫', '射手'] },
  { id: 'chi', name: '公牛', city: '芝加哥', rating: 68, champOdds: 0.01, playStyle: '重建中', needs: ['得分手', '内线'] },
  { id: 'por', name: '开拓者', city: '波特兰', rating: 67, champOdds: 0.01, playStyle: '重建中', needs: ['得分手', '防守锋线'] },
  { id: 'det', name: '活塞', city: '底特律', rating: 65, champOdds: 0.01, playStyle: '坎宁安核心+重建', needs: ['射手', '防守中锋'] },
  { id: 'uta', name: '爵士', city: '犹他', rating: 64, champOdds: 0.005, playStyle: '重建中', needs: ['得分手', '控卫'] },
  { id: 'cha', name: '黄蜂', city: '夏洛特', rating: 63, champOdds: 0.005, playStyle: '拉梅洛核心', needs: ['内线', '防守锋线'] },
  { id: 'bkn', name: '篮网', city: '布鲁克林', rating: 62, champOdds: 0.005, playStyle: '重建中', needs: ['得分手', '中锋'] },
  { id: 'was', name: '奇才', city: '华盛顿', rating: 60, champOdds: 0.003, playStyle: '重建中', needs: ['得分手', '控卫'] },
];

// ======== CBA球队 ========
export const CBA_TEAMS: CbaTeam[] = [
  { id: 'cba_liaoning', name: '辽宁本钢', city: '沈阳', rating: 75, playStyle: '防守反击', needs: ['内线', '射手'] },
  { id: 'cba_guangdong', name: '广东宏远', city: '东莞', rating: 75, playStyle: '快节奏+三分', needs: ['内线', '控卫'] },
  { id: 'cba_zhejiang', name: '浙江稠州', city: '杭州', rating: 74, playStyle: '年轻风暴', needs: ['老将', '防守中锋'] },
  { id: 'cba_xinjiang', name: '新疆广汇', city: '乌鲁木齐', rating: 73, playStyle: '阵地战+内线', needs: ['控卫', '射手'] },
  { id: 'cba_guangsha', name: '浙江广厦', city: '杭州', rating: 72, playStyle: '胡金秋体系', needs: ['控卫', '射手'] },
  { id: 'cba_shanghai', name: '上海久事', city: '上海', rating: 71, playStyle: '外援主导', needs: ['本土得分手', '内线'] },
  { id: 'cba_shougang', name: '北京首钢', city: '北京', rating: 74, playStyle: '铁血防守', needs: ['得分手', '控卫'] },
  { id: 'cba_shenzhen', name: '深圳新世纪', city: '深圳', rating: 73, playStyle: '年轻+快节奏', needs: ['老将', '防守中锋'] },
  { id: 'cba_qingdao', name: '青岛国信', city: '青岛', rating: 72, playStyle: '杨瀚森核心', needs: ['射手', '控卫'] },
  { id: 'cba_shanxi', name: '山西汾酒', city: '太原', rating: 70, playStyle: '三分+快节奏', needs: ['防守锋线', '中锋'] },
  { id: 'cba_beikong', name: '北京北控', city: '北京', rating: 68, playStyle: '外援+老将', needs: ['年轻球员', '控卫'] },
  { id: 'cba_shandong', name: '山东高速', city: '济南', rating: 67, playStyle: '内线传统', needs: ['控卫', '射手'] },
  { id: 'cba_jilin', name: '吉林东北虎', city: '长春', rating: 65, playStyle: '琼斯单核', needs: ['本土得分手', '内线'] },
  { id: 'cba_tianjin', name: '天津先行者', city: '天津', rating: 63, playStyle: '重建中', needs: ['得分手', '控卫'] },
  { id: 'cba_nanjing', name: '南京同曦', city: '南京', rating: 62, playStyle: '重建中', needs: ['得分手', '内线'] },
  { id: 'cba_fujian', name: '福建浔兴', city: '晋江', rating: 60, playStyle: '重建中', needs: ['得分手', '防守锋线'] },
  { id: 'cba_guangzhou', name: '广州龙狮', city: '广州', rating: 69, playStyle: '年轻+防守', needs: ['得分手', '中锋'] },
  { id: 'cba_sichuan', name: '四川金强', city: '成都', rating: 61, playStyle: '重建中', needs: ['得分手', '控卫'] },
  { id: 'cba_ningbo', name: '宁波富邦', city: '宁波', rating: 58, playStyle: '重建中', needs: ['得分手', '内线'] },
  { id: 'cba_jiangsu', name: '江苏肯帝亚', city: '苏州', rating: 59, playStyle: '重建中', needs: ['得分手', '控卫'] },
];

// ======== 欧洲联赛球队（EuroLeague） ========
export const EUROLEAGUE_TEAMS: EuroleagueTeam[] = [
  { id: 'eur_real', name: '皇家马德里', city: '马德里', country: '西班牙', rating: 84, playStyle: '欧洲传统豪强+阵地战', needs: ['得分手', '控卫'] },
  { id: 'eur_fener', name: '费内巴切', city: '伊斯坦布尔', country: '土耳其', rating: 82, playStyle: '防守反击+外线火力', needs: ['内线', '射手'] },
  { id: 'eur_olympiacos', name: '奥林匹亚科斯', city: '比雷埃夫斯', country: '希腊', rating: 80, playStyle: '团队篮球+快节奏', needs: ['防守锋线', '控卫'] },
  { id: 'eur_barca', name: '巴塞罗那', city: '巴塞罗那', country: '西班牙', rating: 78, playStyle: '传控体系+战术执行', needs: ['得分手', '中锋'] },
  { id: 'eur_cska', name: '莫斯科中央陆军', city: '莫斯科', country: '俄罗斯', rating: 76, playStyle: '身体对抗+防守体系', needs: ['射手', '控卫'] },
];

// ======== CBA青训俱乐部（开局选择） ========
export const YOUTH_CLUBS_CN: YouthClub[] = [
  { id: 'youth_gd', name: '广东宏远青训', parentClub: '广东宏远', desc: 'CBA豪门青训体系，输送过易建联等顶级球员，训练设施一流', prestige: 9, bonuses: { athleticism: 2, defense: 1 } },
  { id: 'youth_ln', name: '辽宁本钢青训', parentClub: '辽宁本钢', desc: '后卫摇篮，培养出诸多国家队后卫，基本功扎实', prestige: 8, bonuses: { ballControl: 2, playmaking: 1 } },
  { id: 'youth_zj', name: '浙江广厦青训', parentClub: '浙江广厦', desc: '新锐强队青训，重视球员全面发展，培养体系科学', prestige: 7, bonuses: { shooting: 1, finishing: 1, defense: 1 } },
  { id: 'youth_bj', name: '北京首钢青训', parentClub: '北京首钢', desc: '首都球队青训，资源丰富，防守体系训练严格', prestige: 7, bonuses: { defense: 2, athleticism: 1 } },
  { id: 'youth_xj', name: '新疆飞虎青训', parentClub: '新疆飞虎', desc: '西北霸主青训，重视身体对抗和内线培养', prestige: 6, bonuses: { finishing: 2, athleticism: 1 } },
  { id: 'youth_sd', name: '山东高速青训', parentClub: '山东高速', desc: '篮球大省青训，内线传统深厚，人才辈出', prestige: 6, bonuses: { finishing: 1, defense: 1, athleticism: 1 } },
];

// ======== 游戏配置 ========
export const GAME_CONFIG: GameConfig = {
  startAge: 15,
  attributeMax: 99,
  attributeMin: 1,
  ovrMax: 99,
  highSchoolYears: 3,
  collegeYears: 3,
  cbaYouthYears: 2,
  cbaYears: 2,
  highSchoolGames: 30,
  collegeGames: 35,
  cbaYouthGames: 40,
  cbaGames: 46,
  nbaGames: 82,
  retireMinAge: 32,
  retireMaxAge: 42,
  rookieContractYears: 2,
  eventsPerYearMin: 2,
  eventsPerYearMax: 3,
  freeAgentOfferCount: 5,
  champOddsMin: 0.003,
  champOddsMax: 0.18,
};

// ======== 历史地位排行榜（3 个 Tier，29 位历史巨星） ========
export interface LegendRank {
  name: string;
  score: number;
  tier: number;
}

/**
 * 基于真实荣誉的 NBA 2K 风格历史巨星榜单
 * 用于退役评价中对比玩家历史地位
 * Tier 1: 历史封神 (G.O.A.T. 总统山) —— 9500+
 * Tier 2: 划时代超巨 (All-Time Greats) —— 8000+
 * Tier 3: 历史名宿传奇 (Hall of Fame Elite) —— 6600+
 * 第 29 名 (6600) 为历史前 30 上榜门槛线
 */
export const NBA_LEGENDS_LEADERBOARD: LegendRank[] = [
  { name: '迈克尔·乔丹', score: 19800, tier: 1 },
  { name: '勒布朗·詹姆斯', score: 15600, tier: 2 },
  { name: '卡里姆·阿卜杜尔-贾巴尔', score: 13000, tier: 2 },
  { name: '科比·布莱恩特', score: 12100, tier: 2 },
  { name: '魔术师约翰逊', score: 11900, tier: 2 },
  { name: '蒂姆·邓肯', score: 11800, tier: 2 },
  { name: '比尔·拉塞尔', score: 11700, tier: 2 },
  { name: '拉里·伯德', score: 11600, tier: 2 },
  { name: '沙奎尔·奥尼尔', score: 11500, tier: 2 },
  { name: '威尔特·张伯伦', score: 10400, tier: 2 },
  { name: '哈基姆·奥拉朱旺', score: 10200, tier: 2 },
  { name: '斯蒂芬·库里', score: 10000, tier: 2 },
  { name: '凯文·杜兰特', score: 9500, tier: 2 },
  { name: '奥斯卡·罗伯特森', score: 9300, tier: 3 },
  { name: '杰里·韦斯特', score: 9000, tier: 3 },
  { name: '卡尔·马龙', score: 8600, tier: 3 },
  { name: '凯文·加内特', score: 8400, tier: 3 },
  { name: '德克·诺维茨基', score: 8300, tier: 3 },
  { name: '德维恩·韦德', score: 8200, tier: 3 },
  { name: '大卫·罗宾逊', score: 8100, tier: 3 },
  { name: '查尔斯·巴克利', score: 8000, tier: 3 },
  { name: '约翰·斯托克顿', score: 7850, tier: 3 },
  { name: '史蒂夫·纳什', score: 7600, tier: 3 },
  { name: '杰森·基德', score: 7550, tier: 3 },
  { name: '科怀·伦纳德', score: 7400, tier: 3 },
  { name: '阿伦·艾弗森', score: 7350, tier: 3 },
  { name: '斯科蒂·皮蓬', score: 7000, tier: 3 },
  { name: '以赛亚·托马斯', score: 6950, tier: 3 },
  { name: '克里斯·保罗', score: 6600, tier: 3 },
];

// ======== 辅助函数 ========
/** 院校录取梯队（1 最难 / 2 / 3），缺省按 prestige 推导（与 generateCollegeOffers 同口径）。
 *  DECOUPLING 批4：从 utils/usRecruit 下沉到 config 层（纯数据映射，config 可引用），
 *  消除 config/events/hsRecruit → utils 业务模块的反向依赖。 */
export function getCollegeTier(college: College): number {
  if (college.admissionTier != null) return college.admissionTier;
  return college.prestige >= 8 ? 1 : college.prestige >= 7 ? 2 : 3;
}

/** 通用星级解析函数：区间映射，适配高中 prestige 与大学 rating */
export function getSchoolStars(school: { prestige?: number; rating?: number }): number {
  const val = school.prestige ?? school.rating ?? 50;
  if (val >= 90) return 5;
  if (val >= 75) return 4;
  if (val >= 55) return 3;
  if (val >= 35) return 2;
  return 1;
}

export function getBodyBuild(height: number, weight: number, wingspan: number, position: string): BodyBuild {
  const std = BODY_STANDARDS[position] || BODY_STANDARDS.PG;
  const posName = POSITIONS.find(p => p.id === position)?.name || '球员';

  // 1. 身高评分：相对于位置平均值的偏差，用全范围归一化
  //    正值=高于平均，负值=低于平均
  const heightRange = std.maxHeight - std.minHeight;
  const heightScore = clamp((height - std.avgHeight) / heightRange * 2, -1.5, 1.5);

  // 2. 臂展评分：位置相对 ape（臂展差 = 臂展 − 身高），标准身材一律 0 分
  //    正值=同位置中臂展超常（防守优势），负值=臂展偏短
  const ape = wingspan - height;
  const muApe = APE_INDEX_MEAN[position] ?? 8;
  const wingspanScore = clamp((ape - muApe) / 8, -1, 1.5);

  // 3. 体重评分：BMI偏离理想值的程度，偏离越大扣分越多
  //    1.0=完美匹配，负值=偏离很大
  const bmi = weight / ((height / 100) ** 2);
  const idealBmi = std.avgWeight / ((std.avgHeight / 100) ** 2);
  const bmiDiff = bmi - idealBmi; // 正值=偏重，负值=偏轻
  const bmiPenalty = Math.abs(bmiDiff) / 4; // 每4个BMI单位扣1分（更宽容）
  const bmiScore = clamp(1 - bmiPenalty, -2, 1);

  // 综合评分：身高30% + 臂展35% + 体重35%（体重和臂展更可控）
  const totalScore = heightScore * 0.30 + wingspanScore * 0.35 + bmiScore * 0.35;

  // 等级判定
  let grade: string;
  if (totalScore >= 0.9) grade = 'S';
  else if (totalScore >= 0.5) grade = 'A';
  else if (totalScore >= 0.2) grade = 'B';
  else if (totalScore >= -0.1) grade = 'C';
  else grade = 'D';

  // 建模名称：先确定核心特征，再组合
  const descParts: string[] = [];
  let buildName: string;

  // 身高评价
  if (heightScore > 0.6) {
    descParts.push('身高远超同位置平均');
  } else if (heightScore > 0.3) {
    descParts.push('身高在同位置中有优势');
  } else if (heightScore < -0.5) {
    descParts.push('身高偏矮，同位置中吃亏');
  } else if (heightScore < -0.2) {
    descParts.push('身高略低于同位置平均');
  } else {
    descParts.push('身高处于同位置标准范围');
  }

  // 臂展评价
  if (wingspanScore > 0.8) {
    descParts.push('臂展天赋顶级');
  } else if (wingspanScore > 0.4) {
    descParts.push('臂展优势明显');
  } else if (wingspanScore < -0.3) {
    descParts.push('臂展偏短，防守面积受限');
  }

  // 体重评价
  if (bmiDiff > 3) {
    descParts.push('体重偏重，对抗强但速度受影响');
  } else if (bmiDiff > 1.5) {
    descParts.push('体重略重，力量有优势');
  } else if (bmiDiff < -3) {
    descParts.push('体重偏轻，速度快但对抗吃亏');
  } else if (bmiDiff < -1.5) {
    descParts.push('体重略轻，灵活性好');
  } else {
    descParts.push('体重标准，身材匀称');
  }

  // 综合建模名称：体重极端 > 身高极端 > 臂展 > 标准
  // 特殊定位（PG超高 / C偏矮）优先级最高
  if (position === 'PG' && height >= 198) {
    buildName = '巨型控卫';
    descParts.push('控卫位置上的身高碾压');
  } else if (position === 'C' && height < 206) {
    buildName = '矮壮中锋';
    descParts.push('中锋位置偏矮，需要靠力量和技术弥补');
  } else if (bmiDiff > 3) {
    // 明显超重，优先用体重命名
    if (heightScore > 0.3) buildName = `高大重型${posName}`;
    else if (heightScore < -0.3) buildName = `矮壮型${posName}`;
    else buildName = `重型${posName}`;
  } else if (bmiDiff < -3) {
    // 明显偏轻，优先用体重命名
    if (heightScore > 0.3) buildName = `瘦高型${posName}`;
    else if (heightScore < -0.3) buildName = `小快灵${posName}`;
    else buildName = `轻盈型${posName}`;
  } else if (bmiDiff > 1.5) {
    // 略重，结合身高
    if (heightScore > 0.4) buildName = `壮硕${posName}`;
    else if (heightScore < -0.4) buildName = `敦实型${posName}`;
    else buildName = `力量型${posName}`;
  } else if (bmiDiff < -1.5) {
    // 略轻，结合身高
    if (heightScore > 0.4) buildName = `高瘦型${posName}`;
    else if (heightScore < -0.4) buildName = `灵巧型${posName}`;
    else buildName = `轻盈型${posName}`;
  } else if (heightScore > 0.5 && wingspanScore > 0.5) {
    buildName = `天赋异禀${posName}`;
  } else if (heightScore > 0.4) {
    buildName = `高大型${posName}`;
  } else if (heightScore < -0.4) {
    buildName = `灵活型${posName}`;
  } else if (wingspanScore > 0.7) {
    buildName = `长臂${posName}`;
  } else {
    buildName = `标准型${posName}`;
  }

  const description = `${grade}级 · ${descParts.join('；')}`;

  // 身体对属性的影响
  const effects: Partial<Record<CoreAttribute, number>> = {};

  // 身高影响：高个子终结和防守更好，矮个子更灵活
  if (heightScore > 0.4) {
    effects.defense = (effects.defense || 0) + 3;
    effects.finishing = (effects.finishing || 0) + 2;
    if (['PG', 'SG'].includes(position)) {
      effects.athleticism = (effects.athleticism || 0) - 1; // 后卫太高影响速度
    }
  } else if (heightScore > 0.15) {
    effects.defense = (effects.defense || 0) + 1;
    effects.finishing = (effects.finishing || 0) + 1;
  } else if (heightScore < -0.4) {
    effects.defense = (effects.defense || 0) - 2;
    effects.finishing = (effects.finishing || 0) - 2;
    effects.athleticism = (effects.athleticism || 0) + 2;
  } else if (heightScore < -0.15) {
    effects.defense = (effects.defense || 0) - 1;
    effects.finishing = (effects.finishing || 0) - 1;
    effects.athleticism = (effects.athleticism || 0) + 1;
  }

  // 臂展影响：长臂展防守和终结更好（长臂仍是绝对天赋），但代价是投篮与控球（现实影响）
  if (wingspanScore > 1.2) {
    effects.defense = (effects.defense || 0) + 3;
    effects.finishing = (effects.finishing || 0) + 2;
    effects.shooting = (effects.shooting || 0) - 3;
    effects.ballControl = (effects.ballControl || 0) - 2;
  } else if (wingspanScore > 0.6) {
    effects.defense = (effects.defense || 0) + 3;
    effects.finishing = (effects.finishing || 0) + 2;
    effects.shooting = (effects.shooting || 0) - 2;
    effects.ballControl = (effects.ballControl || 0) - 1;
  } else if (wingspanScore > 0.2) {
    effects.defense = (effects.defense || 0) + 1;
    effects.finishing = (effects.finishing || 0) + 1;
  } else if (wingspanScore < -0.2) {
    effects.defense = (effects.defense || 0) - 2;
  }

  // 体重影响：重=力量好但速度慢，轻=速度快但力量差
  if (bmiDiff > 2.5) {
    effects.athleticism = (effects.athleticism || 0) - 2;
    effects.finishing = (effects.finishing || 0) + 2;
    effects.defense = (effects.defense || 0) + 1;
  } else if (bmiDiff > 1) {
    effects.athleticism = (effects.athleticism || 0) - 1;
    effects.finishing = (effects.finishing || 0) + 1;
  } else if (bmiDiff < -2.5) {
    effects.athleticism = (effects.athleticism || 0) + 2;
    effects.finishing = (effects.finishing || 0) - 2;
  } else if (bmiDiff < -1) {
    effects.athleticism = (effects.athleticism || 0) + 1;
    effects.finishing = (effects.finishing || 0) - 1;
  }

  // 建模对潜力的直接影响（2026-12-04 可玩性改造）
  // 之前 grade 只是 UI 上的一句评语，S 级身形和 D 级身形在数值上毫无区别，
  // 玩家凭身高臂展精心捏人却换不来任何成长上限收益 —— 这是"评级与实际表现脱节"的根因。
  // 现在把综合分直接折成潜力：S 级 +10、D 级 -8，两端相差 18 点，足以改变整条生涯的天花板。
  const potentialBonus = totalScore >= 0.9 ? 10
    : totalScore >= 0.5 ? 6
    : totalScore >= 0.2 ? 2
    : totalScore >= -0.1 ? -2
    : -8;

  return { grade, name: buildName, description, effects, potentialBonus, totalScore };
}

// ========== 位置权重：OVR 不是"六项求平均" ==========
// 2026-12-04 可玩性改造（借鉴 Perfect Player 的 OVR_WEIGHTS[pos]）：
// 旧实现用一套固定权重（投射 .25 / 终结 .20 / 运动 .15 / 持球 .15 / 防守 .15 / 组织 .10），
// 后果是「练防守和组织」几乎不长 OVR —— 一个防守 99 的中锋 OVR 只有 66，
// 而投射 99 的得分后卫 OVR 81，玩家自然感觉"属性没在起作用"。
// 现在按位置给不同的权重：中锋的防守/终结权重高，控卫的持球/组织权重高，
// 同样总属性预算下，五类球员都能练到接近的 OVR，但比赛里的产出完全不同。
const POSITION_OVR_WEIGHTS: Record<string, Record<CoreAttribute, number>> = {
  PG: { shooting: 0.18, finishing: 0.10, athleticism: 0.12, ballControl: 0.22, defense: 0.12, playmaking: 0.26 },
  SG: { shooting: 0.26, finishing: 0.16, athleticism: 0.14, ballControl: 0.16, defense: 0.16, playmaking: 0.12 },
  SF: { shooting: 0.20, finishing: 0.20, athleticism: 0.16, ballControl: 0.14, defense: 0.18, playmaking: 0.12 },
  PF: { shooting: 0.12, finishing: 0.26, athleticism: 0.18, ballControl: 0.08, defense: 0.26, playmaking: 0.10 },
  C:  { shooting: 0.08, finishing: 0.28, athleticism: 0.16, ballControl: 0.06, defense: 0.30, playmaking: 0.12 },
};

/** 通用权重（未指定位置时使用，保持与旧版本兼容） */
const DEFAULT_OVR_WEIGHTS: Record<CoreAttribute, number> = {
  shooting: 0.25, finishing: 0.2, athleticism: 0.15,
  ballControl: 0.15, defense: 0.15, playmaking: 0.1,
};

/**
 * 计算综合评分（OVR）。
 * @param attrs    六维属性
 * @param position 位置（PG/SG/SF/PF/C）。传入后按该位置的权重加权；
 *                 不传则退回通用权重（测试/历史数据兼容用）。
 */
export function calcOVR(attrs: Record<CoreAttribute, number>, position?: string): number {
  const weights = (position && POSITION_OVR_WEIGHTS[position]) || DEFAULT_OVR_WEIGHTS;
  let ovr = 0;
  for (const attr of Object.keys(weights) as CoreAttribute[]) {
    ovr += attrs[attr] * weights[attr];
  }
  return Math.round(Math.min(99, Math.max(1, ovr)));
}

/** 该位置的 OVR 权重，供模拟层做"这个属性对这个位置有多重要"的判断 */
export function getPositionOvrWeights(position: string): Record<CoreAttribute, number> {
  return POSITION_OVR_WEIGHTS[position] || DEFAULT_OVR_WEIGHTS;
}

// ========== 财富消耗出口：年薪累进税档 ==========
// 基于当年入账薪水（salaryPerYear），返回税率（0~1）。先税后到手。
export function getTaxRate(salaryPerYear: number): number {
  if (salaryPerYear <= 3_000_000) return 0.10;   // ≤300万: 10%
  if (salaryPerYear <= 8_000_000) return 0.25;   // 300–800万: 25%
  if (salaryPerYear <= 15_000_000) return 0.35;  // 800–1500万: 35%
  return 0.45;                                   // >1500万: 45%
}

// ========== 财富消耗出口：固定生活开销 ==========
export const BASE_LIVING_COST = 800_000;  // 基础年开销 80万
export const LIVING_COST_PER_FAME = 5_000; // 每点名气 +0.5万

// ========== 退役规划基金年化收益率 ==========
export const RETIREMENT_FUND_RATE = 0.05; // 年化 5%

// ========== 可用资产库（带持续维护 / 现金流） ==========
// 金额单位：元。展示时由 formatWealth 转为万/亿。
export const AVAILABLE_ASSETS: Asset[] = [
  // ===== 2026-12-04 可玩性改造（反馈 #4/#5）：资产不再是"有钱就能一次性买完的清单" =====
  // 每件资产都挂了 unlockSeason / unlockFame / unlockCareerEarnings 门槛：
  //   1) 生涯早期只能买训练师，中段才能买房产，奢侈品必须靠打出身价；
  //   2) 大件资产要求"生涯累计薪资"，把真实合同与消费绑在一起；
  //   3) 不同品类给不同机制收益（衰退/成长/士气/名气/现金流），不再是"全都加士气"。
  // ---- 训练类：减缓身体衰退 + 加成日常训练 ----
  {
    id: 'trainer_basic',
    name: '常规私人训练师',
    upfrontCost: 1_000_000,
    annualCost: 800_000,
    desc: '聘请专业训练师定制计划，轻度延缓身体机能衰退。',
    type: 'trainer',
    effectValue: 0.9, // 衰退系数 0.9（减缓 10%）
    unlockSeason: 0,
    perkDesc: '身体衰退速度 -10%',
  },
  {
    id: 'trainer_elite',
    name: '顶级私人训练师',
    upfrontCost: 3_000_000,
    annualCost: 2_500_000,
    desc: '配备NBA级别的私人训练团队，定制科学训练计划，大幅延缓身体衰退，并让日常训练收益提升。',
    type: 'trainer',
    effectValue: 0.8, // 衰退系数 0.8（减缓 20%）
    unlockSeason: 2,
    unlockFame: 25,
    perkDesc: '身体衰退速度 -20%，训练收益 +8%',
  },
  {
    id: 'facility_private',
    name: '私人训练基地',
    upfrontCost: 8_000_000,
    annualCost: 1_500_000,
    desc: '自建专业训练设施，不仅显著延缓衰退，还提供额外属性成长空间。',
    type: 'facility',
    effectValue: 0.7, // 衰退系数 0.7（减缓 30%）
    dividend: 0,
    unlockSeason: 4,
    unlockFame: 45,
    unlockCareerEarnings: 20_000_000,
    perkDesc: '身体衰退速度 -30%，训练收益 +15%',
  },
  // ---- 豪宅：恢复士气 ----
  {
    id: 'mansion_beverly',
    name: '比弗利山庄豪宅',
    upfrontCost: 25_000_000,
    annualCost: 1_000_000,
    desc: '坐落于洛杉矶的顶级豪宅，附带私人泳池与篮球场，每赛季自动恢复士气。',
    type: 'mansion',
    effectValue: 15,
    unlockSeason: 6,
    unlockFame: 70,
    unlockCareerEarnings: 80_000_000,
    perkDesc: '每赛季士气 +15',
  },
  // ---- 青训基金：名气加成 + 分红 ----
  {
    id: 'investment_fund',
    name: '篮球青训基金',
    upfrontCost: 5_000_000,
    annualCost: 500_000,
    desc: '投资青少年篮球发展项目，培养品牌影响力，每年获得名气加成与稳定分红。',
    type: 'investment',
    effectValue: 5,        // 名气 +5/年
    dividend: 300_000,     // 分红 30万/年（真实返现）
    unlockSeason: 3,
    unlockFame: 40,
    perkDesc: '每赛季名气 +5，分红 30万/年',
  },
  // ---- 房产投资组合：租金分红（可出售） ----
  {
    id: 'realestate_condo',
    name: '核心区公寓',
    upfrontCost: 3_000_000,
    annualCost: 0,
    desc: '购置市中心优质公寓，零维护，每年稳定租金现金流。',
    type: 'realestate',
    effectValue: 0,
    dividend: 500_000,     // 分红 50万/年
    sellable: true,
    unlockSeason: 1,
    perkDesc: '租金 50万/年（可出售回收 70%）',
  },
  {
    id: 'realestate_villa',
    name: '海滨别墅群',
    upfrontCost: 12_000_000,
    annualCost: 200_000,
    desc: '投资多套海滨别墅，租金回报丰厚，是财富保值的核心资产。',
    type: 'realestate',
    effectValue: 0,
    dividend: 1_500_000,   // 分红 150万/年
    sellable: true,
    unlockSeason: 5,
    unlockFame: 55,
    unlockCareerEarnings: 50_000_000,
    perkDesc: '租金 150万/年（可出售回收 70%）',
  },
  // ---- 社交奢侈品：名气/士气增益 ----
  {
    id: 'luxury_car',
    name: '超跑收藏',
    upfrontCost: 2_000_000,
    annualCost: 100_000,
    desc: '顶级超跑列阵，街头巷尾的话题制造机，显著提升名气与心情。',
    type: 'luxury',
    effectValue: 8,        // 名气 +8
    dividend: 0,
    unlockSeason: 2,
    unlockFame: 30,
    perkDesc: '每赛季名气 +8',
  },
  {
    id: 'luxury_yacht',
    name: '豪华游艇',
    upfrontCost: 15_000_000,
    annualCost: 800_000,
    desc: '海上移动行宫，社交名流的入场券，巨额维护但名气与士气双双拉满。',
    type: 'luxury',
    effectValue: 15,       // 名气 +15
    dividend: 0,
    unlockSeason: 7,
    unlockFame: 75,
    unlockCareerEarnings: 100_000_000,
    perkDesc: '每赛季名气 +15，士气 +5',
  },
  // ---- 巅峰荣誉：生涯成就后才解锁的"传奇资产"（长期目标） ----
  {
    id: 'legacy_academy',
    name: '个人篮球学院',
    upfrontCost: 60_000_000,
    annualCost: 3_000_000,
    desc: '以自己的名字命名一所篮球学院，为家乡培养下一代。这是只有顶级球星才买得起的传世资产：名气与士气常年高位，退役时计入传奇评分。',
    type: 'investment',
    effectValue: 12,       // 名气 +12/年
    dividend: 2_000_000,   // 分红 200万/年
    unlockSeason: 9,
    unlockFame: 88,
    unlockCareerEarnings: 250_000_000,
    perkDesc: '每赛季名气 +12、士气 +8，分红 200万/年；退役时传奇评分 +800',
  },
  // ---- 退役规划基金：玩家主动投入，退役返还（单独 retirementFund 累计） ----
  // ---- 早期消费出口（2026-12-04 可玩性改造，反馈 #3「初始财富前期没有用途」） ----
  // 定位：这几件是"小钱能办的事"，让开局的几万块和第一份新秀合同有地方花，
  // 也让玩家在还没有大合同的时候就能体验到"花钱换成长"的决策。
  {
    id: 'nutritionist',
    name: '私人营养师',
    desc: '整个赛季定制饮食与恢复方案。花的是小钱，换的是一整年更低的伤病与更稳的体力。',
    type: 'trainer',
    upfrontCost: 0,
    annualCost: 30_000,
    effectValue: 0.95,     // 衰退系数 0.95（减缓 5%）
    unlockSeason: 0,
    perkDesc: '身体衰退 -5%，体力恢复更稳（很便宜）',
  },
  {
    id: 'shooting_coach',
    name: '投篮私教',
    desc: '每周三次的投篮课。对职业生涯早期的投射成长有实打实的帮助。',
    type: 'trainer',
    upfrontCost: 0,
    annualCost: 60_000,
    effectValue: 0.94,
    unlockSeason: 0,
    perkDesc: '身体衰退 -6%，投射训练更有效',
  },
  {
    id: 'home_gym',
    name: '家庭健身房',
    desc: '把家里一间房改成训练室。不贵，但从此休赛期不用抢球馆。',
    type: 'facility',
    upfrontCost: 200_000,
    annualCost: 10_000,
    effectValue: 0.97,
    unlockSeason: 0,
    perkDesc: '身体衰退 -3%，训练收益 +3%',
  },
  {
    id: 'retirement_fund',
    name: '退役规划基金',
    upfrontCost: 0,        // 0 表示"投入额由玩家输入"，buyAsset 特殊处理
    annualCost: 0,
    desc: '主动将资金注入退役规划基金，年化 5% 复利增长，退役时一次性返还并计入身家。',
    type: 'retirement',
    effectValue: 0,
    dividend: 0,
    unlockSeason: 0,
    perkDesc: '年化 5% 复利，退役返还',
  },
];