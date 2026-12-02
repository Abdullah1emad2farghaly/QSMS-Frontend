import { useId } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { Alert, Button, Dialog, FormField, Input } from '@/components/ui';
import { getErrorMessage } from '@/lib/api';
import { applyServerFieldErrors, fieldErrorMessage, zodResolver } from '@/lib/forms';
import { toast } from '@/stores/toast.store';

import { useUpdateStudent } from '../hooks/useStudents';
import {
  updateStudentSchema,
  type UpdateStudentInput,
  type UpdateStudentValues,
} from '../schemas/student.schema';
import {
  MAX_STUDENT_NAME_LENGTH,
  type Student,
  type UpdateStudentRequest,
} from '../types/student.types';
import { EDIT_CODE_FIELDS, STUDENT_FIELD_ALIASES } from '../utils/student-errors';
import { composeStudentName, splitStudentName } from '../utils/student-name';
import { StudentNameFields } from './StudentNameFields';

interface EditStudentDialogProps {
  student: Student;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/**
 * `PATCH /students/{id}`: corrects the name and/or the join date of an ACTIVE
 * or INACTIVE student. The name keeps its two family parts (the Parent's
 * names); the Parent, the school and the National ID never change. Only the
 * values that differ are sent.
 */
export function EditStudentDialog({ student, open, onOpenChange }: EditStudentDialogProps) {
  const { t } = useTranslation('students');
  const formId = useId();
  const update = useUpdateStudent(student.id);
  const current = splitStudentName(student.fullName);
  const form = useForm<UpdateStudentInput, unknown, UpdateStudentValues>({
    resolver: zodResolver(updateStudentSchema),
    values: {
      ownName: current?.own ?? '',
      restOfName: current?.rest ?? '',
      joinDate: student.joinDate,
    },
  });
  const errors = form.formState.errors;
  const [ownName, restOfName] = useWatch({
    control: form.control,
    name: ['ownName', 'restOfName'],
  });
  const preview = current
    ? composeStudentName({ own: ownName, family: current.family, rest: restOfName })
    : null;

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
    if (values.joinDate !== student.joinDate) body.joinDate = values.joinDate;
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
          fields: ['ownName', 'joinDate'],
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
        {showBanner ? <Alert tone="danger">{getErrorMessage(update.error)}</Alert> : null}
      </form>
    </Dialog>
  );
}
