import { AUTH_ROUTES, type AuthSession } from '@/features/auth';
import { ORGANIZATION_ROUTES } from '@/features/organizations';
import { PARENT_AREA_ROUTES } from '@/features/parent-portal';
import { SCHOOL_AREA_ROUTES } from '@/features/schools';
import { TEACHER_AREA_ROUTES } from '@/features/teacher-workspace';

/**
 * Landing page of a ready session, decided by its ACTIVE role and entity.
 * Roles without an area of their own yet land on the account page.
 * Add each role's home here as its area is built.
 */
export function homeForSession(session: AuthSession): string {
  if (
    session.activeRole === 'ORGANIZATION_MANAGER' &&
    session.entityKind === 'ORGANIZATION' &&
    session.activeEntity !== null
  ) {
    return ORGANIZATION_ROUTES.HOME;
  }
  if (
    session.activeRole === 'SCHOOL_MANAGER' &&
    session.entityKind === 'SCHOOL' &&
    session.activeEntity !== null
  ) {
    return SCHOOL_AREA_ROUTES.HOME;
  }
  if (
    session.activeRole === 'TEACHER' &&
    session.entityKind === 'SCHOOL' &&
    session.activeEntity !== null
  ) {
    return TEACHER_AREA_ROUTES.HOME;
  }
  // The Parent acts in no entity (`entityKind` null): a ready Parent session has its area.
  if (session.activeRole === 'PARENT') {
    return PARENT_AREA_ROUTES.HOME;
  }
  return AUTH_ROUTES.ACCOUNT;
}
