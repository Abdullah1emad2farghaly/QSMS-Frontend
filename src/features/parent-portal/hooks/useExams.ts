import { useQuery } from '@tanstack/react-query';

import type { ExamSort } from '@/features/exams';
import { STALE_TIME } from '@/lib/query';

import { parentPortalApi } from '../api/parent-portal.api';
import { HISTORY_PAGE_SIZE, parentPortalKeys } from '../constants/query-keys';
import { useParentScope } from './useParentScope';

/** One page of a child's exam results and absences (`GET /exams/students/{id}`). */
export function useChildExams(studentId: string, page: number, sort: ExamSort) {
  const { userId, enabled } = useParentScope();
  return useQuery({
    queryKey: parentPortalKeys.childExams(userId, studentId, page, sort),
    queryFn: () => parentPortalApi.childExams(studentId, page, HISTORY_PAGE_SIZE, sort),
    enabled: enabled && studentId !== '',
    staleTime: STALE_TIME.short,
    placeholderData: (previous, previousQuery) =>
      previousQuery?.queryKey[3] === studentId && previousQuery.queryKey[4] === 'exams'
        ? previous
        : undefined,
  });
}

/**
 * One page of the exam schedule of the schools where the caller has children
 * (`GET /exams/schedule`). Statuses move with time (an exam starts, ends), so
 * the page refreshes every minute while open.
 */
export function useExamSchedule(page: number, sort: ExamSort) {
  const { userId, enabled } = useParentScope();
  return useQuery({
    queryKey: parentPortalKeys.examSchedule(userId, page, sort),
    queryFn: () => parentPortalApi.examSchedule(page, HISTORY_PAGE_SIZE, sort),
    enabled,
    staleTime: STALE_TIME.short,
    refetchInterval: 60_000,
    placeholderData: (previous) => previous,
  });
}
