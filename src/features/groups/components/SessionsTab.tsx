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
import { SCHOOL_AREA_ROUTES } from '@/features/schools';
import { useSchoolTeachers } from '@/features/teachers';
import { getErrorMessage } from '@/lib/api';
import { formatCalendarDate, formatTimeInZone } from '@/lib/utils/format-date';
import { formatNumber } from '@/lib/utils/format-number';

import { useGroupSessions } from '../hooks/useSchedule';
import {
  BUSINESS_TIME_ZONE,
  CLASS_SESSION_STATUSES,
  type ClassSession,
  type ClassSessionStatus,
  type Group,
  type SessionSort,
} from '../types/group.types';
import { ClassSessionBadge } from './GroupBadges';

const SESSION_PAGE_SIZE = 20;
const SESSION_SORTS: readonly SessionSort[] = ['-scheduledStart', 'scheduledStart'];

/** Why a cancelled session was cancelled, from the API's own fields only. */
function CancellationNote({ session }: { session: ClassSession }) {
  const { t } = useTranslation('groups');
  if (session.status !== 'CANCELLED') return null;
  if (session.cancelSource === 'TEACHER') {
    return (
      <p className="text-xs text-pretty text-muted-foreground">
        {t('sessions.cancelledByTeacher', { reason: session.cancelReason ?? '' })}
      </p>
    );
  }
  if (session.cancelSource === 'SCHEDULE_SLOT_RETIRED') {
    return (
      <p className="text-xs text-pretty text-muted-foreground">
        {session.slotRetireReason
          ? t(`sessions.cancelledBySlot.${session.slotRetireReason}`)
          : t('sessions.cancelledBySystem')}
      </p>
    );
  }
  return null;
}

/**
 * The group's class sessions (`GET /sessions/groups/{id}`), newest first,
 * filtered by status and sorted on the server. Read only: the system creates
 * them from the schedule and moves them through their states, and only the
 * Teacher may cancel one. Dates and times are in the business zone.
 */
export function SessionsTab({ group }: { group: Group }) {
  const { t, i18n } = useTranslation('groups');
  const language = i18n.resolvedLanguage ?? i18n.language;
  const [page, setPage] = useState(1);
  const [sort, setSort] = useState<SessionSort>('-scheduledStart');
  const [statuses, setStatuses] = useState<ClassSessionStatus[]>([]);
  const params = useMemo(
    () => ({ page, pageSize: SESSION_PAGE_SIZE, sort, statuses }),
    [page, sort, statuses],
  );
  const sessions = useGroupSessions(group.id, params);
  const teachers = useSchoolTeachers();
  const data = sessions.data;
  const filtered = statuses.length > 0;

  const lastPage = data?.meta.totalPages ?? 0;
  useEffect(() => {
    if (!sessions.isPlaceholderData && lastPage > 0 && page > lastPage) setPage(lastPage);
  }, [lastPage, page, sessions.isPlaceholderData]);

  const statusOptions = useMemo<ComboboxOption[]>(
    () =>
      CLASS_SESSION_STATUSES.map((status) => ({
        value: status,
        label: t(`sessions.status.${status}`),
      })),
    [t],
  );
  const sortOptions = useMemo<ComboboxOption[]>(
    () => SESSION_SORTS.map((value) => ({ value, label: t(`sessions.sort.${value}`) })),
    [t],
  );

  const teacherName = useMemo(() => {
    const names = new Map((teachers.data ?? []).map((teacher) => [teacher.id, teacher.name]));
    return (id: string) => names.get(id) ?? null;
  }, [teachers.data]);

  const columns = useMemo<ColumnDef<ClassSession, unknown>[]>(
    () => [
      {
        id: 'date',
        header: t('sessions.columns.date'),
        cell: ({ row }) => (
          <div className="min-w-0">
            <Link
              to={SCHOOL_AREA_ROUTES.session(row.original.groupId, row.original.id)}
              className="font-medium text-foreground hover:text-primary hover:underline focus-visible:rounded-sm focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            >
              <time dateTime={row.original.occurrenceDate}>
                {formatCalendarDate(row.original.occurrenceDate, language, 'medium')}
              </time>
            </Link>
            <p className="text-xs text-muted-foreground tabular-nums">
              {t('schedule.range', {
                start: formatTimeInZone(row.original.scheduledStart, language, BUSINESS_TIME_ZONE, {
                  zoneName: false,
                }),
                end: formatTimeInZone(row.original.scheduledEnd, language, BUSINESS_TIME_ZONE, {
                  zoneName: false,
                }),
              })}
            </p>
          </div>
        ),
      },
      {
        id: 'status',
        header: t('sessions.columns.status'),
        cell: ({ row }) => (
          <div className="space-y-1">
            <ClassSessionBadge status={row.original.status} />
            <CancellationNote session={row.original} />
          </div>
        ),
      },
      {
        id: 'teacher',
        header: t('sessions.columns.teacher'),
        cell: ({ row }) =>
          teacherName(row.original.teacherId) ?? (
            <span className="text-muted-foreground">{t('sessions.teacherNotListed')}</span>
          ),
      },
    ],
    [t, language, teacherName],
  );

  const total = data?.meta.total;

  return (
    <div className="space-y-4">
      <p className="flex items-start gap-2 text-sm text-pretty text-muted-foreground">
        <Info aria-hidden className="mt-0.5 size-4 shrink-0" />
        {t('sessions.intro')}
      </p>

      <div className="space-y-3">
        <div className="grid gap-3 sm:grid-cols-2 lg:max-w-2xl">
          <FormField label={t('sessions.filters.status')}>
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
                placeholder={t('sessions.filters.anyStatus')}
              />
            )}
          </FormField>
          <FormField label={t('sessions.filters.sort')}>
            {(control) => (
              <Combobox
                {...control}
                value={sort}
                onChange={(value) => {
                  setSort(
                    SESSION_SORTS.find((candidate) => candidate === value) ?? '-scheduledStart',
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
            {t('sessions.filters.clear')}
          </Button>
        ) : null}
      </div>

      <p className="text-sm text-muted-foreground" aria-live="polite">
        {total === undefined
          ? null
          : t('sessions.count', { count: total, formatted: formatNumber(total, language) })}
      </p>

      {sessions.isError && !data ? (
        <Alert
          tone="danger"
          title={t('sessions.error')}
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
          data={(data?.items ?? []).filter((session) => session.groupId === group.id)}
          getRowId={(session) => session.id}
          getRowHref={(session) => SCHOOL_AREA_ROUTES.session(session.groupId, session.id)}
          caption={t('sessions.caption', { name: group.name })}
          loading={sessions.isPending}
          className={sessions.isPlaceholderData ? 'opacity-60 transition-opacity' : undefined}
          empty={
            <EmptyState
              icon={CalendarX2}
              title={filtered ? t('sessions.noMatchTitle') : t('sessions.emptyTitle')}
              description={filtered ? undefined : t('sessions.emptyDescription')}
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
