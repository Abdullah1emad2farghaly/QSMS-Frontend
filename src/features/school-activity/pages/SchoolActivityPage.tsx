import { History, RotateCcw, RotateCw } from 'lucide-react';
import { useCallback, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router';

import { EmptyState } from '@/components/feedback';
import { PageContainer, PageHeader } from '@/components/shared';
import {
  Alert,
  Button,
  Combobox,
  FormField,
  Input,
  Pagination,
  Skeleton,
  type ComboboxOption,
} from '@/components/ui';
import { ActivityRecordView, AUDIT_ACTIONS } from '@/features/activity-log';
import { useActiveSchoolId } from '@/features/schools';
import { getErrorMessage } from '@/lib/api';
import { formatNumber } from '@/lib/utils/format-number';

import { ActivityTimeline } from '../components/ActivityTimeline';
import { ActorChoice } from '../components/ActorChoice';
import { useSchoolActivity, useSchoolActivityRecord } from '../hooks/useSchoolActivity';
import {
  ACTIVITY_SORTS,
  datesInverted,
  readActivityFilters,
  toSchoolActivityQuery,
  type SchoolActivityFilters,
} from '../utils/activity-query';

const RECORD_PARAM = 'record';

/** The open entry (`?record=`), read in the active school's scope. */
function RecordDetails({ id, onClose }: { id: string | null; onClose: () => void }) {
  const record = useSchoolActivityRecord(id);
  return <ActivityRecordView id={id} record={record} onClose={onClose} />;
}

/**
 * The audit trail of the ACTIVE school (`GET /audit-logs`, the API's scope
 * for a School Manager), filtered, sorted and paged by the API; every choice
 * is in the address. Read-only: written by the system only.
 */
export default function SchoolActivityPage() {
  const { t, i18n } = useTranslation('schoolActivity');
  const { t: ta } = useTranslation('activity');
  const language = i18n.resolvedLanguage ?? i18n.language;
  const schoolId = useActiveSchoolId();
  const [params, setParams] = useSearchParams();
  const filters = useMemo(() => readActivityFilters(params), [params]);
  const parsed = Number.parseInt(params.get('page') ?? '', 10);
  const page = Number.isInteger(parsed) && parsed > 0 ? parsed : 1;
  const openRecord = params.get(RECORD_PARAM);

  const write = useCallback(
    (change: (next: URLSearchParams) => void) =>
      setParams(
        (current) => {
          const next = new URLSearchParams(current);
          change(next);
          return next;
        },
        { replace: true },
      ),
    [setParams],
  );
  const update = (patch: Partial<SchoolActivityFilters>) =>
    write((next) => {
      const merged = { ...readActivityFilters(next), ...patch };
      const set = (key: string, value: string) => (value ? next.set(key, value) : next.delete(key));
      set('action', merged.actions.join(','));
      set('actor', merged.actor ?? '');
      set('from', merged.from);
      set('to', merged.to);
      set('sort', merged.sort === '-timestamp' ? '' : merged.sort);
      next.delete('page');
    });

  const inverted = datesInverted(filters);
  const query = useMemo(
    () => toSchoolActivityQuery(schoolId ?? '', filters, page),
    [schoolId, filters, page],
  );
  const log = useSchoolActivity(query, { enabled: !inverted });
  const data = log.data;
  const filtered =
    filters.actions.length > 0 ||
    filters.actor !== null ||
    filters.from !== '' ||
    filters.to !== '';

  const actionOptions = useMemo<ComboboxOption[]>(
    () => AUDIT_ACTIONS.map((action) => ({ value: action, label: ta(`actions.${action}`) })),
    [ta],
  );
  const sortOptions = useMemo<ComboboxOption[]>(
    () => ACTIVITY_SORTS.map((sort) => ({ value: sort, label: ta(`sort.${sort}`) })),
    [ta],
  );
  const hrefOf = useCallback(
    (record: { id: string }) => {
      const next = new URLSearchParams(params);
      next.set(RECORD_PARAM, record.id);
      return `?${next.toString()}`;
    },
    [params],
  );

  return (
    <PageContainer>
      <PageHeader title={t('title')} description={t('description')} />
      <div className="grid items-start gap-6 lg:grid-cols-[18rem_minmax(0,1fr)]">
        <section
          aria-label={ta('filters.label')}
          className="space-y-4 rounded-2xl border border-border bg-surface p-5 shadow-card lg:sticky lg:top-20"
        >
          <FormField label={ta('filters.actions')}>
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
                placeholder={ta('filters.anyAction')}
              />
            )}
          </FormField>
          <FormField label={ta('filters.actor')} hint={t('filters.actorHint')}>
            {(control) => (
              <ActorChoice
                {...control}
                value={filters.actor}
                onChange={(actor) => update({ actor })}
              />
            )}
          </FormField>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1">
            <FormField label={ta('filters.from')}>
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
              label={ta('filters.to')}
              error={inverted ? ta('filters.toBeforeFrom') : undefined}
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
          </div>
          <p className="text-xs text-pretty text-muted-foreground">{t('filters.datesUtc')}</p>
          <FormField label={ta('filters.sort')}>
            {(control) => (
              <Combobox
                {...control}
                value={filters.sort}
                onChange={(value) =>
                  update({ sort: ACTIVITY_SORTS.find((sort) => sort === value) ?? '-timestamp' })
                }
                options={sortOptions}
              />
            )}
          </FormField>
          {filtered ? (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => update({ actions: [], actor: null, from: '', to: '' })}
            >
              <RotateCcw aria-hidden className="size-3.5" />
              {ta('filters.reset')}
            </Button>
          ) : null}
        </section>

        <div className="min-w-0 space-y-4">
          <p className="text-sm text-muted-foreground" aria-live="polite">
            {data && !inverted
              ? ta('count', {
                  count: data.meta.total,
                  formatted: formatNumber(data.meta.total, language),
                })
              : null}
          </p>
          {inverted ? null : log.isError && !data ? (
            <Alert
              tone="danger"
              title={ta('error')}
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
          ) : !data ? (
            <div role="status" className="space-y-3">
              <span className="sr-only">{ta('loading')}</span>
              <Skeleton className="h-20 rounded-xl" />
              <Skeleton className="h-20 rounded-xl" />
              <Skeleton className="h-20 rounded-xl" />
            </div>
          ) : data.items.length === 0 ? (
            <EmptyState
              icon={History}
              title={filtered ? ta('noMatchTitle') : t('emptyTitle')}
              description={filtered ? ta('noMatchDescription') : t('emptyDescription')}
            />
          ) : (
            <div
              className={
                log.isPlaceholderData ? 'space-y-4 opacity-60 transition-opacity' : 'space-y-4'
              }
              aria-busy={log.isPlaceholderData || undefined}
            >
              <ActivityTimeline records={data.items} hrefOf={hrefOf} />
              <Pagination
                page={page}
                totalPages={data.meta.totalPages}
                total={data.meta.total}
                disabled={log.isFetching}
                onPageChange={(next) =>
                  write((search) => {
                    if (next > 1) search.set('page', String(next));
                    else search.delete('page');
                  })
                }
              />
            </div>
          )}
        </div>
      </div>

      <RecordDetails id={openRecord} onClose={() => write((next) => next.delete(RECORD_PARAM))} />
    </PageContainer>
  );
}
