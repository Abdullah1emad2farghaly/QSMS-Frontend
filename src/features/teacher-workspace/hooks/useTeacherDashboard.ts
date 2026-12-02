import { useIsFetching, useQuery, useQueryClient } from '@tanstack/react-query';

import { useActiveSchoolId } from '@/features/schools';
import { STALE_TIME } from '@/lib/query';

import { teacherWorkspaceApi } from '../api/teacher-workspace.api';
import { LIVE_REFRESH_MS, teacherWorkspaceKeys } from '../constants/query-keys';

/**
 * The active school id (the session's ACTIVE entity, never the URL), or a
 * placeholder that keeps every query disabled.
 */
function useScope() {
  const schoolId = useActiveSchoolId();
  return { schoolId: schoolId ?? 'none', enabled: schoolId !== null };
}

/** `GET /teachers/me`: the caller's own profile, including the schools they are linked to. */
export function useMyTeacherProfile() {
  const { schoolId, enabled } = useScope();
  return useQuery({
    queryKey: teacherWorkspaceKeys.profile(schoolId),
    queryFn: () => teacherWorkspaceApi.me(),
    enabled,
    staleTime: STALE_TIME.default,
  });
}

/**
 * The caller's ACTIVE groups IN THE ACTIVE SCHOOL (`GET /groups/mine`, every
 * page; the API also returns the groups of their other schools, which are left
 * out). `sessionState` is read at request time, so the list refreshes every minute.
 */
export function useMyGroups() {
  const { schoolId, enabled } = useScope();
  return useQuery({
    queryKey: teacherWorkspaceKeys.groups(schoolId),
    queryFn: async () =>
      (await teacherWorkspaceApi.groups()).filter((group) => group.schoolId === schoolId),
    enabled,
    staleTime: STALE_TIME.short,
    refetchInterval: LIVE_REFRESH_MS,
  });
}

/** The caller's weekly slots IN THE ACTIVE SCHOOL (`GET /group-schedules/mine`). */
export function useMySchedule() {
  const { schoolId, enabled } = useScope();
  return useQuery({
    queryKey: teacherWorkspaceKeys.schedule(schoolId),
    queryFn: async () =>
      (await teacherWorkspaceApi.schedule()).filter((slot) => slot.schoolId === schoolId),
    enabled,
    staleTime: STALE_TIME.short,
  });
}

/**
 * Every session of the caller on one business day (`YYYY-MM-DD`) IN THE ACTIVE
 * SCHOOL (`GET /sessions/mine`). Statuses are moved by the system, so the day
 * refreshes every minute; a new day is a new key.
 */
export function useMySessionsOn(date: string) {
  const { schoolId, enabled } = useScope();
  return useQuery({
    queryKey: teacherWorkspaceKeys.sessionsOn(schoolId, date),
    queryFn: async () =>
      (await teacherWorkspaceApi.sessionsOn(date)).filter(
        (session) => session.schoolId === schoolId,
      ),
    enabled,
    staleTime: STALE_TIME.short,
    refetchInterval: LIVE_REFRESH_MS,
  });
}

/** Refetches every dashboard query of the active school at once (the header's Refresh). */
export function useRefreshTeacherDashboard() {
  const queryClient = useQueryClient();
  const { schoolId } = useScope();
  const fetching = useIsFetching({ queryKey: teacherWorkspaceKeys.all(schoolId) });
  return {
    refresh: () => queryClient.refetchQueries({ queryKey: teacherWorkspaceKeys.all(schoolId) }),
    isRefreshing: fetching > 0,
  };
}
