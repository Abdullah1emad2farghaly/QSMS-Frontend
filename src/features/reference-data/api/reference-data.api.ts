import { api, fetchAllPages, MAX_PAGE_SIZE } from '@/lib/api';

import type {
  AdminCountry,
  AdministrativeUnitDetails,
  AdministrativeUnitList,
  OrganizationLookupItem,
} from '../types/reference-data.types';

/** All endpoints here are public; a token is sent when present but never required. */
export const referenceDataApi = {
  /** `GET /countries`: every active country, names localized by `Accept-Language`. */
  listCountries: () => api.get<{ items: AdminCountry[] }>('/countries').then((data) => data.items),

  /** `GET /countries/{countryId}/administrative-units`: root units (not paginated). */
  listRootUnits: (countryId: string) =>
    api.get<AdministrativeUnitList>(
      `/countries/${encodeURIComponent(countryId)}/administrative-units`,
    ),

  /** `GET /administrative-units/{unitId}/children`: direct children only (not paginated). */
  listChildUnits: (unitId: string) =>
    api.get<AdministrativeUnitList>(`/administrative-units/${encodeURIComponent(unitId)}/children`),

  /** `GET /administrative-units/{unitId}` */
  getUnit: (unitId: string) =>
    api.get<AdministrativeUnitDetails>(`/administrative-units/${encodeURIComponent(unitId)}`),

  /**
   * `GET /organizations/lookup`, every page. The endpoint has no search
   * parameter, so the selector searches the full (short) list locally.
   */
  listOrganizations: () =>
    fetchAllPages((page) =>
      api.getPage<OrganizationLookupItem>('/organizations/lookup', {
        params: { page, pageSize: MAX_PAGE_SIZE },
      }),
    ),
};
