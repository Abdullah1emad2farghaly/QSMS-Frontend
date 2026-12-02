/** `Organization` (Swagger schema), returned by `GET /organizations/{id}` and `POST /organizations`. */
export interface Organization {
  id: string;
  /** Gap-free code such as `ORG-000002`. */
  code: string;
  name: string;
  status: OrganizationStatus;
  countryId: string;
  address: { administrativeUnitId: string | null; villageName: string | null };
  createdAt: string;
  updatedAt: string;
}

export type OrganizationStatus = 'ACTIVE' | 'INACTIVE';
