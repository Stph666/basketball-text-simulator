// 事件库汇总（由按阶段/路线拆分的子文件汇总而来）。
// 引擎与 lint 通过 src/config/events.ts 薄壳重导出访问 EVENT_LIBRARY，本文件为唯一数据源。
import type { GameEvent } from '../../types';
import { HIGH_SCHOOL_CN_EVENTS } from './highSchoolCn';
import { HIGH_SCHOOL_US_EVENTS } from './highSchoolUs';
import { HS_AAU_EVENTS } from './hsAau';
import { HS_RECRUIT_EVENTS } from './hsRecruit';
import { CHBL_EVENTS } from './chbl';
import { YOUTH_EVENTS } from './youth';
import { COLLEGE_CN_EVENTS } from './collegeCn';
import { COLLEGE_US_EVENTS } from './collegeUs';
import { CBA_EVENTS } from './cba';
import { NBA_EVENTS } from './nba';
import { NBA_DAILY_EVENTS } from './nbaDaily';
import { NBA_ROOKIE_EVENTS } from './nbaRookie';
import { NBA_PLAYOFF_EVENTS } from './nbaPlayoff';
import { NBA_LATE_EVENTS } from './nbaLate';
import { LATE_CHAIN_EVENTS } from './lateChains';
import { CROSS_STAGE_EVENTS } from './crossStage';

export const EVENT_LIBRARY: GameEvent[] = [
  ...HIGH_SCHOOL_CN_EVENTS,
  ...HIGH_SCHOOL_US_EVENTS,
  ...HS_AAU_EVENTS,
  ...HS_RECRUIT_EVENTS,
  ...CHBL_EVENTS,
  ...YOUTH_EVENTS,
  ...COLLEGE_CN_EVENTS,
  ...COLLEGE_US_EVENTS,
  ...CBA_EVENTS,
  ...NBA_EVENTS,
  ...NBA_DAILY_EVENTS,
  ...NBA_ROOKIE_EVENTS,
  ...NBA_PLAYOFF_EVENTS,
  ...NBA_LATE_EVENTS,
  ...LATE_CHAIN_EVENTS,
  ...CROSS_STAGE_EVENTS,
];
