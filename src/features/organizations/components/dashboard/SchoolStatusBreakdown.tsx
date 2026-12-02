import { School } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { EmptyState } from '@/components/feedback';
import { Skeleton } from '@/components/ui';
import { cn } from '@/lib/utils/cn';
import { formatNumber, formatShare } from '@/lib/utils/format-number';

import { useDashboardCounts } from '../../hooks/useDashboard';
import type { OrganizationDashboard, SchoolStatus } from '../../types/dashboard.types';
import { DashboardPanel, PanelError } from './DashboardPanel';

/** Lifecycle order: where a school is now, then where it can end up. */
const STATUSES: readonly {
  status: SchoolStatus;
  field: keyof Omit<OrganizationDashboard['schools'], 'total'>;
  color: string;
}[] = [
  { status: 'ACTIVE', field: 'active', color: 'bg-success' },
  { status: 'PENDING', field: 'pending', color: 'bg-warning' },
  { status: 'INACTIVE', field: 'inactive', color: 'bg-muted-foreground/55' },
  { status: 'REJECTED', field: 'rejected', color: 'bg-destructive' },
];

function Breakdown({
  schools,
  language,
}: {
  schools: OrganizationDashboard['schools'];
  language: string;
}) {
  const { t } = useTranslation('organization');
  const rows = STATUSES.map((item) => ({ ...item, count: schools[item.field] }));
  const summary = t('dashboard.status.summary', {
    total: formatNumber(schools.total, language),
    parts: rows
      .map((row) => `${t(`schoolStatus.${row.status}`)} ${formatNumber(row.count, language)}`)
      .join(t('dashboard.status.separator')),
  });

  return (
    <div className="space-y-5">
      {/* The bar is a picture of the list below; the list carries the data for assistive tech. */}
      <div
        role="img"
        aria-label={summary}
        className="flex h-3 w-full gap-0.5 overflow-hidden rounded-full bg-muted"
      >
        {rows
          .filter((row) => row.count > 0)
          .map((row) => (
            <span
              key={row.status}
              className={cn('h-full min-w-1.5 first:rounded-s-full last:rounded-e-full', row.color)}
              style={{ width: `${(row.count / schools.total) * 100}%` }}
            />
          ))}
      </div>
      <ul className="divide-y divide-border">
        {rows.map((row) => (
          <li key={row.status} className="flex items-center gap-3 py-2.5 text-sm">
            <span aria-hidden className={cn('size-2.5 shrink-0 rounded-full', row.color)} />
            <span className="min-w-0 flex-1 truncate">{t(`schoolStatus.${row.status}`)}</span>
            <span className="font-semibold tabular-nums">{formatNumber(row.count, language)}</span>
            <span className="w-12 text-end text-muted-foreground tabular-nums">
              {formatShare(row.count, schools.total, language)}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Every school of the organization by lifecycle status (`GET /organizations/{id}/dashboard`). */
export function SchoolStatusBreakdown() {
  const { t, i18n } = useTranslation('organization');
  const language = i18n.resolvedLanguage ?? i18n.language;
  const counts = useDashboardCounts();
  const schools = counts.data?.schools;

  return (
    <DashboardPanel
      headingId="dashboard-school-status"
      title={t('dashboard.status.title')}
      description={t('dashboard.status.description')}
      busy={counts.isFetching && !counts.isPending}
      aside={
        schools ? (
          <span className="text-sm text-muted-foreground">
            {t('dashboard.status.total', { total: formatNumber(schools.total, language) })}
          </span>
        ) : null
      }
    >
      {schools ? (
        schools.total === 0 ? (
          <EmptyState
            icon={School}
            className="py-8"
            title={t('dashboard.status.emptyTitle')}
            description={t('dashboard.status.emptyDescription')}
          />
        ) : (
          <Breakdown schools={schools} language={language} />
        )
      ) : counts.isError ? (
        <PanelError
          error={counts.error}
          retrying={counts.isFetching}
          onRetry={() => void counts.refetch()}
        />
      ) : (
        <div role="status" className="space-y-5">
          <span className="sr-only">{t('dashboard.loading')}</span>
          <Skeleton className="h-3 w-full rounded-full" />
          {[0, 1, 2, 3].map((row) => (
            <Skeleton key={row} className="h-5 w-full" />
          ))}
        </div>
      )}
    </DashboardPanel>
  );
}
