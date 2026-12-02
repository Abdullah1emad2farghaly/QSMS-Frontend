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

/** `AuditRecord` (Swagger): one immutable entry of the audit trail. */
export interface AuditRecord {
  id: string;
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
