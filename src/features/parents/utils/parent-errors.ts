import { hasErrorCode } from '@/lib/axios';

/** Business codes of `PATCH /parents/{id}` (name / phone) that belong to one of the two fields. */
export const ACCOUNT_CODE_FIELDS = { INVALID_PARENT_NAME: 'name' } as const;

/** A Parent that cannot be shown here: unknown, malformed id, or not linked to a school the caller manages. */
export function isParentUnavailable(error: unknown): boolean {
  return hasErrorCode(error, 'PARENT_NOT_FOUND', 'ACCESS_DENIED', 'VALIDATION_FAILED');
}
