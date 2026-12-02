import { useQuery } from '@tanstack/react-query';

import { useActiveOrganizationId } from '@/features/organizations';
import { STALE_TIME } from '@/lib/query';

import { activityApi } from '../api/activity.api';
import { activityKeys } from '../constants/query-keys';

export function useActivityLog(query: Record<string, string>, { enabled }: { enabled: boolean }) {
  const organizationId = useActiveOrganizationId() ?? 'none';
  return useQuery({
    queryKey: activityKeys.list(organizationId, query),
    queryFn: () => activityApi.list(query),
    enabled: enabled && organizationId !== 'none',
    staleTime: STALE_TIME.short,
    // The previous page stays while the next loads, never another organization's.
    placeholderData: (previous, previousQuery) =>
      previousQuery?.queryKey[1] === organizationId ? previous : undefined,
  });
}

export function useActivityRecord(id: string | null) {
  const organizationId = useActiveOrganizationId() ?? 'none';
  return useQuery({
    queryKey: activityKeys.record(organizationId, id ?? 'none'),
    queryFn: () => activityApi.get(id ?? ''),
    enabled: id !== null && organizationId !== 'none',
    staleTime: STALE_TIME.short,
  });
}
