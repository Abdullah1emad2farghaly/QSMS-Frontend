import type { ColumnDef } from '@tanstack/react-table';
import { BookOpenText, Plus, RotateCw, SearchX, Users, X } from 'lucide-react';
import { useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { EmptyState } from '@/components/feedback';
import { PageContainer, PageHeader } from '@/components/shared';
import {
  Alert,
  Button,
  Combobox,
  DataTable,
  FormField,
  Pagination,
  type ComboboxOption,
  type DataTableColumnMeta,
} from '@/components/ui';
import { SurahName } from '@/features/quran';
import { SCHOOL_AREA_ROUTES } from '@/features/schools';
import { useListSearchParams } from '@/hooks/useListSearchParams';
import { getErrorMessage } from '@/lib/api';
import { formatNumber } from '@/lib/utils/format-number';

import { GroupStatusBadge, SessionStateBadge } from '../components/GroupBadges';
import { SessionFilter } from '../components/SessionFilter';
import { useGroupList, useGroupListBySession } from '../hooks/useGroups';
import {
  GROUP_SORTS,
  GROUP_STATUSES,
  SESSION_STATES,
  type GroupListParams,
  type GroupSort,
  type GroupStatus,
  type GroupWithSessionState,
  type SessionState,
} from '../types/group.types';

const GROUP_PAGE_SIZE = 20;

const linkButtonClassName =
  'inline-flex h-11 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary-hover focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none';
const cellClass = (className: string): DataTableColumnMeta => ({ className });
const isStatus = (value: string): value is GroupStatus =>
  (GROUP_STATUSES as readonly string[]).includes(value);
const isSessionState = (value: string | null): value is SessionState =>
  value !== null && (SESSION_STATES as readonly string[]).includes(value);

/**
 * Groups of the active school (`GET /groups/schools/{schoolId}`), filtered by
 * status and sorted by the API; both live in the URL. Counts, the Teacher and
 * the live session state are shown as returned, refreshed every minute. The
 * "session now" filter (`?session=OPEN|CLOSED`) has no API parameter: it is
 * applied here to every group of the status filter. The API has no search.
 */
export default function GroupsListPage() {
  const { t, i18n } = useTranslation('groups');
  const language = i18n.resolvedLanguage ?? i18n.language;
  const { page, sort, get, update } = useListSearchParams<GroupSort>({
    sorts: GROUP_SORTS,
    defaultSort: '-createdAt',
  });
  const statusParam = get('status') ?? '';
  const params = useMemo<GroupListParams>(
    () => ({
      page,
      pageSize: GROUP_PAGE_SIZE,
      sort,
      statuses: GROUP_STATUSES.filter((status) =>
        statusParam.split(',').filter(isStatus).includes(status),
      ),
    }),
    [page, sort, statusParam],
  );
  const sessionParam = get('session');
  const session = isSessionState(sessionParam) ? sessionParam : null;
  const filtered = params.statuses.length > 0 || session !== null;
  const byPage = useGroupList(params, { enabled: session === null });
  const bySession = useGroupListBySession(params, session);
  const groups = session === null ? byPage : bySession;
  const data = groups.data;

  const lastPage = data?.meta.totalPages ?? 0;
  useEffect(() => {
    if (!groups.isPlaceholderData && lastPage > 0 && page > lastPage) update({ page: lastPage });
  }, [lastPage, page, groups.isPlaceholderData, update]);

  const statusOptions = useMemo<ComboboxOption[]>(
    () => GROUP_STATUSES.map((status) => ({ value: status, label: t(`status.${status}`) })),
    [t],
  );
  const sortOptions = useMemo<ComboboxOption[]>(
    () => GROUP_SORTS.map((value) => ({ value, label: t(`list.sort.${value}`) })),
    [t],
  );
  const setStatuses = (statuses: readonly string[]) =>
    update({
      extra: { status: GROUP_STATUSES.filter((status) => statuses.includes(status)).join(',') },
    });
  const setSession = (value: SessionState | null) => update({ extra: { session: value } });
  const clearFilters = () => update({ extra: { status: null, session: null } });

  const columns = useMemo<ColumnDef<GroupWithSessionState, unknown>[]>(
    () => [
      {
        id: 'group',
        header: t('list.columns.group'),
        cell: ({ row }) => (
          <div className="min-w-0 space-y-0.5">
            <Link
              to={SCHOOL_AREA_ROUTES.group(row.original.id)}
              className="font-medium break-words text-foreground hover:text-primary hover:underline focus-visible:rounded-sm focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            >
              {row.original.name}
            </Link>
            <p className="text-xs text-muted-foreground">
              {t(`learningMode.${row.original.learningMode}.label`)}
              {t('list.separator')}
              <SurahName number={row.original.startingSurah} />
            </p>
          </div>
        ),
      },
      {
        id: 'teacher',
        header: t('list.columns.teacher'),
        cell: ({ row }) =>
          row.original.teacher ? (
            <span className="inline-flex items-center gap-1.5">
              <BookOpenText aria-hidden className="size-3.5 shrink-0 text-muted-foreground" />
              {row.original.teacher.name}
            </span>
          ) : (
            <span className="text-muted-foreground">{t('teacher.none')}</span>
          ),
      },
      {
        id: 'students',
        header: t('list.columns.students'),
        meta: cellClass('whitespace-nowrap tabular-nums'),
        cell: ({ row }) => formatNumber(row.original.studentsCount, language),
      },
      {
        id: 'now',
        header: t('list.columns.now'),
        meta: cellClass('whitespace-nowrap'),
        cell: ({ row }) =>
          row.original.sessionState === 'OPEN' ? (
            <SessionStateBadge state="OPEN" />
          ) : (
            <span className="text-sm text-muted-foreground">
              {row.original.status === 'ACTIVE'
                ? t('sessionState.CLOSED')
                : t('list.notApplicable')}
            </span>
          ),
      },
      {
        id: 'status',
        header: t('list.columns.status'),
        cell: ({ row }) => <GroupStatusBadge status={row.original.status} />,
      },
    ],
    [t, language],
  );

  const createLink = (
    <Link to={SCHOOL_AREA_ROUTES.GROUP_NEW} className={linkButtonClassName}>
      <Plus aria-hidden className="size-4" />
      {t('list.add')}
    </Link>
  );
  const total = data?.meta.total;

  return (
    <PageContainer>
      <PageHeader
        title={t('list.title')}
        description={t('list.description')}
        actions={createLink}
      />

      <div className="space-y-5">
        <div className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2 lg:max-w-4xl lg:grid-cols-3">
            <FormField label={t('list.filters.status')}>
              {(control) => (
                <Combobox
                  {...control}
                  multiple
                  clearable
                  value={params.statuses}
                  onChange={setStatuses}
                  options={statusOptions}
                  placeholder={t('list.filters.anyStatus')}
                />
              )}
            </FormField>
            <FormField label={t('list.filters.sort')}>
              {(control) => (
                <Combobox
                  {...control}
                  value={sort}
                  onChange={(value) =>
                    update({
                      sort: GROUP_SORTS.find((candidate) => candidate === value) ?? '-createdAt',
                    })
                  }
                  options={sortOptions}
                />
              )}
            </FormField>
            <SessionFilter value={session} onChange={setSession} />
          </div>
          {filtered ? (
            <Button variant="ghost" size="sm" onClick={clearFilters}>
              <X aria-hidden className="size-3.5" />
              {t('list.filters.clear')}
            </Button>
          ) : null}
        </div>

        <p className="text-sm text-muted-foreground" aria-live="polite">
          {total === undefined
            ? null
            : t(filtered ? 'list.matching' : 'list.count', {
                count: total,
                formatted: formatNumber(total, language),
              })}
        </p>

        {groups.isError && !data ? (
          <Alert
            tone="danger"
            title={t('list.error')}
            action={
              <Button
                variant="secondary"
                size="sm"
                loading={groups.isFetching}
                onClick={() => void groups.refetch()}
              >
                {groups.isFetching ? null : <RotateCw aria-hidden className="size-3.5" />}
                {t('actions.retry', { ns: 'common' })}
              </Button>
            }
          >
            {getErrorMessage(groups.error)}
          </Alert>
        ) : (
          <DataTable
            columns={columns}
            data={data?.items ?? []}
            getRowId={(group) => group.id}
            getRowHref={(group) => SCHOOL_AREA_ROUTES.group(group.id)}
            caption={t('list.caption')}
            loading={groups.isPending}
            className={groups.isPlaceholderData ? 'opacity-60 transition-opacity' : undefined}
            empty={
              filtered ? (
                <EmptyState
                  icon={SearchX}
                  title={t('list.noMatchTitle')}
                  description={t(
                    session === null ? 'list.noMatchDescription' : `list.noMatchSession.${session}`,
                  )}
                  action={
                    <Button variant="secondary" size="sm" onClick={clearFilters}>
                      {t('list.filters.clear')}
                    </Button>
                  }
                />
              ) : (
                <EmptyState
                  icon={Users}
                  title={t('list.emptyTitle')}
                  description={t('list.emptyDescription')}
                  action={createLink}
                />
              )
            }
          />
        )}

        {data ? (
          <Pagination
            page={page}
            totalPages={data.meta.totalPages}
            total={data.meta.total}
            disabled={groups.isFetching}
            onPageChange={(next) => update({ page: next })}
          />
        ) : null}
      </div>
    </PageContainer>
  );
}
