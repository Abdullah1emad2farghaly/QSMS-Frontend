import type { ReportKind } from '@/features/reports';
import { SCHOOL_AREA_ROUTES } from '@/features/schools';

/** Pages of the active school's reports, under the School Manager area. */
export const SCHOOL_REPORTS_ROUTES = {
  HUB: SCHOOL_AREA_ROUTES.REPORTS,
  report: (kind: ReportKind) => `${SCHOOL_AREA_ROUTES.REPORTS}/${kind}`,
  /** 0.91.0: one student, session by session. */
  STUDENT_SESSIONS: `${SCHOOL_AREA_ROUTES.REPORTS}/student-sessions`,
} as const;
