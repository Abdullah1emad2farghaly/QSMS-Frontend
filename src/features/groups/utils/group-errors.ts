import { hasErrorCode } from '@/lib/axios';

/** Business codes of `POST`/`PATCH /groups` that belong to one field of the group form. */
export const GROUP_CODE_FIELDS = {
  INVALID_GROUP_NAME: 'name',
  GROUP_NAME_CONFLICT: 'name',
  INVALID_GROUP_LEARNING_MODE: 'learningMode',
  INVALID_GROUP_PROGRESSION: 'progression',
  INVALID_GROUP_STARTING_SURAH: 'startingSurah',
  GROUP_TEACHER_NOT_LINKED_TO_SCHOOL: 'teacherId',
} as const;

export const GROUP_FIELDS = [
  'name',
  'learningMode',
  'progression',
  'startingSurah',
  'teacherId',
] as const;

/** Business codes of a schedule slot that belong to one field of the slot form. */
export const SLOT_CODE_FIELDS = {
  SCHEDULE_DAY_INVALID: 'dayOfWeek',
  SCHEDULE_DAY_ALREADY_HAS_SLOT: 'dayOfWeek',
  SCHEDULE_TIME_INVALID: 'startTime',
  SCHEDULE_TIME_RANGE_INVALID: 'endTime',
} as const;

export const SLOT_FIELDS = ['dayOfWeek', 'startTime', 'endTime'] as const;

/** A group that cannot be shown here: unknown, malformed id, or of a school the caller does not manage. */
export function isGroupUnavailable(error: unknown): boolean {
  return hasErrorCode(error, 'GROUP_NOT_FOUND', 'ACCESS_DENIED', 'VALIDATION_FAILED');
}
