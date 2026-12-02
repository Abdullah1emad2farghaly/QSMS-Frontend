import { ORGANIZATION_ROUTES } from '@/features/organizations';

import type { ReportKind } from '../types/report-kinds';

export const REPORTS_ROUTES = {
  HUB: ORGANIZATION_ROUTES.REPORTS,
  report: (kind: ReportKind) => `${ORGANIZATION_ROUTES.REPORTS}/${kind}`,
  /** The detailed report of one Parent, opened from the Parents list (`parentId` in the address). */
  parent: (parentId: string) =>
    `${ORGANIZATION_ROUTES.REPORTS}/parent?parentId=${encodeURIComponent(parentId)}`,
} as const;
