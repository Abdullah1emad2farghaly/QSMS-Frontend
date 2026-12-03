import { CalendarClock, ClipboardCheck, ListOrdered, Users } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { EmptyState } from '@/components/feedback';
import { PageContainer, PageHeader } from '@/components/shared';
import { Skeleton } from '@/components/ui';
import { ExamStatusBadge, formatExamScore, useExamWhen, type Exam } from '@/features/exams';
import { cn } from '@/lib/utils/cn';
import { formatNumber } from '@/lib/utils/format-number';

import { QueryContent } from '../components/QueryContent';
import { TEACHER_AREA_ROUTES } from '../constants/routes';
import { useAssignedExams } from '../hooks/useTeacherExams';
import { orderAssignedExams } from '../utils/exam-result';

/** One exam as the API describes it: when, its status, its questions and who it is for. */
function ExamCard({ exam }: { exam: Exam }) {
  const { t } = useTranslation('teacherWorkspace');
  const when = useExamWhen(exam.startAt, exam.endAt);
  const { language } = when;
  const live = exam.status === 'STARTED';

  return (
    <li
      className={cn(
        'group/card relative flex min-w-0 flex-col gap-3 rounded-xl border bg-surface p-4 transition-colors hover:border-primary/40 hover:bg-primary-soft/30',
        live ? 'border-primary/40 ring-1 ring-primary/20' : 'border-border',
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <h2 className="min-w-0 font-semibold break-words">
          <Link
            to={TEACHER_AREA_ROUTES.exam(exam.id)}
            className="group-hover/card:text-primary after:absolute after:inset-0 after:rounded-xl focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-ring"
          >
            {t('details.title', { ns: 'exams', date: when.day })}
          </Link>
        </h2>
        <ExamStatusBadge status={exam.status} />
      </div>
      <dl className="grid gap-2 text-sm">
        <div className="flex items-start gap-2">
          <dt className="sr-only">{t('fields.time', { ns: 'exams' })}</dt>
          <CalendarClock aria-hidden className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
          <dd className="min-w-0">{when.span}</dd>
        </div>
        <div className="flex items-start gap-2">
          <dt className="sr-only">{t('fields.questionCount', { ns: 'exams' })}</dt>
          <ListOrdered aria-hidden className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
          <dd className="min-w-0 tabular-nums">
            {t('list.questions', {
              ns: 'exams',
              count: exam.questionCount,
              formatted: formatNumber(exam.questionCount, language),
              max: formatExamScore(exam.maxScore, language),
            })}
            <span className="text-muted-foreground">
              {' · '}
              {t('list.maxTotal', {
                ns: 'exams',
                total: formatExamScore(exam.maxTotal, language),
              })}
            </span>
          </dd>
        </div>
        <div className="flex items-start gap-2">
          <dt className="sr-only">{t('fields.target', { ns: 'exams' })}</dt>
          <Users aria-hidden className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
          <dd className="min-w-0">
            {exam.wholeSchool
              ? t('targets.wholeSchool', { ns: 'exams' })
              : t('targets.groups', {
                  ns: 'exams',
                  count: exam.groupIds.length,
                  formatted: formatNumber(exam.groupIds.length, language),
                })}
          </dd>
        </div>
      </dl>
    </li>
  );
}

function ExamsSkeleton() {
  const { t } = useTranslation('teacherWorkspace');
  return (
    <div role="status" className="grid gap-3 md:grid-cols-2">
      <span className="sr-only">{t('dashboard.loading')}</span>
      <Skeleton className="h-36 rounded-xl" />
      <Skeleton className="h-36 rounded-xl" />
    </div>
  );
}

/**
 * The exams the Teacher is CURRENTLY an examiner of at the active school
 * (`GET /exams/assigned`, kept to the school): in progress first, then the
 * next ones, then the completed ones. An ENDED exam, or one the Teacher was
 * removed from, is no longer listed by the API.
 */
export default function TeacherExamsPage() {
  const { t, i18n } = useTranslation('teacherWorkspace');
  const language = i18n.resolvedLanguage ?? i18n.language;
  const exams = useAssignedExams();

  return (
    <PageContainer>
      <PageHeader
        title={t('exams.list.title')}
        description={t('exams.list.description')}
        meta={
          exams.data ? (
            <span className="text-sm text-muted-foreground">
              {t('list.count', {
                ns: 'exams',
                count: exams.data.length,
                formatted: formatNumber(exams.data.length, language),
              })}
            </span>
          ) : null
        }
      />
      <QueryContent
        query={exams}
        errorTitle={t('list.error', { ns: 'exams' })}
        skeleton={<ExamsSkeleton />}
      >
        {(items) =>
          items.length === 0 ? (
            <EmptyState
              icon={ClipboardCheck}
              title={t('exams.list.emptyTitle')}
              description={t('exams.list.emptyDescription')}
              className="rounded-2xl border border-dashed border-border"
            />
          ) : (
            <ul className="grid gap-3 md:grid-cols-2">
              {orderAssignedExams(items).map((exam) => (
                <ExamCard key={exam.id} exam={exam} />
              ))}
            </ul>
          )
        }
      </QueryContent>
    </PageContainer>
  );
}
