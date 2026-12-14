import { MapPin, Pencil, Plus, UsersRound } from 'lucide-react';
import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { EmptyState } from '@/components/feedback';
import { Alert, Button, StatusBadge } from '@/components/ui';
import {
  MatchBadge,
  type RangeDirection,
  type StudyAssignment,
  type StudyRecord,
} from '@/features/academics';
import { getErrorMessage } from '@/lib/api';
import { formatDateTime } from '@/lib/utils/format-date';
import { formatNumber } from '@/lib/utils/format-number';
import { toast } from '@/stores/toast.store';

import { useGpsAction } from '../hooks/useGpsAction';
import type { StudyKit } from '../types/study-kit.types';
import {
  assignmentFor,
  fulfilled,
  isCorrectedRecord,
  type LearningMode,
  type StudyRow,
} from '../utils/study';
import { GpsProblemAlert } from './GpsProblemAlert';
import { RangeDialog } from './RangeDialog';
import { RangeInMushaf } from './RangeInMushaf';

type DialogState =
  | { kind: 'record'; row: StudyRow }
  | { kind: 'correct'; row: StudyRow; record: StudyRecord }
  | null;

/**
 * The students' memorization or revision in this session for its Teacher. A
 * student who did their scheduled assignment is ticked "As assigned" and saved
 * with the others in ONE batch (one GPS reading, at most 200), the assignment
 * resent as it was entered; any other range is recorded from a dialog. Records
 * are corrected from a dialog too, only while the session is open. Whether a
 * record matches the assignment is the API's (`matchesAssignment`), never
 * computed here.
 */
export function StudyRecordsSheet<TRange>({
  kit,
  groupId,
  sessionId,
  rows,
  scheduled,
  mode,
  direction,
  editable,
  language,
}: {
  kit: StudyKit<TRange>;
  groupId: string;
  sessionId: string;
  rows: StudyRow[];
  scheduled: StudyAssignment[];
  mode: LearningMode;
  /** The group's progression: the default direction of a new range. */
  direction: RangeDirection;
  /** The session is OPEN or IN_PROGRESS (Smart Guard's window). */
  editable: boolean;
  language: string;
}) {
  const { t } = useTranslation('teacherWorkspace');
  const headingId = useId();
  const [asAssigned, setAsAssigned] = useState<ReadonlySet<string>>(new Set());
  const [dialog, setDialog] = useState<DialogState>(null);
  const { kind } = kit;
  const batch = kit.useRecord(groupId, sessionId);
  const single = kit.useRecord(groupId, sessionId);
  const correct = kit.useCorrect(groupId, sessionId);
  const batchGps = useGpsAction();
  const dialogGps = useGpsAction();
  const busy = batchGps.locating || batch.isPending;
  const dialogBusy = dialogGps.locating || single.isPending || correct.isPending;

  const unknown = t('attendance.unknownStudent', { ns: 'academics' });
  const staged = rows.filter((row) => asAssigned.has(row.studentId));
  const tooMany = staged.length > kit.maxRecords;

  function toggle(studentId: string, on: boolean) {
    setAsAssigned((current) => {
      const next = new Set(current);
      if (on) next.add(studentId);
      else next.delete(studentId);
      return next;
    });
  }

  function saveAsAssigned() {
    if (busy || staged.length === 0 || tooMany) return;
    const records = staged.flatMap((row) => {
      const assignment = assignmentFor(row.studentId, scheduled, mode);
      const range = assignment ? kit.requestOf(assignment.range) : null;
      return range === null ? [] : [{ studentId: row.studentId, range }];
    });
    batch.reset();
    batchGps.withGps((gps) => {
      batch.mutate(
        { gps, records },
        {
          onSuccess: (result) => {
            setAsAssigned(new Set());
            toast.success(
              t(`${kind}.save.done`, {
                count: result.results.length,
                formatted: formatNumber(result.results.length, language),
              }),
            );
          },
        },
      );
    });
  }

  function closeDialog() {
    setDialog(null);
    single.reset();
    correct.reset();
  }

  const dialogName = dialog ? (dialog.row.name ?? unknown) : '';
  const dialogInitial = !dialog
    ? null
    : dialog.kind === 'correct'
      ? dialog.record.range
      : (assignmentFor(dialog.row.studentId, scheduled, mode)?.range ?? null);

  return (
    <section aria-labelledby={headingId} className="space-y-4">
      <div className="min-w-0">
        <h3 id={headingId} className="font-semibold">
          {t('study.recordsTitle', { ns: 'academics' })}
        </h3>
        <p className="text-sm text-pretty text-muted-foreground">
          {t(`study.${kind}.recordsDescription`, { ns: 'academics' })}
        </p>
      </div>

      {rows.length === 0 ? (
        <EmptyState
          icon={UsersRound}
          title={t('attendance.students.empty')}
          className="rounded-xl border border-border py-10"
        />
      ) : (
        <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-surface">
          {rows.map((row) => {
            const name = row.name ?? unknown;
            const assignment = assignmentFor(row.studentId, scheduled, mode);
            const done = fulfilled(row.records);
            const canTick =
              editable &&
              row.member &&
              assignment !== null &&
              !done &&
              kit.requestOf(assignment.range) !== null;
            const checkboxId = `${kind}-as-assigned-${row.studentId}`;
            return (
              <li
                key={row.studentId}
                className={
                  asAssigned.has(row.studentId) ? 'bg-primary-soft/40 px-4 py-3' : 'px-4 py-3'
                }
              >
                <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                  <div className="min-w-0 space-y-2">
                    <p className="flex flex-wrap items-center gap-2 font-medium break-words">
                      <span className="min-w-0">{name}</span>
                      {row.member ? null : (
                        <StatusBadge
                          tone="neutral"
                          label={t('attendance.leftGroup', { ns: 'academics' })}
                        />
                      )}
                    </p>
                    <div className="flex flex-wrap items-start gap-x-2 gap-y-1 text-sm">
                      <span className="text-muted-foreground">{t(`${kind}.records.assigned`)}</span>
                      {assignment ? (
                        <RangeInMushaf range={assignment.range} language={language} />
                      ) : (
                        <MatchBadge value={null} />
                      )}
                    </div>
                    {row.records.length > 0 ? (
                      <ol className="space-y-2">
                        {row.records.map((record) => (
                          <li
                            key={record.id}
                            className="flex flex-wrap items-start justify-between gap-2 rounded-lg bg-muted/50 px-3 py-2"
                          >
                            <div className="min-w-0 space-y-1">
                              <RangeInMushaf range={record.range} language={language} />
                              <div className="flex flex-wrap items-center gap-2">
                                <MatchBadge value={record.matchesAssignment} />
                                {isCorrectedRecord(record) ? (
                                  <span className="text-xs text-muted-foreground">
                                    {t(`${kind}.records.correctedAt`, {
                                      date: formatDateTime(record.updatedAt, language),
                                    })}
                                  </span>
                                ) : null}
                              </div>
                            </div>
                            {editable ? (
                              <Button
                                variant="ghost"
                                size="sm"
                                disabled={busy || dialogBusy}
                                onClick={() => setDialog({ kind: 'correct', row, record })}
                                aria-label={`${t(`${kind}.records.correct`)}: ${name}`}
                              >
                                <Pencil aria-hidden className="size-3.5" />
                                {t(`${kind}.records.correct`)}
                              </Button>
                            ) : null}
                          </li>
                        ))}
                      </ol>
                    ) : null}
                  </div>
                  {editable && row.member ? (
                    <div className="flex flex-wrap items-center gap-2 lg:shrink-0">
                      {canTick ? (
                        <label
                          htmlFor={checkboxId}
                          className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-lg border border-input bg-surface px-3 text-sm font-medium has-[:checked]:border-success has-[:checked]:bg-success-soft has-[:checked]:text-success has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring"
                        >
                          <input
                            id={checkboxId}
                            type="checkbox"
                            checked={asAssigned.has(row.studentId)}
                            onChange={(event) => toggle(row.studentId, event.target.checked)}
                            disabled={busy}
                            aria-label={t(`${kind}.records.asAssignedFor`, { name })}
                            className="size-4 accent-current"
                          />
                          {t(`${kind}.records.asAssigned`)}
                        </label>
                      ) : null}
                      <Button
                        variant="secondary"
                        size="sm"
                        disabled={busy || dialogBusy}
                        onClick={() => setDialog({ kind: 'record', row })}
                        aria-label={`${t(`${kind}.records.other`)}: ${name}`}
                      >
                        <Plus aria-hidden className="size-3.5" />
                        {t(`${kind}.records.other`)}
                      </Button>
                    </div>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {editable && staged.length > 0 ? (
        <div className="sticky bottom-0 z-10 -mx-1 space-y-3 rounded-xl border border-border bg-surface p-4 shadow-overlay">
          {tooMany ? (
            <Alert tone="warning">{t(`${kind}.save.tooMany`, { max: kit.maxRecords })}</Alert>
          ) : null}
          <GpsProblemAlert problem={batchGps.problem} acquisition={batchGps.acquisition} />
          {batch.isError ? <Alert tone="danger">{getErrorMessage(batch.error)}</Alert> : null}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm font-medium" aria-live="polite">
              {t(`${kind}.save.changes`, {
                count: staged.length,
                formatted: formatNumber(staged.length, language),
              })}
            </p>
            <div className="flex flex-wrap gap-2">
              <Button variant="ghost" onClick={() => setAsAssigned(new Set())} disabled={busy}>
                {t('attendance.save.discard')}
              </Button>
              <Button onClick={saveAsAssigned} loading={busy} disabled={tooMany}>
                {busy ? null : <MapPin aria-hidden className="size-4" />}
                {t(`${kind}.save.submit`)}
              </Button>
            </div>
          </div>
          <p className="text-xs text-pretty text-muted-foreground">
            {t('attendance.save.gpsNote')}
          </p>
        </div>
      ) : null}

      <RangeDialog
        form={kit.RangeForm}
        direction={direction}
        open={dialog !== null}
        onOpenChange={(open) => {
          if (!open) closeDialog();
        }}
        title={
          dialog?.kind === 'correct'
            ? t(`${kind}.dialog.correctTitle`, { name: dialogName })
            : t(`${kind}.dialog.recordTitle`, { name: dialogName })
        }
        description={
          dialog?.kind === 'correct'
            ? t(`${kind}.dialog.correctDescription`)
            : t(`${kind}.dialog.recordDescription`)
        }
        initial={dialogInitial}
        submitLabel={
          dialog?.kind === 'correct'
            ? t(`${kind}.dialog.correctSubmit`)
            : t(`${kind}.dialog.recordSubmit`)
        }
        withReason={dialog?.kind === 'correct'}
        pending={dialogBusy}
        error={dialog?.kind === 'correct' ? correct.error : single.error}
        gpsProblem={dialogGps.problem}
        gpsAcquisition={dialogGps.acquisition}
        onSubmit={(range, reason) => {
          const current = dialog;
          if (!current) return;
          single.reset();
          correct.reset();
          dialogGps.withGps((gps) => {
            if (current.kind === 'correct') {
              correct.mutate(
                {
                  recordId: current.record.id,
                  body: reason === undefined ? { gps, range } : { gps, range, reason },
                },
                {
                  onSuccess: (result) => {
                    closeDialog();
                    toast.success(
                      result.outcome === 'UNCHANGED'
                        ? t(`${kind}.dialog.unchanged`)
                        : t(`${kind}.dialog.corrected`),
                    );
                  },
                },
              );
            } else {
              single.mutate(
                { gps, records: [{ studentId: current.row.studentId, range }] },
                {
                  onSuccess: (result) => {
                    closeDialog();
                    toast.success(
                      t(`${kind}.save.done`, {
                        count: result.results.length,
                        formatted: formatNumber(result.results.length, language),
                      }),
                    );
                  },
                },
              );
            }
          });
        }}
      />
    </section>
  );
}
