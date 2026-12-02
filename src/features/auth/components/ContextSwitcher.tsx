import {
  Building2,
  Check,
  ChevronsUpDown,
  LoaderCircle,
  MapPinned,
  School,
  type LucideIcon,
} from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';

import { Alert, Popover, PopoverContent, PopoverTrigger } from '@/components/ui';
import { SHARED_ROUTES } from '@/constants/routes';
import { getErrorMessage } from '@/lib/api';
import { cn } from '@/lib/utils/cn';
import { toast } from '@/stores/toast.store';

import { FALLBACK_ROLE_ICON, isKnownRole, ROLE_ICONS } from '../constants/roles';
import { useAuth } from '../hooks/useAuth';
import { useSwitchEntity, useSwitchRole } from '../hooks/useAuthMutations';
import { useEntityLabels } from '../hooks/useEntityLabels';
import type { EntityKind } from '../types/auth.types';
import { roleName } from '../utils/role-labels';

const ENTITY_ICONS: Record<EntityKind, LucideIcon> = {
  ORGANIZATION: Building2,
  SCHOOL: School,
  REGION_ASSIGNMENT: MapPinned,
};

interface OptionRowProps {
  icon: LucideIcon;
  title: string;
  subtitle?: string | undefined;
  current: boolean;
  pending: boolean;
  disabled: boolean;
  onSelect: () => void;
}

function OptionRow({
  icon: Icon,
  title,
  subtitle,
  current,
  pending,
  disabled,
  onSelect,
}: OptionRowProps) {
  return (
    <li>
      <button
        type="button"
        aria-current={current || undefined}
        disabled={disabled}
        onClick={onSelect}
        className={cn(
          'flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-start transition-colors',
          'hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none',
          'disabled:cursor-not-allowed disabled:opacity-60',
          current && 'bg-primary-soft/60 hover:bg-primary-soft/60',
        )}
      >
        <Icon
          aria-hidden
          className={cn('size-4 shrink-0', current ? 'text-primary' : 'text-muted-foreground')}
        />
        <span className="min-w-0 flex-1">
          <span className={cn('block truncate text-sm', current && 'font-medium')}>{title}</span>
          {subtitle ? (
            <span className="block truncate text-xs text-muted-foreground">{subtitle}</span>
          ) : null}
        </span>
        {pending ? (
          <LoaderCircle aria-hidden className="size-4 shrink-0 animate-spin text-primary" />
        ) : current ? (
          <Check aria-hidden className="size-4 shrink-0 text-primary" />
        ) : null}
      </button>
    </li>
  );
}

/**
 * Shows and changes the session's active role and active entity.
 *
 * Roles and entities are two separate lists, as in the API: `switch-role`
 * changes the role, then the role's own `availableEntities` can be chosen with
 * `switch-entity`. Nothing changes locally until the backend confirms; the
 * confirmed context replaces the session and clears every cached query, then
 * the user lands on the new context's home (`/` decides by role).
 */
export function ContextSwitcher() {
  const { t } = useTranslation('auth');
  const navigate = useNavigate();
  const { session } = useAuth();
  const [open, setOpen] = useState(false);
  const labels = useEntityLabels(session?.availableEntities ?? []);
  const switchRole = useSwitchRole({
    onSwitched: (result) => {
      setOpen(false);
      toast.success(t('switcher.roleChanged', { role: roleName(result.activeRole) }));
      void navigate(SHARED_ROUTES.HOME);
    },
  });
  const switchEntity = useSwitchEntity({
    onSwitched: (result) => {
      setOpen(false);
      const chosen = result.activeEntity;
      toast.success(
        t('switcher.entityChanged', {
          name: chosen ? labels.label(chosen).title : roleName(result.activeRole),
        }),
      );
      void navigate(SHARED_ROUTES.HOME);
    },
  });

  if (!session?.activeRole) return null;

  const { activeRole, activeEntity, entityKind, roles, availableEntities } = session;
  const RoleIcon = isKnownRole(activeRole) ? ROLE_ICONS[activeRole] : FALLBACK_ROLE_ICON;
  const EntityIcon = entityKind ? ENTITY_ICONS[entityKind] : Building2;
  const activeLabel = activeEntity ? labels.label(activeEntity) : null;
  const busy = switchRole.isPending || switchEntity.isPending;
  const error = switchRole.error ?? switchEntity.error;

  function changeOpen(next: boolean) {
    if (busy) return;
    setOpen(next);
    if (!next) {
      switchRole.reset();
      switchEntity.reset();
    }
  }

  function chooseRole(role: string) {
    if (role === activeRole) return;
    switchEntity.reset();
    switchRole.mutate(role);
  }

  function chooseEntity(entityId: string) {
    if (entityId === activeEntity?.id) return;
    switchRole.reset();
    switchEntity.mutate(entityId);
  }

  return (
    <Popover open={open} onOpenChange={changeOpen}>
      <PopoverTrigger
        aria-label={t('switcher.trigger', {
          role: roleName(activeRole),
          entity: activeLabel?.title ?? '',
        })}
        className="group inline-flex h-11 max-w-[17rem] min-w-0 items-center gap-2.5 rounded-xl border border-border bg-surface px-2 text-start shadow-xs transition-colors hover:border-primary/40 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none data-[state=open]:border-primary/50"
      >
        <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary">
          {activeLabel ? (
            <EntityIcon aria-hidden className="size-4" />
          ) : (
            <RoleIcon aria-hidden className="size-4" />
          )}
        </span>
        <span className="hidden min-w-0 flex-1 sm:block">
          <span className="block truncate text-sm leading-tight font-medium">
            {activeLabel?.title ?? roleName(activeRole)}
          </span>
          {activeLabel ? (
            <span className="block truncate text-xs leading-tight text-muted-foreground">
              {roleName(activeRole)}
            </span>
          ) : null}
        </span>
        <ChevronsUpDown aria-hidden className="size-4 shrink-0 text-muted-foreground" />
      </PopoverTrigger>

      <PopoverContent aria-label={t('switcher.title')} className="p-2">
        {error ? (
          <Alert tone="danger" className="m-1 mb-2">
            {getErrorMessage(error)}
          </Alert>
        ) : null}

        <section aria-labelledby="switcher-roles" className="px-1 pt-1">
          <h2
            id="switcher-roles"
            className="px-1.5 pb-1.5 text-xs font-medium text-muted-foreground"
          >
            {t('switcher.roles')}
          </h2>
          <ul className="space-y-0.5">
            {roles.map((role) => (
              <OptionRow
                key={role}
                icon={isKnownRole(role) ? ROLE_ICONS[role] : FALLBACK_ROLE_ICON}
                title={roleName(role)}
                current={role === activeRole}
                pending={switchRole.isPending && switchRole.variables === role}
                disabled={busy}
                onSelect={() => chooseRole(role)}
              />
            ))}
          </ul>
        </section>

        {entityKind ? (
          <section
            aria-labelledby="switcher-entities"
            className="mt-2 border-t border-border px-1 pt-3"
          >
            <h2
              id="switcher-entities"
              className="px-1.5 pb-1.5 text-xs font-medium text-muted-foreground"
            >
              {t(`switcher.entities.${entityKind}` as const, { role: roleName(activeRole) })}
            </h2>
            {availableEntities.length === 0 ? (
              <p role="status" className="px-1.5 py-2 text-sm text-muted-foreground">
                {t('switcher.noEntities')}
              </p>
            ) : (
              <ul className="max-h-64 space-y-0.5 overflow-y-auto overscroll-contain">
                {availableEntities.map((entity) => {
                  const label = labels.label(entity);
                  return (
                    <OptionRow
                      key={entity.id}
                      icon={ENTITY_ICONS[entity.kind]}
                      title={label.title}
                      subtitle={entity.kind === 'ORGANIZATION' ? undefined : label.subtitle}
                      current={entity.id === activeEntity?.id}
                      pending={switchEntity.isPending && switchEntity.variables === entity.id}
                      disabled={busy}
                      onSelect={() => chooseEntity(entity.id)}
                    />
                  );
                })}
              </ul>
            )}
          </section>
        ) : null}

        {roles.length > 1 ? (
          <p className="mt-2 border-t border-border px-2.5 pt-2.5 pb-1 text-xs text-pretty text-muted-foreground">
            {t('switcher.hint')}
          </p>
        ) : null}
      </PopoverContent>
    </Popover>
  );
}
