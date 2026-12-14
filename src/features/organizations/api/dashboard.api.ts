import { api } from '@/lib/api';

import type {
  AuditRecord,
  OrganizationDashboard,
  OrganizationStatistics,
  SchoolRequestSummary,
} from '../types/dashboard.types';

/** How many pending requests and activity records the dashboard previews. */
export const DASHBOARD_PREVIEW_SIZE = { requests: 5, activity: 6 } as const;

/**
 * Data of the Organization Manager dashboard. Every call is limited to the
 * session's ACTIVE organization: the two organization endpoints refuse any
 * other id (403), and `/schools` and `/audit-logs` are scoped server-side to
 * the active entity whatever the request says.
 */
export const dashboardApi = {
  /** `GET /organizations/{id}/dashboard`: school counts per status + pending requests. */
  counts: (organizationId: string) =>
    api.get<OrganizationDashboard>(`/organizations/${encodeURIComponent(organizationId)}/dashboard`),

  /** `GET /organizations/{id}/statistics`: active schools, groups and students. */
  statistics: (organizationId: string) =>
    api.get<OrganizationStatistics>(`/organizations/${encodeURIComponent(organizationId)}/statistics`),

  /** `GET /schools?filter[status]=PENDING`: the newest requests awaiting a decision. */
  pendingRequests: () =>
    api.getPage<SchoolRequestSummary>('/schools', {
      params: {
        'filter[status]': 'PENDING',
        sort: '-createdAt',
        pageSize: String(DASHBOARD_PREVIEW_SIZE.requests),
      },
    }),

  /**
   * `GET /audit-logs`: the newest records of the active organization, their
   * sentences written in `language` (sent as `Accept-Language`, 0.84.0).
   */
  recentActivity: (organizationId: string, language: string) =>
    api.getPage<AuditRecord>('/audit-logs', {
      params: {
        'filter[organizationId]': organizationId,
        sort: '-timestamp',
        pageSize: String(DASHBOARD_PREVIEW_SIZE.activity),
      },
      headers: { 'Accept-Language': language },
    }),
};
