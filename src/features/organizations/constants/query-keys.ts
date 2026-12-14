/**
 * Every key starts with the organization id, so data of two organizations can
 * never share a cache entry (switching also clears the whole cache).
 */
export const organizationKeys = {
  all: (organizationId: string) => ['organizations', organizationId] as const,
  detail: (organizationId: string) => ['organizations', organizationId, 'detail'] as const,
  /** Accounts linked to the organization; `search` '' is everyone. */
  users: (organizationId: string, search: string) => ['organizations', organizationId, 'users', search] as const,
  /** Everything the dashboard shows: refreshed together by its refresh button. */
  dashboard: (organizationId: string) => ['organizations', organizationId, 'dashboard'] as const,
  dashboardCounts: (organizationId: string) => ['organizations', organizationId, 'dashboard', 'counts'] as const,
  statistics: (organizationId: string) => ['organizations', organizationId, 'dashboard', 'statistics'] as const,
  pendingRequests: (organizationId: string) =>
    ['organizations', organizationId, 'dashboard', 'pending-requests'] as const,
  /** With the interface language: the API writes each entry's sentence in it (0.84.0). */
  recentActivity: (organizationId: string, language: string) =>
    ['organizations', organizationId, 'dashboard', 'recent-activity', language] as const,
};
