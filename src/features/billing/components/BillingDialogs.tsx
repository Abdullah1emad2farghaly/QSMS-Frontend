import { useId, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';

import {
  Alert,
  Button,
  ConfirmDialog,
  Dialog,
  FormField,
  fieldControlClassName,
} from '@/components/ui';
import { StudentPicker } from '@/features/students';
import { getErrorMessage } from '@/lib/api';
import { hasErrorCode } from '@/lib/axios';
import { cn } from '@/lib/utils/cn';
import { toast } from '@/stores/toast.store';

import {
  useCreateStudentSubscription,
  useRecordPayment,
  useReversePayment,
  useWaiveSubscription,
} from '../hooks/useBilling';
import { MAX_REVERSAL_REASON_LENGTH, type BillingMonth } from '../types/billing.types';
import { formatMonth } from '../utils/month';

interface SubscriptionRef {
  id: string;
  studentName: string;
  month: BillingMonth;
}

interface OpenProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/**
 * `POST /payments/subscriptions/{id}` with `method: CASH` after confirmation.
 * No amount exists in the API. The API refuses (and nothing changes) when an
 * older month of the student is neither paid nor waived.
 */
export function RecordPaymentDialog({
  subscription,
  language,
  open,
  onOpenChange,
}: OpenProps & { subscription: SubscriptionRef; language: string }) {
  const { t } = useTranslation('billing');
  const record = useRecordPayment();
  const month = formatMonth(subscription.month, language);

  return (
    <ConfirmDialog
      open={open}
      onOpenChange={(next) => {
        if (record.isPending) return;
        if (!next) record.reset();
        onOpenChange(next);
      }}
      title={t('pay.title', { name: subscription.studentName, month })}
      description={t('pay.description')}
      confirmLabel={t('pay.confirm')}
      loading={record.isPending}
      onConfirm={() =>
        record.mutate(subscription.id, {
          onSuccess: () => {
            toast.success(t('pay.done', { name: subscription.studentName, month }));
            onOpenChange(false);
          },
        })
      }
    >
      {record.isError ? <Alert tone="danger">{getErrorMessage(record.error)}</Alert> : null}
    </ConfirmDialog>
  );
}

/**
 * `POST /subscriptions/{id}/waive` (School Manager only): UNPAID → WAIVED. The
 * API offers no way back; a waived month no longer blocks newer months.
 */
export function WaiveDialog({
  subscription,
  language,
  open,
  onOpenChange,
}: OpenProps & { subscription: SubscriptionRef; language: string }) {
  const { t } = useTranslation('billing');
  const waive = useWaiveSubscription();
  const month = formatMonth(subscription.month, language);

  return (
    <ConfirmDialog
      open={open}
      onOpenChange={(next) => {
        if (waive.isPending) return;
        if (!next) waive.reset();
        onOpenChange(next);
      }}
      title={t('waive.title', { name: subscription.studentName, month })}
      description={t('waive.description')}
      confirmLabel={t('waive.confirm')}
      tone="danger"
      loading={waive.isPending}
      onConfirm={() =>
        waive.mutate(subscription.id, {
          onSuccess: () => {
            toast.success(t('waive.done', { name: subscription.studentName, month }));
            onOpenChange(false);
          },
        })
      }
    >
      {waive.isError ? <Alert tone="danger">{getErrorMessage(waive.error)}</Alert> : null}
    </ConfirmDialog>
  );
}

/**
 * `POST /payments/{id}/reverse` with a reason (1–500 characters after
 * trimming). The payment is KEPT as reversed history and its subscription
 * becomes UNPAID; refused while a newer month of the student is paid.
 */
export function ReversePaymentDialog({
  paymentId,
  studentName,
  month,
  language,
  open,
  onOpenChange,
}: OpenProps & { paymentId: string; studentName: string; month: BillingMonth; language: string }) {
  const { t, i18n } = useTranslation('billing');
  const count = new Intl.NumberFormat(i18n.resolvedLanguage ?? i18n.language);
  const formId = useId();
  const reverse = useReversePayment();
  const [reason, setReason] = useState('');
  const [missing, setMissing] = useState(false);
  const monthLabel = formatMonth(month, language);

  const reasonError = missing
    ? t('reverse.reasonRequired')
    : hasErrorCode(
          reverse.error,
          'PAYMENT_REVERSAL_REASON_REQUIRED',
          'PAYMENT_REVERSAL_REASON_TOO_LONG',
        )
      ? getErrorMessage(reverse.error)
      : undefined;

  function close(next: boolean) {
    if (reverse.isPending) return;
    if (!next) {
      setReason('');
      setMissing(false);
      reverse.reset();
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
    reverse.mutate(
      { paymentId, reason: trimmed },
      {
        onSuccess: () => {
          toast.success(t('reverse.done', { name: studentName, month: monthLabel }));
          close(false);
        },
      },
    );
  }

  return (
    <Dialog
      open={open}
      onOpenChange={close}
      title={t('reverse.title', { name: studentName, month: monthLabel })}
      description={t('reverse.description')}
      footer={
        <>
          <Button variant="secondary" disabled={reverse.isPending} onClick={() => close(false)}>
            {t('actions.cancel', { ns: 'common' })}
          </Button>
          <Button type="submit" form={formId} variant="danger" loading={reverse.isPending}>
            {t('reverse.confirm')}
          </Button>
        </>
      }
    >
      <form id={formId} noValidate onSubmit={submit} className="space-y-4 pb-2">
        <FormField
          label={t('reverse.reason')}
          hint={t('reverse.reasonHint', {
            used: count.format(reason.length),
            max: count.format(MAX_REVERSAL_REASON_LENGTH),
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
              maxLength={MAX_REVERSAL_REASON_LENGTH}
              rows={3}
              className={cn(fieldControlClassName, 'h-auto min-h-24 resize-y py-2.5')}
            />
          )}
        </FormField>
        {reverse.isError && !reasonError ? (
          <Alert tone="danger">{getErrorMessage(reverse.error)}</Alert>
        ) : null}
      </form>
    </Dialog>
  );
}

/**
 * `POST /subscriptions/schools/{schoolId}/students/{studentId}`: the CURRENT
 * month's subscription of ONE active student who has none (e.g. joined after
 * the bulk creation, which must exist first). `studentId` preselects one.
 */
export function CreateSubscriptionDialog({
  month,
  language,
  student,
  open,
  onOpenChange,
}: OpenProps & {
  month: BillingMonth;
  language: string;
  student?: { id: string; name: string };
}) {
  const { t } = useTranslation('billing');
  const create = useCreateStudentSubscription();
  const [studentId, setStudentId] = useState<string | null>(null);
  const chosen = student?.id ?? studentId;
  const monthLabel = formatMonth(month, language);

  function close(next: boolean) {
    if (create.isPending) return;
    if (!next) {
      setStudentId(null);
      create.reset();
    }
    onOpenChange(next);
  }

  return (
    <Dialog
      open={open}
      onOpenChange={close}
      title={
        student
          ? t('createOne.titleFor', { name: student.name, month: monthLabel })
          : t('createOne.title', { month: monthLabel })
      }
      description={t('createOne.description')}
      footer={
        <>
          <Button variant="secondary" disabled={create.isPending} onClick={() => close(false)}>
            {t('actions.cancel', { ns: 'common' })}
          </Button>
          <Button
            loading={create.isPending}
            disabled={chosen === null}
            onClick={() => {
              if (chosen === null) return;
              create.mutate(chosen, {
                onSuccess: (subscription) => {
                  toast.success(
                    t('createOne.done', {
                      name: subscription.studentName ?? student?.name ?? '',
                      month: monthLabel,
                    }),
                  );
                  close(false);
                },
              });
            }}
          >
            {t('createOne.confirm')}
          </Button>
        </>
      }
    >
      <div className="space-y-4 pb-2">
        {student ? null : (
          <FormField label={t('createOne.student')} hint={t('createOne.studentHint')} required>
            {(control) => (
              <StudentPicker
                {...control}
                value={studentId}
                onChange={(id) => {
                  setStudentId(id);
                  create.reset();
                }}
              />
            )}
          </FormField>
        )}
        {create.isError ? <Alert tone="danger">{getErrorMessage(create.error)}</Alert> : null}
      </div>
    </Dialog>
  );
}
