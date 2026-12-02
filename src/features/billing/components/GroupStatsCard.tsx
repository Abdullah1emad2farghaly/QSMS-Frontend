import { ChevronDown, Plus, RotateCw } from 'lucide-react';
import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { Alert, Button, Pagination, Skeleton } from '@/components/ui';
import { SCHOOL_AREA_ROUTES } from '@/features/schools';
import { getErrorMessage } from '@/lib/api';
import { cn } from '@/lib/utils/cn';
import { formatNumber } from '@/lib/utils/format-number';

import { BILLING_ROUTES } from '../constants/routes';
import { useGroupStudents } from '../hooks/useBilling';
import type { BillingMonth, GroupSubscriptionSummary } from '../types/billing.types';
import { SubscriptionStatusBadge } from './Badges';
import { CreateSubscriptionDialog } from './BillingDialogs';
import { SubscriptionActions } from './SubscriptionActions';

const SEGMENTS = [
  { key: 'paidStudents', tone: 'bg-success', dot: 'bg-success' },
  { key: 'unpaidStudents', tone: 'bg-warning', dot: 'bg-warning' },
  { key: 'waivedStudents', tone: 'bg-primary/60', dot: 'bg-primary/60' },
  { key: 'withoutSubscription', tone: 'bg-muted-foreground/30', dot: 'bg-muted-foreground/40' },
] as const;

/** One group's students with the month's status, paged by the API. */
function GroupStudents({
  group,
  month,
  isCurrentMonth,
  language,
  listId,
}: {
  group: GroupSubscriptionSummary;
  month: BillingMonth;
  isCurrentMonth: boolean;
  language: string;
  listId: string;
}) {
  const { t } = useTranslation('billing');
  const [page, setPage] = useState(1);
  const [creating, setCreating] = useState<{ id: string; name: string } | null>(null);
  const students = useGroupStudents(group.groupId, month, page);

  if (students.isError) {
    return (
      <div className="px-5 pb-5">
        <Alert
          tone="danger"
          title={t('overview.studentsError')}
          action={
            <Button variant="secondary" size="sm" onClick={() => void students.refetch()}>
              <RotateCw aria-hidden className="size-3.5" />
              {t('actions.retry', { ns: 'common' })}
            </Button>
          }
        >
          {getErrorMessage(students.error)}
        </Alert>
      </div>
    );
  }
  if (!students.data) {
    return (
      <div role="status" className="space-y-2 px-5 pb-5">
        <span className="sr-only">{t('loading')}</span>
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-12 w-full" />
      </div>
    );
  }

  return (
    <div id={listId} className="space-y-3 border-t border-border">
      <ul className="divide-y divide-border">
        {students.data.items.map((row) => (
          <li
            key={row.studentId}
            className="flex flex-col gap-2 px-5 py-3 sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="flex min-w-0 flex-wrap items-center gap-2">
              <Link
                to={
                  row.subscriptionId === null
                    ? SCHOOL_AREA_ROUTES.student(row.studentId)
                    : BILLING_ROUTES.subscription(row.subscriptionId)
                }
                className="font-medium break-words hover:text-primary hover:underline focus-visible:rounded-sm focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
              >
                {row.studentName}
              </Link>
              <SubscriptionStatusBadge status={row.status} />
            </div>
            {row.subscriptionId !== null && row.status !== null ? (
              <SubscriptionActions
                subscription={{
                  id: row.subscriptionId,
                  status: row.status,
                  studentName: row.studentName,
                  month: row.month,
                }}
                language={language}
              />
            ) : isCurrentMonth && group.subscriptionsCreated ? (
              <Button
                size="sm"
                variant="secondary"
                aria-label={t('createOne.openFor', { name: row.studentName })}
                onClick={() => setCreating({ id: row.studentId, name: row.studentName })}
              >
                <Plus aria-hidden className="size-4" />
                {t('createOne.open')}
              </Button>
            ) : null}
          </li>
        ))}
      </ul>
      <Pagination
        className="px-5 pb-4"
        page={page}
        totalPages={students.data.meta.totalPages}
        total={students.data.meta.total}
        disabled={students.isFetching}
        onPageChange={setPage}
      />
      {creating ? (
        <CreateSubscriptionDialog
          open
          month={month}
          language={language}
          student={creating}
          onOpenChange={(next) => {
            if (!next) setCreating(null);
          }}
        />
      ) : null}
    </div>
  );
}

/**
 * One group's subscription statistics for the month, exactly as the API
 * counts them: paid, unpaid, waived and students without a subscription
 * record, out of the group's active students (the bar only shows those
 * numbers). Its students open below.
 */
export function GroupStatsCard({
  group,
  month,
  isCurrentMonth,
  language,
}: {
  group: GroupSubscriptionSummary;
  month: BillingMonth;
  isCurrentMonth: boolean;
  language: string;
}) {
  const { t } = useTranslation('billing');
  const [open, setOpen] = useState(false);
  const listId = useId();
  const total = group.totalStudents;

  return (
    <li className="overflow-hidden rounded-2xl border border-border bg-surface shadow-card">
      <div className="space-y-4 p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="font-semibold break-words">
              <Link
                to={SCHOOL_AREA_ROUTES.group(group.groupId)}
                className="hover:text-primary hover:underline focus-visible:rounded-sm focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
              >
                {group.groupName}
              </Link>
            </h3>
            <p className="text-sm text-muted-foreground">
              {t('overview.total', { count: total, formatted: formatNumber(total, language) })}
            </p>
          </div>
          {total > 0 ? (
            <button
              type="button"
              aria-expanded={open}
              aria-controls={listId}
              onClick={() => setOpen((value) => !value)}
              className="inline-flex h-9 items-center gap-1.5 rounded-md border border-input bg-surface px-3 text-sm font-medium hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            >
              {t(open ? 'overview.hideStudents' : 'overview.showStudents')}
              <ChevronDown
                aria-hidden
                className={cn(
                  'size-4 transition-transform motion-reduce:transition-none',
                  open && 'rotate-180',
                )}
              />
            </button>
          ) : null}
        </div>
        <div aria-hidden className="flex h-2.5 overflow-hidden rounded-full bg-muted">
          {total > 0
            ? SEGMENTS.map(({ key, tone }) => (
                <span
                  key={key}
                  className={cn('h-full', tone)}
                  style={{ width: `${(group[key] / total) * 100}%` }}
                />
              ))
            : null}
        </div>
        <dl className="grid grid-cols-2 gap-x-4 gap-y-2 sm:grid-cols-4">
          {SEGMENTS.map(({ key, dot }) => (
            <div key={key} className="flex min-w-0 items-center gap-2">
              <span aria-hidden className={cn('size-2.5 shrink-0 rounded-full', dot)} />
              <dt className="min-w-0 text-xs text-muted-foreground">
                {t(`overview.stats.${key}`)}
              </dt>
              <dd className="ms-auto text-sm font-semibold tabular-nums">
                {formatNumber(group[key], language)}
              </dd>
            </div>
          ))}
        </dl>
      </div>
      {open ? (
        <GroupStudents
          group={group}
          month={month}
          isCurrentMonth={isCurrentMonth}
          language={language}
          listId={listId}
        />
      ) : null}
    </li>
  );
}
