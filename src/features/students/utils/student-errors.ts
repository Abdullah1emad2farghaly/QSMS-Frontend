import { hasErrorCode } from '@/lib/axios';

/** API field → form field of the student forms (the full name is typed as its own first name). */
export const STUDENT_FIELD_ALIASES = { fullName: 'ownName' } as const;

/** Business codes of `POST /students` that belong to one field of the registration form. */
export const REGISTER_CODE_FIELDS = {
  INVALID_STUDENT_NAME: 'ownName',
  STUDENT_NAME_PARENT_MISMATCH: 'ownName',
  INVALID_STUDENT_NATIONAL_ID: 'nationalId',
  STUDENT_NATIONAL_ID_CONFLICT: 'nationalId',
  INVALID_STUDENT_JOIN_DATE: 'joinDate',
  INVALID_STUDENT_GENDER: 'gender',
  STUDENT_PARENT_NOT_LINKED_TO_SCHOOL: 'parentId',
} as const;

/** Business codes of `PATCH /students/{id}` that belong to one field of the correction form. */
export const EDIT_CODE_FIELDS = {
  INVALID_STUDENT_NAME: 'ownName',
  STUDENT_NAME_PARENT_MISMATCH: 'ownName',
  INVALID_STUDENT_JOIN_DATE: 'joinDate',
  INVALID_STUDENT_GENDER: 'gender',
  INVALID_STUDENT_NATIONAL_ID: 'nationalId',
  STUDENT_NATIONAL_ID_CONFLICT: 'nationalId',
  STUDENT_NATIONAL_ID_REASON_REQUIRED: 'reason',
  INVALID_STUDENT_REASON: 'reason',
  STUDENT_UPDATE_EMPTY: 'ownName',
} as const;

/** A student that cannot be shown here: unknown, malformed id, or of a school the caller does not manage. */
export function isStudentUnavailable(error: unknown): boolean {
  return hasErrorCode(error, 'STUDENT_NOT_FOUND', 'ACCESS_DENIED', 'VALIDATION_FAILED');
}
