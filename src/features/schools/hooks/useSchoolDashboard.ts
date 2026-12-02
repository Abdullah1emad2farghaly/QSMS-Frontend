import { useQuery } from '@tanstack/react-query';

import { STALE_TIME } from '@/lib/query';

import { schoolsApi } from '../api/schools.api';
import { activeSchoolKeys } from '../constants/query-keys';
import { useActiveSchoolId } from './useActiveSchool';

/**
 * The dashboard of the session's ACTIVE school. The id comes from the confirmed
 * session (never the URL) and leads the query key; without an active school the
 * query stays disabled. Figures are "as of `generatedAt`", so they go stale
 * quickly; the page shows when they were computed and offers a refresh.
 */
export function useSchoolDashboard() {
  const schoolId = useActiveSchoolId();
  return useQuery({
    queryKey: activeSchoolKeys.dashboard(schoolId ?? 'none'),
    queryFn: () => schoolsApi.dashboard(schoolId ?? ''),
    enabled: schoolId !== null,
    staleTime: STALE_TIME.short,
  });
}
