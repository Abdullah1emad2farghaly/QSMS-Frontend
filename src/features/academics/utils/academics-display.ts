import type { StatusTone } from '@/components/ui';

import type { AttendanceRecord, AttendanceStatus } from '../types/academics.types';

export const ATTENDANCE_TONE: Record<AttendanceStatus, StatusTone> = {
  PRESENT: 'success',
  ABSENT: 'danger',
};

/** A record whose status was changed after its first marking (the API keeps who and when). */
export function isCorrected(record: AttendanceRecord): boolean {
  return record.updatedAt !== record.recordedAt || record.updatedBy !== record.recordedBy;
}

/** Ids appearing in a list, once, in first-seen order. */
export function uniqueIds(ids: readonly string[]): string[] {
  return [...new Set(ids)];
}
