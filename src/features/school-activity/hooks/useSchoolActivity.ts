import { useQuery } from '@tanstack/react-query';

import { activityApi } from '@/features/activity-log';
import { useActiveSchoolId } from '@/features/schools';
import { hasErrorCode } from '@/lib/axios';
import { STALE_TIME } from '@/lib/query';

import { schoolActivityKeys } from '../constants/query-keys';

function useScope() {
  const schoolId = useActiveSchoolId();
  return { schoolId: schoolId ?? 'none', enabled: schoolId !== null };
}

/** One page of the active school's audit trail; the previous page stays while the next loads. */
export function useSchoolActivity(
  query: Record<string, string>,
  { enabled }: { enabled: boolean },
) {
  const scope = useScope();
  return useQuery({
    queryKey: schoolActivityKeys.list(scope.schoolId, query),
    queryFn: () => activityApi.list(query),
    enabled: enabled && scope.enabled,
    staleTime: STALE_TIME.short,
    placeholderData: (previous, previousQuery) =>
      previousQuery?.queryKey[1] === scope.schoolId ? previous : undefined,
  });
}

/** `GET /audit-logs/{id}`; outside the scope it is the same 404 as an unknown id. */
export function useSchoolActivityRecord(id: string | null) {
  const scope = useScope();
  return useQuery({
    queryKey: schoolActivityKeys.record(scope.schoolId, id ?? 'none'),
    queryFn: () => activityApi.get(id ?? ''),
    enabled: id !== null && scope.enabled,
    staleTime: STALE_TIME.short,
    retry: (count, error) => !hasErrorCode(error, 'AUDIT_RECORD_NOT_FOUND') && count < 2,
  });
}
