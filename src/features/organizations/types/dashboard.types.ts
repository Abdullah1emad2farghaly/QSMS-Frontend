/** Lifecycle of a school (Swagger `School.status`). A PENDING school IS a school request. */
export type SchoolStatus = 'ACTIVE' | 'PENDING' | 'INACTIVE' | 'REJECTED';

/**
 * `OrganizationDashboard` (Swagger), from `GET /organizations/{id}/dashboard`:
 * database counts over EVERY school of the active organization.
 */
export interface OrganizationDashboard {
  organizationId: string;
  schools: {
    /** = active + pending + inactive + rejected. */
    total: number;
    active: number;
    pending: number;
    inactive: number;
    rejected: number;
  };
  /** `pending` equals `schools.pending` (a request is a PENDING school). */
  schoolRequests: { pending: number };
}

/**
 * `OrganizationStatistics` (Swagger), from `GET /organizations/{id}/statistics`.
 * Every count covers ACTIVE records of ACTIVE schools only.
 */
export interface OrganizationStatistics {
  organizationId: string;
  /** ACTIVE schools. */
  schoolsCount: number;
  /** ACTIVE groups of the ACTIVE schools. */
  groupsCount: number;
  /** ACTIVE students of the ACTIVE schools. */
  studentsCount: number;
}

/**
 * The fields of the Swagger `School` that the dashboard reads (`GET /schools`).
 * The full schema belongs to the Schools module (a later phase).
 */
export interface SchoolRequestSummary {
  id: string;
  /** Gap-free code such as `SC-000001`. */
  code: string;
  name: string;
  status: SchoolStatus;
  villageName: string | null;
  /** The address unit with its localized name; null for rows stored before the unit became required. */
  administrativeUnit?: { id: string; name: string } | null;
  /** The applicant's name as submitted (public submissions). */
  applicantName: string | null;
  createdAt: string;
}

/** `AuditRecord.action` (Swagger enum). */
export type AuditAction =
  | 'CREATE'
  | 'UPDATE'
  | 'DELETE'
  | 'ACTIVATE'
  | 'DEACTIVATE'
  | 'ROLE_CHANGE'
  | 'APPROVE'
  | 'REJECT'
  | 'PAYMENT'
  | 'WAIVER'
  | 'RELATIONSHIP_CHANGE'
  | 'STATUS_CHANGE'
  | 'CORRECTION';

/** The fields of the Swagger `AuditRecord` that the dashboard reads (`GET /audit-logs`). */
export interface AuditRecord {
  id: string;
  /** null for a system-originated event. */
  actorUserId: string | null;
  /** The actor's CURRENT name; null for a system event or an account without a name. Never invented. */
  actorName: string | null;
  action: AuditAction;
  /** Area of the system, e.g. `schools`. */
  module: string;
  /** Kind of record that changed, e.g. `Subscription`. */
  entityType: string;
  entityId: string;
  organizationId: string | null;
  schoolId: string | null;
  timestamp: string;
  /** 0.84.0: the language of the readable fields (the request's `Accept-Language`). */
  language: 'ar' | 'en';
  /** 0.84.0: `action` in the response language. */
  actionLabel: string;
  /** 0.84.0: one sentence, who did what to whom, with names, in the response language. */
  description: string;
}
