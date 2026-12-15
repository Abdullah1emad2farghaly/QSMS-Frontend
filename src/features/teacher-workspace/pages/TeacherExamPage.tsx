import {
  CalendarClock,
  ChevronRight,
  CircleCheck,
  ListOrdered,
  Users,
  type LucideIcon,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, Navigate, useParams, useSearchParams } from 'react-router';

import { EmptyState, QueryContent } from '@/components/feedback';
import { PageContainer, PageHeader } from '@/components/shared';
import { Skeleton } from '@/components/ui';
import {
  ExamStatusBadge,
  formatExamScore,
  useExamWhen,
  type Exam,
  type ExamPendingGroup,
} from '@/features/exams';
import { cn } from '@/lib/utils/cn';
import { formatNumber } from '@/lib/utils/format-number';

import { AssignedExamGate } from '../components/AssignedExamGate';
import { ExamRecordingNote } from '../components/ExamRecordingNote';
import { TEACHER_AREA_ROUTES } from '../constants/routes';
import { useExamGroups } from '../hooks/useTeacherExams';
import { examRecording } from '../utils/exam-result';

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

/**
 * A target group: how many of its students are examined, as a bar, and a link
 * to its own page, where their results are recorded.
 */
function GroupLink({
  examId,
  group,
  language,
}: {
  examId: string;
  group: ExamPendingGroup;
  language: string;
}) {
  const { t } = useTranslation('teacherWorkspace');
  const examined = Math.max(0, group.total - group.pending);
  const done = group.total > 0 && group.pending === 0;
  const share = group.total > 0 ? (examined / group.total) * 100 : 0;

  return (
    <li>
      <Link
        to={TEACHER_AREA_ROUTES.examGroup(examId, group.groupId)}
        className={cn(
          'group/card flex min-h-[4.75rem] items-center gap-4 rounded-xl border bg-surface px-4 py-3.5 transition-colors hover:border-primary/40 hover:bg-primary-soft/30 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none active:bg-primary-soft/50 motion-reduce:transition-none',
          done ? 'border-success/30' : 'border-border',
        )}
      >
        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex items-baseline justify-between gap-3">
            <span className="min-w-0 font-semibold break-words group-hover/card:text-primary">
              {group.groupName}
            </span>
            {done ? (
              <span className="inline-flex shrink-0 items-center gap-1 text-sm font-medium text-success">
                <CircleCheck aria-hidden className="size-4" />
                {t('exams.group.allExamined')}
              </span>
            ) : (
              <span className="shrink-0 text-sm font-medium text-primary tabular-nums">
                {t('exams.group.remaining', {
                  count: group.pending,
                  formatted: formatNumber(group.pending, language),
                })}
              </span>
            )}
          </div>
          <div aria-hidden className="h-1.5 overflow-hidden rounded-full bg-muted">
            <div
              className={cn('h-full rounded-full', done ? 'bg-success' : 'bg-primary')}
              style={{ width: `${share}%` }}
            />
          </div>
          <p className="text-xs text-muted-foreground tabular-nums">
            {t('exams.group.examined', {
              examined: formatNumber(examined, language),
              total: formatNumber(group.total, language),
            })}
          </p>
        </div>
        <ChevronRight
          aria-hidden
          className="size-5 shrink-0 text-muted-foreground transition-transform group-hover/card:translate-x-0.5 rtl:rotate-180 rtl:group-hover/card:-translate-x-0.5 motion-reduce:transition-none"
        />
      </Link>
    </li>
  );
}

function ExamView({ exam }: { exam: Exam }) {
  const { t } = useTranslation('teacherWorkspace');
  const when = useExamWhen(exam.startAt, exam.endAt);
  const { language } = when;
  const recording = examRecording(exam.status);
  const groups = useExamGroups(exam.id, { enabled: true, live: recording === 'open' });

  return (
    <PageContainer>
      <PageHeader
        title={t('details.title', { ns: 'exams', date: when.day })}
        meta={<ExamStatusBadge status={exam.status} />}
      />
      <div className="space-y-6">
        <ExamFacts exam={exam} span={when.span} language={language} />
        <ExamRecordingNote exam={exam} recording={recording} />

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
                <Skeleton className="h-20 rounded-xl" />
                <Skeleton className="h-20 rounded-xl" />
              </div>
            }
          >
            {(items) =>
              items.length === 0 ? (
                <EmptyState
                  icon={Users}
                  title={t('targets.emptyTitle', { ns: 'exams' })}
                  className="rounded-xl border border-border py-10"
                />
              ) : (
                <ul className="grid gap-2 sm:grid-cols-2">
                  {items.map((group) => (
                    <GroupLink
                      key={group.groupId}
                      examId={exam.id}
                      group={group}
                      language={language}
                    />
                  ))}
                </ul>
              )
            }
          </QueryContent>
        </section>
      </div>
    </PageContainer>
  );
}

/**
 * One exam the Teacher is CURRENTLY an examiner of (`GET /exams/{id}`): what
 * it is, when results can be recorded, and its target groups with how many of
 * their students are examined (`GET /exams/{id}/groups`). Each group opens on
 * its own page, where its students' results are recorded. The former address
 * of a group (`?group=`) opens that page. Results are never shown to an
 * examiner: the API does not give them.
 */
export default function TeacherExamPage() {
  const { examId = '' } = useParams();
  const [searchParams] = useSearchParams();
  const group = searchParams.get('group');
  if (group) return <Navigate to={TEACHER_AREA_ROUTES.examGroup(examId, group)} replace />;
  return <AssignedExamGate examId={examId}>{(exam) => <ExamView exam={exam} />}</AssignedExamGate>;
}
