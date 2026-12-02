import { useId, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';

import { Alert, Button, Dialog } from '@/components/ui';
import { ReasonField, type ClassSession } from '@/features/groups';
import { getErrorMessage } from '@/lib/api';
import { formatCalendarDate } from '@/lib/utils/format-date';
import { toast } from '@/stores/toast.store';

import { useCancelSession } from '../hooks/useTeacherGroup';
import { isCancelReasonError } from '../utils/session-rules';

interface CancelSessionDialogProps {
  session: ClassSession;
  groupName: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/**
 * `POST /sessions/{id}/cancel` after confirmation, with the mandatory reason
 * (1–500 characters after trimming, as the API requires). The dialog says the
 * cancellation is for everyone and final. A refusal is shown as the API states
 * it; a session that moved meanwhile is reloaded by the mutation.
 */
export function CancelSessionDialog({
  session,
  groupName,
  open,
  onOpenChange,
}: CancelSessionDialogProps) {
  const { t, i18n } = useTranslation('teacherWorkspace');
  const language = i18n.resolvedLanguage ?? i18n.language;
  const formId = useId();
  const [reason, setReason] = useState('');
  const [missing, setMissing] = useState(false);
  const cancel = useCancelSession(session.groupId, session.id);

  const reasonError = missing
    ? t('errors.codes.CLASS_SESSION_CANCEL_REASON_REQUIRED', { ns: 'common' })
    : isCancelReasonError(cancel.error)
      ? getErrorMessage(cancel.error)
      : undefined;

  function close(next: boolean) {
    if (cancel.isPending) return;
    if (!next) {
      setReason('');
      setMissing(false);
      cancel.reset();
    }
    onOpenChange(next);
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    if (cancel.isPending) return;
    const trimmed = reason.trim();
    if (trimmed === '') {
      setMissing(true);
      return;
    }
    cancel.mutate(trimmed, {
      onSuccess: () => {
        close(false);
        toast.success(t('session.cancel.done'));
      },
    });
  }

  return (
    <Dialog
      open={open}
      onOpenChange={close}
      title={t('session.cancel.title')}
      description={t('session.cancel.description', {
        group: groupName,
        date: formatCalendarDate(session.occurrenceDate, language),
      })}
      footer={
        <>
          <Button variant="secondary" disabled={cancel.isPending} onClick={() => close(false)}>
            {t('session.cancel.keep')}
          </Button>
          <Button type="submit" form={formId} variant="danger" loading={cancel.isPending}>
            {t('session.cancel.confirm')}
          </Button>
        </>
      }
    >
      <form id={formId} noValidate onSubmit={submit} className="space-y-4 pb-2">
        <ReasonField
          label={t('session.cancel.reason')}
          hint={t('session.cancel.reasonHint')}
          value={reason}
          onChange={(value) => {
            setReason(value);
            if (missing && value.trim() !== '') setMissing(false);
          }}
          required
          error={reasonError}
        />
        {cancel.isError && !isCancelReasonError(cancel.error) ? (
          <Alert tone="danger">{getErrorMessage(cancel.error)}</Alert>
        ) : null}
      </form>
    </Dialog>
  );
}
