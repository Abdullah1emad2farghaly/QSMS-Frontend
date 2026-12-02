import { useQuery } from '@tanstack/react-query';

import { useAuth } from '@/features/auth';

import { organizationsApi } from '../api/organizations.api';
import { organizationKeys } from '../constants/query-keys';

/**
 * The session's active organization id: the ONLY organization id the
 * Organization Manager area may send. Read from the backend-confirmed session
 * (never from the URL), so it changes exactly when `switch-entity` succeeds.
 */
export function useActiveOrganizationId(): string | null {
  const { session } = useAuth();
  if (session?.entityKind !== 'ORGANIZATION' || session.activeEntity?.kind !== 'ORGANIZATION') {
    return null;
  }
  return session.activeEntity.id;
}

/** `GET /organizations/{id}` for the active organization. */
export function useActiveOrganization() {
  const organizationId = useActiveOrganizationId();
  return useQuery({
    queryKey: organizationKeys.detail(organizationId ?? 'none'),
    queryFn: () => organizationsApi.get(organizationId ?? ''),
    enabled: organizationId !== null,
  });
}
