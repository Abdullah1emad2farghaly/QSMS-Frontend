import {
  CalendarClock,
  ClipboardPen,
  ListOrdered,
  UserCheck,
  Users,
  type LucideIcon,
} from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useParams, useSearchParams } from 'react-router';

import { EmptyState } from '@/components/feedback';
import { PageContainer, PageHeader, UnavailableRecord } from '@/components/shared';
import { Alert, Button, Pagination, Skeleton } from '@/components/ui';
import {
  ExamStatusBadge,
  formatExamScore,
  useExamWhen,
  type Exam,
  type ExamPendingGroup,
  type ExamPendingStudent,
} from '@/features/exams';
import { useActiveSchoolId } from '@/features/schools';
import { cn } from '@/lib/utils/cn';
import { formatNumber } from '@/lib/utils/format-number';

import { ExamResultDialog } from '../components/ExamResultDialog';
import { QueryContent } from '../components/QueryContent';
import { RecordLoadError } from '../components/RecordLoadError';
import { TEACHER_AREA_ROUTES } from '../constants/routes';
import { useAssignedExam, useExamGroups, useExamPendingStudents } from '../hooks/useTeacherExams';
import { examRecording, isExamUnavailable, type ExamRecording } from '../utils/exam-result';

function Fact({
  icon: Icon,
  label,
  children,
}: {
  icon: LucideIcon;
  label: string;
  children: ReactNode;
}) {
  return (
    <div className="flex min-w-0 items-start gap-3">
      <span
        aria-hidden
        className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground"
      >
        <Icon className="size-4" />
      </span>
      <div className="min-w-0">
        <dt className="text-xs text-muted-foreground">{label}</dt>
        <dd className="font-medium break-words">{children}</dd>
      </div>
    </div>
  );
}

/** What the exam is, as the API describes it. Never a result. */
function ExamFacts({ exam, span, language }: { exam: Exam; span: string; language: string }) {
  const { t } = useTranslation('teacherWorkspace');
  return (
    <section
      aria-labelledby="teacher-exam-facts"
      className="rounded-2xl border border-border bg-surface p-5 shadow-card"
    >
      <h2 id="teacher-exam-facts" className="sr-only">
        {t('exams.details.factsTitle')}
      </h2>
      <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Fact icon={CalendarClock} label={t('fields.time', { ns: 'exams' })}>
          {span}
        </Fact>
        <Fact icon={ListOrdered} label={t('fields.questionCount', { ns: 'exams' })}>
          <span className="tabular-nums">
            {t('list.questions', {
              ns: 'exams',
              count: exam.questionCount,
              formatted: formatNumber(exam.questionCount, language),
              max: formatExamScore(exam.maxScore, language),
            })}
          </span>
          <span className="block text-sm font-normal text-muted-foreground">
            {t('list.maxTotal', { ns: 'exams', total: formatExamScore(exam.maxTotal, language) })}
          </span>
        </Fact>
        <Fact icon={Users} label={t('fields.target', { ns: 'exams' })}>
          {exam.wholeSchool
            ? t('targets.wholeSchool', { ns: 'exams' })
            : t('targets.groups', {
                ns: 'exams',
                count: exam.groupIds.length,
                formatted: formatNumber(exam.groupIds.length, language),
              })}
        </Fact>
      </dl>
    </section>
  );
}

/** When results can be recorded, from the exam's own status. */
function RecordingNote({ exam, recording }: { exam: Exam; recording: ExamRecording }) {
  const { t } = useTranslation('teacherWorkspace');
  if (recording === 'notStarted') return <Alert tone="info">{t('exams.details.notStarted')}</Alert>;
  if (recording === 'closed') return <Alert tone="info">{t('exams.details.closed')}</Alert>;
  return (
    <Alert tone="success">
      {exam.endAt === null ? t('exams.details.openNoEnd') : t('exams.details.open')}
    </Alert>
  );
}

/** The target groups, each with how many students are still to be examined. */
function GroupPicker({
  groups,
  selected,
  onSelect,
  language,
}: {
  groups: ExamPendingGroup[];
  selected: string;
  onSelect: (groupId: string) => void;
  language: string;
}) {
  const { t } = useTranslation('teacherWorkspace');
  return (
    <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
      {groups.map((group) => {
        const current = group.groupId === selected;
        return (
          <li key={group.groupId}>
            <button
              type="button"
              aria-pressed={current}
              onClick={() => onSelect(group.groupId)}
              className={cn(
                'flex w-full min-w-0 flex-col items-start gap-1 rounded-xl border px-4 py-3 text-start transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none',
                current
                  ? 'border-primary bg-primary-soft/40'
                  : 'border-border bg-surface hover:border-primary/40 hover:bg-primary-soft/30',
              )}
            >
              <span className="font-medium break-words">{group.groupName}</span>
              <span className="text-sm text-muted-foreground tabular-nums">
                {t('targets.pendingOf', {
                  ns: 'exams',
                  pending: formatNumber(group.pending, language),
                  total: formatNumber(group.total, language),
                })}
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

/** One group's students not examined yet, a page at a time. */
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
          <Skeleton className="h-14 w-full rounded-xl" />
          <Skeleton className="h-14 w-full rounded-xl" />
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
              {items.map((student) => (
                <li
                  key={student.studentId}
                  className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
                >
                  <span className="min-w-0 font-medium break-words">{student.fullName}</span>
                  {live ? (
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => onRecord(student)}
                      aria-label={t('exams.details.recordFor', { name: student.fullName })}
                    >
                      <ClipboardPen aria-hidden className="size-3.5" />
                      {t('exams.details.record')}
                    </Button>
                  ) : null}
                </li>
              ))}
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

function ExamView({ exam }: { exam: Exam }) {
  const { t } = useTranslation('teacherWorkspace');
  const when = useExamWhen(exam.startAt, exam.endAt);
  const { language } = when;
  const recording = examRecording(exam.status);
  const groups = useExamGroups(exam.id, { enabled: true, live: recording === 'open' });
  const [searchParams, setSearchParams] = useSearchParams();
  const [examining, setExamining] = useState<ExamPendingStudent | null>(null);

  const select = (groupId: string) =>
    setSearchParams(
      (current) => {
        const next = new URLSearchParams(current);
        next.set('group', groupId);
        return next;
      },
      { replace: true },
    );

  return (
    <PageContainer>
      <PageHeader
        title={t('details.title', { ns: 'exams', date: when.day })}
        meta={<ExamStatusBadge status={exam.status} />}
      />
      <div className="space-y-6">
        <ExamFacts exam={exam} span={when.span} language={language} />
        <RecordingNote exam={exam} recording={recording} />

        <section aria-labelledby="teacher-exam-students" className="space-y-4">
          <div className="min-w-0">
            <h2 id="teacher-exam-students" className="text-lg font-semibold">
              {t('targets.title', { ns: 'exams' })}
            </h2>
            <p className="text-sm text-pretty text-muted-foreground">
              {t('exams.details.studentsDescription')}
            </p>
          </div>
          <QueryContent
            query={groups}
            errorTitle={t('targets.error', { ns: 'exams' })}
            skeleton={
              <div role="status" className="grid gap-2 sm:grid-cols-2">
                <span className="sr-only">{t('dashboard.loading')}</span>
                <Skeleton className="h-16 rounded-xl" />
                <Skeleton className="h-16 rounded-xl" />
              </div>
            }
          >
            {(items) => {
              if (items.length === 0) {
                return (
                  <EmptyState
                    icon={Users}
                    title={t('targets.emptyTitle', { ns: 'exams' })}
                    className="rounded-xl border border-border py-10"
                  />
                );
              }
              const requested = searchParams.get('group');
              const selected =
                items.find((group) => group.groupId === requested)?.groupId ??
                items.find((group) => group.pending > 0)?.groupId ??
                items[0]?.groupId ??
                '';
              const group = items.find((item) => item.groupId === selected);
              return (
                <div className="space-y-4">
                  <GroupPicker
                    groups={items}
                    selected={selected}
                    onSelect={select}
                    language={language}
                  />
                  <section aria-labelledby="teacher-exam-pending" className="space-y-3">
                    <h3 id="teacher-exam-pending" className="font-semibold break-words">
                      {t('exams.details.pendingIn', { group: group?.groupName ?? '' })}
                    </h3>
                    <PendingStudents
                      key={selected}
                      exam={exam}
                      groupId={selected}
                      recording={recording}
                      onRecord={setExamining}
                    />
                  </section>
                </div>
              );
            }}
          </QueryContent>
        </section>
      </div>

      <ExamResultDialog exam={exam} student={examining} onClose={() => setExamining(null)} />
    </PageContainer>
  );
}

/**
 * One exam the Teacher is CURRENTLY an examiner of (`GET /exams/{id}`): what
 * it is, when results can be recorded, its target groups with their pending
 * students (`GET /exams/{id}/groups`, `…/groups/{groupId}/students`), and
 * recording one student's result while it is in progress. An exam the API
 * refuses (no longer an examiner, ENDED, unknown) or of another school is not
 * shown. Results are never shown to an examiner: the API does not give them.
 */
export default function TeacherExamPage() {
  const { t } = useTranslation('teacherWorkspace');
  const { examId = '' } = useParams();
  const schoolId = useActiveSchoolId();
  const exam = useAssignedExam(examId);

  if (
    schoolId === null ||
    isExamUnavailable(exam.error) ||
    (exam.data && exam.data.schoolId !== schoolId)
  ) {
    return (
      <UnavailableRecord
        title={t('exams.details.unavailableTitle')}
        description={t('exams.details.unavailableDescription')}
        backTo={TEACHER_AREA_ROUTES.EXAMS}
        backLabel={t('exams.details.backToExams')}
      />
    );
  }
  if (exam.data) return <ExamView exam={exam.data} />;
  if (exam.isError) {
    return <RecordLoadError title={t('details.error', { ns: 'exams' })} query={exam} />;
  }
  return (
    <PageContainer>
      <div role="status" className="space-y-6">
        <span className="sr-only">{t('dashboard.loading')}</span>
        <Skeleton className="h-9 w-64" />
        <Skeleton className="h-28 rounded-2xl" />
        <Skeleton className="h-64 rounded-2xl" />
      </div>
    </PageContainer>
  );
}
