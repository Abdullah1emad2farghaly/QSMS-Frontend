import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Combobox, type ComboboxOption, type FieldControlProps } from '@/components/ui';
import { getErrorMessage } from '@/lib/api';

import { useSchoolList } from '../hooks/useSchools';
import type { School, SchoolListParams } from '../types/school.types';

const SEARCH_DELAY_MS = 300;
/** Enough to pick from directly; more is reached by typing (the API searches name and code). */
const PICKER_PAGE_SIZE = 50;

interface SchoolOption extends ComboboxOption {
  school: School;
}

interface SchoolPickerProps extends Partial<FieldControlProps> {
  value: School | null;
  onChange: (school: School | null) => void;
  placeholder?: string;
  clearable?: boolean;
}

/**
 * Picks one school of the ACTIVE organization (`GET /schools`, searched by the
 * API by name or code, every status). The list never holds another
 * organization's school: the API scopes it to the session's active entity.
 */
export function SchoolPicker({
  value,
  onChange,
  placeholder,
  clearable = true,
  ...control
}: SchoolPickerProps) {
  const { t } = useTranslation('schools');
  const [query, setQuery] = useState('');
  const [search, setSearch] = useState('');

  useEffect(() => {
    const next = query.trim();
    if (next === search) return undefined;
    const timer = window.setTimeout(() => setSearch(next), SEARCH_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [query, search]);

  const params = useMemo<SchoolListParams>(
    () => ({
      page: 1,
      pageSize: PICKER_PAGE_SIZE,
      sort: 'name',
      search,
      statuses: [],
      areaId: null,
    }),
    [search],
  );
  const schools = useSchoolList(params);

  const options = useMemo<SchoolOption[]>(() => {
    const toOption = (school: School): SchoolOption => ({
      value: school.id,
      label: school.name,
      description: [school.code, t(`status.${school.status}`)].join(t('separator')),
      school,
    });
    const found = (schools.data?.items ?? []).map(toOption);
    // Keep the chosen school listed, so the trigger still names it after another search.
    return value && !found.some((option) => option.value === value.id)
      ? [toOption(value), ...found]
      : found;
  }, [schools.data, value, t]);

  return (
    <Combobox<SchoolOption>
      {...control}
      value={value?.id ?? null}
      onChange={(_, option) => onChange(option?.school ?? null)}
      options={options}
      filter="none"
      clearable={clearable}
      onSearchChange={setQuery}
      loading={schools.isFetching}
      error={schools.isError ? getErrorMessage(schools.error) : null}
      onRetry={() => void schools.refetch()}
      placeholder={placeholder ?? t('picker.placeholder')}
      searchPlaceholder={t('picker.searchPlaceholder')}
      emptyMessage={search ? t('picker.noMatch') : t('picker.none')}
    />
  );
}
