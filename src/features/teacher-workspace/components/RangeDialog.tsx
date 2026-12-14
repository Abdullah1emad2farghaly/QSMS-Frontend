import { useId, type ComponentType, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { Alert, Button, Dialog } from '@/components/ui';
import type { QuranRange, RangeDirection } from '@/features/academics';
import { getErrorMessage } from '@/lib/api';

import type { GpsAcquisition, GpsProblem } from '../hooks/useGpsAction';
import type { StudyRangeFormProps } from '../types/study-kit.types';
import { GpsProblemAlert } from './GpsProblemAlert';

interface RangeDialogProps<TRange> {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: ReactNode;
  /** The study's own range form (memorization or revision). */
  form: ComponentType<StudyRangeFormProps<TRange>>;
  /** The range the form starts from (read when the dialog opens); null = empty. */
  initial: QuranRange | null;
  /** The group's progression: the direction of an empty form. */
  direction: RangeDirection;
  submitLabel: string;
  /** An optional reason (corrections): sent only when not blank. */
  withReason?: boolean;
  /** Shown above the form, e.g. why a range is suggested. */
  notice?: ReactNode;
  pending: boolean;
  /** The last refusal of the request, shown as the API states it. */
  error: unknown;
  gpsProblem?: GpsProblem | null;
  /** While the location is being acquired: its progress. */
  gpsAcquisition?: GpsAcquisition | null;
  onSubmit: (range: TRange, reason: string | undefined) => void;
}

/**
 * A dialog that asks for one range (and, for a correction, an optional
 * reason), then hands the request to the caller, which sends it. The form is
 * mounted only while open, so every opening starts from `initial`. Client
 * checks cover only what the form can know; the API decides the rest.
 */
export function RangeDialog<TRange>({
  open,
  onOpenChange,
  title,
  description,
  form: Form,
  initial,
  direction,
  submitLabel,
  withReason = false,
  notice,
  pending,
  error,
  gpsProblem = null,
  gpsAcquisition = null,
  onSubmit,
}: RangeDialogProps<TRange>) {
  const { t } = useTranslation('teacherWorkspace');
  const formId = useId();

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!pending) onOpenChange(next);
      }}
      title={title}
      description={description}
      footer={
        <>
          <Button variant="secondary" disabled={pending} onClick={() => onOpenChange(false)}>
            {t('actions.cancel', { ns: 'common' })}
          </Button>
          <Button type="submit" form={formId} loading={pending}>
            {submitLabel}
          </Button>
        </>
      }
    >
      <div className="space-y-4 pb-2">
        {notice}
        {open ? (
          <Form
            formId={formId}
            initial={initial}
            direction={direction}
            withReason={withReason}
            pending={pending}
            onSubmit={onSubmit}
          />
        ) : null}
        <GpsProblemAlert problem={gpsProblem} acquisition={gpsAcquisition} />
        {error ? <Alert tone="danger">{getErrorMessage(error)}</Alert> : null}
      </div>
    </Dialog>
  );
}
