import { hasErrorCode } from '@/lib/axios';

/** API field → form field of the student forms (the full name is typed as its own first name). */
export const STUDENT_FIELD_ALIASES = { fullName: 'ownName' } as const;

/** API field → form field of the registration form (0.88.0). */
/**
 * Business codes of `POST /students` (0.88.0) that belong to one field of the
 * registration form, named as in the request body; the message is the code's
 * localized wording. A Parent whose account has another name, or whose name is
 * not valid, concerns the full name (its parts 2 to 4 are the Parent's name).
 */
export const REGISTER_CODE_FIELDS = {
  INVALID_STUDENT_NAME: 'fullName',
  STUDENT_NAME_NOT_FOUR_PARTS: 'fullName',
  STUDENT_DUPLICATE_CHILD_NAME: 'fullName',
  INVALID_PARENT_NAME: 'fullName',
  PARENT_IDENTITY_CONFLICT: 'fullName',
  INVALID_PHONE_NUMBER: 'parentPhone',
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
