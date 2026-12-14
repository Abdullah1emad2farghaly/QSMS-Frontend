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

export const AUDIT_ACTIONS: readonly AuditAction[] = [
  'CREATE',
  'UPDATE',
  'DELETE',
  'ACTIVATE',
  'DEACTIVATE',
  'ROLE_CHANGE',
  'APPROVE',
  'REJECT',
  'PAYMENT',
  'WAIVER',
  'RELATIONSHIP_CHANGE',
  'STATUS_CHANGE',
  'CORRECTION',
];

/**
 * One key of `before` / `after`, readable (0.84.0): its label and the value to
 * show, both in the response language. `displayValue` is a current name for
 * an id (or the id itself when the name can no longer be read), a label for a
 * fixed value, a joined list; null only when nothing was recorded.
 */
export interface AuditDetail {
  /** The stable key, exactly as in `before` / `after`. */
  field: string;
  label: string;
  /** The recorded value, unchanged (any JSON value). */
  value: unknown;
  displayValue: string | null;
}

/** The language the readable fields of a record are written in (`Accept-Language`, Arabic by default). */
export type AuditLanguage = 'ar' | 'en';

/** `AuditRecord` (Swagger): one immutable entry of the audit trail. */
export interface AuditRecord {
  id: string;
  /** 0.84.0: the audited event, a stable machine value (e.g. `StudentStatusChanged`); null before 0.84.0. */
  eventType: string | null;
  /** null for a system-originated event. */
  actorUserId: string | null;
  /** The actor's CURRENT name; null for a system event or an account without a name. */
  actorName: string | null;
  action: AuditAction;
  /** Area of the system, as recorded (e.g. `schools`). */
  module: string;
  /** Kind of record that changed, as recorded (e.g. `Subscription`). */
  entityType: string;
  /** 0.74.0: labels of `entityType` in both languages (not chosen by Accept-Language); null for a type the API does not know. */
  entityTypeName: { ar: string; en: string } | null;
  entityId: string;
  /** 0.74.0: CURRENT name of the changed record, for the types that have one; null otherwise or when it cannot be read. Never an id. */
  entityName: string | null;
  before: Record<string, unknown> | null;
  after: Record<string, unknown> | null;
  ipAddress: string | null;
  userAgent: string | null;
  organizationId: string | null;
  /** 0.74.0: current name of `organizationId`; null when none or unreadable. */
  organizationName: string | null;
  schoolId: string | null;
  /** 0.74.0: current name of `schoolId`; null when none or unreadable. */
  schoolName: string | null;
  timestamp: string;

  // 0.84.0: readable fields, in the language of the request's `Accept-Language`.
  language: AuditLanguage;
  /** `action` in the response language. */
  actionLabel: string;
  /** `module` in the response language. */
  moduleLabel: string;
  /** `entityType` in the response language; null for a type the API does not know. */
  entityTypeLabel: string | null;
  /** One sentence: who did what to whom, with names (a generic sentence for a record written before 0.84.0). */
  description: string;
  /** Every key of `before`, readable, in the same order; null when `before` is null. */
  beforeDetails: AuditDetail[] | null;
  /** Every key of `after`, readable, in the same order; null when `after` is null. */
  afterDetails: AuditDetail[] | null;
}

export type ActivitySort = '-timestamp' | 'timestamp';

/** The documented filters the page offers (module and entity type have no documented values). */
export interface ActivityFilters {
  actions: readonly AuditAction[];
  actorUserId: string | null;
  schoolId: string | null;
  /** `YYYY-MM-DD` */
  from: string;
  to: string;
  sort: ActivitySort;
}
