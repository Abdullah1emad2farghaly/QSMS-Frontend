import { useQuery } from '@tanstack/react-query';

import type { HistoryParams } from '@/features/academics';
import { STALE_TIME } from '@/lib/query';

import { parentPortalApi } from '../api/parent-portal.api';
import { parentPortalKeys } from '../constants/query-keys';
import { useParentScope } from './useParentScope';

/**
 * One page of a child's evaluations (`GET /evaluations/students/{id}`). The
 * page shown stays while the next one loads, for the same child only.
 */
export function useChildEvaluations(studentId: string, params: HistoryParams) {
  const { userId, enabled } = useParentScope();
  return useQuery({
    queryKey: parentPortalKeys.childEvaluations(userId, studentId, params),
    queryFn: () => parentPortalApi.childEvaluations(studentId, params),
    enabled: enabled && studentId !== '',
    staleTime: STALE_TIME.short,
    placeholderData: (previous, previousQuery) =>
      previousQuery?.queryKey[3] === studentId && previousQuery.queryKey[4] === 'evaluations'
        ? previous
        : undefined,
  });
}
