import { ShieldX } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link, Outlet, useLocation, useNavigation } from 'react-router';

import { ErrorState, PageLoader } from '@/components/feedback';
import { SHARED_ROUTES } from '@/constants/routes';

import { AUTH_ROUTES } from '../constants/routes';
import { useAuth } from '../hooks/useAuth';
import type { EntityKind } from '../types/auth.types';
import { roleName } from '../utils/role-labels';

interface RequireRoleProps {
  /** Role code that must be the session's ACTIVE role. */
  role: string;
  /** Entity kind the role must act in, or `null` for roles without entities. */
  entityKind: EntityKind | null;
}

const linkClassName =
  'inline-flex h-11 items-center justify-center rounded-lg px-4 text-sm font-medium focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none';

/**
 * Role-based access for a section of the app. Must sit inside
 * `RequireAuth allow={['ready']}`, which already guarantees a completed
 * role/entity selection. Access follows the ACTIVE role only (switching role
 * is a backend operation); a holder of the role is offered to switch to it.
 */
export function RequireRole({ role, entityKind }: RequireRoleProps) {
  const { t } = useTranslation('auth');
  const { session } = useAuth();
  const location = useLocation();
  const navigation = useNavigation();

  if (!session) return null;

  const allowed =
    session.activeRole === role &&
    (entityKind === null || (session.entityKind === entityKind && session.activeEntity !== null));

  if (allowed) return <Outlet />;
  // A role switch commits the new role while its navigation is still loading the
  // next page: show progress, not a "wrong role" message for that moment.
  if (navigation.state !== 'idle') return <PageLoader />;

  const holdsRole = session.roles.includes(role);
  const switchTo = `${AUTH_ROUTES.SELECT_CONTEXT}?step=role&redirect=${encodeURIComponent(location.pathname)}`;

  return (
    <ErrorState
      icon={ShieldX}
      title={t('access.title')}
      description={
        holdsRole
          ? t('access.switchDescription', { role: roleName(role) })
          : t('access.deniedDescription', { role: roleName(role) })
      }
      action={
        <>
          {holdsRole ? (
            <Link
              to={switchTo}
              className={`${linkClassName} bg-primary text-primary-foreground hover:bg-primary-hover`}
            >
              {t('access.switchAction', { role: roleName(role) })}
            </Link>
          ) : null}
          <Link
            to={SHARED_ROUTES.HOME}
            className={`${linkClassName} border border-input bg-surface hover:bg-muted`}
          >
            {t('access.home')}
          </Link>
        </>
      }
    />
  );
}
