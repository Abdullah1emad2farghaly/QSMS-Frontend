import { useQuery } from '@tanstack/react-query';

import { reportsApi } from '@/features/reports';
import { STALE_TIME } from '@/lib/query';

import { parentPortalKeys } from '../constants/query-keys';
import { useParentScope } from './useParentScope';

/**
 * `GET /reports/parent` without `parentId`: the caller's own report, one page
 * of children (each child's sections whole). While another period or page
 * loads, the previous answer stays (dimmed).
 */
export function useParentReport(query: Record<string, string>, enabled: boolean) {
  const { userId, enabled: signedIn } = useParentScope();
  return useQuery({
    queryKey: parentPortalKeys.report(userId, 'parent', query),
    queryFn: () => reportsApi.parent(query),
    enabled: signedIn && enabled,
    staleTime: STALE_TIME.short,
    placeholderData: (previous, previousQuery) =>
      previousQuery?.queryKey[3] === 'parent' ? previous : undefined,
  });
}

/**
 * `GET /reports/student` of one of the caller's children (`studentId`; any
 * other student is `403 REPORT_SCOPE_FORBIDDEN`), one page of its exams. The
 * previous answer stays while another period or page of the SAME child loads.
 */
export function useChildReport(query: Record<string, string>, enabled: boolean) {
  const { userId, enabled: signedIn } = useParentScope();
  return useQuery({
    queryKey: parentPortalKeys.report(userId, 'student', query),
    queryFn: () => reportsApi.student(query),
    enabled: signedIn && enabled,
    staleTime: STALE_TIME.short,
    placeholderData: (previous, previousQuery) =>
      previousQuery?.queryKey[3] === 'student' &&
      previousQuery.queryKey[4].studentId === query.studentId
        ? previous
        : undefined,
  });
}

/**
 * `GET /reports/student/sessions` (0.91.0) of one of the caller's children:
 * one page of sessions. The previous answer stays while another period or page
 * of the SAME child loads.
 */
export function useChildSessionsReport(query: Record<string, string>, enabled: boolean) {
  const { userId, enabled: signedIn } = useParentScope();
  return useQuery({
    queryKey: parentPortalKeys.report(userId, 'studentSessions', query),
    queryFn: () => reportsApi.studentSessions(query),
    enabled: signedIn && enabled,
    staleTime: STALE_TIME.short,
    placeholderData: (previous, previousQuery) =>
      previousQuery?.queryKey[3] === 'studentSessions' &&
      previousQuery.queryKey[4].studentId === query.studentId
        ? previous
        : undefined,
  });
}
