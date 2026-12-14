import { MapPin, Minus, Plus } from 'lucide-react';
import { useId, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';

import { Alert, Button, Dialog, FormField, Input } from '@/components/ui';
import {
  formatExamScore,
  type Exam,
  type ExamErrorCounts,
  type ExamPendingStudent,
} from '@/features/exams';
import { getErrorMessage } from '@/lib/api';
import { cn } from '@/lib/utils/cn';
import { formatNumber } from '@/lib/utils/format-number';
import { toast } from '@/stores/toast.store';

import { useGpsAction } from '../hooks/useGpsAction';
import { useSubmitExamResult } from '../hooks/useTeacherExams';
import {
  emptyErrorCounts,
  ERROR_COUNTERS,
  MAX_ERROR_COUNT,
  parseErrorCount,
  provisionalTotal,
  validateErrorCounts,
  validateExamScores,
  type ErrorCounter,
  type ErrorCountTexts,
  type ExamScoreError,
} from '../utils/exam-result';
import { GpsProblemAlert } from './GpsProblemAlert';

/** One counter of one question: − / value / +, from 0 to 1000 (typing works too). */
function CounterField({
  label,
  question,
  value,
  invalid,
  disabled,
  onChange,
}: {
  label: string;
  /** "Question 3", for the accessible names. */
  question: string;
  value: string;
  invalid: boolean;
  disabled: boolean;
  onChange: (value: string) => void;
}) {
  const { t } = useTranslation('teacherWorkspace');
  const current = parseErrorCount(value);
  const name = t('exams.result.counterOf', { counter: label, question });
  const step = (delta: number) =>
    onChange(String(Math.min(MAX_ERROR_COUNT, Math.max(0, (current ?? 0) + delta))));
  const buttonClassName =
    'flex size-9 shrink-0 items-center justify-center text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:pointer-events-none disabled:opacity-40';

  return (
    <div className="min-w-0 space-y-1">
      <span aria-hidden className="block truncate text-xs font-medium text-muted-foreground">
        {label}
      </span>
      <div
        role="group"
        aria-label={name}
        className={cn(
          'flex h-9 items-stretch overflow-hidden rounded-lg border bg-surface',
          invalid ? 'border-destructive' : 'border-input',
        )}
      >
        <button
          type="button"
          aria-label={t('exams.result.decrease', { name })}
          disabled={disabled || current === null || current <= 0}
          onClick={() => step(-1)}
          className={cn(buttonClassName, 'border-e border-input')}
        >
          <Minus aria-hidden className="size-3.5" />
        </button>
        <input
          aria-label={name}
          aria-invalid={invalid || undefined}
          inputMode="numeric"
          value={value}
          disabled={disabled}
          onChange={(event) => onChange(event.target.value)}
          onFocus={(event) => event.target.select()}
          className="w-full min-w-0 bg-transparent text-center text-sm font-semibold tabular-nums focus-visible:outline-none"
        />
        <button
          type="button"
          aria-label={t('exams.result.increase', { name })}
          disabled={disabled || (current !== null && current >= MAX_ERROR_COUNT)}
          onClick={() => step(1)}
          className={cn(buttonClassName, 'border-s border-input')}
        >
          <Plus aria-hidden className="size-3.5" />
        </button>
      </div>
    </div>
  );
}

/**
 * The scores and, for each question (0.83.0), its hidden errors, clear errors
 * and prompts. Mounted while open, so every opening starts empty (counters at 0).
 */
function ResultForm({
  exam,
  formId,
  pending,
  onSubmit,
}: {
  exam: Exam;
  formId: string;
  pending: boolean;
  onSubmit: (scores: number[], errors: ExamErrorCounts[]) => void;
}) {
  const { t, i18n } = useTranslation('teacherWorkspace');
  const language = i18n.resolvedLanguage ?? i18n.language;
  const [texts, setTexts] = useState<string[]>(() =>
    Array.from({ length: exam.questionCount }, () => ''),
  );
  const [counts, setCounts] = useState<ErrorCountTexts[]>(() =>
    Array.from({ length: exam.questionCount }, emptyErrorCounts),
  );
  const [errors, setErrors] = useState<(ExamScoreError | null)[] | null>(null);
  const [invalidCounts, setInvalidCounts] = useState<ReadonlySet<string>>(() => new Set());
  const max = formatExamScore(exam.maxScore, language);

  function submit(event: FormEvent) {
    event.preventDefault();
    if (pending) return;
    const checked = validateExamScores(texts, exam.questionCount, exam.maxScore);
    const checkedCounts = validateErrorCounts(counts, exam.questionCount);
    setErrors(checked.errors);
    setInvalidCounts(checkedCounts.invalid);
    if (checked.scores && checkedCounts.counts) onSubmit(checked.scores, checkedCounts.counts);
  }

  const message = (index: number) => {
    const error = errors?.[index];
    if (!error) return undefined;
    return error === 'required'
      ? t('exams.result.errors.required')
      : t('exams.result.errors.invalid', { max });
  };

  const setCount = (index: number, counter: ErrorCounter, value: string) => {
    setCounts((current) =>
      current.map((row, i) => (i === index ? { ...row, [counter]: value } : row)),
    );
    setInvalidCounts((current) => {
      if (!current.has(`${index}:${counter}`)) return current;
      const next = new Set(current);
      next.delete(`${index}:${counter}`);
      return next;
    });
  };

  const totals = ERROR_COUNTERS.map((counter) => ({
    counter,
    value: counts.reduce((sum, row) => sum + (parseErrorCount(row[counter]) ?? 0), 0),
  }));
  const hasProblem = errors?.some((error) => error !== null) || invalidCounts.size > 0;

  return (
    <form id={formId} noValidate onSubmit={submit} className="space-y-4">
      {hasProblem ? <Alert tone="warning">{t('exams.result.fix')}</Alert> : null}
      <ol className="space-y-3">
        {texts.map((text, index) => {
          const question = t('exams.result.question', {
            number: formatNumber(index + 1, language),
          });
          const row = counts[index] ?? emptyErrorCounts();
          return (
            <li
              key={index}
              className="grid gap-3 rounded-xl border border-border bg-surface p-3.5 sm:grid-cols-[minmax(0,10rem)_minmax(0,1fr)] sm:items-end sm:gap-4"
            >
              <FormField label={question} error={message(index)} required>
                {(control) => (
                  <Input
                    {...control}
                    inputMode="decimal"
                    placeholder={t('exams.result.placeholder', { max })}
                    value={text}
                    onChange={(event) => {
                      const value = event.target.value;
                      setTexts((current) => current.map((item, i) => (i === index ? value : item)));
                    }}
                    disabled={pending}
                    className="text-center font-semibold tabular-nums"
                  />
                )}
              </FormField>
              <div className="grid grid-cols-3 gap-2">
                {ERROR_COUNTERS.map((counter) => (
                  <CounterField
                    key={counter}
                    label={t(`exams.result.counters.${counter}`)}
                    question={question}
                    value={row[counter]}
                    invalid={invalidCounts.has(`${index}:${counter}`)}
                    disabled={pending}
                    onChange={(value) => setCount(index, counter, value)}
                  />
                ))}
              </div>
            </li>
          );
        })}
      </ol>
      <div
        className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-lg bg-muted px-3 py-2 text-sm"
        aria-live="polite"
      >
        <p className="font-medium tabular-nums">
          {t('exams.result.total', {
            total: formatExamScore(provisionalTotal(texts, exam.maxScore), language),
            max: formatExamScore(exam.maxTotal, language),
          })}
        </p>
        <p className="flex flex-wrap gap-x-3 gap-y-1 text-muted-foreground tabular-nums">
          {totals.map(({ counter, value }) => (
            <span key={counter}>
              {t(`exams.result.counters.${counter}`)}{' '}
              <span className="font-semibold text-foreground">{formatNumber(value, language)}</span>
            </span>
          ))}
        </p>
      </div>
    </form>
  );
}

/**
 * Records ONE student's result (`POST /exams/{id}/results`): a score for every
 * question, in order, from 0 to the exam's maximum per question, with the
 * question's hidden errors, clear errors and prompts (0.83.0), sent with
 * ONE GPS reading. The Parent is told only that the child was examined until
 * the School Manager approves the results. A saved result can never be changed, which the dialog says
 * before saving. The total shown is a preview; the API keeps the real one.
 */
export function ExamResultDialog({
  exam,
  student,
  onClose,
}: {
  exam: Exam;
  /** The student being examined; null = closed. */
  student: ExamPendingStudent | null;
  onClose: () => void;
}) {
  const { t, i18n } = useTranslation('teacherWorkspace');
  const language = i18n.resolvedLanguage ?? i18n.language;
  const formId = useId();
  const submit = useSubmitExamResult(exam.id);
  const gps = useGpsAction();
  const busy = gps.locating || submit.isPending;

  function close() {
    if (busy) return;
    submit.reset();
    onClose();
  }

  return (
    <Dialog
      open={student !== null}
      onOpenChange={(open) => {
        if (!open) close();
      }}
      title={t('exams.result.title', { name: student?.fullName ?? '' })}
      className="sm:max-w-2xl"
      description={t('exams.result.description', {
        count: exam.questionCount,
        formatted: formatNumber(exam.questionCount, language),
        max: formatExamScore(exam.maxScore, language),
      })}
      footer={
        <>
          <Button variant="secondary" disabled={busy} onClick={close}>
            {t('actions.cancel', { ns: 'common' })}
          </Button>
          <Button type="submit" form={formId} loading={busy}>
            {busy ? null : <MapPin aria-hidden className="size-4" />}
            {t('exams.result.submit')}
          </Button>
        </>
      }
    >
      <div className="space-y-4 pb-2">
        <Alert tone="info">{t('exams.result.final')}</Alert>
        {student ? (
          <ResultForm
            key={student.studentId}
            exam={exam}
            formId={formId}
            pending={busy}
            onSubmit={(scores, errors) => {
              submit.reset();
              gps.withGps((reading) => {
                submit.mutate(
                  { studentId: student.studentId, scores, errors, gps: reading },
                  {
                    onSuccess: () => {
                      toast.success(t('exams.result.saved', { name: student.fullName }));
                      submit.reset();
                      onClose();
                    },
                  },
                );
              });
            }}
          />
        ) : null}
        <GpsProblemAlert problem={gps.problem} acquisition={gps.acquisition} />
        {submit.isError ? <Alert tone="danger">{getErrorMessage(submit.error)}</Alert> : null}
      </div>
    </Dialog>
  );
}
