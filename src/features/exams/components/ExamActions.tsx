import {
  CalendarCheck,
  CircleStop,
  Clock,
  Flag,
  Pencil,
  Trash2,
  XCircle,
  type LucideIcon,
} from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';

import { Alert, Button, ConfirmDialog } from '@/components/ui';
import { SCHOOL_AREA_ROUTES } from '@/features/schools';
import { getErrorMessage } from '@/lib/api';
import { toast } from '@/stores/toast.store';

import type { ExamTransition } from '../api/exams.api';
import { useDeleteExam, useExamTransition } from '../hooks/useExams';
import type { Exam } from '../types/exam.types';
import { examActions } from '../utils/exam-display';
import { EditExamDialog, EndTimeDialog } from './ExamDialogs';

type Confirmable = ExamTransition | 'delete';
type Open = Confirmable | 'edit' | 'endTime' | null;

const ICONS: Record<Confirmable, LucideIcon> = {
  schedule: CalendarCheck,
  cancel: XCircle,
  complete: CircleStop,
  end: Flag,
  delete: Trash2,
};

/** Irreversible or destructive actions are confirmed in red. */
const DANGER: ReadonlySet<Confirmable> = new Set(['cancel', 'end', 'delete']);

/**
 * The actions the API allows for the exam's CURRENT status, each confirmed
 * with what it does: schedule (DRAFT), edit, cancel or delete (before the
 * start), change the end time or complete without an end (STARTED), end
 * (COMPLETED, final). Automatic moves are the API's; nothing is assumed.
 */
export function ExamActions({ exam }: { exam: Exam }) {
  const { t } = useTranslation('exams');
  const navigate = useNavigate();
  const allowed = examActions(exam);
  const transition = useExamTransition(exam.id);
  const remove = useDeleteExam(exam.id);
  const [open, setOpen] = useState<Open>(null);

  const confirmables: Confirmable[] = [
    ...(allowed.schedule ? (['schedule'] as const) : []),
    ...(allowed.complete ? (['complete'] as const) : []),
    ...(allowed.end ? (['end'] as const) : []),
    ...(allowed.cancel ? (['cancel'] as const) : []),
    ...(allowed.remove ? (['delete'] as const) : []),
  ];
  const pending = transition.isPending || remove.isPending;
  const error = open === 'delete' ? remove.error : transition.error;

  function confirm(action: Confirmable) {
    if (action === 'delete') {
      remove.mutate(undefined, {
        onSuccess: () => {
          toast.success(t('actions.delete.done'));
          void navigate(SCHOOL_AREA_ROUTES.EXAMS, { replace: true });
        },
      });
      return;
    }
    transition.mutate(action, {
      onSuccess: () => {
        setOpen(null);
        toast.success(t(`actions.${action}.done`));
      },
    });
  }

  if (!allowed.edit && !allowed.changeEndTime && confirmables.length === 0) return null;

  return (
    <>
      <div className="flex flex-wrap gap-2">
        {allowed.edit ? (
          <Button variant="secondary" onClick={() => setOpen('edit')}>
            <Pencil aria-hidden className="size-4" />
            {t('actions.edit')}
          </Button>
        ) : null}
        {allowed.changeEndTime ? (
          <Button variant="secondary" onClick={() => setOpen('endTime')}>
            <Clock aria-hidden className="size-4" />
            {t(exam.endAt === null ? 'actions.setEndTime' : 'actions.changeEndTime')}
          </Button>
        ) : null}
        {confirmables.map((action) => {
          const Icon = ICONS[action];
          return (
            <Button
              key={action}
              variant={DANGER.has(action) ? 'danger-outline' : 'primary'}
              onClick={() => {
                transition.reset();
                remove.reset();
                setOpen(action);
              }}
            >
              <Icon aria-hidden className="size-4" />
              {t(`actions.${action}.open`)}
            </Button>
          );
        })}
      </div>

      {allowed.edit ? (
        <EditExamDialog
          exam={exam}
          open={open === 'edit'}
          onOpenChange={(next) => setOpen(next ? 'edit' : null)}
        />
      ) : null}
      {allowed.changeEndTime ? (
        <EndTimeDialog
          exam={exam}
          open={open === 'endTime'}
          onOpenChange={(next) => setOpen(next ? 'endTime' : null)}
        />
      ) : null}
      {confirmables.map((action) => (
        <ConfirmDialog
          key={action}
          open={open === action}
          onOpenChange={(next) => {
            if (!next && !pending) setOpen(null);
          }}
          title={t(`actions.${action}.title`)}
          description={t(`actions.${action}.description`)}
          confirmLabel={t(`actions.${action}.confirm`)}
          tone={DANGER.has(action) ? 'danger' : 'primary'}
          loading={pending}
          onConfirm={() => confirm(action)}
        >
          {open === action && error ? <Alert tone="danger">{getErrorMessage(error)}</Alert> : null}
        </ConfirmDialog>
      ))}
    </>
  );
}
