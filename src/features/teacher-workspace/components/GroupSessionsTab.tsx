import type { ColumnDef } from '@tanstack/react-table';
import { CalendarX2, Info, RotateCw, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { EmptyState } from '@/components/feedback';
import {
  Alert,
  Button,
  Combobox,
  DataTable,
  FormField,
  Pagination,
  type ComboboxOption,
} from '@/components/ui';
import {
  BUSINESS_TIME_ZONE,
  CLASS_SESSION_STATUSES,
  ClassSessionBadge,
  type ClassSession,
  type ClassSessionStatus,
  type GroupWithSessionState,
  type SessionSort,
} from '@/features/groups';
import { getErrorMessage } from '@/lib/api';
import { formatCalendarDate, formatTimeInZone } from '@/lib/utils/format-date';
import { formatNumber } from '@/lib/utils/format-number';

import { GROUP_PAGE_SIZE } from '../constants/query-keys';
import { TEACHER_AREA_ROUTES } from '../constants/routes';
import { useGroupSessions } from '../hooks/useTeacherGroup';
import { GROUP_SESSION_SORTS } from '../types/teacher-workspace.types';
import { SessionCancellationNote } from './SessionCancellationNote';

/**
 * The group's class sessions (`GET /sessions/groups/{id}`), newest first,
 * filtered by status and sorted on the server, each opening its page. Dates
 * and times are the business zone's. The list refreshes every minute.
 */
export function GroupSessionsTab({ group }: { group: GroupWithSessionState }) {
  const { t, i18n } = useTranslation('teacherWorkspace');
  const language = i18n.resolvedLanguage ?? i18n.language;
  const [page, setPage] = useState(1);
  const [sort, setSort] = useState<SessionSort>('-scheduledStart');
  const [statuses, setStatuses] = useState<ClassSessionStatus[]>([]);
  const params = useMemo(
    () => ({ page, pageSize: GROUP_PAGE_SIZE, sort, statuses }),
    [page, sort, statuses],
  );
  const sessions = useGroupSessions(group.id, params);
  const data = sessions.data;
  const filtered = statuses.length > 0;

  // A page past the end (e.g. after a filter shortened the list) moves back to the last one.
  const lastPage = data?.meta.totalPages ?? 0;
  useEffect(() => {
    if (!sessions.isPlaceholderData && lastPage > 0 && page > lastPage) setPage(lastPage);
  }, [lastPage, page, sessions.isPlaceholderData]);

  const statusOptions = useMemo<ComboboxOption[]>(
    () =>
      CLASS_SESSION_STATUSES.map((status) => ({
        value: status,
        label: t(`sessions.status.${status}`, { ns: 'groups' }),
      })),
    [t],
  );
  const sortOptions = useMemo<ComboboxOption[]>(
    () =>
      GROUP_SESSION_SORTS.map((value) => ({
        value,
        label: t(`sessions.sort.${value}`, { ns: 'groups' }),
      })),
    [t],
  );

  const columns = useMemo<ColumnDef<ClassSession, unknown>[]>(() => {
    const time = (iso: string) =>
      formatTimeInZone(iso, language, BUSINESS_TIME_ZONE, { zoneName: false });
    return [
      {
        id: 'date',
        header: t('sessions.columns.date', { ns: 'groups' }),
        cell: ({ row }) => (
          <div className="min-w-0">
            <Link
              to={TEACHER_AREA_ROUTES.session(row.original.groupId, row.original.id)}
              className="font-medium text-foreground hover:text-primary hover:underline focus-visible:rounded-sm focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            >
              <time dateTime={row.original.occurrenceDate}>
                {formatCalendarDate(row.original.occurrenceDate, language, 'medium')}
              </time>
            </Link>
            <p className="text-xs text-muted-foreground tabular-nums">
              {t('schedule.range', {
                ns: 'groups',
                start: time(row.original.scheduledStart),
                end: time(row.original.scheduledEnd),
              })}
            </p>
          </div>
        ),
      },
      {
        id: 'status',
        header: t('sessions.columns.status', { ns: 'groups' }),
        cell: ({ row }) => (
          <div className="space-y-1">
            <ClassSessionBadge status={row.original.status} />
            <SessionCancellationNote session={row.original} />
          </div>
        ),
      },
    ];
  }, [t, language]);

  const total = data?.meta.total;

  return (
    <div className="space-y-4">
      <p className="flex items-start gap-2 text-sm text-pretty text-muted-foreground">
        <Info aria-hidden className="mt-0.5 size-4 shrink-0" />
        {t('group.sessions.intro')}
      </p>

      <div className="space-y-3">
        <div className="grid gap-3 sm:grid-cols-2 lg:max-w-2xl">
          <FormField label={t('sessions.filters.status', { ns: 'groups' })}>
            {(control) => (
              <Combobox
                {...control}
                multiple
                clearable
                value={statuses}
                onChange={(values) => {
                  setStatuses(CLASS_SESSION_STATUSES.filter((status) => values.includes(status)));
                  setPage(1);
                }}
                options={statusOptions}
                placeholder={t('sessions.filters.anyStatus', { ns: 'groups' })}
              />
            )}
          </FormField>
          <FormField label={t('sessions.filters.sort', { ns: 'groups' })}>
            {(control) => (
              <Combobox
                {...control}
                value={sort}
                onChange={(value) => {
                  setSort(
                    GROUP_SESSION_SORTS.find((candidate) => candidate === value) ??
                      '-scheduledStart',
                  );
                  setPage(1);
                }}
                options={sortOptions}
              />
            )}
          </FormField>
        </div>
        {filtered ? (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setStatuses([]);
              setPage(1);
            }}
          >
            <X aria-hidden className="size-3.5" />
            {t('sessions.filters.clear', { ns: 'groups' })}
          </Button>
        ) : null}
      </div>

      <p className="text-sm text-muted-foreground" aria-live="polite">
        {total === undefined
          ? null
          : t('sessions.count', {
              ns: 'groups',
              count: total,
              formatted: formatNumber(total, language),
            })}
      </p>

      {sessions.isError && !data ? (
        <Alert
          tone="danger"
          title={t('sessions.error', { ns: 'groups' })}
          action={
            <Button
              variant="secondary"
              size="sm"
              loading={sessions.isFetching}
              onClick={() => void sessions.refetch()}
            >
              {sessions.isFetching ? null : <RotateCw aria-hidden className="size-3.5" />}
              {t('actions.retry', { ns: 'common' })}
            </Button>
          }
        >
          {getErrorMessage(sessions.error)}
        </Alert>
      ) : (
        <DataTable
          columns={columns}
          // The path names the group; anything else in the answer is not shown.
          data={(data?.items ?? []).filter((session) => session.groupId === group.id)}
          getRowId={(session) => session.id}
          getRowHref={(session) => TEACHER_AREA_ROUTES.session(session.groupId, session.id)}
          caption={t('sessions.caption', { ns: 'groups', name: group.name })}
          loading={sessions.isPending}
          className={sessions.isPlaceholderData ? 'opacity-60 transition-opacity' : undefined}
          empty={
            <EmptyState
              icon={CalendarX2}
              title={
                filtered
                  ? t('sessions.noMatchTitle', { ns: 'groups' })
                  : t('sessions.emptyTitle', { ns: 'groups' })
              }
              description={filtered ? undefined : t('sessions.emptyDescription', { ns: 'groups' })}
            />
          }
        />
      )}

      {data ? (
        <Pagination
          page={page}
          totalPages={data.meta.totalPages}
          total={data.meta.total}
          disabled={sessions.isFetching}
          onPageChange={setPage}
        />
      ) : null}
    </div>
  );
}
