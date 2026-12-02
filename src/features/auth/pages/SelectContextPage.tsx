import { Building2, MapPinned, School, UserRoundX } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Navigate, useNavigate, useSearchParams } from 'react-router';

import { EmptyState } from '@/components/feedback';
import { AuthShell } from '@/components/shared';
import { Alert, Button } from '@/components/ui';
import { SHARED_ROUTES } from '@/constants/routes';
import { getErrorMessage } from '@/lib/api';

import { AuthHeading } from '../components/AuthHeading';
import { EntityChoices, RoleChoices } from '../components/ContextSelection';
import { useAuth } from '../hooks/useAuth';
import { useLogout, useSwitchEntity, useSwitchRole } from '../hooks/useAuthMutations';
import { useEntityLabels } from '../hooks/useEntityLabels';
import type { ActiveRoleResult, EntityKind } from '../types/auth.types';
import { sanitizeRedirect } from '../utils/auth-flow';
import { roleName } from '../utils/role-labels';

const ENTITY_ICONS = {
  ORGANIZATION: Building2,
  SCHOOL: School,
  REGION_ASSIGNMENT: MapPinned,
} as const;

/** True when, after a role switch, the user still has to choose (or lacks) an entity. */
function needsEntityStep(result: ActiveRoleResult): boolean {
  return result.selectionRequired || (result.entityKind !== null && result.activeEntity === null);
}

/**
 * Role and entity are two separate levels (Swagger: switch-role, then switch-entity):
 * 1. Role: shown when the account has several roles and none is active
 *    (or when the user asks to change it with `?step=role`).
 * 2. Entity: the entities of the ACTIVE role only. One valid entity is selected
 *    by the backend (`autoSelected`); several require a choice; none blocks the role.
 */
export default function SelectContextPage() {
  const { t } = useTranslation('auth');
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const redirect = sanitizeRedirect(searchParams.get('redirect'));
  const { session, step } = useAuth();

  const switchRole = useSwitchRole();
  const switchEntity = useSwitchEntity();
  const logout = useLogout();
  const labels = useEntityLabels(session?.availableEntities ?? []);

  const [phase, setPhase] = useState<'role' | 'entity'>(() =>
    step === 'select-role' ||
    session?.entityKind === null ||
    (searchParams.get('step') === 'role' && (session?.roles.length ?? 0) > 1)
      ? 'role'
      : 'entity',
  );

  if (!session) return null;

  // Nothing to choose: a single role without an entity concept.
  if (step === 'ready' && phase === 'role' && session.roles.length <= 1) {
    return <Navigate to={redirect ?? SHARED_ROUTES.HOME} replace />;
  }

  const finish = () => void navigate(redirect ?? SHARED_ROUTES.HOME, { replace: true });

  function chooseRole(role: string) {
    if (!session) return;
    if (role === session.activeRole && step !== 'select-role') {
      if (session.entityKind !== null && session.availableEntities.length > 1) setPhase('entity');
      else finish();
      return;
    }
    switchEntity.reset();
    switchRole.mutate(role, {
      onSuccess: (result) => (needsEntityStep(result) ? setPhase('entity') : finish()),
    });
  }

  function chooseEntity(entityId: string) {
    if (entityId === session?.activeEntity?.id) {
      finish();
      return;
    }
    switchEntity.mutate(entityId, { onSuccess: finish });
  }

  const error = switchRole.error ?? switchEntity.error;
  const kind: EntityKind | null = session.entityKind;
  const EntityIcon = kind ? ENTITY_ICONS[kind] : Building2;
  const canChangeRole = session.roles.length > 1;

  return (
    <AuthShell>
      {phase === 'role' ? (
        <>
          <AuthHeading title={t('context.roleTitle')} description={t('context.roleDescription')} />
          {error ? (
            <Alert tone="danger" className="mb-5">
              {getErrorMessage(error)}
            </Alert>
          ) : null}

          {session.roles.length === 0 ? (
            <EmptyState
              icon={UserRoundX}
              className="rounded-xl border border-dashed border-border"
              title={t('context.noRolesTitle')}
              description={t('context.noRolesDescription')}
            />
          ) : (
            <RoleChoices
              roles={session.roles}
              activeRole={session.activeRole}
              pendingRole={switchRole.isPending ? (switchRole.variables ?? null) : null}
              onSelect={chooseRole}
            />
          )}
        </>
      ) : (
        <>
          <AuthHeading
            title={kind ? t(`context.entityTitle.${kind}` as const) : t('context.roleTitle')}
            description={t('context.entityDescription')}
          />

          {session.activeRole ? (
            <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-lg bg-muted px-4 py-3">
              <p className="text-sm">
                <span className="text-muted-foreground">{t('context.actingAs')} </span>
                <span className="font-medium">{roleName(session.activeRole)}</span>
              </p>
              {canChangeRole ? (
                <Button variant="link" onClick={() => setPhase('role')}>
                  {t('context.changeRole')}
                </Button>
              ) : null}
            </div>
          ) : null}

          {error ? (
            <Alert tone="danger" className="mb-5">
              {getErrorMessage(error)}
            </Alert>
          ) : null}

          {session.availableEntities.length === 0 ? (
            <EmptyState
              icon={UserRoundX}
              className="rounded-xl border border-dashed border-border"
              title={t('context.noEntitiesTitle')}
              description={kind ? t(`context.noEntitiesDescription.${kind}` as const) : undefined}
            />
          ) : (
            <EntityChoices
              entities={session.availableEntities}
              activeEntityId={session.activeEntity?.id ?? null}
              pendingEntityId={switchEntity.isPending ? (switchEntity.variables ?? null) : null}
              label={labels.label}
              icon={<EntityIcon aria-hidden className="size-5" />}
              onSelect={chooseEntity}
            />
          )}
        </>
      )}

      <div className="mt-10 border-t border-border pt-6">
        <Button
          variant="ghost"
          size="sm"
          loading={logout.isPending}
          onClick={() => logout.mutate()}
        >
          {t('account.signOut')}
        </Button>
      </div>
    </AuthShell>
  );
}
