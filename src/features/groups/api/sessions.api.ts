import { api } from '@/lib/api';

import type { ClassSession, SessionListParams } from '../types/group.types';

/**
 * Class sessions of a group (Swagger tag "Class Sessions"). The School Manager
 * may only READ them: the system moves a session through its states, and only
 * the Teacher may cancel one (`POST /sessions/{id}/cancel` is TEACHER only).
 */
export const sessionsApi = {
  /** `GET /sessions/groups/{id}`: newest first by default. */
  list: (groupId: string, params: SessionListParams) => {
    const query: Record<string, string> = {
      page: String(params.page),
      pageSize: String(params.pageSize),
      sort: params.sort,
    };
    if (params.statuses.length > 0) query['filter[status]'] = params.statuses.join(',');
    return api.getPage<ClassSession>(`/sessions/groups/${encodeURIComponent(groupId)}`, {
      params: query,
    });
  },

  /** `GET /sessions/{id}`: one session with its status, times and cancellation. */
  get: (sessionId: string) => api.get<ClassSession>(`/sessions/${encodeURIComponent(sessionId)}`),
};
