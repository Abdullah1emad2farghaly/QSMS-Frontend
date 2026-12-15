import {
  Check,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  MapPin,
  Minus,
  Pencil,
  Plus,
} from 'lucide-react';
import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';

import { Alert, Button, Dialog } from '@/components/ui';
import { formatExamScore, type Exam, type ExamPendingStudent } from '@/features/exams';
import { getErrorMessage } from '@/lib/api';
import { cn } from '@/lib/utils/cn';
import { formatNumber } from '@/lib/utils/format-number';
import { toast } from '@/stores/toast.store';

import { useGpsAction } from '../hooks/useGpsAction';
import { useSubmitExamResult } from '../hooks/useTeacherExams';
import {
  ERROR_COUNTERS,
  MAX_ERROR_COUNT,
  parseErrorCount,
  provisionalTotal,
  type ErrorCounter,
} from '../utils/exam-result';
import {
  finishSteps,
  goToStep,
  hasProblems,
  isReview,
  nextStep,
  previousStep,
  questionCountOf,
  questionProblems,
  questionState,
  setCounter,
  setScore,
  startResultSteps,
  type QuestionState,
  type ResultSteps,
} from '../utils/exam-result-steps';
import { parseBoundedScore } from '../utils/score';
import { GpsProblemAlert } from './GpsProblemAlert';

/** Moves focus once the new step is on screen (after the dialog's own focus on opening). */
function focusLater(find: () => HTMLElement | null | undefined) {
  window.requestAnimationFrame(() => {
    const element = find();
    element?.focus();
    if (element instanceof HTMLInputElement) element.select();
  });
}

/**
 * The questions as numbered markers (done, to correct, current, not reached),
 * then the review. A step already reached can be opened again; the bar scrolls
 * the current step into view (an exam has up to 200 questions).
 */
function QuestionBar({
  steps,
  maxScore,
  disabled,
  onOpen,
}: {
  steps: ResultSteps;
  maxScore: number;
  disabled: boolean;
  onOpen: (step: number) => void;
}) {
  const { t, i18n } = useTranslation('teacherWorkspace');
  const language = i18n.resolvedLanguage ?? i18n.language;
  const listRef = useRef<HTMLOListElement>(null);
  const count = questionCountOf(steps);

  useEffect(() => {
    listRef.current
      ?.querySelector('[aria-current="step"]')
      ?.scrollIntoView?.({ block: 'nearest', inline: 'center' });
  }, [steps.step]);

  const marker = (state: QuestionState) =>
    cn(
      'relative flex size-9 shrink-0 items-center justify-center rounded-full border text-sm font-semibold tabular-nums transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none motion-reduce:transition-none',
      state === 'current' && 'border-primary bg-primary text-primary-foreground shadow-xs',
      state === 'done' && 'border-primary/40 bg-primary-soft text-primary hover:border-primary',
      state === 'problem' &&
        'border-destructive bg-destructive-soft text-destructive hover:border-destructive',
      state === 'upcoming' && 'border-border text-muted-foreground',
    );

  const reviewState: QuestionState = isReview(steps)
    ? 'current'
    : steps.reached >= count
      ? 'done'
      : 'upcoming';

  return (
    <nav aria-label={t('exams.result.questions')} className="-mx-1">
      <ol ref={listRef} className="flex items-center gap-1.5 overflow-x-auto px-1 py-1.5">
        {steps.scores.map((_, index) => {
          const state = questionState(steps, index, maxScore);
          const number = formatNumber(index + 1, language);
          return (
            <li key={index} className="flex items-center gap-1.5">
              <button
                type="button"
                className={marker(state)}
                aria-current={state === 'current' ? 'step' : undefined}
                aria-label={`${t('exams.result.question', { number })}${
                  state === 'current' ? '' : `, ${t(`exams.result.state.${state}`)}`
                }`}
                disabled={disabled || state === 'upcoming'}
                onClick={() => onOpen(index)}
              >
                {number}
              </button>
              <span
                aria-hidden
                className={cn(
                  'h-px w-3 shrink-0',
                  index < steps.reached ? 'bg-primary/50' : 'bg-border',
                )}
              />
            </li>
          );
        })}
        <li>
          <button
            type="button"
            className={cn(marker(reviewState), 'w-auto gap-1.5 px-3')}
            aria-current={reviewState === 'current' ? 'step' : undefined}
            disabled={disabled || reviewState === 'upcoming'}
            onClick={() => onOpen(count)}
          >
            <ClipboardCheck aria-hidden className="size-4" />
            {t('exams.result.review')}
          </button>
        </li>
      </ol>
    </nav>
  );
}

/** One counter of the open question: − / value / +, from 0 to 1000 (typing works too). */
function CounterField({
  counter,
  question,
  value,
  invalid,
  disabled,
  onChange,
}: {
  counter: ErrorCounter;
  /** "Question 3", for the accessible names. */
  question: string;
  value: string;
  invalid: boolean;
  disabled: boolean;
  onChange: (value: string) => void;
}) {
  const { t } = useTranslation('teacherWorkspace');
  const label = t(`exams.result.counters.${counter}`);
  const current = parseErrorCount(value);
  const name = t('exams.result.counterOf', { counter: label, question });
  const step = (delta: number) =>
    onChange(String(Math.min(MAX_ERROR_COUNT, Math.max(0, (current ?? 0) + delta))));
  const buttonClassName =
    'flex size-11 shrink-0 items-center justify-center text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:bg-muted focus-visible:outline-none disabled:pointer-events-none disabled:opacity-40 motion-reduce:transition-none';

  return (
    <div className="flex items-center justify-between gap-3 rounded-xl border border-border bg-surface px-3 py-2.5 sm:flex-col sm:items-stretch sm:gap-2 sm:p-3">
      <span aria-hidden className="min-w-0 truncate text-sm font-medium">
        {label}
      </span>
      <div
        role="group"
        aria-label={name}
        className={cn(
          'flex h-11 w-36 shrink-0 items-stretch overflow-hidden rounded-lg border bg-background focus-within:ring-2 focus-within:ring-ring sm:w-full',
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
          <Minus aria-hidden className="size-4" />
        </button>
        <input
          aria-label={name}
          aria-invalid={invalid || undefined}
          inputMode="numeric"
          enterKeyHint="next"
          value={value}
          disabled={disabled}
          onChange={(event) => onChange(event.target.value)}
          onFocus={(event) => event.target.select()}
          className={cn(
            'w-full min-w-0 bg-transparent text-center text-lg font-semibold tabular-nums focus-visible:outline-none',
            current !== null && current > 0 ? 'text-foreground' : 'text-muted-foreground',
          )}
        />
        <button
          type="button"
          aria-label={t('exams.result.increase', { name })}
          disabled={disabled || (current !== null && current >= MAX_ERROR_COUNT)}
          onClick={() => step(1)}
          className={cn(buttonClassName, 'border-s border-input')}
        >
          <Plus aria-hidden className="size-4" />
        </button>
      </div>
    </div>
  );
}

/** The open question: its score, then its three counters. Enter goes on. */
function QuestionPanel({
  exam,
  steps,
  formId,
  disabled,
  onChange,
  onNext,
}: {
  exam: Exam;
  steps: ResultSteps;
  formId: string;
  disabled: boolean;
  onChange: (steps: ResultSteps) => void;
  onNext: () => void;
}) {
  const { t, i18n } = useTranslation('teacherWorkspace');
  const language = i18n.resolvedLanguage ?? i18n.language;
  const scoreId = useId();
  const hintId = useId();
  const errorId = useId();
  const index = steps.step;
  const number = formatNumber(index + 1, language);
  const question = t('exams.result.question', { number });
  const max = formatExamScore(exam.maxScore, language);
  const shown = steps.checked.includes(index);
  const problems = questionProblems(steps, index, exam.maxScore);
  const scoreError = shown ? problems.score : null;
  const row = steps.counts[index];
  const fullMark = String(exam.maxScore);

  function submit(event: FormEvent) {
    event.preventDefault();
    onNext();
  }

  return (
    <form id={formId} noValidate onSubmit={submit} className="space-y-5">
      <h3 className="text-base font-semibold">
        {t('exams.result.questionOf', {
          number,
          total: formatNumber(exam.questionCount, language),
        })}
      </h3>

      {shown && hasProblems(problems) ? (
        <Alert tone="warning">{t('exams.result.fixQuestion')}</Alert>
      ) : null}

      <div className="space-y-2">
        <div className="flex items-center justify-between gap-3">
          <label htmlFor={scoreId} className="text-sm font-medium">
            {t('exams.result.score')}
            <span className="sr-only">, {question}</span>
          </label>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={disabled || steps.scores[index] === fullMark}
            onClick={() => onChange(setScore(steps, index, fullMark))}
          >
            {t('exams.result.fullMark')}
          </Button>
        </div>
        <div
          className={cn(
            'flex h-16 items-center overflow-hidden rounded-xl border bg-background focus-within:ring-2 focus-within:ring-ring',
            scoreError ? 'border-destructive' : 'border-input',
          )}
        >
          <input
            id={scoreId}
            data-score
            inputMode="decimal"
            enterKeyHint={index === exam.questionCount - 1 ? 'done' : 'next'}
            autoComplete="off"
            placeholder={t('exams.result.placeholder', { max })}
            aria-invalid={scoreError ? true : undefined}
            aria-describedby={scoreError ? `${errorId} ${hintId}` : hintId}
            value={steps.scores[index] ?? ''}
            disabled={disabled}
            onChange={(event) => onChange(setScore(steps, index, event.target.value))}
            className="h-full w-full min-w-0 bg-transparent px-4 text-center text-3xl font-semibold tabular-nums placeholder:text-xl placeholder:font-normal placeholder:text-muted-foreground/60 focus-visible:outline-none"
          />
          <span
            aria-hidden
            className="flex h-full shrink-0 items-center border-s border-input bg-muted px-4 text-base font-medium text-muted-foreground tabular-nums"
          >
            / {max}
          </span>
        </div>
        {scoreError ? (
          <p id={errorId} className="text-sm font-medium text-destructive">
            {scoreError === 'required'
              ? t('exams.result.errors.required')
              : t('exams.result.errors.invalid', { max })}
          </p>
        ) : null}
        <p id={hintId} className="text-xs text-muted-foreground">
          {t('exams.result.scoreHint', { max })}
        </p>
      </div>

      <fieldset className="space-y-2">
        <legend className="mb-2 text-sm font-medium">{t('exams.result.countsTitle')}</legend>
        <div className="grid gap-2 sm:grid-cols-3">
          {ERROR_COUNTERS.map((counter) => (
            <CounterField
              key={counter}
              counter={counter}
              question={question}
              value={row?.[counter] ?? '0'}
              invalid={shown && problems.counters.includes(counter)}
              disabled={disabled}
              onChange={(value) => onChange(setCounter(steps, index, counter, value))}
            />
          ))}
        </div>
      </fieldset>
    </form>
  );
}

/** Every question before saving: the total, the counts, and a way back to each question. */
function ReviewPanel({
  exam,
  steps,
  disabled,
  onOpen,
}: {
  exam: Exam;
  steps: ResultSteps;
  disabled: boolean;
  onOpen: (step: number) => void;
}) {
  const { t, i18n } = useTranslation('teacherWorkspace');
  const language = i18n.resolvedLanguage ?? i18n.language;
  const max = formatExamScore(exam.maxScore, language);
  const scoreText = (text: string) => {
    const score = parseBoundedScore(text, exam.maxScore);
    return score === null ? '—' : formatExamScore(score, language);
  };
  const totals = ERROR_COUNTERS.map((counter) => ({
    counter,
    value: steps.counts.reduce((sum, row) => sum + (parseErrorCount(row[counter]) ?? 0), 0),
  }));

  return (
    <div className="space-y-4">
      <div className="space-y-1">
        <h3 tabIndex={-1} data-review-title className="text-base font-semibold focus:outline-none">
          {t('exams.result.reviewTitle')}
        </h3>
        <p className="text-sm text-muted-foreground">{t('exams.result.reviewDescription')}</p>
      </div>

      <div className="grid gap-3 rounded-xl border border-primary/25 bg-primary-soft/50 p-4 sm:grid-cols-[auto_minmax(0,1fr)] sm:items-center sm:gap-6">
        <div>
          <p className="text-xs font-medium text-muted-foreground">
            {t('exams.result.totalLabel')}
          </p>
          <p className="text-2xl font-semibold tabular-nums">
            {formatExamScore(provisionalTotal(steps.scores, exam.maxScore), language)}
            <span className="text-base font-medium text-muted-foreground">
              {' / '}
              {formatExamScore(exam.maxTotal, language)}
            </span>
          </p>
        </div>
        <dl className="grid grid-cols-3 gap-2 sm:border-s sm:border-primary/20 sm:ps-6">
          {totals.map(({ counter, value }) => (
            <div key={counter} className="min-w-0">
              <dt className="truncate text-xs text-muted-foreground">
                {t(`exams.result.counters.${counter}`)}
              </dt>
              <dd className="text-lg font-semibold tabular-nums">
                {formatNumber(value, language)}
              </dd>
            </div>
          ))}
        </dl>
      </div>

      <ol className="divide-y divide-border overflow-hidden rounded-xl border border-border">
        {steps.scores.map((score, index) => {
          const number = formatNumber(index + 1, language);
          const problem = hasProblems(questionProblems(steps, index, exam.maxScore));
          const row = steps.counts[index];
          return (
            <li
              key={index}
              className={cn(
                'flex items-center gap-3 px-3 py-2.5',
                problem ? 'bg-destructive-soft/60' : 'bg-surface',
              )}
            >
              <span
                aria-hidden
                className={cn(
                  'flex size-8 shrink-0 items-center justify-center rounded-full text-xs font-semibold tabular-nums',
                  problem ? 'bg-destructive text-destructive-foreground' : 'bg-muted',
                )}
              >
                {number}
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium">
                  {t('exams.result.question', { number })}
                  {problem ? (
                    <span className="ms-2 text-xs font-medium text-destructive">
                      {t('exams.result.needsFix')}
                    </span>
                  ) : null}
                </p>
                <p className="flex flex-wrap gap-x-3 text-xs text-muted-foreground">
                  {ERROR_COUNTERS.map((counter) => (
                    <span key={counter}>
                      {t(`exams.result.counters.${counter}`)}{' '}
                      <span className="font-semibold text-foreground tabular-nums">
                        {formatNumber(parseErrorCount(row?.[counter] ?? '') ?? 0, language)}
                      </span>
                    </span>
                  ))}
                </p>
              </div>
              <p className="shrink-0 text-sm font-semibold tabular-nums">
                {t('exams.result.questionScore', {
                  score: scoreText(score),
                  max,
                })}
              </p>
              <Button
                variant="ghost"
                size="icon"
                className="size-9 shrink-0"
                aria-label={t('exams.result.edit', { number })}
                disabled={disabled}
                onClick={() => onOpen(index)}
              >
                <Pencil aria-hidden className="size-4" />
              </Button>
            </li>
          );
        })}
      </ol>

      <Alert tone="info">{t('exams.result.final')}</Alert>
    </div>
  );
}

/**
 * Records ONE student's result (`POST /exams/{id}/results`) question by
 * question: each question's score (0 to the exam's maximum per question) and
 * its hidden errors, clear errors and prompts (0.83.0). Next checks the open
 * question; Previous and the question markers go back without checking; the
 * review shows every question before saving. The save sends every question in
 * ONE request with ONE GPS reading. The Parent is told only that the child was
 * examined until the School Manager approves the results. A saved result can
 * never be changed, which the review says before saving. The total shown is a
 * preview; the API keeps the real one.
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
  const panelRef = useRef<HTMLDivElement>(null);
  const submit = useSubmitExamResult(exam.id);
  const gps = useGpsAction();
  const busy = gps.locating || submit.isPending;

  // Every student starts a new draft, on the first question (reset while rendering).
  const [steps, setSteps] = useState<ResultSteps | null>(null);
  if (student && steps?.studentId !== student.studentId) {
    setSteps(startResultSteps(student.studentId, exam.questionCount));
  }
  const current = student && steps?.studentId === student.studentId ? steps : null;
  const step = current?.step ?? 0;
  const reviewing = current ? isReview(current) : false;

  // Each step opens with its first control focused: the score, or the review's title.
  const studentId = current?.studentId;
  useEffect(() => {
    if (!studentId) return;
    focusLater(() =>
      panelRef.current?.querySelector<HTMLElement>(
        reviewing ? '[data-review-title]' : '[data-score]',
      ),
    );
  }, [step, studentId, reviewing]);

  function close() {
    if (busy) return;
    submit.reset();
    onClose();
  }

  function next() {
    if (!current || busy) return;
    const moved = nextStep(current, exam.maxScore);
    setSteps(moved);
    if (moved.step === current.step) {
      focusLater(() => panelRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]'));
    }
  }

  function save() {
    if (!current || !student || busy) return;
    const finished = finishSteps(current, exam.maxScore);
    if ('steps' in finished) {
      setSteps(finished.steps);
      return;
    }
    submit.reset();
    gps.withGps((reading) => {
      submit.mutate(
        { studentId: student.studentId, ...finished.result, gps: reading },
        {
          onSuccess: () => {
            toast.success(t('exams.result.saved', { name: student.fullName }));
            submit.reset();
            onClose();
          },
        },
      );
    });
  }

  const open = (target: number) => {
    if (current && !busy) setSteps(goToStep(current, target));
  };

  const forward = <ChevronRight aria-hidden className="size-4 rtl:rotate-180" />;
  const back = <ChevronLeft aria-hidden className="size-4 rtl:rotate-180" />;
  const progress = current
    ? Math.round((Math.min(current.reached, exam.questionCount) / exam.questionCount) * 100)
    : 0;

  return (
    <Dialog
      open={student !== null}
      onOpenChange={(isOpen) => {
        if (!isOpen) close();
      }}
      title={t('exams.result.title', { name: student?.fullName ?? '' })}
      className="sm:max-w-2xl"
      fullScreenOnPhone
      description={t('exams.result.description', {
        count: exam.questionCount,
        formatted: formatNumber(exam.questionCount, language),
        max: formatExamScore(exam.maxScore, language),
      })}
      footer={
        current ? (
          <>
            <Button variant="ghost" disabled={busy} onClick={close} className="sm:me-auto">
              {t('actions.cancel', { ns: 'common' })}
            </Button>
            <div className={cn('grid gap-2 sm:flex', step > 0 && 'grid-cols-2')}>
              {step > 0 ? (
                <Button
                  variant="secondary"
                  disabled={busy}
                  onClick={() => setSteps(previousStep(current))}
                >
                  {back}
                  {t('exams.result.previous')}
                </Button>
              ) : null}
              {reviewing ? (
                <Button loading={busy} onClick={save}>
                  {busy ? null : <MapPin aria-hidden className="size-4" />}
                  {t('exams.result.submit')}
                </Button>
              ) : (
                <Button type="submit" form={formId} disabled={busy}>
                  {step === exam.questionCount - 1 ? (
                    <>
                      <Check aria-hidden className="size-4" />
                      {t('exams.result.toReview')}
                    </>
                  ) : (
                    <>
                      {t('exams.result.next')}
                      {forward}
                    </>
                  )}
                </Button>
              )}
            </div>
          </>
        ) : null
      }
    >
      {current ? (
        <div className="space-y-4 pb-2">
          <div className="space-y-2">
            <QuestionBar steps={current} maxScore={exam.maxScore} disabled={busy} onOpen={open} />
            <div className="flex items-center gap-3">
              <div aria-hidden className="h-1 flex-1 overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full rounded-full bg-primary transition-[width] duration-300 motion-reduce:transition-none"
                  style={{ width: `${Math.max(progress, 4)}%` }}
                />
              </div>
              <p className="shrink-0 text-sm font-medium tabular-nums" aria-live="polite">
                {t('exams.result.total', {
                  total: formatExamScore(provisionalTotal(current.scores, exam.maxScore), language),
                  max: formatExamScore(exam.maxTotal, language),
                })}
              </p>
            </div>
          </div>

          <div ref={panelRef} key={step} className="animate-step-in motion-reduce:animate-none">
            {reviewing ? (
              <ReviewPanel exam={exam} steps={current} disabled={busy} onOpen={open} />
            ) : (
              <QuestionPanel
                exam={exam}
                steps={current}
                formId={formId}
                disabled={busy}
                onChange={setSteps}
                onNext={next}
              />
            )}
          </div>

          <GpsProblemAlert problem={gps.problem} acquisition={gps.acquisition} />
          {submit.isError ? <Alert tone="danger">{getErrorMessage(submit.error)}</Alert> : null}
        </div>
      ) : null}
    </Dialog>
  );
}
