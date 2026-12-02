import type { UseQueryResult } from '@tanstack/react-query';
import { ArrowUpRight, ClipboardCheck, Quote, RotateCw, Star, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { EmptyState } from '@/components/feedback';
import { DateTile } from '@/components/shared';
import { Alert, Badge, Button, Pagination, Skeleton } from '@/components/ui';
import { BUSINESS_TIME_ZONE, useGroup } from '@/features/groups';
import { SCHOOL_AREA_ROUTES } from '@/features/schools';
import { getErrorMessage, type Paginated } from '@/lib/api';
import { formatCalendarDate, formatDate, formatTimeInZone } from '@/lib/utils/format-date';

import type {
  AttendanceRecord,
  Evaluation,
  StudyKind,
  StudyRecord,
} from '../types/academics.types';
import { isCorrected } from '../utils/academics-display';
import { AttendanceStatusBadge } from './AttendanceStatusBadge';
import { EvaluationScores } from './EvaluationScores';
import { RangeView } from './RangeView';
import { MatchBadge } from './StudyPanel';

/** The group a record belongs to, by its id (`GET /groups/{id}`, cached). */
function GroupName({ groupId }: { groupId: string }) {
  const { t } = useTranslation('academics');
  const group = useGroup(groupId);
  if (group.data) return <>{group.data.name}</>;
  if (group.isError) return <>{t('history.unknownGroup')}</>;
  return <Skeleton className="inline-block h-3.5 w-24 align-middle" />;
}

/** Date tile, time, group and a link to the session: the start of every history row. */
function SessionCell({
  record,
  language,
}: {
  record: { sessionId: string; groupId: string; occurrenceDate: string; scheduledStart: string };
  language: string;
}) {
  const { t } = useTranslation('academics');
  const date = formatCalendarDate(record.occurrenceDate, language, 'medium');
  return (
    <div className="flex min-w-0 items-center gap-3">
      <DateTile date={record.occurrenceDate} language={language} label={date} />
      <div className="min-w-0 space-y-0.5">
        <Link
          to={SCHOOL_AREA_ROUTES.session(record.groupId, record.sessionId)}
          className="inline-flex items-center gap-1 font-medium hover:text-primary hover:underline focus-visible:rounded-sm focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        >
          {date}
          <ArrowUpRight aria-hidden className="size-3.5 shrink-0 rtl:-scale-x-100" />
        </Link>
        <p className="text-xs text-muted-foreground">
          <span className="tabular-nums">
            {formatTimeInZone(record.scheduledStart, language, BUSINESS_TIME_ZONE, {
              zoneName: false,
            })}
          </span>
          {t('history.separator')}
          <GroupName groupId={record.groupId} />
        </p>
      </div>
    </div>
  );
}

/**
 * One page of a student's history, with the API's own pagination. Loading,
 * error and empty states are shared by every history list.
 */
function HistoryList<T extends { id: string; schoolId: string }>({
  query,
  schoolId,
  emptyIcon,
  emptyTitle,
  errorTitle,
  page,
  onPageChange,
  renderRow,
}: {
  query: UseQueryResult<Paginated<T>>;
  schoolId: string;
  emptyIcon: LucideIcon;
  emptyTitle: string;
  errorTitle: string;
  page: number;
  onPageChange: (page: number) => void;
  renderRow: (item: T) => ReactNode;
}) {
  const { t } = useTranslation('academics');

  if (query.isError && !query.data) {
    return (
      <Alert
        tone="danger"
        title={errorTitle}
        action={
          <Button
            variant="secondary"
            size="sm"
            loading={query.isFetching}
            onClick={() => void query.refetch()}
          >
            {query.isFetching ? null : <RotateCw aria-hidden className="size-3.5" />}
            {t('actions.retry', { ns: 'common' })}
          </Button>
        }
      >
        {getErrorMessage(query.error)}
      </Alert>
    );
  }
  if (!query.data) {
    return (
      <div role="status" className="space-y-3">
        <span className="sr-only">{t('loading')}</span>
        <Skeleton className="h-20 rounded-2xl" />
        <Skeleton className="h-20 rounded-2xl" />
        <Skeleton className="h-20 rounded-2xl" />
      </div>
    );
  }

  // Records belong to the student's ONE school; anything else is never shown.
  const items = query.data.items.filter((item) => item.schoolId === schoolId);
  if (items.length === 0) {
    return (
      <div className="rounded-2xl border border-border bg-surface shadow-card">
        <EmptyState icon={emptyIcon} title={emptyTitle} />
      </div>
    );
  }
  return (
    <div className="space-y-4">
      <ul
        className={
          query.isPlaceholderData
            ? 'space-y-3 opacity-60 transition-opacity motion-reduce:transition-none'
            : 'space-y-3'
        }
      >
        {items.map((item) => (
          <li
            key={item.id}
            className="rounded-2xl border border-border bg-surface px-4 py-3.5 shadow-card sm:px-5"
          >
            {renderRow(item)}
          </li>
        ))}
      </ul>
      <Pagination
        page={page}
        totalPages={query.data.meta.totalPages}
        total={query.data.meta.total}
        disabled={query.isFetching}
        onPageChange={onPageChange}
      />
    </div>
  );
}

interface ListProps<T> {
  query: UseQueryResult<Paginated<T>>;
  schoolId: string;
  language: string;
  page: number;
  onPageChange: (page: number) => void;
}

export function AttendanceHistory({ language, ...props }: ListProps<AttendanceRecord>) {
  const { t } = useTranslation('academics');
  return (
    <HistoryList
      {...props}
      emptyIcon={ClipboardCheck}
      emptyTitle={t('history.attendance.empty')}
      errorTitle={t('history.attendance.error')}
      renderRow={(record) => (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <SessionCell record={record} language={language} />
          <div className="flex flex-wrap items-center gap-2">
            {isCorrected(record) ? (
              <Badge tone="warning">
                {t('history.attendance.corrected', {
                  role: t(`attendance.role.${record.updatedByRole}`),
                })}
              </Badge>
            ) : null}
            <AttendanceStatusBadge status={record.status} />
          </div>
        </div>
      )}
    />
  );
}

/**
 * Memorization or revision records: the range, whether it is exactly the
 * assignment, and when it was recorded (these records carry no session date;
 * the link opens the session).
 */
export function StudyHistory({
  kind,
  language,
  ...props
}: ListProps<StudyRecord> & { kind: StudyKind }) {
  const { t } = useTranslation('academics');
  return (
    <HistoryList
      {...props}
      emptyIcon={ClipboardCheck}
      emptyTitle={t(`history.${kind}.empty`)}
      errorTitle={t(`history.${kind}.error`)}
      renderRow={(record) => (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <div className="min-w-0 space-y-2">
              <Link
                to={SCHOOL_AREA_ROUTES.session(record.groupId, record.sessionId)}
                className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-primary hover:underline focus-visible:rounded-sm focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
              >
                {t('history.recordedOn', {
                  date: formatDate(record.recordedAt, language),
                })}
                {t('history.separator')}
                <GroupName groupId={record.groupId} />
                <ArrowUpRight aria-hidden className="size-3.5 shrink-0 rtl:-scale-x-100" />
              </Link>
              <RangeView range={record.range} language={language} />
            </div>
          </div>
          <MatchBadge value={record.matchesAssignment} />
        </div>
      )}
    />
  );
}

export function EvaluationHistory({ language, ...props }: ListProps<Evaluation>) {
  const { t } = useTranslation('academics');
  return (
    <HistoryList
      {...props}
      emptyIcon={Star}
      emptyTitle={t('history.evaluations.empty')}
      errorTitle={t('history.evaluations.error')}
      renderRow={(evaluation) => (
        <div className="grid gap-4 lg:grid-cols-[minmax(0,16rem)_minmax(0,1fr)] lg:items-start">
          <SessionCell record={evaluation} language={language} />
          <div className="min-w-0 space-y-3">
            <EvaluationScores scores={evaluation.scores} language={language} />
            {evaluation.note === null ? null : (
              <blockquote className="flex gap-2 rounded-lg bg-muted/60 px-3 py-2 text-sm text-pretty">
                <Quote aria-hidden className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" />
                <span className="min-w-0 break-words">{evaluation.note}</span>
              </blockquote>
            )}
          </div>
        </div>
      )}
    />
  );
}
