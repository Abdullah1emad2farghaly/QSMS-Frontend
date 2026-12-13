import { IdCard } from 'lucide-react';
import { useId, useMemo } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { Alert, Button, Dialog, fieldControlClassName, FormField, Input } from '@/components/ui';
import { toAsciiDigits } from '@/features/auth';
import { getErrorMessage } from '@/lib/api';
import { applyServerFieldErrors, fieldErrorMessage, zodResolver } from '@/lib/forms';
import { cn } from '@/lib/utils/cn';
import { toast } from '@/stores/toast.store';

import { useUpdateStudent } from '../hooks/useStudents';
import {
  makeUpdateStudentSchema,
  type UpdateStudentInput,
  type UpdateStudentValues,
} from '../schemas/student.schema';
import {
  MAX_STUDENT_NAME_LENGTH,
  MAX_STUDENT_REASON_LENGTH,
  type Student,
  type UpdateStudentRequest,
} from '../types/student.types';
import { EDIT_CODE_FIELDS, STUDENT_FIELD_ALIASES } from '../utils/student-errors';
import { composeStudentName, splitStudentName } from '../utils/student-name';
import { GenderChoice } from './GenderChoice';
import { StudentNameFields } from './StudentNameFields';

const SERVER_FIELDS = ['ownName', 'gender', 'joinDate', 'nationalId', 'reason'] as const;

interface EditStudentDialogProps {
  student: Student;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/**
 * `PATCH /students/{id}`: corrects the name, the gender, the join date and/or
 * the National ID of an ACTIVE or INACTIVE student. The name keeps its two
 * family parts (the Parent's names); the Parent and the school never change.
 * A National ID correction asks for a reason, kept in the history. Only the
 * values that differ are sent.
 */
export function EditStudentDialog({ student, open, onOpenChange }: EditStudentDialogProps) {
  const { t, i18n } = useTranslation('students');
  const formId = useId();
  const update = useUpdateStudent(student.id);
  const current = splitStudentName(student.fullName);
  const schema = useMemo(
    () => makeUpdateStudentSchema({ nationalId: student.nationalId, gender: student.gender }),
    [student.nationalId, student.gender],
  );
  const form = useForm<UpdateStudentInput, unknown, UpdateStudentValues>({
    resolver: zodResolver(schema),
    values: {
      ownName: current?.own ?? '',
      restOfName: current?.rest ?? '',
      gender: student.gender ?? '',
      joinDate: student.joinDate,
      nationalId: student.nationalId,
      reason: '',
    },
  });
  const errors = form.formState.errors;
  const [ownName, restOfName, nationalId, reason] = useWatch({
    control: form.control,
    name: ['ownName', 'restOfName', 'nationalId', 'reason'],
  });
  const preview = current
    ? composeStudentName({ own: ownName, family: current.family, rest: restOfName })
    : null;
  // The reason appears as soon as the typed National ID differs from the stored one.
  const nationalIdChanged = toAsciiDigits(nationalId).replace(/\s/g, '') !== student.nationalId;
  const count = new Intl.NumberFormat(i18n.resolvedLanguage ?? i18n.language);

  function close(next: boolean) {
    if (update.isPending) return;
    if (!next) {
      update.reset();
      form.reset();
    }
    onOpenChange(next);
  }

  const onSubmit = form.handleSubmit((values) => {
    if (!current || update.isPending) return;
    const fullName = composeStudentName({
      own: values.ownName,
      family: current.family,
      rest: values.restOfName,
    });
    if (fullName.length > MAX_STUDENT_NAME_LENGTH) {
      form.setError('restOfName', { message: 'students:validation.nameTooLong' });
      return;
    }
    const body: UpdateStudentRequest = {};
    if (fullName !== student.fullName) body.fullName = fullName;
    if (values.gender !== null && values.gender !== student.gender) body.gender = values.gender;
    if (values.joinDate !== student.joinDate) body.joinDate = values.joinDate;
    if (values.nationalId !== student.nationalId) {
      body.nationalId = values.nationalId;
      body.reason = values.reason;
    }
    if (Object.keys(body).length === 0) {
      close(false);
      toast.info(t('edit.nothingChanged'));
      return;
    }
    update.mutate(body, {
      onSuccess: (updated) => {
        close(false);
        toast.success(t('edit.done', { name: updated.fullName }));
      },
      onError: (error) => {
        applyServerFieldErrors(error, form.setError, {
          fields: SERVER_FIELDS,
          fieldAliases: STUDENT_FIELD_ALIASES,
          codeFields: EDIT_CODE_FIELDS,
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
      description={t('edit.description')}
      className="sm:max-w-2xl"
      footer={
        <>
          <Button variant="secondary" disabled={update.isPending} onClick={() => close(false)}>
            {t('actions.cancel', { ns: 'common' })}
          </Button>
          <Button type="submit" form={formId} loading={update.isPending} disabled={!current}>
            {t('edit.save')}
          </Button>
        </>
      }
    >
      <form
        id={formId}
        noValidate
        onSubmit={(event) => void onSubmit(event)}
        className="space-y-5 pb-2"
      >
        {current ? (
          <StudentNameFields
            family={current.family}
            ownInput={form.register('ownName')}
            restInput={form.register('restOfName')}
            ownError={fieldErrorMessage(errors.ownName)}
            restError={fieldErrorMessage(errors.restOfName)}
            preview={preview}
          />
        ) : (
          <Alert tone="warning">{t('edit.nameUnreadable')}</Alert>
        )}

        <Controller
          control={form.control}
          name="gender"
          render={({ field, fieldState }) => (
            <GenderChoice
              value={field.value}
              onChange={field.onChange}
              onBlur={field.onBlur}
              error={fieldErrorMessage(fieldState.error)}
              {...(student.gender === null ? { hint: t('edit.genderMissing') } : {})}
            />
          )}
        />

        <FormField label={t('fields.joinDate')} error={fieldErrorMessage(errors.joinDate)} required>
          {(control) => (
            <Input
              {...control}
              {...form.register('joinDate')}
              type="date"
              className="sm:max-w-56"
            />
          )}
        </FormField>

        <div
          className={cn(
            'space-y-4 rounded-xl border p-4 transition-colors',
            nationalIdChanged ? 'border-warning/50 bg-warning-soft/40' : 'border-border',
          )}
        >
          <h3 className="flex items-center gap-2 text-sm font-semibold">
            <IdCard aria-hidden className="size-4 text-muted-foreground" />
            {t('edit.nationalIdTitle')}
          </h3>
          <FormField
            label={t('fields.nationalId')}
            hint={t('edit.nationalIdHint')}
            error={fieldErrorMessage(errors.nationalId)}
            required
          >
            {(control) => (
              <Input
                {...control}
                {...form.register('nationalId')}
                inputMode="numeric"
                dir="ltr"
                maxLength={40}
                autoComplete="off"
                className="text-start tabular-nums sm:max-w-72"
              />
            )}
          </FormField>
          {nationalIdChanged ? (
            <FormField
              label={t('edit.reason')}
              hint={t('edit.reasonHint', {
                used: count.format(reason.length),
                max: count.format(MAX_STUDENT_REASON_LENGTH),
              })}
              error={fieldErrorMessage(errors.reason)}
              required
            >
              {(control) => (
                <textarea
                  {...control}
                  {...form.register('reason')}
                  maxLength={MAX_STUDENT_REASON_LENGTH}
                  rows={2}
                  placeholder={t('edit.reasonPlaceholder')}
                  className={cn(fieldControlClassName, 'h-auto min-h-20 resize-y py-2.5')}
                />
              )}
            </FormField>
          ) : null}
        </div>

        {showBanner ? <Alert tone="danger">{getErrorMessage(update.error)}</Alert> : null}
      </form>
    </Dialog>
  );
}
