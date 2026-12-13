import { hasErrorCode } from '@/lib/axios';

import type { RegisterTeacherInput } from '../schemas/teacher.schema';

type RegisterField = keyof RegisterTeacherInput;

/**
 * Business codes of `POST /teachers` that belong to one field. The message is
 * the localized wording of the code (`common:errors.codes.*`), shown on it.
 */
export const REGISTER_CODE_FIELDS: Partial<Record<string, RegisterField>> = {
  INVALID_TEACHER_NAME: 'name',
  INVALID_PHONE_NUMBER: 'phone',
  USER_PHONE_ALREADY_EXISTS: 'phone',
  TEACHER_IDENTITY_CONFLICT: 'phone',
  TEACHER_ORGANIZATION_CONFLICT: 'phone',
  TEACHER_ACCOUNT_INACTIVE: 'phone',
  TEACHER_ALREADY_LINKED_TO_SCHOOL: 'phone',
};

export const REGISTER_FIELDS: readonly RegisterField[] = ['name', 'phone'];

/** Business codes of `PATCH /teachers/{id}` that belong to the name or the phone. */
export const UPDATE_CODE_FIELDS = {
  INVALID_TEACHER_NAME: 'name',
  TEACHER_UPDATE_EMPTY: 'name',
} as const;

/** A Teacher that cannot be shown here: unknown, malformed id, or not linked to a school the caller manages. */
export function isTeacherUnavailable(error: unknown): boolean {
  return hasErrorCode(error, 'TEACHER_NOT_FOUND', 'ACCESS_DENIED', 'VALIDATION_FAILED');
}
