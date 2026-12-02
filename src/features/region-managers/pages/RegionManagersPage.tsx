import type { ColumnDef } from '@tanstack/react-table';
import { MapPinned, RotateCw, UserMinus, UserPlus } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router';

import { EmptyState } from '@/components/feedback';
import { PageContainer, PageHeader } from '@/components/shared';
import { Alert, Badge, Button, DataTable, Pagination, Skeleton } from '@/components/ui';
import {
  isOrganizationUnavailable,
  OrganizationUnavailable,
  useActiveOrganization,
} from '@/features/organizations';
import { getErrorMessage } from '@/lib/api';
import { formatDate } from '@/lib/utils/format-date';
import { formatNumber } from '@/lib/utils/format-number';

import {
  AreaCell,
  AssignmentArea,
  AssignmentPerson,
  PersonCell,
} from '../components/AssignmentCells';
import { AssignmentLabelsContext } from '../hooks/assignment-labels-context';
import { AssignRegionManagerDialog } from '../components/AssignRegionManagerDialog';
import { RevokeRegionManagerDialog } from '../components/RevokeRegionManagerDialog';
import { useAssignmentLabels } from '../hooks/useAssignmentLabels';
import { useRegionManagerHistory, useRegionManagers } from '../hooks/useRegionManagers';
import type { RegionManagerAssignment } from '../types/region-manager.types';

function QueryError({
  title,
  error,
  onRetry,
  retrying,
}: {
  title: string;
  error: unknown;
  onRetry: () => void;
  retrying: boolean;
}) {
  const { t } = useTranslation('managers');
  return (
    <Alert
      tone="danger"
      title={title}
      action={
        <Button variant="secondary" size="sm" loading={retrying} onClick={onRetry}>
          {retrying ? null : <RotateCw aria-hidden className="size-3.5" />}
          {t('actions.retry', { ns: 'common' })}
        </Button>
      }
    >
      {getErrorMessage(error)}
    </Alert>
  );
}

/**
 * Region Managers of the ACTIVE organization: who oversees which area, the
 * full history, and the two operations the API offers (assign, end).
 */
export default function RegionManagersPage() {
  const { t, i18n } = useTranslation('managers');
  const language = i18n.resolvedLanguage ?? i18n.language;
  const organization = useActiveOrganization();
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedPage = Number.parseInt(searchParams.get('page') ?? '', 10);
  const page = Number.isInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1;

  const active = useRegionManagers(page);
  const history = useRegionManagerHistory();
  const [assignOpen, setAssignOpen] = useState(false);
  const [ending, setEnding] = useState<RegionManagerAssignment | null>(null);
  const [endOpen, setEndOpen] = useState(false);

  const assignments = useMemo(
    () => [...(active.data?.items ?? []), ...(history.data ?? [])],
    [active.data, history.data],
  );
  const labels = useAssignmentLabels(assignments);
  // The API lists the history oldest first; the most recent reads first here.
  const ended = useMemo(
    () => (history.data ?? []).filter((item) => !item.active).toReversed(),
    [history.data],
  );

  const personName = (assignment: RegionManagerAssignment) => {
    const person = labels.person(assignment.userId);
    return person?.fullName ?? person?.phone ?? t('accountNotListed');
  };
  const areaName = (assignment: RegionManagerAssignment) =>
    labels.area(assignment.administrativeUnitId)?.name ?? t('areaUnavailable');

  const columns = useMemo<ColumnDef<RegionManagerAssignment, unknown>[]>(
    () => [
      {
        id: 'person',
        header: t('columns.person'),
        cell: ({ row }) => <AssignmentPerson userId={row.original.userId} />,
      },
      {
        id: 'area',
        header: t('columns.area'),
        cell: ({ row }) => <AssignmentArea unitId={row.original.administrativeUnitId} />,
      },
      {
        id: 'since',
        header: t('columns.since'),
        cell: ({ row }) => (
          <time dateTime={row.original.assignedAt} className="text-muted-foreground">
            {formatDate(row.original.assignedAt, language)}
          </time>
        ),
      },
      {
        id: 'actions',
        header: t('columns.actions'),
        cell: ({ row }) => (
          <Button
            size="sm"
            variant="danger-outline"
            onClick={() => {
              setEnding(row.original);
              setEndOpen(true);
            }}
          >
            <UserMinus aria-hidden className="size-3.5" />
            {t('revoke.open')}
          </Button>
        ),
      },
    ],
    // Stable columns: names reach the cells through AssignmentLabelsContext.
    [t, language],
  );

  if (isOrganizationUnavailable(active.error)) return <OrganizationUnavailable />;

  const total = active.data?.meta.total;
  const countryId = organization.data?.countryId;

  return (
    <PageContainer>
      <PageHeader
        title={t('title')}
        description={t('description')}
        actions={
          <Button disabled={!countryId} onClick={() => setAssignOpen(true)}>
            <UserPlus aria-hidden className="size-4" />
            {t('assign.open')}
          </Button>
        }
      />

      <AssignmentLabelsContext.Provider value={labels}>
        <div className="space-y-8">
          <section aria-labelledby="region-active" className="space-y-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 id="region-active" className="text-base font-semibold">
                {t('activeTitle')}
              </h2>
              {total !== undefined ? (
                <p className="text-sm text-muted-foreground">
                  {t('activeCount', { count: total, formatted: formatNumber(total, language) })}
                </p>
              ) : null}
            </div>

            {active.isError && !active.data ? (
              <QueryError
                title={t('activeError')}
                error={active.error}
                retrying={active.isFetching}
                onRetry={() => void active.refetch()}
              />
            ) : (
              <DataTable
                columns={columns}
                data={active.data?.items ?? []}
                getRowId={(assignment) => assignment.id}
                caption={t('activeTitle')}
                loading={active.isPending}
                className={active.isPlaceholderData ? 'opacity-60 transition-opacity' : undefined}
                empty={
                  <EmptyState
                    icon={MapPinned}
                    title={t('emptyTitle')}
                    description={t('emptyDescription')}
                  />
                }
              />
            )}

            {active.data ? (
              <Pagination
                page={page}
                totalPages={active.data.meta.totalPages}
                total={active.data.meta.total}
                disabled={active.isFetching}
                onPageChange={(next) =>
                  setSearchParams(next > 1 ? { page: String(next) } : {}, { replace: true })
                }
              />
            ) : null}
          </section>

          <section aria-labelledby="region-history" className="space-y-4">
            <h2 id="region-history" className="text-base font-semibold">
              {t('historyTitle')}
            </h2>
            {history.isError ? (
              <QueryError
                title={t('historyError')}
                error={history.error}
                retrying={history.isFetching}
                onRetry={() => void history.refetch()}
              />
            ) : history.isPending ? (
              <div role="status" className="space-y-2">
                <span className="sr-only">{t('loading')}</span>
                <Skeleton className="h-14 rounded-xl" />
                <Skeleton className="h-14 rounded-xl" />
              </div>
            ) : ended.length === 0 ? (
              <p className="text-sm text-muted-foreground">{t('historyEmpty')}</p>
            ) : (
              <ol className="divide-y divide-border rounded-2xl border border-border bg-surface">
                {ended.map((assignment) => (
                  <li
                    key={assignment.id}
                    className="grid gap-2 px-4 py-3 text-sm sm:grid-cols-[1fr_1fr_auto] sm:items-center sm:gap-4"
                  >
                    <PersonCell
                      person={labels.person(assignment.userId)}
                      loading={labels.peopleLoading}
                    />
                    <AreaCell
                      area={labels.area(assignment.administrativeUnitId)}
                      loading={labels.areaLoading(assignment.administrativeUnitId)}
                    />
                    <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                      <Badge>{t('ended')}</Badge>
                      {t('period', {
                        from: formatDate(assignment.assignedAt, language),
                        to: assignment.revokedAt
                          ? formatDate(assignment.revokedAt, language)
                          : t('unknownEnd'),
                      })}
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </section>
        </div>
      </AssignmentLabelsContext.Provider>

      {countryId ? (
        <AssignRegionManagerDialog
          countryId={countryId}
          open={assignOpen}
          onOpenChange={setAssignOpen}
        />
      ) : null}
      {ending ? (
        <RevokeRegionManagerDialog
          assignment={ending}
          personName={personName(ending)}
          areaName={areaName(ending)}
          open={endOpen}
          onOpenChange={setEndOpen}
        />
      ) : null}
    </PageContainer>
  );
}
