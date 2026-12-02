/**
 * `RegionManagerAssignment` (Swagger): a user managing one administrative unit
 * (and everything below it) of the organization. The API returns ids only;
 * names come from `GET /organizations/{id}/users` and the geography endpoints.
 */
export interface RegionManagerAssignment {
  id: string;
  userId: string;
  organizationId: string;
  /** The managed unit; its descendants are inside the scope. */
  administrativeUnitId: string;
  assignedAt: string;
  assignedBy: string;
  revokedAt: string | null;
  revokedBy: string | null;
  active: boolean;
}

/** `POST /organizations/{id}/region-managers` body. */
export interface AssignRegionManagerRequest {
  userId: string;
  /** A usable, NON-terminal unit of the organization's country. */
  administrativeUnitId: string;
}
