import type { Gps } from '@/features/public-creation';

/** `School.status`: the four statuses of the school lifecycle. */
export type SchoolStatus = 'PENDING' | 'ACTIVE' | 'INACTIVE' | 'REJECTED';

export const SCHOOL_STATUSES: readonly SchoolStatus[] = [
  'ACTIVE',
  'PENDING',
  'INACTIVE',
  'REJECTED',
];

/** `SchoolDivisionTypeRef` */
export interface SchoolDivisionType {
  id: string;
  code: string;
  /** Localized real name (never a "Level N" label). */
  name: string;
  pluralName: string | null;
}

/** `SchoolAdministrativeUnit`: the address unit with its localized ancestors. */
export interface SchoolAdministrativeUnit {
  id: string;
  name: string;
  divisionType: SchoolDivisionType;
  country: { id: string; iso2: string; name: string };
  /** Ancestors from the root down to the unit. */
  path: { id: string; name: string; divisionType: SchoolDivisionType }[];
}

/** `School` (Swagger), from `GET /schools`, `GET /schools/{id}` and every school operation. */
export interface School {
  id: string;
  /** Gap-free code such as `SC-000001`. */
  code: string;
  name: string;
  status: SchoolStatus;
  organizationId: string;
  /** Always the organization's country. */
  countryId: string;
  /** Free text: the locality typed after the last formal level. */
  villageName: string | null;
  gps: Gps;
  /** null only for a row stored before the unit became required. */
  administrativeUnitId: string | null;
  administrativeUnit?: SchoolAdministrativeUnit | null;
  /** The user who created the school or submitted the request. */
  createdBy: string;
  /** The applicant of a public submission; null when an organization manager created the school. */
  applicantUserId: string | null;
  applicantName: string | null;
  decidedBy: string | null;
  decidedAt: string | null;
  rejectionReason: string | null;
  createdAt: string;
  updatedAt: string;
}

/** `GET /schools` sort fields (only the first one is applied by the API). */
export type SchoolSort = 'createdAt' | '-createdAt' | 'name' | '-name' | 'code' | '-code';

export interface SchoolListParams {
  page: number;
  pageSize: number;
  sort: SchoolSort;
  /** Substring of the name or code; at most 100 characters. */
  search: string;
  statuses: readonly SchoolStatus[];
  /** Area filter: the unit and every unit below it (`includeDescendants=true`). */
  areaId: string | null;
}

/** The manager's account in a manager assignment; null when it no longer exists. */
export interface SchoolManagerUser {
  id: string;
  /** The account's current three-part name, or null when it has none. */
  fullName: string | null;
  /** E.164. */
  phone: string;
  /** The account's own state. */
  isActive: boolean;
}

/** `SchoolManagerView`: one manager assignment of a school, current or ended. */
export interface SchoolManagerAssignment {
  id: string;
  schoolId: string;
  userId: string;
  /** APPROVAL: became manager when the request was approved; ASSIGNMENT: appointed later. */
  source: 'APPROVAL' | 'ASSIGNMENT';
  assignedAt: string;
  assignedBy: string;
  revokedAt: string | null;
  revokedBy: string | null;
  isActive: boolean;
  user: SchoolManagerUser | null;
}

/** `CurrentSchoolManager`, from `GET /schools/{id}/manager`. */
export interface CurrentSchoolManager {
  schoolId: string;
  /** null when the school has no active manager. */
  manager: SchoolManagerAssignment | null;
}

/** `POST /schools` body. */
export interface CreateSchoolRequest {
  organizationId: string;
  school: {
    name: string;
    administrativeUnitId: string;
    villageName: string | null;
    gps: Gps;
  };
}

/** `SchoolManagerAssignment`: a manager link without the account (answer of assign / end / approve). */
export type SchoolManagerLink = Omit<SchoolManagerAssignment, 'user'>;

/** `SchoolApproval`, from `POST /schools/{id}/approve`. */
export interface SchoolApproval {
  /** The school, now ACTIVE. */
  school: School;
  /** The requester's new manager link; null when an organization manager created the school. */
  manager: SchoolManagerLink | null;
}

/** `POST /schools/{id}/reject` body: the reason is mandatory (1–500 characters after trimming). */
export interface RejectSchoolRequest {
  reason: string;
}

export const MAX_REJECTION_REASON_LENGTH = 500;

/**
 * `DashboardAttendance`: today's attendance progress up to `generatedAt`, from
 * persisted records only (a missing record is pending, never absent). Every
 * number is shown as returned; the client computes none of them.
 */
export interface DashboardAttendance {
  /** Persisted PRESENT records. */
  present: number;
  /** Persisted ABSENT records (never inferred from a missing record). */
  absent: number;
  /** Eligible occurrences without a record yet. */
  pending: number;
  /** present + absent + pending. */
  total: number;
  /** present / total * 100, rounded half-up to 2 decimals; 0 when `total` is 0. */
  presentPercentage: number;
  /** absent / total * 100, rounded half-up to 2 decimals; 0 when `total` is 0. */
  absentPercentage: number;
}

/** `SchoolDashboard`, from `GET /schools/{id}/dashboard` (API 0.76.0, `groupsWithOpenSession` 0.77.2). */
export interface SchoolDashboard {
  /** The school in the path. */
  schoolId: string;
  school: { id: string; code: string; name: string; status: SchoolStatus };
  /** Business date (`YYYY-MM-DD`) in `timeZone` the attendance figures are for: the server's, never the browser's. */
  date: string;
  /** System-wide business timezone (schools have none of their own), e.g. `Africa/Cairo`. */
  timeZone: string;
  /** When the figures were computed (UTC). Sessions starting later are not counted. */
  generatedAt: string;
  statistics: {
    /** Students whose status is ACTIVE (INACTIVE and ARCHIVED are not counted). */
    activeStudents: number;
    /** Teachers with an ACTIVE link to the school. */
    activeTeachers: number;
    /** Groups whose status is ACTIVE (ARCHIVED groups are not counted). */
    activeGroups: number;
    /** Groups with a class session IN_PROGRESS right now, each once (OPEN, COMPLETED, CANCELLED not counted). */
    groupsWithOpenSession: number;
  };
  /** Teacher-SESSION occurrences: one per started session, not per registered teacher. */
  teacherAttendance: DashboardAttendance;
  /** Each expected student once per day. */
  studentAttendance: DashboardAttendance;
}
