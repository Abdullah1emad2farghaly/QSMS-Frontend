import { useId } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { Alert, Button, Dialog, FormField, Input } from '@/components/ui';
import { getErrorMessage } from '@/lib/api';
import { hasErrorCode } from '@/lib/axios';
import { applyServerFieldErrors, fieldErrorMessage, zodResolver } from '@/lib/forms';
import { toast } from '@/stores/toast.store';

import { useChangeEndTime, useUpdateExam } from '../hooks/useExams';
import {
  endTimeSchema,
  examFormSchema,
  type EndTimeInput,
  type ExamFormInput,
  type ExamFormValues,
} from '../schemas/exam.schema';
import type { Exam } from '../types/exam.types';
import { isoToWallTime, wallTimeToIso } from '../utils/cairo-time';
import { EXAM_CODE_FIELDS, EXAM_FORM_FIELDS } from '../utils/exam-display';
import { examToForm, toUpdateRequest } from '../utils/exam-form';
import { ExamFormFields } from './ExamFormFields';

interface DialogProps {
  exam: Exam;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/**
 * `PATCH /exams/{id}` while DRAFT or SCHEDULED, with only the fields that
 * changed. Examiners are managed on their own (they change until ENDED).
 */
export function EditExamDialog({ exam, open, onOpenChange }: DialogProps) {
  const { t } = useTranslation('exams');
  const formId = useId();
  const update = useUpdateExam(exam.id);
  const form = useForm<ExamFormInput, unknown, ExamFormValues>({
    resolver: zodResolver(examFormSchema),
    values: examToForm(exam),
  });
  const errors = form.formState.errors;

  function close(next: boolean) {
    if (update.isPending) return;
    if (!next) {
      update.reset();
      form.reset(examToForm(exam));
    }
    onOpenChange(next);
  }

  const onSubmit = form.handleSubmit((values) => {
    if (update.isPending) return;
    const body = toUpdateRequest(values, exam);
    if (Object.keys(body).length === 0) {
      toast.info(t('edit.nothingChanged'));
      close(false);
      return;
    }
    update.mutate(body, {
      onSuccess: () => {
        onOpenChange(false);
        toast.success(t('edit.done'));
      },
      onError: (error) => {
        applyServerFieldErrors(error, form.setError, {
          fields: EXAM_FORM_FIELDS,
          codeFields: EXAM_CODE_FIELDS,
        });
      },
    });
  });

  const showBanner = update.isError && Object.keys(errors).length === 0;

  return (
    <Dialog
      open={open}
      onOpenChange={close}
      title={t('edit.title')}
      description={t(exam.status === 'SCHEDULED' ? 'edit.scheduledNote' : 'edit.draftNote')}
      className="sm:max-w-2xl"
      footer={
        <>
          <Button variant="secondary" disabled={update.isPending} onClick={() => close(false)}>
            {t('actions.cancel', { ns: 'common' })}
          </Button>
          <Button type="submit" form={formId} loading={update.isPending}>
            {t('edit.save')}
          </Button>
        </>
      }
    >
      <form
        id={formId}
        noValidate
        onSubmit={(event) => void onSubmit(event)}
        className="space-y-4 pb-2"
      >
        <ExamFormFields form={form} withExaminers={false} />
        {showBanner ? <Alert tone="danger">{getErrorMessage(update.error)}</Alert> : null}
      </form>
    </Dialog>
  );
}

/**
 * `PUT /exams/{id}/end-time` while STARTED: a new end strictly in the future
 * (and after the start). It cannot be cleared; it decides the automatic
 * completion.
 */
export function EndTimeDialog({ exam, open, onOpenChange }: DialogProps) {
  const { t } = useTranslation('exams');
  const formId = useId();
  const change = useChangeEndTime(exam.id);
  const form = useForm<EndTimeInput>({
    resolver: zodResolver(endTimeSchema),
    values: { endAt: exam.endAt === null ? '' : isoToWallTime(exam.endAt) },
  });
  const error = form.formState.errors.endAt;

  function close(next: boolean) {
    if (change.isPending) return;
    if (!next) {
      change.reset();
      form.clearErrors();
    }
    onOpenChange(next);
  }

  const onSubmit = form.handleSubmit(({ endAt }) => {
    const iso = wallTimeToIso(endAt);
    if (iso === null || change.isPending) return;
    change.mutate(iso, {
      onSuccess: () => {
        onOpenChange(false);
        toast.success(t('endTime.done'));
      },
      onError: (mutationError) => {
        if (
          hasErrorCode(
            mutationError,
            'EXAM_INVALID_END',
            'EXAM_END_NOT_IN_FUTURE',
            'VALIDATION_FAILED',
          )
        ) {
          form.setError('endAt', { message: getErrorMessage(mutationError) });
        }
      },
    });
  });

  const fieldError = fieldErrorMessage(error);

  return (
    <Dialog
      open={open}
      onOpenChange={close}
      title={t(exam.endAt === null ? 'endTime.setTitle' : 'endTime.title')}
      description={t('endTime.description')}
      footer={
        <>
          <Button variant="secondary" disabled={change.isPending} onClick={() => close(false)}>
            {t('actions.cancel', { ns: 'common' })}
          </Button>
          <Button type="submit" form={formId} loading={change.isPending}>
            {t('endTime.save')}
          </Button>
        </>
      }
    >
      <form
        id={formId}
        noValidate
        onSubmit={(event) => void onSubmit(event)}
        className="space-y-4 pb-2"
      >
        <FormField
          label={t('fields.endAt')}
          hint={t('form.timeZoneHint')}
          error={fieldError}
          required
        >
          {(control) => <Input {...control} type="datetime-local" {...form.register('endAt')} />}
        </FormField>
        {change.isError && !fieldError ? (
          <Alert tone="danger">{getErrorMessage(change.error)}</Alert>
        ) : null}
      </form>
    </Dialog>
  );
}
