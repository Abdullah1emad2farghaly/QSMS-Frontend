import type { AuditDetail, AuditRecord } from '../types/activity.types';

/** One field of an entry, with what was recorded before and after (either may be missing). */
export interface AuditChange {
  field: string;
  /** The API's label, in the response language. */
  label: string;
  before: AuditDetail | null;
  after: AuditDetail | null;
  /** Both states were recorded and this field differs (or exists on one side only). */
  changed: boolean;
}

/**
 * What an entry recorded, as the API made it readable (`beforeDetails` /
 * `afterDetails`, 0.84.0):
 * - `none`: nothing was recorded on either side;
 * - `after` / `before`: only one state was recorded (a creation carries only
 *   the new state; some events only the previous one), nothing to compare;
 * - `both`: the two states, field by field, with what changed.
 */
export type AuditChanges =
  | { kind: 'none'; rows: [] }
  | { kind: 'after' | 'before'; rows: AuditChange[] }
  | { kind: 'both'; rows: AuditChange[]; changedCount: number };

/** Two recorded JSON values are the same (objects compared key by key, lists in order). */
export function sameValue(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true;
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  if (Array.isArray(a) && Array.isArray(b)) {
    return a.length === b.length && a.every((item, index) => sameValue(item, b[index]));
  }
  const left = a as Record<string, unknown>;
  const right = b as Record<string, unknown>;
  const keys = Object.keys(left);
  return (
    keys.length === Object.keys(right).length &&
    keys.every((key) => Object.hasOwn(right, key) && sameValue(left[key], right[key]))
  );
}

/**
 * Pairs the two states field by field. Order: the fields of the new state as
 * the API lists them, then those only the previous state had, in its order.
 */
export function auditChanges(
  record: Pick<AuditRecord, 'beforeDetails' | 'afterDetails'>,
): AuditChanges {
  const before = record.beforeDetails ?? [];
  const after = record.afterDetails ?? [];

  if (before.length === 0 && after.length === 0) return { kind: 'none', rows: [] };

  if (before.length === 0 || after.length === 0) {
    const kind = before.length === 0 ? 'after' : 'before';
    const rows = (kind === 'after' ? after : before).map((detail) => ({
      field: detail.field,
      label: detail.label,
      before: kind === 'before' ? detail : null,
      after: kind === 'after' ? detail : null,
      changed: false,
    }));
    return { kind, rows };
  }

  const previous = new Map(before.map((detail) => [detail.field, detail]));
  const rows: AuditChange[] = after.map((detail) => {
    const old = previous.get(detail.field) ?? null;
    return {
      field: detail.field,
      label: detail.label,
      before: old,
      after: detail,
      changed: old === null || !sameValue(old.value, detail.value),
    };
  });
  const listed = new Set(after.map((detail) => detail.field));
  for (const detail of before) {
    if (!listed.has(detail.field)) {
      rows.push({
        field: detail.field,
        label: detail.label,
        before: detail,
        after: null,
        changed: true,
      });
    }
  }
  return { kind: 'both', rows, changedCount: rows.filter((row) => row.changed).length };
}
