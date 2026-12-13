import { RotateCw, Trophy, UserX } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { EmptyState } from '@/components/feedback';
import { Alert, Button, Skeleton } from '@/components/ui';
import { useSchoolGroups } from '@/features/groups';
import { SCHOOL_AREA_ROUTES } from '@/features/schools';
import { useStudent } from '@/features/students';
import { getErrorMessage } from '@/lib/api';
import { formatDateTime } from '@/lib/utils/format-date';
import { formatNumber } from '@/lib/utils/format-number';

import { useExamResults } from '../hooks/useExams';
import type { Exam, ExamErrorCounts, ExamQuestionResult, ExamResult } from '../types/exam.types';
import { formatScore } from '../utils/exam-display';
import { ResultsApprovalCard } from './ApproveResults';

/** A result's student, read by id (results carry no name). */
function StudentName({ studentId }: { studentId: string }) {
  const { t } = useTranslation('exams');
  const student = useStudent(studentId);
  if (student.data) return <>{student.data.fullName}</>;
  if (student.isError) return <>{t('results.unknownStudent')}</>;
  return <Skeleton className="inline-block h-4 w-32 align-middle" />;
}

/** The three tajweed counters, in the order the examiner records them. */
const COUNTERS = ['hiddenErrors', 'clearErrors', 'prompts'] as const;

/** The counters summed over the questions (0.83.0), as small labelled figures. */
export function ErrorTotals({ totals, language }: { totals: ExamErrorCounts; language: string }) {
  const { t } = useTranslation('exams');
  return (
    <dl className="flex flex-wrap gap-2">
      {COUNTERS.map((counter) => (
        <div
          key={counter}
          className="inline-flex items-baseline gap-1.5 rounded-md border border-border px-2 py-1 text-xs"
        >
          <dt className="text-muted-foreground">{t(`counters.${counter}`)}</dt>
          <dd className="font-semibold tabular-nums">{formatNumber(totals[counter], language)}</dd>
        </div>
      ))}
    </dl>
  );
}

/**
 * The scores of one result, question by question, as recorded. With the
 * counters of a result recorded since 0.83.0 (hidden errors, clear errors,
 * prompts), each question is a row of a small table; an older result shows
 * its scores only.
 */
export function QuestionScores({
  scores,
  maxScore,
  language,
  questions,
}: {
  scores: readonly number[];
  maxScore: number;
  language: string;
  questions?: readonly ExamQuestionResult[] | undefined;
}) {
  const { t } = useTranslation('exams');
  const score = (value: number) =>
    t('results.score', {
      score: formatScore(value, language),
      max: formatScore(maxScore, language),
    });
  const withCounters =
    questions !== undefined &&
    questions.length > 0 &&
    questions.every((item) => COUNTERS.every((counter) => item[counter] !== null));

  if (withCounters) {
    return (
      <table className="w-full table-fixed text-xs">
        <caption className="sr-only">{t('results.byQuestion')}</caption>
        <thead>
          <tr className="text-muted-foreground">
            <th scope="col" className="w-[22%] py-1.5 text-start font-medium">
              {t('results.questionColumn')}
            </th>
            <th scope="col" className="py-1.5 text-start font-medium">
              {t('results.scoreColumn')}
            </th>
            {COUNTERS.map((counter) => (
              <th key={counter} scope="col" className="py-1.5 text-start font-medium">
                {t(`counters.${counter}`)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-border border-t border-border">
          {questions.map((item) => (
            <tr key={item.question} className="tabular-nums">
              <th scope="row" className="py-1.5 text-start font-normal text-muted-foreground">
                {t('results.question', { number: formatNumber(item.question, language) })}
              </th>
              <td className="py-1.5 font-semibold">{score(item.score)}</td>
              {COUNTERS.map((counter) => (
                <td key={counter} className="py-1.5">
                  {formatNumber(item[counter] ?? 0, language)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    );
  }

  return (
    <ol aria-label={t('results.byQuestion')} className="flex flex-wrap gap-1.5">
      {scores.map((value, index) => (
        <li
          // The position is the question number: scores are in question order.
          key={index}
          className="inline-flex items-baseline gap-1 rounded-md bg-muted px-2 py-1 text-xs tabular-nums"
        >
          <span className="text-muted-foreground">
            {t('results.question', { number: index + 1 })}
          </span>
          <span className="font-semibold">{score(value)}</span>
        </li>
      ))}
    </ol>
  );
}

function ResultRow({
  result,
  exam,
  groupName,
  language,
}: {
  result: ExamResult;
  exam: Exam;
  groupName: string;
  language: string;
}) {
  const { t } = useTranslation('exams');
  return (
    <li className="space-y-3 px-5 py-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <Link
            to={SCHOOL_AREA_ROUTES.student(result.studentId)}
            className="font-medium break-words hover:text-primary hover:underline focus-visible:rounded-sm focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          >
            <StudentName studentId={result.studentId} />
          </Link>
          <p className="text-xs text-muted-foreground">
            {groupName}
            {t('results.separator')}
            {t('results.recordedAt', { date: formatDateTime(result.recordedAt, language) })}
          </p>
        </div>
        <p className="text-end">
          <span className="sr-only">{t('results.total')}</span>
          <span className="text-xl font-semibold tabular-nums">
            {formatScore(result.total, language)}
          </span>
          <span className="text-sm text-muted-foreground tabular-nums">
            {' / '}
            {formatScore(result.maxTotal, language)}
          </span>
        </p>
      </div>
      {result.errorTotals ? <ErrorTotals totals={result.errorTotals} language={language} /> : null}
      <QuestionScores
        scores={result.scores}
        maxScore={exam.maxScore}
        language={language}
        questions={result.questions}
      />
    </li>
  );
}

/**
 * Every recorded result of the exam (each question's score and the total, as
 * recorded by the examiners) and the students marked ABSENT when it
 * completed, with the approval that publishes them to the Parents (0.83.0).
 * Read-only: results are recorded by examiners and never change. Nothing is
 * ranked or computed here.
 */
export function ResultsPanel({ exam, language }: { exam: Exam; language: string }) {
  const { t } = useTranslation('exams');
  const results = useExamResults(exam.id);
  const groups = useSchoolGroups();
  const groupName = (id: string) =>
    groups.data?.find((group) => group.id === id)?.name ?? t('targets.unknownGroup');

  if (results.isError) {
    return (
      <Alert
        tone="danger"
        title={t('results.error')}
        action={
          <Button
            variant="secondary"
            size="sm"
            loading={results.isFetching}
            onClick={() => void results.refetch()}
          >
            {results.isFetching ? null : <RotateCw aria-hidden className="size-3.5" />}
            {t('actions.retry', { ns: 'common' })}
          </Button>
        }
      >
        {getErrorMessage(results.error)}
      </Alert>
    );
  }
  if (!results.data) {
    return (
      <div role="status" className="space-y-3">
        <span className="sr-only">{t('loading')}</span>
        <Skeleton className="h-24 rounded-2xl" />
        <Skeleton className="h-24 rounded-2xl" />
      </div>
    );
  }

  const recorded = results.data.results.filter((result) => result.examId === exam.id);
  const absent = results.data.absent;

  return (
    <div className="space-y-6">
      <ResultsApprovalCard
        exam={exam}
        recorded={recorded.length}
        absent={absent.length}
        language={language}
      />
      <p className="text-sm text-pretty text-muted-foreground">{t('results.readOnly')}</p>
      <section
        aria-labelledby="exam-results"
        className="rounded-2xl border border-border bg-surface shadow-card"
      >
        <h2 id="exam-results" className="border-b border-border px-5 py-4 font-semibold">
          {t('results.title')}
        </h2>
        {recorded.length === 0 ? (
          <EmptyState
            icon={Trophy}
            className="py-10"
            title={t('results.emptyTitle')}
            description={t('results.emptyDescription')}
          />
        ) : (
          <ul className="divide-y divide-border">
            {recorded.map((result) => (
              <ResultRow
                key={result.id}
                result={result}
                exam={exam}
                groupName={groupName(result.groupId)}
                language={language}
              />
            ))}
          </ul>
        )}
      </section>

      {absent.length > 0 ? (
        <section
          aria-labelledby="exam-absent"
          className="rounded-2xl border border-border bg-surface shadow-card"
        >
          <div className="space-y-1 border-b border-border px-5 py-4">
            <h2 id="exam-absent" className="font-semibold">
              {t('results.absentTitle')}
            </h2>
            <p className="text-sm text-pretty text-muted-foreground">
              {t('results.absentDescription')}
            </p>
          </div>
          <ul className="grid gap-x-6 gap-y-2 px-5 py-4 sm:grid-cols-2">
            {absent.map((student) => (
              <li key={student.studentId} className="flex min-w-0 items-center gap-2 text-sm">
                <UserX aria-hidden className="size-4 shrink-0 text-destructive" />
                <Link
                  to={SCHOOL_AREA_ROUTES.student(student.studentId)}
                  className="min-w-0 break-words hover:text-primary hover:underline focus-visible:rounded-sm focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                >
                  {student.fullName}
                </Link>
                <span className="text-xs text-muted-foreground">{groupName(student.groupId)}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
