import type { UseQueryResult } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

import { Skeleton } from '@/components/ui';
import { cn } from '@/lib/utils/cn';
import { formatNumber } from '@/lib/utils/format-number';

import type { OrganizationDashboard, OrganizationStatistics } from '../../types/dashboard.types';
import { PanelError } from './DashboardPanel';

interface Figure {
  id: string;
  label: string;
  /** undefined while loading, null when its source failed (never shown as 0). */
  value: number | null | undefined;
  hint: string | null;
  /** Draws attention (pending requests waiting for a decision). */
  attention?: boolean;
}

function FigureCell({ figure, language }: { figure: Figure; language: string }) {
  const { t } = useTranslation('organization');
  return (
    <div
      className={cn(
        'relative min-w-0 bg-surface px-5 py-5',
        figure.attention && 'bg-warning-soft/60',
      )}
    >
      {figure.attention ? (
        <span aria-hidden className="absolute inset-y-0 start-0 w-1 bg-warning" />
      ) : null}
      <dt className="text-sm text-muted-foreground">{figure.label}</dt>
      <dd className="mt-2">
        {figure.value === undefined ? (
          <>
            <Skeleton className="h-9 w-16" />
            <span className="sr-only">{t('dashboard.loading')}</span>
          </>
        ) : figure.value === null ? (
          <span className="block py-1.5 text-base font-medium text-muted-foreground">
            {t('dashboard.figures.unavailable')}
          </span>
        ) : (
          <span className="block text-3xl leading-tight font-semibold tracking-tight tabular-nums">
            {formatNumber(figure.value, language)}
          </span>
        )}
      </dd>
      {figure.hint && figure.value !== null ? (
        <dd
          className={cn(
            'mt-1 text-xs text-muted-foreground',
            figure.attention && 'font-medium text-warning',
          )}
        >
          {figure.hint}
        </dd>
      ) : null}
    </div>
  );
}

function valueOf<TData>(
  query: UseQueryResult<TData>,
  pick: (data: TData) => number,
): number | null | undefined {
  if (query.data !== undefined) return pick(query.data);
  return query.isError ? null : undefined;
}

interface KeyFiguresProps {
  counts: UseQueryResult<OrganizationDashboard>;
  statistics: UseQueryResult<OrganizationStatistics>;
}

/**
 * The organization's headline numbers, each from the endpoint that owns it:
 * schools and requests from `/dashboard`, students and groups from `/statistics`.
 */
export function KeyFigures({ counts, statistics }: KeyFiguresProps) {
  const { t, i18n } = useTranslation('organization');
  const language = i18n.resolvedLanguage ?? i18n.language;
  const pending = counts.data?.schoolRequests.pending;

  const figures: Figure[] = [
    {
      id: 'schools',
      label: t('dashboard.figures.schools'),
      value: valueOf(counts, (data) => data.schools.total),
      hint: counts.data
        ? t('dashboard.figures.schoolsHint', {
            active: formatNumber(counts.data.schools.active, language),
          })
        : null,
    },
    {
      id: 'students',
      label: t('dashboard.figures.students'),
      value: valueOf(statistics, (data) => data.studentsCount),
      hint: t('dashboard.figures.activeSchoolsOnly'),
    },
    {
      id: 'groups',
      label: t('dashboard.figures.groups'),
      value: valueOf(statistics, (data) => data.groupsCount),
      hint: t('dashboard.figures.activeSchoolsOnly'),
    },
    {
      id: 'requests',
      label: t('dashboard.figures.pendingRequests'),
      value: valueOf(counts, (data) => data.schoolRequests.pending),
      hint:
        pending === undefined
          ? null
          : pending > 0
            ? t('dashboard.figures.pendingHint')
            : t('dashboard.figures.nothingPending'),
      attention: (pending ?? 0) > 0,
    },
  ];

  const failures = [
    { id: 'counts', query: counts },
    { id: 'statistics', query: statistics },
  ].filter(({ query }) => query.isError && query.data === undefined);

  return (
    <section aria-labelledby="dashboard-figures" className="space-y-3">
      <h2 id="dashboard-figures" className="sr-only">
        {t('dashboard.figures.heading')}
      </h2>
      <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-border bg-border shadow-card lg:grid-cols-4">
        {figures.map((figure) => (
          <FigureCell key={figure.id} figure={figure} language={language} />
        ))}
      </dl>
      {failures.map(({ id, query }) => (
        <PanelError
          key={id}
          error={query.error}
          retrying={query.isFetching}
          onRetry={() => void query.refetch()}
        />
      ))}
    </section>
  );
}
