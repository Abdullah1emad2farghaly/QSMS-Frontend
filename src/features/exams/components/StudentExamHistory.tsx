import { ArrowUpRight, ClipboardCheck, RotateCw } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { EmptyState } from '@/components/feedback';
import { DateTile } from '@/components/shared';
import { Alert, Button, Pagination, Skeleton, StatusBadge } from '@/components/ui';
import { SCHOOL_AREA_ROUTES } from '@/features/schools';
import { getErrorMessage } from '@/lib/api';

import { useStudentExams } from '../hooks/useExams';
import { useExamWhen } from '../hooks/useExamWhen';
import type { ExamSort, StudentExamOutcome } from '../types/exam.types';
import { formatScore } from '../utils/exam-display';
import { ErrorTotals, QuestionScores } from './ResultsPanel';

function OutcomeRow({ outcome }: { outcome: StudentExamOutcome }) {
  const { t } = useTranslation('exams');
  const when = useExamWhen(outcome.exam.startAt, outcome.exam.endAt);
  const { result } = outcome;
  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-center gap-3">
          <DateTile date={when.startDay} language={when.language} label={when.day} />
          <div className="min-w-0 space-y-0.5">
            <Link
              to={SCHOOL_AREA_ROUTES.exam(outcome.exam.id)}
              className="inline-flex items-center gap-1 font-medium hover:text-primary hover:underline focus-visible:rounded-sm focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            >
              {t('details.title', { date: when.dayMedium })}
              <ArrowUpRight aria-hidden className="size-3.5 shrink-0 rtl:-scale-x-100" />
            </Link>
            <p className="text-xs text-muted-foreground tabular-nums">{when.span}</p>
          </div>
        </div>
        {outcome.outcome === 'ABSENT' ? (
          <StatusBadge tone="danger" label={t('history.absent')} />
        ) : result === null ? (
          <StatusBadge tone="info" label={t('history.examined')} />
        ) : (
          <p className="text-end">
            <span className="sr-only">{t('results.total')}</span>
            <span className="text-xl font-semibold tabular-nums">
              {formatScore(result.total, when.language)}
            </span>
            <span className="text-sm text-muted-foreground tabular-nums">
              {' / '}
              {formatScore(result.maxTotal, when.language)}
            </span>
          </p>
        )}
      </div>
      {outcome.outcome === 'ABSENT' ? (
        <p className="text-sm text-muted-foreground">{t('history.absentNote')}</p>
      ) : result === null ? (
        <p className="text-sm text-muted-foreground">{t('history.awaitingApproval')}</p>
      ) : (
        <>
          {outcome.resultApproved ? null : (
            <StatusBadge tone="warning" label={t('approval.badge.ready')} />
          )}
          {result.errorTotals ? (
            <ErrorTotals totals={result.errorTotals} language={when.language} />
          ) : null}
          <QuestionScores
            scores={result.scores}
            maxScore={outcome.exam.maxScore}
            language={when.language}
            questions={result.questions}
          />
        </>
      )}
    </div>
  );
}

/**
 * A student's recorded exam results and absences (`GET /exams/students/{id}`),
 * newest first by default, as the API returns them. Pending exams are never
 * listed by the API, and nothing is computed here.
 */
export function StudentExamHistory({
  studentId,
  schoolId,
  page,
  sort,
  onPageChange,
}: {
  studentId: string;
  schoolId: string;
  page: number;
  sort: ExamSort;
  onPageChange: (page: number) => void;
}) {
  const { t } = useTranslation('exams');
  const outcomes = useStudentExams(studentId, page, sort);

  if (outcomes.isError && !outcomes.data) {
    return (
      <Alert
        tone="danger"
        title={t('history.error')}
        action={
          <Button
            variant="secondary"
            size="sm"
            loading={outcomes.isFetching}
            onClick={() => void outcomes.refetch()}
          >
            {outcomes.isFetching ? null : <RotateCw aria-hidden className="size-3.5" />}
            {t('actions.retry', { ns: 'common' })}
          </Button>
        }
      >
        {getErrorMessage(outcomes.error)}
      </Alert>
    );
  }
  if (!outcomes.data) {
    return (
      <div role="status" className="space-y-3">
        <span className="sr-only">{t('loading')}</span>
        <Skeleton className="h-24 rounded-2xl" />
        <Skeleton className="h-24 rounded-2xl" />
      </div>
    );
  }

  // Exams belong to the student's ONE school; anything else is never shown.
  const items = outcomes.data.items.filter((item) => item.exam.schoolId === schoolId);
  if (items.length === 0) {
    return (
      <div className="rounded-2xl border border-border bg-surface shadow-card">
        <EmptyState icon={ClipboardCheck} title={t('history.empty')} />
      </div>
    );
  }
  return (
    <div className="space-y-4">
      <ul className="space-y-3">
        {items.map((outcome) => (
          <li
            key={outcome.exam.id}
            className="rounded-2xl border border-border bg-surface px-4 py-3.5 shadow-card sm:px-5"
          >
            <OutcomeRow outcome={outcome} />
          </li>
        ))}
      </ul>
      <Pagination
        page={page}
        totalPages={outcomes.data.meta.totalPages}
        total={outcomes.data.meta.total}
        disabled={outcomes.isFetching}
        onPageChange={onPageChange}
      />
    </div>
  );
}
