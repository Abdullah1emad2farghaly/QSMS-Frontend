import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Combobox, type ComboboxOption, type FieldControlProps } from '@/components/ui';
import { getErrorMessage } from '@/lib/api';

import { useOrganizationUsers } from '../hooks/useOrganizationUsers';
import type { OrganizationUser } from '../types/organization-user.types';

const SEARCH_DELAY_MS = 300;
/** The API returns every linked account when not searching; ask for a few characters first. */
const MIN_SEARCH_LENGTH = 2;

interface UserOption extends ComboboxOption {
  user: OrganizationUser;
}

interface OrganizationUserPickerProps extends Partial<FieldControlProps> {
  value: OrganizationUser | null;
  onChange: (user: OrganizationUser | null) => void;
  /** Users who may not be picked here (e.g. the current manager), with the reason shown. */
  disabledUserIds?: ReadonlySet<string>;
  disabledReason?: string;
  placeholder?: string;
}

/**
 * Searchable picker over the accounts linked to the ACTIVE organization
 * (`GET /organizations/{id}/users?search=`), searched by the API by name or
 * phone. It offers candidates only; whether one may be appointed is decided by
 * the operation that uses the chosen `id`.
 */
export function OrganizationUserPicker({
  value,
  onChange,
  disabledUserIds,
  disabledReason,
  placeholder,
  ...control
}: OrganizationUserPickerProps) {
  const { t } = useTranslation('organization');
  const [query, setQuery] = useState('');
  const [search, setSearch] = useState('');
  const ready = search.length >= MIN_SEARCH_LENGTH;
  const users = useOrganizationUsers(search, { enabled: ready });

  useEffect(() => {
    const next = query.trim();
    if (next === search) return undefined;
    const timer = window.setTimeout(() => setSearch(next), SEARCH_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [query, search]);

  const options = useMemo<UserOption[]>(() => {
    const toOption = (user: OrganizationUser): UserOption => {
      const disabled = disabledUserIds?.has(user.id) ?? false;
      const links = user.linkedAs
        .map((link) => t(`users.links.${link}`))
        .join(t('users.separator'));
      return {
        value: user.id,
        label: user.fullName ?? user.phone,
        description:
          disabled && disabledReason
            ? disabledReason
            : // The phone is isolated left-to-right so "+20…" reads correctly inside Arabic text.
              [user.fullName ? `\u2066${user.phone}\u2069` : null, links]
                .filter(Boolean)
                .join(t('users.separator')),
        disabled,
        user,
      };
    };
    const found = ready ? (users.data ?? []).map(toOption) : [];
    // Keep the chosen user listed, so the trigger still names them after another search.
    return value && !found.some((option) => option.value === value.id)
      ? [toOption(value), ...found]
      : found;
  }, [users.data, ready, value, disabledUserIds, disabledReason, t]);

  return (
    <Combobox<UserOption>
      {...control}
      value={value?.id ?? null}
      onChange={(_, option) => onChange(option?.user ?? null)}
      options={options}
      filter="none"
      onSearchChange={setQuery}
      loading={ready && users.isFetching}
      error={ready && users.isError ? getErrorMessage(users.error) : null}
      onRetry={() => void users.refetch()}
      placeholder={placeholder ?? t('users.placeholder')}
      searchPlaceholder={t('users.searchPlaceholder')}
      emptyMessage={
        query.trim().length < MIN_SEARCH_LENGTH ? t('users.typeToSearch') : t('users.noMatch')
      }
      renderOption={(option, { highlight }) => (
        <span className="block min-w-0">
          <span className="block truncate">{highlight(option.label)}</span>
          {option.description ? (
            <span className="block truncate text-sm text-muted-foreground">
              {option.description}
            </span>
          ) : null}
        </span>
      )}
    />
  );
}
