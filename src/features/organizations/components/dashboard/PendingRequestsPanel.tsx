import { Inbox, MapPin } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { EmptyState } from '@/components/feedback';
import { Badge, Skeleton } from '@/components/ui';
import { formatDateTime, formatRelativeTime } from '@/lib/utils/format-date';
import { formatNumber } from '@/lib/utils/format-number';

import { ORGANIZATION_ROUTES } from '../../constants/routes';
import { usePendingSchoolRequests } from '../../hooks/useDashboard';
import type { SchoolRequestSummary } from '../../types/dashboard.types';
import { DashboardPanel, PanelError } from './DashboardPanel';

function RequestRow({ request, language }: { request: SchoolRequestSummary; language: string }) {
  const { t } = useTranslation('organization');
  const place = [request.administrativeUnit?.name, request.villageName]
    .filter(Boolean)
    .join(t('dashboard.requests.placeSeparator'));

  return (
    <li className="flex items-start gap-3 py-3 first:pt-0 last:pb-0">
      <div className="min-w-0 flex-1 space-y-1">
        <p className="truncate text-sm font-medium">
          <Link
            to={ORGANIZATION_ROUTES.schoolRequest(request.id)}
            className="rounded-sm hover:text-primary hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          >
            {request.name}
          </Link>
        </p>
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
          <bdi dir="ltr" className="tabular-nums">
            {request.code}
          </bdi>
          {place ? (
            <span className="inline-flex min-w-0 items-center gap-1">
              <MapPin aria-hidden className="size-3 shrink-0" />
              <span className="truncate">{place}</span>
            </span>
          ) : null}
          {request.applicantName ? (
            <span>{t('dashboard.requests.submittedBy', { name: request.applicantName })}</span>
          ) : null}
        </p>
      </div>
      <time
        dateTime={request.createdAt}
        title={formatDateTime(request.createdAt, language)}
        className="shrink-0 text-xs whitespace-nowrap text-muted-foreground"
      >
        {formatRelativeTime(request.createdAt, language)}
      </time>
    </li>
  );
}

/**
 * The newest school requests awaiting a decision (`GET /schools`, PENDING,
 * newest first), each opening its review page.
 */
export function PendingRequestsPanel() {
  const { t, i18n } = useTranslation('organization');
  const language = i18n.resolvedLanguage ?? i18n.language;
  const requests = usePendingSchoolRequests();
  const page = requests.data;
  const remaining = page ? Math.max(page.meta.total - page.items.length, 0) : 0;

  return (
    <DashboardPanel
      headingId="dashboard-requests"
      title={t('dashboard.requests.title')}
      description={t('dashboard.requests.description')}
      busy={requests.isFetching && !requests.isPending}
      aside={
        page && page.meta.total > 0 ? (
          <Badge tone="warning">
            {t('dashboard.requests.waiting', {
              count: page.meta.total,
              formatted: formatNumber(page.meta.total, language),
            })}
          </Badge>
        ) : null
      }
      footer={
        page && page.items.length > 0 ? (
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
            <Link
              to={ORGANIZATION_ROUTES.SCHOOL_REQUESTS}
              className="font-medium text-primary underline-offset-4 hover:underline focus-visible:rounded-sm focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            >
              {t('dashboard.requests.viewAll')}
            </Link>
            {remaining > 0 ? (
              <span className="font-medium text-foreground">
                {t('dashboard.requests.more', {
                  count: remaining,
                  formatted: formatNumber(remaining, language),
                })}
              </span>
            ) : null}
          </div>
        ) : undefined
      }
    >
      {page ? (
        page.items.length === 0 ? (
          <EmptyState
            icon={Inbox}
            className="py-8"
            title={t('dashboard.requests.emptyTitle')}
            description={t('dashboard.requests.emptyDescription')}
          />
        ) : (
          <ul className="divide-y divide-border">
            {page.items.map((request) => (
              <RequestRow key={request.id} request={request} language={language} />
            ))}
          </ul>
        )
      ) : requests.isError ? (
        <PanelError
          error={requests.error}
          retrying={requests.isFetching}
          onRetry={() => void requests.refetch()}
        />
      ) : (
        <div role="status" className="space-y-4">
          <span className="sr-only">{t('dashboard.loading')}</span>
          {[0, 1, 2].map((row) => (
            <div key={row} className="space-y-2">
              <Skeleton className="h-4 w-2/3" />
              <Skeleton className="h-3 w-1/3" />
            </div>
          ))}
        </div>
      )}
    </DashboardPanel>
  );
}
