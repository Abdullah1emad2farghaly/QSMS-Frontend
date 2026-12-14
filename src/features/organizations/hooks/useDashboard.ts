import { useIsFetching, useQuery, useQueryClient, type QueryKey } from '@tanstack/react-query';
import { useCallback } from 'react';

import { useLanguage } from '@/hooks/useLanguage';
import { STALE_TIME } from '@/lib/query';

import { dashboardApi } from '../api/dashboard.api';
import { organizationKeys } from '../constants/query-keys';
import { useActiveOrganizationId } from './useActiveOrganization';

/**
 * One dashboard query for the ACTIVE organization: the id comes from the
 * confirmed session (never the URL) and leads the query key, so each section
 * loads, fails and retries on its own and never shows another organization.
 */
function useActiveOrganizationQuery<TData>(
  key: (organizationId: string) => QueryKey,
  load: (organizationId: string) => Promise<TData>,
) {
  const organizationId = useActiveOrganizationId();
  return useQuery({
    queryKey: key(organizationId ?? 'none'),
    queryFn: () => load(organizationId ?? ''),
    enabled: organizationId !== null,
    staleTime: STALE_TIME.short,
  });
}

export const useDashboardCounts = () =>
  useActiveOrganizationQuery(organizationKeys.dashboardCounts, dashboardApi.counts);

export const useOrganizationStatistics = () =>
  useActiveOrganizationQuery(organizationKeys.statistics, dashboardApi.statistics);

export const usePendingSchoolRequests = () =>
  useActiveOrganizationQuery(organizationKeys.pendingRequests, () => dashboardApi.pendingRequests());

export function useRecentActivity() {
  const { language } = useLanguage();
  return useActiveOrganizationQuery(
    (organizationId) => organizationKeys.recentActivity(organizationId, language),
    (organizationId) => dashboardApi.recentActivity(organizationId, language),
  );
}

/** Refetches every dashboard section of the active organization at once. */
export function useRefreshDashboard() {
  const queryClient = useQueryClient();
  const organizationId = useActiveOrganizationId() ?? 'none';
  const queryKey = organizationKeys.dashboard(organizationId);
  const fetching = useIsFetching({ queryKey });

  const refresh = useCallback(
    () => queryClient.refetchQueries({ queryKey: organizationKeys.dashboard(organizationId) }),
    [queryClient, organizationId],
  );

  return { refresh, isRefreshing: fetching > 0 };
}
