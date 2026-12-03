import { CalendarPlus, Pencil, X } from 'lucide-react';
import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Alert, Button, Dialog, StatusBadge } from '@/components/ui';
import type { QuranRange, RangeDirection, StudyAssignment } from '@/features/academics';
import { getErrorMessage } from '@/lib/api';
import { toast } from '@/stores/toast.store';

import type { StudyKit } from '../types/study-kit.types';
import { assignmentFor, fulfilled, type LearningMode, type StudyRow } from '../utils/study';
import { RangeDialog } from './RangeDialog';
import { RangeInMushaf } from './RangeInMushaf';

/** Who an assignment is for: the whole group (shared), or one student of an INDIVIDUAL group. */
interface Target {
  studentId: string | null;
  name: string;
  /** The ACTIVE assignment set in this session for the next one. */
  active: StudyAssignment | null;
  /** Cancelled ones, kept by the API. */
  cancelled: StudyAssignment[];
  /** A student who did not fulfil their scheduled assignment must get it again in full. */
  repeat: StudyAssignment | null;
}

type DialogState = { kind: 'set'; target: Target } | { kind: 'change'; target: Target } | null;

/**
 * The next session's memorization or revision assignment, set by the Teacher
 * DURING this session (`IN_PROGRESS` only; no GPS). A GROUP-mode group has ONE
 * shared assignment; an INDIVIDUAL group one per current student. Each can be
 * changed or cancelled while this session is in progress; afterwards it is final.
 */
export function NextAssignmentPanel<TRange>({
  kit,
  groupId,
  sessionId,
  rows,
  scheduled,
  defined,
  mode,
  direction,
  assignable,
  language,
}: {
  kit: StudyKit<TRange>;
  groupId: string;
  sessionId: string;
  rows: StudyRow[];
  scheduled: StudyAssignment[];
  defined: StudyAssignment[];
  mode: LearningMode;
  direction: RangeDirection;
  /** The session is IN_PROGRESS. */
  assignable: boolean;
  language: string;
}) {
  const { t } = useTranslation('teacherWorkspace');
  const headingId = useId();
  const [dialog, setDialog] = useState<DialogState>(null);
  const [cancelling, setCancelling] = useState<StudyAssignment | null>(null);
  const { kind } = kit;
  const define = kit.useDefine(groupId, sessionId);
  const change = kit.useChange(groupId, sessionId);
  const cancel = kit.useCancel(groupId, sessionId);

  const targets: Target[] =
    mode === 'GROUP'
      ? [
          {
            studentId: null,
            name: t('study.wholeGroup', { ns: 'academics' }),
            active: assignmentFor('', defined, 'GROUP'),
            cancelled: defined.filter(
              (item) => item.studentId === null && item.status === 'CANCELLED',
            ),
            repeat: null,
          },
        ]
      : rows
          .filter((row) => row.member)
          .map((row) => {
            const own = assignmentFor(row.studentId, scheduled, 'INDIVIDUAL');
            return {
              studentId: row.studentId,
              name: row.name ?? t('attendance.unknownStudent', { ns: 'academics' }),
              active: assignmentFor(row.studentId, defined, 'INDIVIDUAL'),
              cancelled: defined.filter(
                (item) => item.studentId === row.studentId && item.status === 'CANCELLED',
              ),
              repeat: own && !fulfilled(row.records) ? own : null,
            };
          });

  function initialOf(state: NonNullable<DialogState>): QuranRange | null {
    const { target } = state;
    if (state.kind === 'change' && target.active) return target.active.range;
    return target.repeat?.range ?? null;
  }

  const pending = define.isPending || change.isPending;

  return (
    <section aria-labelledby={headingId} className="space-y-4">
      <div className="min-w-0">
        <h3 id={headingId} className="font-semibold">
          {t('study.definedTitle', { ns: 'academics' })}
        </h3>
        <p className="text-sm text-pretty text-muted-foreground">
          {t('study.definedDescription', { ns: 'academics' })}
        </p>
      </div>

      <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-surface">
        {targets.map((target) => (
          <li key={target.studentId ?? 'group'} className="space-y-2 px-4 py-3">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
              <div className="min-w-0 space-y-1">
                <p className="font-medium break-words">{target.name}</p>
                {target.active ? (
                  <RangeInMushaf range={target.active.range} language={language} />
                ) : (
                  <p className="text-sm text-muted-foreground">{t(`${kind}.next.notSet`)}</p>
                )}
                {target.repeat && !target.active ? (
                  <p className="text-xs text-pretty text-warning">{t(`${kind}.next.repeatHint`)}</p>
                ) : null}
              </div>
              {assignable ? (
                <div className="flex flex-wrap gap-2 sm:shrink-0">
                  {target.active ? (
                    <>
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => setDialog({ kind: 'change', target })}
                        aria-label={`${t(`${kind}.next.change`)}: ${target.name}`}
                      >
                        <Pencil aria-hidden className="size-3.5" />
                        {t(`${kind}.next.change`)}
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setCancelling(target.active)}
                        aria-label={`${t(`${kind}.next.cancel`)}: ${target.name}`}
                      >
                        <X aria-hidden className="size-3.5" />
                        {t(`${kind}.next.cancel`)}
                      </Button>
                    </>
                  ) : (
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => setDialog({ kind: 'set', target })}
                      aria-label={`${t(`${kind}.next.set`)}: ${target.name}`}
                    >
                      <CalendarPlus aria-hidden className="size-3.5" />
                      {t(`${kind}.next.set`)}
                    </Button>
                  )}
                </div>
              ) : null}
            </div>
            {target.cancelled.length > 0 ? (
              <ul className="space-y-1">
                {target.cancelled.map((item) => (
                  <li key={item.id} className="flex flex-wrap items-start gap-2 opacity-70">
                    <StatusBadge tone="neutral" label={t('study.cancelled', { ns: 'academics' })} />
                    <RangeInMushaf range={item.range} language={language} />
                  </li>
                ))}
              </ul>
            ) : null}
          </li>
        ))}
      </ul>

      <RangeDialog
        open={dialog !== null}
        onOpenChange={(open) => {
          if (!open) {
            setDialog(null);
            define.reset();
            change.reset();
          }
        }}
        title={
          dialog?.kind === 'change'
            ? t(`${kind}.next.changeTitle`)
            : dialog?.target.studentId
              ? t(`${kind}.next.setTitleFor`, { name: dialog.target.name })
              : t(`${kind}.next.setTitle`)
        }
        notice={
          dialog?.target.repeat ? (
            <Alert tone="warning">{t(`${kind}.next.repeatHint`)}</Alert>
          ) : null
        }
        form={kit.RangeForm}
        direction={direction}
        initial={dialog ? initialOf(dialog) : null}
        submitLabel={t(`${kind}.next.set`)}
        pending={pending}
        error={dialog?.kind === 'change' ? change.error : define.error}
        onSubmit={(range) => {
          const current = dialog;
          if (!current) return;
          const done = () => {
            setDialog(null);
            toast.success(t(`${kind}.next.saved`));
          };
          if (current.kind === 'change' && current.target.active) {
            change.mutate({ assignmentId: current.target.active.id, range }, { onSuccess: done });
          } else {
            define.mutate(
              current.target.studentId === null
                ? { range }
                : { studentId: current.target.studentId, range },
              { onSuccess: done },
            );
          }
        }}
      />

      <Dialog
        open={cancelling !== null}
        onOpenChange={(open) => {
          if (!open && !cancel.isPending) {
            setCancelling(null);
            cancel.reset();
          }
        }}
        title={t(`${kind}.next.cancelTitle`)}
        description={t(`${kind}.next.cancelDescription`)}
        footer={
          <>
            <Button
              variant="secondary"
              disabled={cancel.isPending}
              onClick={() => {
                setCancelling(null);
                cancel.reset();
              }}
            >
              {t(`${kind}.next.keep`)}
            </Button>
            <Button
              variant="danger"
              loading={cancel.isPending}
              onClick={() => {
                if (!cancelling) return;
                cancel.mutate(cancelling.id, {
                  onSuccess: () => {
                    setCancelling(null);
                    toast.success(t(`${kind}.next.cancelled`));
                  },
                });
              }}
            >
              {t(`${kind}.next.cancelConfirm`)}
            </Button>
          </>
        }
      >
        {cancel.isError ? <Alert tone="danger">{getErrorMessage(cancel.error)}</Alert> : null}
      </Dialog>
    </section>
  );
}
