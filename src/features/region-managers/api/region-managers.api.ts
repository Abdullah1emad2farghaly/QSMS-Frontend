import { api } from '@/lib/api';

import type {
  AssignRegionManagerRequest,
  RegionManagerAssignment,
} from '../types/region-manager.types';

const base = (organizationId: string) =>
  `/organizations/${encodeURIComponent(organizationId)}/region-managers`;

/**
 * Region Manager assignments (Swagger tag "Organizations"). Every call names
 * the session's ACTIVE organization; the API refuses any other (403), and an
 * assignment id of another organization answers 404.
 */
export const regionManagersApi = {
  /** `GET /organizations/{id}/region-managers`: ACTIVE assignments, by name. */
  list: (organizationId: string, page: number, pageSize: number) =>
    api.getPage<RegionManagerAssignment>(base(organizationId), {
      params: { page: String(page), pageSize: String(pageSize), sort: 'name' },
    }),

  /** `GET /organizations/{id}/region-managers/history`: every assignment, oldest first. */
  history: (organizationId: string) =>
    api.get<RegionManagerAssignment[]>(`${base(organizationId)}/history`),

  /** `POST /organizations/{id}/region-managers` */
  assign: (organizationId: string, body: AssignRegionManagerRequest) =>
    api.post<RegionManagerAssignment, AssignRegionManagerRequest>(base(organizationId), body),

  /** `DELETE /organizations/{id}/region-managers/{assignmentId}`: ends it; the row stays as history. */
  revoke: (organizationId: string, assignmentId: string) =>
    api.delete<RegionManagerAssignment>(
      `${base(organizationId)}/${encodeURIComponent(assignmentId)}`,
    ),
};
