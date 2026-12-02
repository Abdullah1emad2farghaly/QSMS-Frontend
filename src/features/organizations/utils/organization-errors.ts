import { hasErrorCode } from '@/lib/axios';

/** The API's answer when the active organization is no longer the caller's to manage. */
export function isOrganizationUnavailable(error: unknown): boolean {
  return hasErrorCode(error, 'ACCESS_DENIED', 'ORGANIZATION_NOT_FOUND');
}
