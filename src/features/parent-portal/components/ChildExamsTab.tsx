import { ClipboardCheck } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { DateTile } from '@/components/shared';
import { StatusBadge } from '@/components/ui';
import {
  ErrorTotals,
  formatExamScore,
  QuestionScores,
  useExamWhen,
  type StudentExamOutcome,
} from '@/features/exams';
import type { StudentWithGroup } from '@/features/students';

import { useChildExams } from '../hooks/useExams';
import { ChildHistory, type HistoryPaging } from './ChildHistory';

/**
 * One exam of the child: its day and time (Africa/Cairo), then the total
 * out of the exam's maximum and each question as recorded, or "Absent" (no
 * result, no score). Until the school approves the exam's results (0.83.0)
 * the API gives no score: the row only says the child was examined.
 */
function ExamRow({ outcome }: { outcome: StudentExamOutcome }) {
  const { t } = useTranslation('exams');
  const when = useExamWhen(outcome.exam.startAt, outcome.exam.endAt);
  const { result } = outcome;

  return (
    <li className="space-y-3 rounded-2xl border border-border bg-surface px-4 py-3.5 shadow-card sm:px-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-center gap-3">
          <DateTile date={when.startDay} language={when.language} label={when.day} />
          <div className="min-w-0 space-y-0.5">
            <p className="font-medium">{t('details.title', { date: when.dayMedium })}</p>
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
              {formatExamScore(result.total, when.language)}
            </span>
            <span className="text-sm text-muted-foreground tabular-nums">
              {' / '}
              {formatExamScore(result.maxTotal, when.language)}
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
    </li>
  );
}

/**
 * The child's exam results and absences (`GET /exams/students/{id}`), one page
 * at a time as the API returns them, newest exam first by default. Exams still
 * pending are never listed by the API, and nothing is computed here. The page's
 * order (newest / oldest first) maps onto the exam's start (`-startAt` / `startAt`).
 */
export function ChildExamsTab({ child, ...paging }: HistoryPaging & { child: StudentWithGroup }) {
  const { t } = useTranslation('parentPortal');
  const { page, sort } = paging;
  const exams = useChildExams(child.id, page, sort === 'scheduledStart' ? 'startAt' : '-startAt');

  return (
    <ChildHistory
      {...paging}
      query={exams}
      label={t('child.tabs.exams')}
      errorTitle={t('history.error', { ns: 'exams' })}
      emptyIcon={ClipboardCheck}
      emptyTitle={t('child.exams.emptyTitle')}
      emptyDescription={t('child.exams.emptyDescription')}
      renderRow={(outcome) => <ExamRow key={outcome.exam.id} outcome={outcome} />}
    />
  );
}
