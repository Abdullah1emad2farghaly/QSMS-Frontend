import { AUDIT_ACTIONS, type ActivitySort, type AuditAction } from '@/features/activity-log';

export const SCHOOL_ACTIVITY_PAGE_SIZE = 20;
export const ACTIVITY_SORTS: readonly ActivitySort[] = ['-timestamp', 'timestamp'];

/** The documented filters of `GET /audit-logs` the page offers, kept in the address. */
export interface SchoolActivityFilters {
  actions: AuditAction[];
  /** `filter[actorUserId]`: an account id. */
  actor: string | null;
  /** `YYYY-MM-DD`, inclusive calendar days in UTC (the API's rule). */
  from: string;
  to: string;
  sort: ActivitySort;
}

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const isAction = (value: string): value is AuditAction =>
  (AUDIT_ACTIONS as readonly string[]).includes(value);

export function readActivityFilters(params: URLSearchParams): SchoolActivityFilters {
  const requested = (params.get('action') ?? '').split(',').filter(isAction);
  const sort = params.get('sort');
  const from = params.get('from') ?? '';
  const to = params.get('to') ?? '';
  return {
    // In the documented order, each once.
    actions: AUDIT_ACTIONS.filter((action) => requested.includes(action)),
    actor: params.get('actor') || null,
    from: DATE.test(from) ? from : '',
    to: DATE.test(to) ? to : '',
    sort: ACTIVITY_SORTS.find((value) => value === sort) ?? '-timestamp',
  };
}

export const datesInverted = (filters: Pick<SchoolActivityFilters, 'from' | 'to'>) =>
  filters.from !== '' && filters.to !== '' && filters.from > filters.to;

/**
 * The documented query of `GET /audit-logs` for the ACTIVE school. The API
 * already limits a School Manager to the active school; naming it in
 * `filter[schoolId]` keeps the request explicit (another school would give an
 * empty page, never its records).
 */
export function toSchoolActivityQuery(
  schoolId: string,
  filters: SchoolActivityFilters,
  page: number,
): Record<string, string> {
  const query: Record<string, string> = {
    page: String(page),
    pageSize: String(SCHOOL_ACTIVITY_PAGE_SIZE),
    sort: filters.sort,
    'filter[schoolId]': schoolId,
  };
  if (filters.actions.length > 0) query['filter[action]'] = filters.actions.join(',');
  if (filters.actor) query['filter[actorUserId]'] = filters.actor;
  if (filters.from) query['filter[from]'] = filters.from;
  if (filters.to) query['filter[to]'] = filters.to;
  return query;
}
