import { useQuery } from '@tanstack/react-query';

import type { HistoryParams, StudyKind } from '@/features/academics';
import { STALE_TIME } from '@/lib/query';

import { parentPortalApi } from '../api/parent-portal.api';
import { parentPortalKeys } from '../constants/query-keys';
import { useParentScope } from './useParentScope';

/**
 * One page of a child's memorization or revision records. The page shown
 * stays while the next one loads, for the same child only.
 */
export function useChildStudy(kind: StudyKind, studentId: string, params: HistoryParams) {
  const { userId, enabled } = useParentScope();
  return useQuery({
    queryKey: parentPortalKeys.childStudy(userId, studentId, kind, params),
    queryFn: () => parentPortalApi.childStudy(kind, studentId, params),
    enabled: enabled && studentId !== '',
    staleTime: STALE_TIME.short,
    placeholderData: (previous, previousQuery) =>
      previousQuery?.queryKey[3] === studentId && previousQuery.queryKey[4] === kind
        ? previous
        : undefined,
  });
}
