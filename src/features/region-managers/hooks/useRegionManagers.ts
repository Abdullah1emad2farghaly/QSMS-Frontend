import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { organizationKeys, useActiveOrganizationId } from '@/features/organizations';
import { hasErrorCode } from '@/lib/axios';
import { STALE_TIME } from '@/lib/query';

import { regionManagersApi } from '../api/region-managers.api';
import { regionManagerKeys } from '../constants/query-keys';
import type { AssignRegionManagerRequest } from '../types/region-manager.types';

export const REGION_MANAGERS_PAGE_SIZE = 20;

function useScope() {
  const organizationId = useActiveOrganizationId();
  return { organizationId: organizationId ?? 'none', enabled: organizationId !== null };
}

export function useRegionManagers(page: number) {
  const { organizationId, enabled } = useScope();
  return useQuery({
    queryKey: regionManagerKeys.list(organizationId, page),
    queryFn: () => regionManagersApi.list(organizationId, page, REGION_MANAGERS_PAGE_SIZE),
    enabled,
    staleTime: STALE_TIME.short,
    // Keep the previous page while the next loads, never another organization's.
    placeholderData: (previous, previousQuery) =>
      previousQuery?.queryKey[1] === organizationId ? previous : undefined,
  });
}

export function useRegionManagerHistory() {
  const { organizationId, enabled } = useScope();
  return useQuery({
    queryKey: regionManagerKeys.history(organizationId),
    queryFn: () => regionManagersApi.history(organizationId),
    enabled,
    staleTime: STALE_TIME.short,
  });
}

/** After a change: reload the assignments and the accounts (their `linkedAs` changes). */
function useAssignmentsChanged() {
  const queryClient = useQueryClient();
  const { organizationId } = useScope();
  return () => {
    void queryClient.invalidateQueries({ queryKey: regionManagerKeys.all(organizationId) });
    void queryClient.invalidateQueries({
      queryKey: [...organizationKeys.all(organizationId), 'users'],
    });
  };
}

export function useAssignRegionManager() {
  const { organizationId } = useScope();
  const onChanged = useAssignmentsChanged();
  return useMutation({
    mutationFn: (body: AssignRegionManagerRequest) =>
      regionManagersApi.assign(organizationId, body),
    onSuccess: onChanged,
  });
}

export function useRevokeRegionManager() {
  const { organizationId } = useScope();
  const onChanged = useAssignmentsChanged();
  return useMutation({
    mutationFn: (assignmentId: string) => regionManagersApi.revoke(organizationId, assignmentId),
    onSuccess: onChanged,
    // Already ended (or never of this organization): show the real list.
    onError: (error) => {
      if (hasErrorCode(error, 'REGION_ASSIGNMENT_NOT_FOUND')) onChanged();
    },
  });
}
