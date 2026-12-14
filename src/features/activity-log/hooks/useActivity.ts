import { useQuery } from '@tanstack/react-query';

import { useActiveOrganizationId } from '@/features/organizations';
import { useLanguage } from '@/hooks/useLanguage';
import { STALE_TIME } from '@/lib/query';

import { activityApi } from '../api/activity.api';
import { activityKeys } from '../constants/query-keys';

/**
 * One page of the active organization's audit trail, in the interface
 * language. The previous page stays while the next loads, but never another
 * organization's, nor one written in the other language.
 */
export function useActivityLog(query: Record<string, string>, { enabled }: { enabled: boolean }) {
  const organizationId = useActiveOrganizationId() ?? 'none';
  const { language } = useLanguage();
  return useQuery({
    queryKey: activityKeys.list(organizationId, language, query),
    queryFn: () => activityApi.list(query, language),
    enabled: enabled && organizationId !== 'none',
    staleTime: STALE_TIME.short,
    placeholderData: (previous, previousQuery) =>
      previousQuery?.queryKey[1] === organizationId && previousQuery.queryKey[3] === language
        ? previous
        : undefined,
  });
}

export function useActivityRecord(id: string | null) {
  const organizationId = useActiveOrganizationId() ?? 'none';
  const { language } = useLanguage();
  return useQuery({
    queryKey: activityKeys.record(organizationId, language, id ?? 'none'),
    queryFn: () => activityApi.get(id ?? '', language),
    enabled: id !== null && organizationId !== 'none',
    staleTime: STALE_TIME.short,
  });
}
