import { api } from '@/lib/api';

import type { ActivityFilters, AuditRecord } from '../types/activity.types';

export const ACTIVITY_PAGE_SIZE = 20;

/** The documented query of `GET /audit-logs` for the ACTIVE organization. */
export function toActivityQuery(
  organizationId: string,
  filters: ActivityFilters,
  page: number,
): Record<string, string> {
  const query: Record<string, string> = {
    page: String(page),
    pageSize: String(ACTIVITY_PAGE_SIZE),
    sort: filters.sort,
    // The API already limits an Organization Manager to the active organization; naming it keeps the request explicit.
    'filter[organizationId]': organizationId,
  };
  if (filters.actions.length > 0) query['filter[action]'] = filters.actions.join(',');
  if (filters.actorUserId) query['filter[actorUserId]'] = filters.actorUserId;
  if (filters.schoolId) query['filter[schoolId]'] = filters.schoolId;
  if (filters.from) query['filter[from]'] = filters.from;
  if (filters.to) query['filter[to]'] = filters.to;
  return query;
}

/**
 * The audit trail (Swagger tag "History & Audit"): read-only, written only by
 * the system. Scoped server-side to what the caller manages (for an
 * Organization Manager, the session's active organization).
 */
export const activityApi = {
  /** `GET /audit-logs` */
  list: (query: Record<string, string>) =>
    api.getPage<AuditRecord>('/audit-logs', { params: query }),
  /** `GET /audit-logs/{id}`: one record; outside the scope it is the same 404 as unknown. */
  get: (id: string) => api.get<AuditRecord>(`/audit-logs/${encodeURIComponent(id)}`),
};
