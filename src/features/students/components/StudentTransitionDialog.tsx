import { useId, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';

import { Alert, Button, Dialog, FormField, fieldControlClassName } from '@/components/ui';
import { getErrorMessage } from '@/lib/api';
import { hasErrorCode } from '@/lib/axios';
import { cn } from '@/lib/utils/cn';
import { toast } from '@/stores/toast.store';

import { useStudentTransition } from '../hooks/useStudents';
import {
  MAX_STUDENT_REASON_LENGTH,
  type StudentTransition,
  type StudentWithGroup,
} from '../types/student.types';

interface StudentTransitionDialogProps {
  student: StudentWithGroup;
  transition: StudentTransition;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/**
 * `POST /students/{id}/{deactivate|reactivate|archive}` after confirmation,
 * with an optional reason (kept in the student's history). Archiving is final,
 * which the dialog says before sending, with the group the student leaves.
 */
export function StudentTransitionDialog({
  student,
  transition,
  open,
  onOpenChange,
}: StudentTransitionDialogProps) {
  const { t, i18n } = useTranslation('students');
  const formId = useId();
  const [reason, setReason] = useState('');
  const mutation = useStudentTransition(student.id);
  const count = new Intl.NumberFormat(i18n.resolvedLanguage ?? i18n.language);
  const reasonError = hasErrorCode(mutation.error, 'INVALID_STUDENT_REASON')
    ? getErrorMessage(mutation.error)
    : undefined;

  function close(next: boolean) {
    if (mutation.isPending) return;
    if (!next) {
      setReason('');
      mutation.reset();
    }
    onOpenChange(next);
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    if (mutation.isPending) return;
    const trimmed = reason.trim();
    mutation.mutate(
      { transition, reason: trimmed === '' ? null : trimmed },
      {
        onSuccess: (updated) => {
          close(false);
          toast.success(t(`transition.${transition}.done`, { name: updated.fullName }));
        },
      },
    );
  }

  return (
    <Dialog
      open={open}
      onOpenChange={close}
      title={t(`transition.${transition}.title`, { name: student.fullName })}
      description={t(`transition.${transition}.description`)}
      footer={
        <>
          <Button variant="secondary" disabled={mutation.isPending} onClick={() => close(false)}>
            {t('actions.cancel', { ns: 'common' })}
          </Button>
          <Button
            type="submit"
            form={formId}
            variant={transition === 'reactivate' ? 'primary' : 'danger'}
            loading={mutation.isPending}
          >
            {t(`transition.${transition}.confirm`)}
          </Button>
        </>
      }
    >
      <form id={formId} noValidate onSubmit={submit} className="space-y-4 pb-2">
        {transition === 'archive' ? (
          <Alert tone="warning">
            {t('transition.archive.final')}
            {student.groupName === null
              ? null
              : ` ${t('transition.archive.leavesGroup', { group: student.groupName })}`}
          </Alert>
        ) : null}
        <FormField
          label={t('transition.reason')}
          hint={t('transition.reasonHint', {
            used: count.format(reason.length),
            max: count.format(MAX_STUDENT_REASON_LENGTH),
          })}
          error={reasonError}
          optional
        >
          {(control) => (
            <textarea
              {...control}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              maxLength={MAX_STUDENT_REASON_LENGTH}
              rows={3}
              className={cn(fieldControlClassName, 'h-auto min-h-24 resize-y py-2.5')}
            />
          )}
        </FormField>
        {mutation.isError && !reasonError ? (
          <Alert tone="danger">{getErrorMessage(mutation.error)}</Alert>
        ) : null}
      </form>
    </Dialog>
  );
}
