import { hasErrorCode } from '@/lib/axios';

import type { RegisterParentInput } from '../schemas/parent.schema';

type RegisterField = keyof RegisterParentInput;

/**
 * Business codes of `POST /parents` that belong to one field. The message is
 * the localized wording of the code (`common:errors.codes.*`), shown on it.
 */
export const REGISTER_CODE_FIELDS: Partial<Record<string, RegisterField>> = {
  INVALID_PARENT_NAME: 'name',
  INVALID_PHONE_NUMBER: 'phone',
  USER_PHONE_ALREADY_EXISTS: 'phone',
  PARENT_IDENTITY_CONFLICT: 'phone',
  PARENT_ORGANIZATION_CONFLICT: 'phone',
  PARENT_ACCOUNT_INACTIVE: 'phone',
  PARENT_ALREADY_LINKED_TO_SCHOOL: 'phone',
  INVALID_PARENT_ADDRESS: 'villageName',
};

export const REGISTER_FIELDS: readonly RegisterField[] = ['name', 'phone', 'villageName'];

/** Business codes of `PATCH /parents/{id}` (name / phone) that belong to one of the two fields. */
export const ACCOUNT_CODE_FIELDS = { INVALID_PARENT_NAME: 'name' } as const;

/** A Parent that cannot be shown here: unknown, malformed id, or not linked to a school the caller manages. */
export function isParentUnavailable(error: unknown): boolean {
  return hasErrorCode(error, 'PARENT_NOT_FOUND', 'ACCESS_DENIED', 'VALIDATION_FAILED');
}
