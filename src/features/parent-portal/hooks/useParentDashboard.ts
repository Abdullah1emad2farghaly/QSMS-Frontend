import { useIsFetching, useQuery, useQueryClient } from '@tanstack/react-query';

import { STALE_TIME } from '@/lib/query';

import { parentPortalApi } from '../api/parent-portal.api';
import { parentPortalKeys } from '../constants/query-keys';
import { useParentScope } from './useParentScope';

/** `GET /parents/me`: the caller's own Parent profile. */
export function useMyParentProfile() {
  const { userId, enabled } = useParentScope();
  return useQuery({
    queryKey: parentPortalKeys.profile(userId),
    queryFn: () => parentPortalApi.me(),
    enabled,
    staleTime: STALE_TIME.default,
  });
}

/** `GET /students/mine`, every page: the caller's own children, every status. */
export function useMyChildren() {
  const { userId, enabled } = useParentScope();
  return useQuery({
    queryKey: parentPortalKeys.children(userId),
    queryFn: () => parentPortalApi.children(),
    enabled,
    staleTime: STALE_TIME.default,
  });
}

/** Refetches every query of the area that is on screen (the header's Refresh). */
export function useRefreshParentDashboard() {
  const queryClient = useQueryClient();
  const { userId } = useParentScope();
  const fetching = useIsFetching({ queryKey: parentPortalKeys.all(userId) });
  return {
    refresh: () =>
      queryClient.refetchQueries({ queryKey: parentPortalKeys.all(userId), type: 'active' }),
    isRefreshing: fetching > 0,
  };
}
