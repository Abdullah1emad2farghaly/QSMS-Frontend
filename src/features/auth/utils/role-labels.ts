import { translate } from '@/lib/i18n';

import { isKnownRole } from '../constants/roles';

/** Translated role name; an unknown (newer) role code falls back to the code itself. */
export function roleName(role: string): string {
  return isKnownRole(role) ? translate(`auth:roles.${role}.name`) : role;
}

export function roleDescription(role: string): string | null {
  return isKnownRole(role) ? translate(`auth:roles.${role}.description`) : null;
}
