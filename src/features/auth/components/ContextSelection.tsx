import { Check, LoaderCircle, Search } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { Badge } from '@/components/ui';
import { cn } from '@/lib/utils/cn';
import { matchesSearch } from '@/lib/utils/search';

import { FALLBACK_ROLE_ICON, isKnownRole, ROLE_ICONS } from '../constants/roles';
import { roleDescription, roleName } from '../utils/role-labels';
import type { EntityLabel } from '../hooks/useEntityLabels';
import type { AvailableEntity } from '../types/auth.types';

interface ChoiceButtonProps {
  icon: ReactNode;
  title: string;
  description?: string | null;
  current: boolean;
  pending: boolean;
  disabled: boolean;
  onSelect: () => void;
}

/** One selectable row. The whole row is the button; the current choice is marked, not disabled. */
function ChoiceButton({
  icon,
  title,
  description,
  current,
  pending,
  disabled,
  onSelect,
}: ChoiceButtonProps) {
  const { t } = useTranslation('auth');

  return (
    <button
      type="button"
      onClick={onSelect}
      disabled={disabled}
      aria-current={current || undefined}
      aria-busy={pending || undefined}
      className={cn(
        'group flex w-full items-center gap-4 rounded-xl border bg-surface px-4 py-3.5 text-start transition-[border-color,background-color,box-shadow]',
        'hover:border-primary/50 hover:bg-primary-soft/40',
        'focus-visible:border-primary focus-visible:ring-3 focus-visible:ring-ring/20 focus-visible:outline-none',
        'disabled:cursor-not-allowed disabled:opacity-60',
        current ? 'border-primary/60 bg-primary-soft/50' : 'border-border',
      )}
    >
      <span
        className={cn(
          'flex size-10 shrink-0 items-center justify-center rounded-lg transition-colors',
          current
            ? 'bg-primary text-primary-foreground'
            : 'bg-muted text-primary group-hover:bg-surface',
        )}
      >
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-medium">{title}</span>
        {description ? (
          <span className="mt-0.5 block text-sm text-pretty text-muted-foreground">
            {description}
          </span>
        ) : null}
      </span>
      {pending ? (
        <LoaderCircle aria-hidden className="size-5 shrink-0 animate-spin text-primary" />
      ) : current ? (
        <Badge tone="primary">
          <Check aria-hidden className="size-3" />
          {t('context.current')}
        </Badge>
      ) : null}
    </button>
  );
}

export function RoleChoices({
  roles,
  activeRole,
  pendingRole,
  onSelect,
}: {
  roles: readonly string[];
  activeRole: string | null;
  pendingRole: string | null;
  onSelect: (role: string) => void;
}) {
  return (
    <ul className="space-y-3">
      {roles.map((role) => {
        const Icon = isKnownRole(role) ? ROLE_ICONS[role] : FALLBACK_ROLE_ICON;
        return (
          <li key={role}>
            <ChoiceButton
              icon={<Icon aria-hidden className="size-5" />}
              title={roleName(role)}
              description={roleDescription(role)}
              current={role === activeRole}
              pending={pendingRole === role}
              disabled={pendingRole !== null}
              onSelect={() => onSelect(role)}
            />
          </li>
        );
      })}
    </ul>
  );
}

/** Lists above this size get a filter box. */
const SEARCH_THRESHOLD = 6;

export function EntityChoices({
  entities,
  activeEntityId,
  pendingEntityId,
  label,
  icon,
  onSelect,
}: {
  entities: readonly AvailableEntity[];
  activeEntityId: string | null;
  pendingEntityId: string | null;
  label: (entity: AvailableEntity) => EntityLabel;
  icon: ReactNode;
  onSelect: (entityId: string) => void;
}) {
  const { t } = useTranslation('auth');
  const [query, setQuery] = useState('');

  const labelled = entities.map((entity) => ({ entity, ...label(entity) }));
  const visible = labelled.filter((item) => matchesSearch(query, item.title, item.subtitle));

  return (
    <div className="space-y-4">
      {entities.length > SEARCH_THRESHOLD ? (
        <div className="relative">
          <Search
            aria-hidden
            className="pointer-events-none absolute inset-y-0 start-3.5 my-auto size-4 text-muted-foreground"
          />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t('context.searchEntities')}
            aria-label={t('context.searchEntities')}
            className="h-11 w-full rounded-lg border border-input bg-surface ps-10 pe-3.5 text-[0.9375rem] shadow-xs focus-visible:border-primary focus-visible:ring-3 focus-visible:ring-ring/20 focus-visible:outline-none"
          />
        </div>
      ) : null}

      {visible.length === 0 ? (
        <p
          role="status"
          className="rounded-lg bg-muted px-4 py-6 text-center text-sm text-muted-foreground"
        >
          {t('context.noEntityMatches')}
        </p>
      ) : (
        <ul className="space-y-3">
          {visible.map(({ entity, title, subtitle }) => (
            <li key={entity.id}>
              <ChoiceButton
                icon={icon}
                title={title}
                description={subtitle}
                current={entity.id === activeEntityId}
                pending={pendingEntityId === entity.id}
                disabled={pendingEntityId !== null}
                onSelect={() => onSelect(entity.id)}
              />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
