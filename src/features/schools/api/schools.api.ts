import { api } from '@/lib/api';

import type { Gps } from '@/features/public-creation';

import type {
  CreateSchoolRequest,
  RejectSchoolRequest,
  SchoolApproval,
  CurrentSchoolManager,
  School,
  SchoolDashboard,
  SchoolListParams,
  SchoolManagerAssignment,
  SchoolManagerLink,
} from '../types/school.types';

const schoolPath = (schoolId: string) => `/schools/${encodeURIComponent(schoolId)}`;

/** Query string of `GET /schools`: only documented parameters, and only when set. */
export function toListQuery(params: SchoolListParams): Record<string, string> {
  const query: Record<string, string> = {
    page: String(params.page),
    pageSize: String(params.pageSize),
    sort: params.sort,
  };
  const search = params.search.trim();
  if (search) query.search = search.slice(0, 100);
  if (params.statuses.length > 0) query['filter[status]'] = params.statuses.join(',');
  if (params.areaId) {
    query['filter[administrativeUnitId]'] = params.areaId;
    query['filter[includeDescendants]'] = 'true';
  }
  return query;
}

/**
 * Schools of the Organization Manager (Swagger tag "Schools"). The API scopes
 * every call to the session's ACTIVE organization: the list never contains
 * another organization's school, and a school of another organization is 403.
 */
export const schoolsApi = {
  /** `GET /schools` */
  list: (params: SchoolListParams) =>
    api.getPage<School>('/schools', { params: toListQuery(params) }),

  /** `GET /schools/{id}` */
  get: (schoolId: string) => api.get<School>(schoolPath(schoolId)),

  /** `POST /schools`: creates a PENDING school in the active organization. */
  create: (body: CreateSchoolRequest) => api.post<School, CreateSchoolRequest>('/schools', body),

  /** `POST /schools/{id}/deactivate`: ACTIVE → INACTIVE. */
  deactivate: (schoolId: string) => api.post<School>(`${schoolPath(schoolId)}/deactivate`),

  /** `POST /schools/{id}/reactivate`: INACTIVE → ACTIVE. */
  reactivate: (schoolId: string) => api.post<School>(`${schoolPath(schoolId)}/reactivate`),

  /** `PUT /schools/{id}/administrative-unit` (not for REJECTED schools). */
  setAdministrativeUnit: (schoolId: string, administrativeUnitId: string) =>
    api.put<School, { administrativeUnitId: string }>(
      `${schoolPath(schoolId)}/administrative-unit`,
      {
        administrativeUnitId,
      },
    ),

  /** `POST /schools/{id}/approve`: PENDING → ACTIVE; the requester (if any) becomes its manager. */
  approve: (schoolId: string) => api.post<SchoolApproval>(`${schoolPath(schoolId)}/approve`),

  /** `POST /schools/{id}/reject`: PENDING → REJECTED (final), with a mandatory reason. */
  reject: (schoolId: string, body: RejectSchoolRequest) =>
    api.post<School, RejectSchoolRequest>(`${schoolPath(schoolId)}/reject`, body),

  /** `PATCH /schools/{id}/gps`: only while PENDING; accuracy must be 20 m or better. */
  correctGps: (schoolId: string, gps: Gps) =>
    api.patch<School, { gps: Gps }>(`${schoolPath(schoolId)}/gps`, { gps }),

  /** `GET /schools/{id}/manager` */
  manager: (schoolId: string) => api.get<CurrentSchoolManager>(`${schoolPath(schoolId)}/manager`),

  /**
   * `PUT /schools/{id}/manager`: links an eligible user as the manager of an
   * ACTIVE school that has none (409 `SCHOOL_ALREADY_HAS_MANAGER` otherwise).
   */
  assignManager: (schoolId: string, userId: string) =>
    api.put<SchoolManagerLink, { userId: string }>(`${schoolPath(schoolId)}/manager`, { userId }),

  /** `DELETE /schools/{id}/manager`: ends the active manager link (history is kept). */
  endManager: (schoolId: string) =>
    api.delete<SchoolManagerLink>(`${schoolPath(schoolId)}/manager`),

  /** `GET /schools/{id}/manager/history`: oldest first, not paginated. */
  managerHistory: (schoolId: string) =>
    api.get<SchoolManagerAssignment[]>(`${schoolPath(schoolId)}/manager/history`),

  /**
   * `GET /schools/{id}/dashboard` (`getSchoolDashboard`): general counts and
   * TODAY's attendance progress. The API serves a School Manager only for the
   * session's ACTIVE school (403 `ACCESS_DENIED` otherwise).
   */
  dashboard: (schoolId: string) => api.get<SchoolDashboard>(`${schoolPath(schoolId)}/dashboard`),
};
