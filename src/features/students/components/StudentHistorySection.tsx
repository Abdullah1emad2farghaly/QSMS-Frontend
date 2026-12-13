import {
  ArrowRight,
  History,
  PenLine,
  RefreshCcw,
  RotateCw,
  UserPlus,
  type LucideIcon,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { EmptyState } from '@/components/feedback';
import { DetailSection } from '@/components/shared';
import { Alert, Button, Skeleton } from '@/components/ui';
import { getErrorMessage } from '@/lib/api';
import { formatCalendarDate, formatDateTime } from '@/lib/utils/format-date';

import { useStudentHistory } from '../hooks/useStudents';
import type { StudentHistoryAction, StudentHistoryEntry } from '../types/student.types';
import { StudentStatusBadge } from './StudentStatusBadge';

const ACTION_ICON: Record<StudentHistoryAction, LucideIcon> = {
  REGISTERED: UserPlus,
  DETAILS_UPDATED: PenLine,
  STATUS_CHANGED: RefreshCcw,
};

/** "old → new", with the arrow following the reading direction. */
function Change({ label, from, to }: { label: string; from: ReactNode; to: ReactNode }) {
  return (
    <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
      <span className="text-muted-foreground">{label}</span>
      <span className="break-words">{from}</span>
      <ArrowRight aria-hidden className="size-3.5 shrink-0 text-muted-foreground rtl:rotate-180" />
      <span className="font-medium break-words">{to}</span>
    </p>
  );
}

function Entry({
  entry,
  language,
  last,
}: {
  entry: StudentHistoryEntry;
  language: string;
  last: boolean;
}) {
  const { t } = useTranslation('students');
  const Icon = ACTION_ICON[entry.action];
  const date = (value: string) => formatCalendarDate(value, language, 'medium');

  return (
    <li className="relative flex gap-4 ps-5 pe-5 pb-6 last:pb-5">
      {last ? null : (
        <span aria-hidden className="absolute top-9 bottom-0 start-9 w-px bg-border" />
      )}
      <span
        aria-hidden
        className="relative z-10 flex size-8 shrink-0 items-center justify-center rounded-full border border-border bg-surface text-muted-foreground"
      >
        <Icon className="size-4" />
      </span>
      <div className="min-w-0 flex-1 space-y-1.5 pt-1">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
          <p className="font-medium">{t(`history.actions.${entry.action}`)}</p>
          <time dateTime={entry.occurredAt} className="text-xs text-muted-foreground">
            {formatDateTime(entry.occurredAt, language)}
          </time>
        </div>
        {entry.previousStatus && entry.newStatus ? (
          <Change
            label={t('history.status')}
            from={<StudentStatusBadge status={entry.previousStatus} />}
            to={<StudentStatusBadge status={entry.newStatus} />}
          />
        ) : null}
        {entry.previousFullName !== null &&
        entry.newFullName !== null &&
        entry.previousFullName !== entry.newFullName ? (
          <Change label={t('history.name')} from={entry.previousFullName} to={entry.newFullName} />
        ) : null}
        {entry.action === 'DETAILS_UPDATED' &&
        entry.newGender !== null &&
        entry.previousGender !== entry.newGender ? (
          <Change
            label={t('history.gender')}
            from={
              entry.previousGender === null ? (
                <span className="text-muted-foreground">{t('gender.unset')}</span>
              ) : (
                t(`gender.${entry.previousGender}`)
              )
            }
            to={t(`gender.${entry.newGender}`)}
          />
        ) : null}
        {entry.previousNationalId !== null &&
        entry.newNationalId !== null &&
        entry.previousNationalId !== entry.newNationalId ? (
          <Change
            label={t('history.nationalId')}
            from={
              <bdi dir="ltr" className="tabular-nums">
                {entry.previousNationalId}
              </bdi>
            }
            to={
              <bdi dir="ltr" className="tabular-nums">
                {entry.newNationalId}
              </bdi>
            }
          />
        ) : null}
        {entry.previousJoinDate !== null &&
        entry.newJoinDate !== null &&
        entry.previousJoinDate !== entry.newJoinDate ? (
          <Change
            label={t('history.joinDate')}
            from={date(entry.previousJoinDate)}
            to={date(entry.newJoinDate)}
          />
        ) : null}
        {entry.reason ? (
          <p className="rounded-md bg-muted/60 px-3 py-2 text-sm break-words">
            <span className="text-muted-foreground">{t('history.reason')} </span>
            {entry.reason}
          </p>
        ) : null}
      </div>
    </li>
  );
}

/**
 * `GET /students/{id}/history`: registration, corrections and status changes
 * with their previous values and reasons, newest first. The API returns no
 * actor name (only an id), so none is shown.
 */
export function StudentHistorySection({
  studentId,
  language,
}: {
  studentId: string;
  language: string;
}) {
  const { t } = useTranslation('students');
  const history = useStudentHistory(studentId, { enabled: true });
  const entries = history.data ? [...history.data].reverse() : undefined;

  return (
    <DetailSection
      headingId="student-history"
      title={t('history.title')}
      description={t('history.description')}
    >
      {entries ? (
        entries.length === 0 ? (
          <EmptyState icon={History} className="py-10" title={t('history.emptyTitle')} />
        ) : (
          <ol className="pt-5">
            {entries.map((entry, index) => (
              <Entry
                key={entry.id}
                entry={entry}
                language={language}
                last={index === entries.length - 1}
              />
            ))}
          </ol>
        )
      ) : history.isError ? (
        <div className="p-5">
          <Alert
            tone="danger"
            title={t('history.error')}
            action={
              <Button
                variant="secondary"
                size="sm"
                loading={history.isFetching}
                onClick={() => void history.refetch()}
              >
                {history.isFetching ? null : <RotateCw aria-hidden className="size-3.5" />}
                {t('actions.retry', { ns: 'common' })}
              </Button>
            }
          >
            {getErrorMessage(history.error)}
          </Alert>
        </div>
      ) : (
        <div role="status" className="space-y-4 p-5">
          <span className="sr-only">{t('loading')}</span>
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-12 w-full" />
        </div>
      )}
    </DetailSection>
  );
}
