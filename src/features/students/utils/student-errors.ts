import { hasErrorCode } from '@/lib/axios';

/** API field → form field of the student forms (the full name is typed as its own first name). */
export const STUDENT_FIELD_ALIASES = { fullName: 'ownName' } as const;

/** API field → form field of the registration form (0.88.0). */
export const REGISTER_FIELD_ALIASES = { fullName: 'ownName' } as const;

/**
 * Business codes of `POST /students` (0.88.0) that belong to one field of the
 * registration form; the message is the code's localized wording. Codes about
 * the Parent's identity are shown on the phone: it is what finds the Parent.
 */
export const REGISTER_CODE_FIELDS = {
  INVALID_STUDENT_NAME: 'ownName',
  STUDENT_NAME_NOT_FOUR_PARTS: 'ownName',
  STUDENT_DUPLICATE_CHILD_NAME: 'ownName',
  INVALID_PARENT_NAME: 'parentFirstName',
  INVALID_PHONE_NUMBER: 'parentPhone',
  PARENT_IDENTITY_CONFLICT: 'parentPhone',
  PARENT_ORGANIZATION_CONFLICT: 'parentPhone',
  PARENT_ACCOUNT_INACTIVE: 'parentPhone',
  USER_PHONE_ALREADY_EXISTS: 'parentPhone',
  STUDENT_PARENT_NOT_LINKED_TO_SCHOOL: 'parentPhone',
  INVALID_PARENT_ADDRESS: 'villageName',
  INVALID_STUDENT_NATIONAL_ID: 'nationalId',
  STUDENT_NATIONAL_ID_CONFLICT: 'nationalId',
  INVALID_STUDENT_JOIN_DATE: 'joinDate',
  INVALID_STUDENT_GENDER: 'gender',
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
