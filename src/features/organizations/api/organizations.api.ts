import { api } from '@/lib/api';

import type { OrganizationUser } from '../types/organization-user.types';
import type { Organization } from '../types/organization.types';

/** Organization Manager endpoints (Swagger tag "Organizations"). */
export const organizationsApi = {
  /**
   * `GET /organizations/{id}`: the organization, only to its own manager.
   * Always called with the session's active organization id.
   */
  get: (organizationId: string) =>
    api.get<Organization>(`/organizations/${encodeURIComponent(organizationId)}`),

  /**
   * `GET /organizations/{id}/users`: every ACTIVE account linked to the
   * organization, sorted by name. Not paginated; `search` matches the name
   * (Arabic spelling variants ignored) or the phone number.
   */
  users: (organizationId: string, search: string) =>
    api.get<OrganizationUser[]>(`/organizations/${encodeURIComponent(organizationId)}/users`, {
      params: search ? { search: search.slice(0, 100) } : undefined,
    }),
};
