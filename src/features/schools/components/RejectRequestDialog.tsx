import { useId, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';

import { Alert, Button, Dialog, FormField, fieldControlClassName } from '@/components/ui';
import { getErrorMessage } from '@/lib/api';
import { hasErrorCode } from '@/lib/axios';
import { cn } from '@/lib/utils/cn';
import { toast } from '@/stores/toast.store';

import { useRejectSchool } from '../hooks/useSchools';
import { MAX_REJECTION_REASON_LENGTH, type School } from '../types/school.types';

interface RejectRequestDialogProps {
  school: School;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/**
 * `POST /schools/{id}/reject` with the mandatory reason (1–500 characters
 * after trimming). Rejection is final, which the dialog says before sending.
 */
export function RejectRequestDialog({ school, open, onOpenChange }: RejectRequestDialogProps) {
  const { t, i18n } = useTranslation('schools');
  const formId = useId();
  const [reason, setReason] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const reject = useRejectSchool(school.id);
  const trimmed = reason.trim();
  const localError = submitted && trimmed === '' ? t('review.reject.reasonRequired') : undefined;
  // The API's own wording when it refuses the reason itself.
  const serverReasonError = hasErrorCode(
    reject.error,
    'INVALID_REJECTION_REASON',
    'VALIDATION_FAILED',
  )
    ? getErrorMessage(reject.error)
    : undefined;
  const count = new Intl.NumberFormat(i18n.resolvedLanguage ?? i18n.language);

  function close(next: boolean) {
    if (reject.isPending) return;
    if (!next) {
      setReason('');
      setSubmitted(false);
      reject.reset();
    }
    onOpenChange(next);
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    setSubmitted(true);
    if (trimmed === '' || reject.isPending) return;
    reject.mutate(trimmed, {
      onSuccess: (rejected) => {
        close(false);
        toast.success(t('review.reject.done', { name: rejected.name }));
      },
    });
  }

  return (
    <Dialog
      open={open}
      onOpenChange={close}
      title={t('review.reject.title', { name: school.name })}
      description={t('review.reject.description')}
      footer={
        <>
          <Button variant="secondary" disabled={reject.isPending} onClick={() => close(false)}>
            {t('actions.cancel', { ns: 'common' })}
          </Button>
          <Button type="submit" form={formId} variant="danger" loading={reject.isPending}>
            {t('review.reject.confirm')}
          </Button>
        </>
      }
    >
      <form id={formId} noValidate onSubmit={submit} className="space-y-4 pb-2">
        <FormField
          label={t('review.reject.reason')}
          hint={t('review.reject.reasonHint', {
            used: count.format(reason.length),
            max: count.format(MAX_REJECTION_REASON_LENGTH),
          })}
          error={localError ?? serverReasonError}
          required
        >
          {(control) => (
            <textarea
              {...control}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              maxLength={MAX_REJECTION_REASON_LENGTH}
              rows={4}
              className={cn(fieldControlClassName, 'h-auto min-h-28 resize-y py-2.5')}
            />
          )}
        </FormField>
        {reject.isError && !serverReasonError ? (
          <Alert tone="danger">{getErrorMessage(reject.error)}</Alert>
        ) : null}
      </form>
    </Dialog>
  );
}
