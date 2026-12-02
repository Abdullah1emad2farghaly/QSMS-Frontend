import { ChevronDown, RotateCw, Users } from 'lucide-react';
import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { EmptyState } from '@/components/feedback';
import { Alert, Button, Pagination, Skeleton } from '@/components/ui';
import { SCHOOL_AREA_ROUTES } from '@/features/schools';
import { getErrorMessage } from '@/lib/api';
import { cn } from '@/lib/utils/cn';
import { formatNumber } from '@/lib/utils/format-number';

import { useExamGroups, usePendingStudents } from '../hooks/useExams';
import type { Exam, ExamPendingGroup } from '../types/exam.types';

/** One target group's students still to be examined (`GET …/groups/{groupId}/students`, paged). */
function PendingStudents({
  examId,
  group,
  listId,
}: {
  examId: string;
  group: ExamPendingGroup;
  listId: string;
}) {
  const { t } = useTranslation('exams');
  const [page, setPage] = useState(1);
  const students = usePendingStudents(examId, group.groupId, page);

  if (students.isError) {
    return (
      <div className="px-5 pb-4">
        <Alert tone="danger" title={t('targets.pendingError')}>
          {getErrorMessage(students.error)}
        </Alert>
      </div>
    );
  }
  if (!students.data) {
    return (
      <div role="status" className="space-y-2 px-5 pb-4">
        <span className="sr-only">{t('loading')}</span>
        <Skeleton className="h-8 w-full" />
        <Skeleton className="h-8 w-full" />
      </div>
    );
  }
  const list = students.data.items.filter((student) => student.groupId === group.groupId);
  return (
    <div id={listId} className="space-y-3 px-5 pb-4">
      {list.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t('targets.noPending')}</p>
      ) : (
        <ul className="grid gap-x-6 gap-y-1.5 sm:grid-cols-2">
          {list.map((student) => (
            <li key={student.studentId} className="flex min-w-0 items-center gap-2 text-sm">
              <span aria-hidden className="size-1.5 shrink-0 rounded-full bg-warning" />
              <Link
                to={SCHOOL_AREA_ROUTES.student(student.studentId)}
                className="min-w-0 break-words hover:text-primary hover:underline focus-visible:rounded-sm focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
              >
                {student.fullName}
              </Link>
            </li>
          ))}
        </ul>
      )}
      <Pagination
        page={page}
        totalPages={students.data.meta.totalPages}
        total={students.data.meta.total}
        disabled={students.isFetching}
        onPageChange={setPage}
      />
    </div>
  );
}

function GroupRow({
  examId,
  group,
  language,
}: {
  examId: string;
  group: ExamPendingGroup;
  language: string;
}) {
  const { t } = useTranslation('exams');
  const [open, setOpen] = useState(false);
  const listId = useId();
  const share = group.total === 0 ? 0 : (group.pending / group.total) * 100;

  return (
    <li>
      <div className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center">
        <div className="min-w-0 flex-1 space-y-2">
          <Link
            to={SCHOOL_AREA_ROUTES.group(group.groupId)}
            className="font-medium break-words hover:text-primary hover:underline focus-visible:rounded-sm focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          >
            {group.groupName}
          </Link>
          <div aria-hidden className="h-1.5 max-w-sm overflow-hidden rounded-full bg-muted">
            <span className="block h-full rounded-full bg-warning" style={{ width: `${share}%` }} />
          </div>
          <p className="text-xs text-muted-foreground">
            {t('targets.pendingOf', {
              pending: formatNumber(group.pending, language),
              total: formatNumber(group.total, language),
            })}
          </p>
        </div>
        {group.pending > 0 ? (
          <button
            type="button"
            aria-expanded={open}
            aria-controls={listId}
            onClick={() => setOpen((value) => !value)}
            className="inline-flex h-9 items-center gap-1.5 self-start rounded-md border border-input bg-surface px-3 text-sm font-medium hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none sm:self-auto"
          >
            {t(open ? 'targets.hidePending' : 'targets.showPending')}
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
      {open ? <PendingStudents examId={examId} group={group} listId={listId} /> : null}
    </li>
  );
}

/**
 * The exam's target groups with their students still to be examined, as the
 * API counts them (before STARTED the list follows the groups' current
 * students; afterwards it is frozen). Pending students are read per group.
 * No result is ever shown here.
 */
export function TargetsPanel({ exam, language }: { exam: Exam; language: string }) {
  const { t } = useTranslation('exams');
  const groups = useExamGroups(exam.id);
  const frozen = exam.status !== 'DRAFT' && exam.status !== 'SCHEDULED';

  return (
    <section
      aria-labelledby="exam-targets"
      className="rounded-2xl border border-border bg-surface shadow-card"
    >
      <div className="space-y-1 border-b border-border px-5 py-4">
        <h2 id="exam-targets" className="font-semibold">
          {t('targets.title')}
        </h2>
        <p className="text-sm text-pretty text-muted-foreground">
          {t(frozen ? 'targets.frozen' : 'targets.live')}
        </p>
      </div>
      {groups.isError ? (
        <div className="p-5">
          <Alert
            tone="danger"
            title={t('targets.error')}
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
        </div>
      ) : !groups.data ? (
        <div role="status" className="space-y-3 p-5">
          <span className="sr-only">{t('loading')}</span>
          <Skeleton className="h-14 w-full" />
          <Skeleton className="h-14 w-full" />
        </div>
      ) : groups.data.length === 0 ? (
        <EmptyState icon={Users} className="py-10" title={t('targets.emptyTitle')} />
      ) : (
        <ul className="divide-y divide-border">
          {groups.data.map((group) => (
            <GroupRow key={group.groupId} examId={exam.id} group={group} language={language} />
          ))}
        </ul>
      )}
    </section>
  );
}
