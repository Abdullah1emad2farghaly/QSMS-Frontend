import type { UseQueryResult } from '@tanstack/react-query';
import type { LucideIcon } from 'lucide-react';
import { useMemo, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { EmptyState, QueryContent } from '@/components/feedback';
import { Combobox, FormField, Pagination, Skeleton, type ComboboxOption } from '@/components/ui';
import { HISTORY_SORTS, type HistorySort } from '@/features/academics';
import type { Paginated } from '@/lib/api';
import { formatNumber } from '@/lib/utils/format-number';

function HistorySkeleton() {
  const { t } = useTranslation('parentPortal');
  return (
    <div role="status" className="space-y-3">
      <span className="sr-only">{t('dashboard.loading')}</span>
      <Skeleton className="h-20 rounded-2xl" />
      <Skeleton className="h-20 rounded-2xl" />
      <Skeleton className="h-20 rounded-2xl" />
    </div>
  );
}

export interface HistoryPaging {
  page: number;
  sort: HistorySort;
  onPageChange: (page: number) => void;
  onSortChange: (sort: HistorySort) => void;
}

/**
 * One of the child's histories, one page at a time as the API returns it:
 * the API's total, the order (newest or oldest session first, the only sort
 * these endpoints allow), the rows, and the API's pagination. Loading, failure
 * (with a retry, never an empty list in its place) and "nothing yet" are shared.
 */
export function ChildHistory<TItem>({
  query,
  label,
  errorTitle,
  emptyIcon,
  emptyTitle,
  emptyDescription,
  page,
  sort,
  onPageChange,
  onSortChange,
  renderRow,
}: HistoryPaging & {
  query: UseQueryResult<Paginated<TItem>>;
  /** The list's accessible name. */
  label: string;
  errorTitle: string;
  emptyIcon: LucideIcon;
  emptyTitle: string;
  emptyDescription: string;
  /** One `<li>` per item. */
  renderRow: (item: TItem) => ReactNode;
}) {
  const { t, i18n } = useTranslation('academics');
  const language = i18n.resolvedLanguage ?? i18n.language;
  const total = query.data?.meta.total;

  const sortOptions = useMemo<ComboboxOption[]>(
    () => HISTORY_SORTS.map((value) => ({ value, label: t(`history.sort.${value}`) })),
    [t],
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <p className="text-sm text-muted-foreground" aria-live="polite">
          {total === undefined
            ? null
            : t('history.count', { count: total, formatted: formatNumber(total, language) })}
        </p>
        <div className="w-full sm:max-w-60">
          <FormField label={t('history.sortLabel')}>
            {(control) => (
              <Combobox
                {...control}
                value={sort}
                onChange={(value) =>
                  onSortChange(
                    HISTORY_SORTS.find((candidate) => candidate === value) ?? '-scheduledStart',
                  )
                }
                options={sortOptions}
              />
            )}
          </FormField>
        </div>
      </div>

      <QueryContent query={query} errorTitle={errorTitle} skeleton={<HistorySkeleton />}>
        {(data) =>
          data.items.length === 0 ? (
            <div className="rounded-2xl border border-border bg-surface shadow-card">
              <EmptyState icon={emptyIcon} title={emptyTitle} description={emptyDescription} />
            </div>
          ) : (
            <div className="space-y-4">
              <ul
                aria-label={label}
                className={
                  query.isPlaceholderData
                    ? 'space-y-3 opacity-60 transition-opacity motion-reduce:transition-none'
                    : 'space-y-3'
                }
              >
                {data.items.map((item) => renderRow(item))}
              </ul>
              <Pagination
                page={page}
                totalPages={data.meta.totalPages}
                total={data.meta.total}
                disabled={query.isFetching}
                onPageChange={onPageChange}
              />
            </div>
          )
        }
      </QueryContent>
    </div>
  );
}

/** The frame of one history row: what it is about on the start side, its badges on the end side. */
export function HistoryRow({ children, badges }: { children: ReactNode; badges: ReactNode }) {
  return (
    <li className="flex flex-col gap-3 rounded-2xl border border-border bg-surface px-4 py-3.5 shadow-card sm:flex-row sm:items-center sm:justify-between sm:px-5">
      <div className="min-w-0">{children}</div>
      <div className="flex flex-wrap items-center gap-2">{badges}</div>
    </li>
  );
}
