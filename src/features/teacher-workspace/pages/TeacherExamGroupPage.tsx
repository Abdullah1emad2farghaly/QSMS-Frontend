import { ArrowLeft, ClipboardPen, UserCheck } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useParams } from 'react-router';

import { EmptyState, QueryContent } from '@/components/feedback';
import { PageContainer, PageHeader, UnavailableRecord } from '@/components/shared';
import { Pagination, Skeleton } from '@/components/ui';
import {
  ExamStatusBadge,
  useExamWhen,
  type Exam,
  type ExamPendingGroup,
  type ExamPendingStudent,
} from '@/features/exams';
import { cn } from '@/lib/utils/cn';
import { formatNumber } from '@/lib/utils/format-number';

import { AssignedExamGate } from '../components/AssignedExamGate';
import { ExamRecordingNote } from '../components/ExamRecordingNote';
import { ExamResultDialog } from '../components/ExamResultDialog';
import { TEACHER_AREA_ROUTES } from '../constants/routes';
import { useExamGroups, useExamPendingStudents } from '../hooks/useTeacherExams';
import { examRecording, type ExamRecording } from '../utils/exam-result';

/** The first letter of a name, for its marker. */
const initialOf = (name: string) => Array.from(name.trim())[0] ?? '';

/** How many of the group's students are examined, as a number and a bar. */
function GroupProgress({ group, language }: { group: ExamPendingGroup; language: string }) {
  const { t } = useTranslation('teacherWorkspace');
  const examined = Math.max(0, group.total - group.pending);
  const done = group.total > 0 && group.pending === 0;
  const share = group.total > 0 ? Math.round((examined / group.total) * 100) : 0;

  return (
    <section
      aria-labelledby="teacher-exam-group-progress"
      className="rounded-2xl border border-border bg-surface p-4 shadow-card sm:p-5"
    >
      <h2 id="teacher-exam-group-progress" className="sr-only">
        {t('exams.group.progressTitle')}
      </h2>
      <div className="flex items-end justify-between gap-4">
        <p className="tabular-nums">
          <span className="text-3xl font-semibold">{formatNumber(examined, language)}</span>
          <span className="text-lg font-medium text-muted-foreground">
            {' / '}
            {formatNumber(group.total, language)}
          </span>
          <span className="ms-2 text-sm text-muted-foreground">
            {t('exams.group.examinedLabel')}
          </span>
        </p>
        <p
          className={cn(
            'shrink-0 text-sm font-medium tabular-nums',
            done ? 'text-success' : 'text-primary',
          )}
        >
          {done
            ? t('exams.group.allExamined')
            : t('exams.group.remaining', {
                count: group.pending,
                formatted: formatNumber(group.pending, language),
              })}
        </p>
      </div>
      <div
        role="progressbar"
        aria-label={t('exams.group.progressTitle')}
        aria-valuemin={0}
        aria-valuemax={group.total}
        aria-valuenow={examined}
        aria-valuetext={t('exams.group.examined', {
          examined: formatNumber(examined, language),
          total: formatNumber(group.total, language),
        })}
        className="mt-3 h-2 overflow-hidden rounded-full bg-muted"
      >
        <div
          className={cn(
            'h-full rounded-full transition-[width] duration-500 motion-reduce:transition-none',
            done ? 'bg-success' : 'bg-primary',
          )}
          style={{ width: `${share}%` }}
        />
      </div>
    </section>
  );
}

/**
 * The group's students not examined yet, a page at a time. While results can
 * be recorded, a whole row opens the student's result (a large target on a phone).
 */
function PendingStudents({
  exam,
  groupId,
  recording,
  onRecord,
}: {
  exam: Exam;
  groupId: string;
  recording: ExamRecording;
  onRecord: (student: ExamPendingStudent) => void;
}) {
  const { t } = useTranslation('teacherWorkspace');
  const [page, setPage] = useState(1);
  const live = recording === 'open';
  const students = useExamPendingStudents(exam.id, groupId, page, { enabled: true, live });

  return (
    <QueryContent
      query={students}
      errorTitle={t('targets.pendingError', { ns: 'exams' })}
      skeleton={
        <div role="status" className="space-y-2">
          <span className="sr-only">{t('dashboard.loading')}</span>
          <Skeleton className="h-16 w-full rounded-xl" />
          <Skeleton className="h-16 w-full rounded-xl" />
          <Skeleton className="h-16 w-full rounded-xl" />
        </div>
      }
    >
      {({ items, meta }) =>
        items.length === 0 ? (
          <EmptyState
            icon={UserCheck}
            title={t('targets.noPending', { ns: 'exams' })}
            className="rounded-xl border border-border py-10"
          />
        ) : (
          <div className="space-y-3">
            <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-surface">
              {items.map((student) => {
                const content = (
                  <>
                    <span
                      aria-hidden
                      className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary-soft text-base font-semibold text-primary"
                    >
                      {initialOf(student.fullName)}
                    </span>
                    <span className="min-w-0 flex-1 font-medium break-words">
                      {student.fullName}
                    </span>
                  </>
                );
                return (
                  <li key={student.studentId}>
                    {live ? (
                      <button
                        type="button"
                        onClick={() => onRecord(student)}
                        aria-label={t('exams.details.recordFor', { name: student.fullName })}
                        className="group/row flex min-h-16 w-full items-center gap-3 px-4 py-3 text-start transition-colors hover:bg-primary-soft/40 focus-visible:bg-primary-soft/40 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none focus-visible:ring-inset active:bg-primary-soft/60 motion-reduce:transition-none"
                      >
                        {content}
                        <span className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-primary/30 p-2 text-sm sm:px-2.5 sm:py-1.5 font-medium text-primary group-hover/row:border-primary">
                          <ClipboardPen aria-hidden className="size-4" />
                          <span className="hidden sm:inline">{t('exams.details.record')}</span>
                        </span>
                      </button>
                    ) : (
                      <div className="flex min-h-16 items-center gap-3 px-4 py-3">{content}</div>
                    )}
                  </li>
                );
              })}
            </ul>
            <Pagination
              page={meta.page}
              totalPages={meta.totalPages}
              total={meta.total}
              onPageChange={setPage}
              disabled={students.isFetching}
            />
          </div>
        )
      }
    </QueryContent>
  );
}

function GroupView({ exam, groupId }: { exam: Exam; groupId: string }) {
  const { t } = useTranslation('teacherWorkspace');
  const when = useExamWhen(exam.startAt, exam.endAt);
  const { language } = when;
  const recording = examRecording(exam.status);
  const groups = useExamGroups(exam.id, { enabled: true, live: recording === 'open' });
  const [examining, setExamining] = useState<ExamPendingStudent | null>(null);
  const examTitle = t('details.title', { ns: 'exams', date: when.day });
  const group = groups.data?.find((item) => item.groupId === groupId);

  if (groups.data && !group) {
    return (
      <UnavailableRecord
        title={t('exams.group.unavailableTitle')}
        description={t('exams.group.unavailableDescription')}
        backTo={TEACHER_AREA_ROUTES.exam(exam.id)}
        backLabel={t('exams.group.backToExam')}
      />
    );
  }

  return (
    <PageContainer>
      <Link
        to={TEACHER_AREA_ROUTES.exam(exam.id)}
        className="-ms-2 mb-3 inline-flex min-h-10 items-center gap-1.5 rounded-lg px-2 text-sm font-medium text-muted-foreground hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
      >
        <ArrowLeft aria-hidden className="size-4 rtl:rotate-180" />
        {examTitle}
      </Link>
      <PageHeader
        title={group?.groupName ?? examTitle}
        description={when.span}
        meta={<ExamStatusBadge status={exam.status} />}
      />
      <QueryContent
        query={groups}
        errorTitle={t('targets.error', { ns: 'exams' })}
        skeleton={
          <div role="status" className="space-y-4">
            <span className="sr-only">{t('dashboard.loading')}</span>
            <Skeleton className="h-24 rounded-2xl" />
            <Skeleton className="h-16 rounded-xl" />
            <Skeleton className="h-16 rounded-xl" />
          </div>
        }
      >
        {() =>
          group ? (
            <div className="space-y-5">
              <GroupProgress group={group} language={language} />
              <ExamRecordingNote exam={exam} recording={recording} />
              <section aria-labelledby="teacher-exam-pending" className="space-y-3">
                <div className="min-w-0">
                  <h2 id="teacher-exam-pending" className="text-lg font-semibold">
                    {t('exams.group.pendingTitle')}
                  </h2>
                  <p className="text-sm text-pretty text-muted-foreground">
                    {recording === 'open'
                      ? t('exams.group.pendingHint')
                      : t('exams.group.pendingReadOnly')}
                  </p>
                </div>
                <PendingStudents
                  exam={exam}
                  groupId={group.groupId}
                  recording={recording}
                  onRecord={setExamining}
                />
              </section>
            </div>
          ) : null
        }
      </QueryContent>

      <ExamResultDialog exam={exam} student={examining} onClose={() => setExamining(null)} />
    </PageContainer>
  );
}

/**
 * One target group of an exam the Teacher is CURRENTLY an examiner of
 * (`/teacher/exams/{examId}/groups/{groupId}`): how many of its students are
 * examined (`GET /exams/{id}/groups`), the students not examined yet
 * (`…/groups/{groupId}/students`), and recording one student's result while
 * the exam is in progress. A group that is not a target of the exam is not
 * shown. Results are never shown to an examiner: the API does not give them.
 */
export default function TeacherExamGroupPage() {
  const { examId = '', groupId = '' } = useParams();
  return (
    <AssignedExamGate examId={examId}>
      {(exam) => <GroupView exam={exam} groupId={groupId} />}
    </AssignedExamGate>
  );
}
