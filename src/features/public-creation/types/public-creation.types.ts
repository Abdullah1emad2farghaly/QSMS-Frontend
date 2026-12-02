import type { Organization } from '@/features/organizations';

/**
 * Contracts of the public creation endpoints:
 * - `POST /organizations` (registerOrganization): creates an ACTIVE organization
 *   and makes the applicant its ORGANIZATION_MANAGER.
 * - `POST /schools/submissions` (submitSchool): creates a PENDING school that
 *   grants nothing until the organization's manager approves it.
 * Both accept an optional Bearer token: without one, a new account is created
 * from `applicant.password` (required then); with one, the password is ignored.
 */

export interface ApplicantPayload {
  name: string;
  phone: string;
  /** Required for a signed-out applicant; never sent for a signed-in one. */
  password?: string;
}

export interface RegisterOrganizationRequest {
  applicant: ApplicantPayload;
  organization: {
    name: string;
    /** The LAST formal administrative unit (`nextStep = ENTER_LOCALITY`). Its country is the organization's. */
    administrativeUnitId: string;
    villageName?: string | null;
  };
}

export interface ApplicantResult {
  userId: string;
  /** `true` when a new account was created for the applicant. */
  accountCreated: boolean;
}

/** `OrganizationRegistration` */
export interface OrganizationRegistration {
  organization: Organization;
  applicant: ApplicantResult;
}

/** `Gps` */
export interface Gps {
  latitude: number;
  longitude: number;
  /** Must be 20 meters or better (`GPS_ACCURACY_EXCEEDS_LIMIT`). */
  accuracyMeters: number;
}

export interface SubmitSchoolRequest {
  applicant: ApplicantPayload;
  organizationId: string;
  school: {
    name: string;
    /** Optional; when sent it must equal the organization's country (`SCHOOL_COUNTRY_MISMATCH`). */
    countryId?: string | null;
    administrativeUnitId: string;
    villageName?: string | null;
    gps: Gps;
  };
}

export type SchoolStatus = 'PENDING' | 'ACTIVE' | 'INACTIVE' | 'REJECTED';

/** `School` (fields used by the client). */
export interface School {
  id: string;
  /** Gap-free code such as `SC-000001`. */
  code: string;
  name: string;
  status: SchoolStatus;
  organizationId: string;
  countryId: string;
  villageName: string | null;
  gps: Gps;
  administrativeUnitId: string | null;
  createdAt: string;
}

/** `SchoolSubmission` */
export interface SchoolSubmission {
  school: School;
  applicant: ApplicantResult;
}

/** The maximum GPS accuracy (meters) the backend accepts. */
export const MAX_GPS_ACCURACY_METERS = 20;
