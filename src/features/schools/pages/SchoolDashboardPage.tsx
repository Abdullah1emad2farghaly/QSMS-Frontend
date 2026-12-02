import { RefreshCw, RotateCw } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { ErrorState } from '@/components/feedback';
import { PageContainer, PageHeader } from '@/components/shared';
import { Alert, Button, Skeleton } from '@/components/ui';
import { useAuth } from '@/features/auth';
import { getErrorMessage } from '@/lib/api';
import { formatCalendarDate, formatTimeInZone } from '@/lib/utils/format-date';

import { ActiveSchoolUnavailable } from '../components/ActiveSchoolUnavailable';
import { AttendancePanel } from '../components/dashboard/AttendancePanel';
import { SchoolAtAGlance } from '../components/dashboard/SchoolAtAGlance';
import { SchoolStatusBadge } from '../components/SchoolStatusBadge';
import { useActiveSchoolId } from '../hooks/useActiveSchool';
import { useSchoolDashboard } from '../hooks/useSchoolDashboard';
import { isActiveSchoolUnavailable, isDashboardOf } from '../utils/school-dashboard';

function DashboardSkeleton() {
  const { t } = useTranslation('schools');
  return (
    <div role="status" className="space-y-6">
      <span className="sr-only">{t('dashboard.loading')}</span>
      <div className="grid grid-cols-1 gap-px overflow-hidden rounded-2xl border border-border bg-border sm:grid-cols-2 lg:grid-cols-4">
        {[0, 1, 2, 3].map((cell) => (
          <div key={cell} className="flex gap-4 bg-surface px-5 py-5">
            <Skeleton className="size-10 rounded-xl" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-8 w-14" />
            </div>
          </div>
        ))}
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        {[0, 1].map((panel) => (
          <div
            key={panel}
            className="flex items-center gap-6 rounded-2xl border border-border bg-surface p-5"
          >
            <Skeleton className="size-36 shrink-0 rounded-full" />
            <div className="flex-1 space-y-3">
              {[0, 1, 2].map((row) => (
                <Skeleton key={row} className="h-5 w-full" />
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * Home of the School Manager: the general counts and TODAY's attendance of the
 * session's ACTIVE school, from `GET /schools/{id}/dashboard` only. The business
 * date and times come from the API (its timezone), never from this device's clock;
 * figures are labelled with the moment they were computed, and figures that
 * could not be refreshed are flagged rather than passed off as current.
 */
export default function SchoolDashboardPage() {
  const { t, i18n } = useTranslation('schools');
  const language = i18n.resolvedLanguage ?? i18n.language;
  const { session } = useAuth();
  const schoolId = useActiveSchoolId();
  const dashboard = useSchoolDashboard();
  const { data, error, isError, isFetching, refetch } = dashboard;

  if (
    schoolId === null ||
    isActiveSchoolUnavailable(error) ||
    (data && !isDashboardOf(data, schoolId))
  ) {
    return <ActiveSchoolUnavailable />;
  }

  // The confirmed session already names the school; the API's name wins once loaded.
  const title = data?.school.name ?? session?.activeEntity?.name ?? t('dashboard.title');
  const asOf = data ? formatTimeInZone(data.generatedAt, language, data.timeZone) : null;

  const refreshButton = (
    <Button variant="secondary" size="sm" onClick={() => void refetch()} loading={isFetching}>
      {isFetching ? null : <RefreshCw aria-hidden className="size-3.5" />}
      {t('dashboard.refresh')}
    </Button>
  );

  return (
    <PageContainer>
      <PageHeader
        title={title}
        meta={
          data ? (
            <>
              <SchoolStatusBadge status={data.school.status} />
              <span
                dir="ltr"
                className="rounded-md bg-muted px-2 py-0.5 font-mono text-xs text-muted-foreground"
              >
                {data.school.code}
              </span>
            </>
          ) : null
        }
        description={
          data
            ? t('dashboard.dayOf', { date: formatCalendarDate(data.date, language) })
            : t('dashboard.description')
        }
        actions={
          <div className="flex flex-wrap items-center gap-3">
            {data && asOf ? (
              <p className="text-xs text-muted-foreground">
                <time dateTime={data.generatedAt}>{t('dashboard.asOf', { time: asOf })}</time>
              </p>
            ) : null}
            {data || !isError ? refreshButton : null}
          </div>
        }
      />

      {data ? (
        <div aria-busy={isFetching || undefined} className="space-y-6">
          {isError ? (
            // A failed refresh keeps the last figures, labelled with when they were computed.
            <Alert
              tone="warning"
              title={t('dashboard.staleTitle', { time: asOf })}
              action={
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => void refetch()}
                  loading={isFetching}
                >
                  {isFetching ? null : <RotateCw aria-hidden className="size-3.5" />}
                  {t('actions.retry', { ns: 'common' })}
                </Button>
              }
            >
              {getErrorMessage(error)}
            </Alert>
          ) : null}

          <SchoolAtAGlance statistics={data.statistics} language={language} />

          <div className="grid gap-6 lg:grid-cols-2">
            <AttendancePanel
              audience="teachers"
              attendance={data.teacherAttendance}
              language={language}
              busy={isFetching}
            />
            <AttendancePanel
              audience="students"
              attendance={data.studentAttendance}
              language={language}
              busy={isFetching}
            />
          </div>

          <p className="text-xs text-pretty text-muted-foreground">
            {t('dashboard.footnote')}{' '}
            <span dir="ltr" className="font-mono">
              {data.timeZone}
            </span>
          </p>
        </div>
      ) : isError ? (
        <div className="rounded-2xl border border-border bg-surface shadow-card">
          <ErrorState
            fullScreen={false}
            title={t('dashboard.errorTitle')}
            description={getErrorMessage(error)}
            action={
              <Button variant="secondary" onClick={() => void refetch()} loading={isFetching}>
                {isFetching ? null : <RotateCw aria-hidden className="size-4" />}
                {t('actions.retry', { ns: 'common' })}
              </Button>
            }
          />
        </div>
      ) : (
        <DashboardSkeleton />
      )}
    </PageContainer>
  );
}
