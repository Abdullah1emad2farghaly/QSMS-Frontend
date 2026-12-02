import type { ClassSession, GroupWithSessionState } from '@/features/groups';
import type { Teacher } from '@/features/teachers';
import { api, fetchAllPages, MAX_PAGE_SIZE } from '@/lib/api';

import type { OwnScheduleItem } from '../types/teacher-workspace.types';

/** Sessions are read newest first; one page usually covers a whole day. */
const SESSION_PAGE_SIZE = 20;
/** Guard against a runaway loop: far more sessions than one day can hold. */
const MAX_SESSION_PAGES = 10;

/**
 * The Teacher's own endpoints (TEACHER only per `x-authorization`). None takes
 * an id: the API derives the Teacher from the access token. The list endpoints
 * answer for EVERY school the Teacher is linked to; the hooks keep the active one.
 */
export const teacherWorkspaceApi = {
  /** `GET /teachers/me` (`teachers.teacher.read-own`): name, phone and linked schools. */
  me: () => api.get<Teacher>('/teachers/me'),

  /**
   * `GET /groups/mine` (`groups.group.list-own`): the ACTIVE groups the caller
   * teaches, each with `sessionState`. Every page is read (a Teacher has few).
   */
  groups: () =>
    fetchAllPages((page) =>
      api.getPage<GroupWithSessionState>('/groups/mine', {
        params: { page: String(page), pageSize: String(MAX_PAGE_SIZE), sort: 'name' },
      }),
    ),

  /**
   * `GET /group-schedules/mine` (`groups.schedule.list-own`): the ACTIVE slots of
   * every ACTIVE group the caller teaches, in week order (Saturday first). Not paginated.
   */
  schedule: () => api.get<OwnScheduleItem[]>('/group-schedules/mine'),

  /**
   * `GET /sessions/mine` (`sessions.session.list-own`) for ONE business day:
   * the API has no date filter, so pages are read newest first
   * (`sort=-scheduledStart`) until a session of an earlier day appears. The
   * result is every session of that day (`occurrenceDate`, Africa/Cairo).
   */
  sessionsOn: async (date: string): Promise<ClassSession[]> => {
    const found: ClassSession[] = [];
    for (let page = 1; page <= MAX_SESSION_PAGES; page += 1) {
      const { items, meta } = await api.getPage<ClassSession>('/sessions/mine', {
        params: {
          page: String(page),
          pageSize: String(SESSION_PAGE_SIZE),
          sort: '-scheduledStart',
        },
      });
      found.push(...items.filter((session) => session.occurrenceDate === date));
      const reachedEarlierDay = items.some((session) => session.occurrenceDate < date);
      if (reachedEarlierDay || items.length === 0 || page >= meta.totalPages) break;
    }
    return found;
  },
};
