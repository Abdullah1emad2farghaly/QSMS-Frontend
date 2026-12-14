import type { ColumnDef } from '@tanstack/react-table';
import { History, RotateCcw, RotateCw } from 'lucide-react';
import { useCallback, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useSearchParams } from 'react-router';

import { EmptyState } from '@/components/feedback';
import { PageContainer, PageHeader } from '@/components/shared';
import {
  Alert,
  Button,
  Combobox,
  DataTable,
  FormField,
  Input,
  Pagination,
  type ComboboxOption,
} from '@/components/ui';
import {
  isOrganizationUnavailable,
  OrganizationUnavailable,
  OrganizationUserPicker,
  useActiveOrganizationId,
  type OrganizationUser,
} from '@/features/organizations';
import { SchoolPicker, type School } from '@/features/schools';
import { getErrorMessage } from '@/lib/api';
import { formatDateTime, formatRelativeTime } from '@/lib/utils/format-date';
import { formatNumber } from '@/lib/utils/format-number';

import { toActivityQuery } from '../api/activity.api';
import {
  ActionBadge,
  ActivitySentence,
  ActorName,
  EntityTypeLabel,
} from '../components/ActivityLabels';
import { ActivityRecordDialog } from '../components/ActivityRecordDialog';
import { useActivityLog } from '../hooks/useActivity';
import {
  AUDIT_ACTIONS,
  type ActivityFilters,
  type ActivitySort,
  type AuditRecord,
} from '../types/activity.types';

const DEFAULT_FILTERS: ActivityFilters = {
  actions: [],
  actorUserId: null,
  schoolId: null,
  from: '',
  to: '',
  sort: '-timestamp',
};
const SORTS: readonly ActivitySort[] = ['-timestamp', 'timestamp'];
/** The record whose details are open lives in the address (`?record=`), so it can be shared. */
const RECORD_PARAM = 'record';
const recordHref = (id: string) => `?${RECORD_PARAM}=${encodeURIComponent(id)}`;

/**
 * The audit trail of the ACTIVE organization (`GET /audit-logs`), filtered and
 * paged by the API. Only documented filters are offered: there is no free-text
 * search, and module / entity type have no documented values to choose from.
 */
export default function ActivityLogPage() {
  const { t, i18n } = useTranslation('activity');
  const language = i18n.resolvedLanguage ?? i18n.language;
  const organizationId = useActiveOrganizationId();
  const [filters, setFilters] = useState<ActivityFilters>(DEFAULT_FILTERS);
  const [actor, setActor] = useState<OrganizationUser | null>(null);
  const [school, setSchool] = useState<School | null>(null);
  const [page, setPage] = useState(1);
  const [searchParams, setSearchParams] = useSearchParams();
  const openRecord = searchParams.get(RECORD_PARAM);

  const update = useCallback((patch: Partial<ActivityFilters>) => {
    setFilters((current) => ({ ...current, ...patch }));
    setPage(1);
  }, []);

  const datesInvalid = filters.from !== '' && filters.to !== '' && filters.from > filters.to;
  const query = useMemo(
    () => toActivityQuery(organizationId ?? '', filters, page),
    [organizationId, filters, page],
  );
  const log = useActivityLog(query, { enabled: !datesInvalid });
  const data = log.data;
  const filtered =
    filters.actions.length > 0 ||
    filters.actorUserId !== null ||
    filters.schoolId !== null ||
    filters.from !== '' ||
    filters.to !== '';

  const actionOptions = useMemo<ComboboxOption[]>(
    () => AUDIT_ACTIONS.map((action) => ({ value: action, label: t(`actions.${action}`) })),
    [t],
  );
  const sortOptions = useMemo<ComboboxOption[]>(
    () => SORTS.map((sort) => ({ value: sort, label: t(`sort.${sort}`) })),
    [t],
  );

  const columns = useMemo<ColumnDef<AuditRecord, unknown>[]>(
    () => [
      {
        id: 'when',
        header: t('columns.when'),
        cell: ({ row }) => (
          <Link
            to={recordHref(row.original.id)}
            className="rounded-sm font-medium hover:text-primary hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            aria-label={t('details.open', {
              time: formatDateTime(row.original.timestamp, language),
            })}
          >
            <time
              dateTime={row.original.timestamp}
              title={formatDateTime(row.original.timestamp, language)}
            >
              {formatRelativeTime(row.original.timestamp, language)}
            </time>
          </Link>
        ),
      },
      {
        id: 'actor',
        header: t('columns.actor'),
        cell: ({ row }) => <ActorName record={row.original} />,
      },
      {
        id: 'action',
        header: t('columns.action'),
        cell: ({ row }) => <ActionBadge record={row.original} />,
      },
      {
        id: 'event',
        header: t('columns.event'),
        // The API's own sentence (0.84.0), with names; then the record type and the school.
        cell: ({ row }) => (
          <div className="min-w-0 max-w-prose space-y-1">
            <p>
              <ActivitySentence record={row.original} />
            </p>
            <p className="flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
              <span>
                <EntityTypeLabel record={row.original} />
              </span>
              {row.original.schoolName ? (
                <span>{t('details.inSchool', { school: row.original.schoolName })}</span>
              ) : null}
            </p>
          </div>
        ),
      },
    ],
    [t, language],
  );

  if (isOrganizationUnavailable(log.error)) return <OrganizationUnavailable />;

  const reset = () => {
    setFilters(DEFAULT_FILTERS);
    setActor(null);
    setSchool(null);
    setPage(1);
  };

  return (
    <PageContainer>
      <PageHeader title={t('title')} description={t('description')} />
      <div className="space-y-5">
        <section
          aria-label={t('filters.label')}
          className="space-y-4 rounded-2xl border border-border bg-surface p-5 shadow-card"
        >
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            <FormField label={t('filters.actions')}>
              {(control) => (
                <Combobox
                  {...control}
                  multiple
                  clearable
                  value={filters.actions}
                  onChange={(values) =>
                    update({ actions: AUDIT_ACTIONS.filter((action) => values.includes(action)) })
                  }
                  options={actionOptions}
                  placeholder={t('filters.anyAction')}
                />
              )}
            </FormField>
            <FormField label={t('filters.actor')} hint={t('filters.actorHint')}>
              {(control) => (
                <OrganizationUserPicker
                  {...control}
                  value={actor}
                  onChange={(next) => {
                    setActor(next);
                    update({ actorUserId: next?.id ?? null });
                  }}
                  placeholder={t('filters.anyone')}
                />
              )}
            </FormField>
            <FormField label={t('filters.school')}>
              {(control) => (
                <SchoolPicker
                  {...control}
                  value={school}
                  onChange={(next) => {
                    setSchool(next);
                    update({ schoolId: next?.id ?? null });
                  }}
                  placeholder={t('filters.anySchool')}
                />
              )}
            </FormField>
            <FormField label={t('filters.from')}>
              {(control) => (
                <Input
                  {...control}
                  type="date"
                  value={filters.from}
                  max={filters.to || undefined}
                  onChange={(event) => update({ from: event.target.value })}
                />
              )}
            </FormField>
            <FormField
              label={t('filters.to')}
              error={datesInvalid ? t('filters.toBeforeFrom') : undefined}
            >
              {(control) => (
                <Input
                  {...control}
                  type="date"
                  value={filters.to}
                  min={filters.from || undefined}
                  onChange={(event) => update({ to: event.target.value })}
                />
              )}
            </FormField>
            <FormField label={t('filters.sort')}>
              {(control) => (
                <Combobox
                  {...control}
                  value={filters.sort}
                  onChange={(value) =>
                    update({ sort: SORTS.find((sort) => sort === value) ?? '-timestamp' })
                  }
                  options={sortOptions}
                />
              )}
            </FormField>
          </div>
          {filtered ? (
            <Button variant="ghost" size="sm" onClick={reset}>
              <RotateCcw aria-hidden className="size-3.5" />
              {t('filters.reset')}
            </Button>
          ) : null}
        </section>

        <p className="text-sm text-muted-foreground" aria-live="polite">
          {data
            ? t('count', {
                count: data.meta.total,
                formatted: formatNumber(data.meta.total, language),
              })
            : null}
        </p>

        {datesInvalid ? null : log.isError && !data ? (
          <Alert
            tone="danger"
            title={t('error')}
            action={
              <Button
                variant="secondary"
                size="sm"
                loading={log.isFetching}
                onClick={() => void log.refetch()}
              >
                {log.isFetching ? null : <RotateCw aria-hidden className="size-3.5" />}
                {t('actions.retry', { ns: 'common' })}
              </Button>
            }
          >
            {getErrorMessage(log.error)}
          </Alert>
        ) : (
          <>
            <DataTable
              columns={columns}
              data={data?.items ?? []}
              getRowId={(record) => record.id}
              getRowHref={(record) => recordHref(record.id)}
              caption={t('caption')}
              loading={log.isPending}
              className={log.isPlaceholderData ? 'opacity-60 transition-opacity' : undefined}
              empty={
                <EmptyState
                  icon={History}
                  title={filtered ? t('noMatchTitle') : t('emptyTitle')}
                  description={filtered ? t('noMatchDescription') : t('emptyDescription')}
                />
              }
            />
            {data ? (
              <Pagination
                page={page}
                totalPages={data.meta.totalPages}
                total={data.meta.total}
                disabled={log.isFetching}
                onPageChange={setPage}
              />
            ) : null}
          </>
        )}
      </div>

      <ActivityRecordDialog
        id={openRecord}
        onClose={() => {
          const next = new URLSearchParams(searchParams);
          next.delete(RECORD_PARAM);
          setSearchParams(next, { replace: true });
        }}
      />
    </PageContainer>
  );
}
