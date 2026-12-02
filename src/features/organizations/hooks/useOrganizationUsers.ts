import { useQuery } from '@tanstack/react-query';

import { STALE_TIME } from '@/lib/query';

import { organizationsApi } from '../api/organizations.api';
import { organizationKeys } from '../constants/query-keys';
import { useActiveOrganizationId } from './useActiveOrganization';

/** Accounts linked to the ACTIVE organization (`GET /organizations/{id}/users`). */
export function useOrganizationUsers(
  search: string,
  { enabled = true }: { enabled?: boolean } = {},
) {
  const organizationId = useActiveOrganizationId();
  const term = search.trim();
  return useQuery({
    queryKey: organizationKeys.users(organizationId ?? 'none', term),
    queryFn: () => organizationsApi.users(organizationId ?? '', term),
    enabled: enabled && organizationId !== null,
    staleTime: STALE_TIME.short,
  });
}
