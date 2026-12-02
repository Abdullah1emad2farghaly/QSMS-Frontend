import { Search, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Button, Combobox, FormField, Input, type ComboboxOption } from '@/components/ui';
import { useRootUnits } from '@/features/reference-data';
import { getErrorMessage } from '@/lib/api';

import { SCHOOL_SORTS, type ListFilters } from '../hooks/useSchoolListParams';
import { SCHOOL_STATUSES } from '../types/school.types';

const SEARCH_DELAY_MS = 350;

interface SchoolFiltersProps {
  filters: ListFilters;
  onChange: (patch: Partial<ListFilters>) => void;
  /** The organization's country: the area filter lists its top-level units. */
  countryId: string | null;
  filtered: boolean;
  /** `false` when the page fixes the status itself (school requests are always PENDING). */
  showStatus?: boolean;
}

/**
 * Only what `GET /schools` supports: search in name or code, status (several),
 * an area with everything below it, and sort by one field. The API applies
 * them before paging, so the counts and pages always match the filters.
 */
export function SchoolFilters({
  filters,
  onChange,
  countryId,
  filtered,
  showStatus = true,
}: SchoolFiltersProps) {
  const { t } = useTranslation('schools');
  const [draft, setDraft] = useState(filters.search);
  const [applied, setApplied] = useState(filters.search);
  const roots = useRootUnits(countryId);

  // The search changed outside this field (filters cleared, back button): show it.
  if (filters.search !== applied) {
    setApplied(filters.search);
    if (filters.search !== draft.trim()) setDraft(filters.search);
  }

  // Search as the user types, after a short pause.
  useEffect(() => {
    if (draft.trim() === filters.search) return undefined;
    const timer = window.setTimeout(() => onChange({ search: draft }), SEARCH_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [draft, filters.search, onChange]);

  const statusOptions = useMemo<ComboboxOption[]>(
    () => SCHOOL_STATUSES.map((status) => ({ value: status, label: t(`status.${status}`) })),
    [t],
  );
  const sortOptions = useMemo<ComboboxOption[]>(
    () => SCHOOL_SORTS.map((sort) => ({ value: sort, label: t(`list.sort.${sort}`) })),
    [t],
  );
  const areaOptions = useMemo<ComboboxOption[]>(
    () =>
      (roots.data?.items ?? []).map((unit) => ({
        value: unit.id,
        label: unit.name,
        keywords: unit.code ? [unit.code] : [],
      })),
    [roots.data],
  );
  const areaLabel =
    roots.data?.childTypes
      .filter((type) => type.hasUnits)
      .map((type) => type.name)
      .join(' / ') || t('list.filters.area');

  return (
    <div className="space-y-3">
      <div
        className={
          showStatus
            ? 'grid gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(14rem,1.4fr)_1fr_1fr_1fr]'
            : 'grid gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(14rem,1.4fr)_1fr_1fr]'
        }
      >
        <FormField label={t('list.filters.search')}>
          {(control) => (
            <div className="relative">
              <Search
                aria-hidden
                className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
              />
              <Input
                {...control}
                type="search"
                value={draft}
                maxLength={100}
                onChange={(event) => setDraft(event.target.value)}
                placeholder={t('list.filters.searchPlaceholder')}
                className="ps-9"
              />
            </div>
          )}
        </FormField>
        {showStatus ? (
          <FormField label={t('list.filters.status')}>
            {(control) => (
              <Combobox
                {...control}
                multiple
                clearable
                value={filters.statuses}
                onChange={(values) =>
                  onChange({
                    statuses: SCHOOL_STATUSES.filter((status) => values.includes(status)),
                  })
                }
                options={statusOptions}
                placeholder={t('list.filters.anyStatus')}
              />
            )}
          </FormField>
        ) : null}
        <FormField label={areaLabel}>
          {(control) => (
            <Combobox
              {...control}
              clearable
              value={filters.areaId}
              onChange={(value) => onChange({ areaId: value })}
              options={areaOptions}
              loading={roots.isLoading}
              error={roots.isError ? getErrorMessage(roots.error) : null}
              onRetry={() => void roots.refetch()}
              disabled={countryId === null}
              placeholder={t('list.filters.anyArea')}
              emptyMessage={t('list.filters.noAreas')}
            />
          )}
        </FormField>
        <FormField label={t('list.filters.sort')}>
          {(control) => (
            <Combobox
              {...control}
              value={filters.sort}
              onChange={(value) =>
                onChange({ sort: SCHOOL_SORTS.find((sort) => sort === value) ?? '-createdAt' })
              }
              options={sortOptions}
            />
          )}
        </FormField>
      </div>
      {filtered ? (
        <Button
          variant="ghost"
          size="sm"
          onClick={() => onChange({ search: '', statuses: [], areaId: null })}
        >
          <X aria-hidden className="size-3.5" />
          {t('list.filters.clear')}
        </Button>
      ) : null}
    </div>
  );
}
