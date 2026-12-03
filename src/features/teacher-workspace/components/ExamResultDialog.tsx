import { MapPin } from 'lucide-react';
import { useId, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';

import { Alert, Button, Dialog, FormField, Input } from '@/components/ui';
import { formatExamScore, type Exam, type ExamPendingStudent } from '@/features/exams';
import { getErrorMessage } from '@/lib/api';
import { formatNumber } from '@/lib/utils/format-number';
import { toast } from '@/stores/toast.store';

import { useGpsAction } from '../hooks/useGpsAction';
import { useSubmitExamResult } from '../hooks/useTeacherExams';
import { provisionalTotal, validateExamScores, type ExamScoreError } from '../utils/exam-result';
import { GpsProblemAlert } from './GpsProblemAlert';

/** The scores, one field per question; mounted while open, so every opening starts empty. */
function ResultForm({
  exam,
  formId,
  pending,
  onSubmit,
}: {
  exam: Exam;
  formId: string;
  pending: boolean;
  onSubmit: (scores: number[]) => void;
}) {
  const { t, i18n } = useTranslation('teacherWorkspace');
  const language = i18n.resolvedLanguage ?? i18n.language;
  const [texts, setTexts] = useState<string[]>(() =>
    Array.from({ length: exam.questionCount }, () => ''),
  );
  const [errors, setErrors] = useState<(ExamScoreError | null)[] | null>(null);
  const max = formatExamScore(exam.maxScore, language);

  function submit(event: FormEvent) {
    event.preventDefault();
    if (pending) return;
    const checked = validateExamScores(texts, exam.questionCount, exam.maxScore);
    setErrors(checked.errors);
    if (checked.scores) onSubmit(checked.scores);
  }

  const message = (index: number) => {
    const error = errors?.[index];
    if (!error) return undefined;
    return error === 'required'
      ? t('exams.result.errors.required')
      : t('exams.result.errors.invalid', { max });
  };

  return (
    <form id={formId} noValidate onSubmit={submit} className="space-y-4">
      {errors?.some((error) => error !== null) ? (
        <Alert tone="warning">{t('exams.result.fix')}</Alert>
      ) : null}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
        {texts.map((text, index) => (
          <FormField
            key={index}
            label={t('exams.result.question', { number: formatNumber(index + 1, language) })}
            error={message(index)}
            required
          >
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
              />
            )}
          </FormField>
        ))}
      </div>
      <p
        className="rounded-lg bg-muted px-3 py-2 text-sm font-medium tabular-nums"
        aria-live="polite"
      >
        {t('exams.result.total', {
          total: formatExamScore(provisionalTotal(texts, exam.maxScore), language),
          max: formatExamScore(exam.maxTotal, language),
        })}
      </p>
    </form>
  );
}

/**
 * Records ONE student's result (`POST /exams/{id}/results`): a score for every
 * question, in order, from 0 to the exam's maximum per question, sent with
 * ONE GPS reading. A saved result can never be changed, which the dialog says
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
            onSubmit={(scores) => {
              submit.reset();
              gps.withGps((reading) => {
                submit.mutate(
                  { studentId: student.studentId, scores, gps: reading },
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
        <GpsProblemAlert problem={gps.problem} />
        {submit.isError ? <Alert tone="danger">{getErrorMessage(submit.error)}</Alert> : null}
      </div>
    </Dialog>
  );
}
