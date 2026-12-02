import { useId, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';

import { Alert, Button, Dialog, FormField, fieldControlClassName } from '@/components/ui';
import { getErrorMessage } from '@/lib/api';
import { hasErrorCode } from '@/lib/axios';
import { cn } from '@/lib/utils/cn';

import { MAX_ATTENDANCE_REASON_LENGTH, type AttendanceStatus } from '../types/academics.types';

/**
 * Changing an existing attendance record needs a reason (non-empty, ≤ 500;
 * kept in the append-only history). The dialog asks for it before sending.
 */
export function CorrectionDialog({
  open,
  name,
  from,
  to,
  pending,
  error,
  onConfirm,
  onOpenChange,
}: {
  open: boolean;
  /** Whose record changes. */
  name: string;
  from: AttendanceStatus;
  to: AttendanceStatus;
  pending: boolean;
  error: unknown;
  onConfirm: (reason: string) => void;
  onOpenChange: (open: boolean) => void;
}) {
  const { t, i18n } = useTranslation('academics');
  const count = new Intl.NumberFormat(i18n.resolvedLanguage ?? i18n.language);
  const formId = useId();
  const [reason, setReason] = useState('');
  const [missing, setMissing] = useState(false);

  const reasonError = missing
    ? t('correction.reasonRequired')
    : hasErrorCode(error, 'ATTENDANCE_CORRECTION_REASON_REQUIRED', 'ATTENDANCE_REASON_TOO_LONG')
      ? getErrorMessage(error)
      : undefined;

  function close(next: boolean) {
    if (pending) return;
    if (!next) {
      setReason('');
      setMissing(false);
    }
    onOpenChange(next);
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    const trimmed = reason.trim();
    if (trimmed === '') {
      setMissing(true);
      return;
    }
    onConfirm(trimmed);
  }

  return (
    <Dialog
      open={open}
      onOpenChange={close}
      title={t('correction.title', { name })}
      description={t('correction.description', {
        from: t(`attendance.status.${from}`),
        to: t(`attendance.status.${to}`),
      })}
      footer={
        <>
          <Button variant="secondary" disabled={pending} onClick={() => close(false)}>
            {t('actions.cancel', { ns: 'common' })}
          </Button>
          <Button type="submit" form={formId} loading={pending}>
            {t('correction.confirm')}
          </Button>
        </>
      }
    >
      <form id={formId} noValidate onSubmit={submit} className="space-y-4 pb-2">
        <FormField
          label={t('correction.reason')}
          hint={t('correction.reasonHint', {
            used: count.format(reason.length),
            max: count.format(MAX_ATTENDANCE_REASON_LENGTH),
          })}
          error={reasonError}
          required
        >
          {(control) => (
            <textarea
              {...control}
              value={reason}
              onChange={(event) => {
                setReason(event.target.value);
                setMissing(false);
              }}
              maxLength={MAX_ATTENDANCE_REASON_LENGTH}
              rows={3}
              className={cn(fieldControlClassName, 'h-auto min-h-24 resize-y py-2.5')}
            />
          )}
        </FormField>
        {error !== null && error !== undefined && !reasonError ? (
          <Alert tone="danger">{getErrorMessage(error)}</Alert>
        ) : null}
      </form>
    </Dialog>
  );
}
