import {
  CircleAlert,
  CircleCheck,
  ChevronDown,
  MapPin,
  PencilLine,
  UsersRound,
} from 'lucide-react';
import { useId, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { EmptyState } from '@/components/feedback';
import { Alert, Button, FormField, Input, StatusBadge } from '@/components/ui';
import { EvaluationScores, type EvaluationCategory } from '@/features/academics';
import { getErrorMessage } from '@/lib/api';
import { cn } from '@/lib/utils/cn';
import { formatDateTime } from '@/lib/utils/format-date';
import { formatNumber } from '@/lib/utils/format-number';
import { toast } from '@/stores/toast.store';

import { useGpsAction } from '../hooks/useGpsAction';
import { useRecordEvaluations } from '../hooks/useSessionEvaluations';
import type { TeacherStudyKind } from '../types/study-kit.types';
import {
  MAX_EVALUATION_NOTE_LENGTH,
  MAX_EVALUATION_RECORDS,
} from '../types/teacher-workspace.types';
import {
  canRecordAsAssigned,
  draftChanges,
  evaluationOutcomes,
  rowAccess,
  STUDY_KINDS,
  type EvaluationDraft,
  type EvaluationEntry,
  type EvaluationPhase,
  type EvaluationRow,
  type RowErrors,
} from '../utils/evaluation-draft';
import { GpsProblemAlert } from './GpsProblemAlert';

const EMPTY_ENTRY: EvaluationEntry = { scores: {}, note: '' };

/** What the row says under the student's name. */
function RowStatus({ row, language }: { row: EvaluationRow; language: string }) {
  const { t } = useTranslation('teacherWorkspace');
  if (row.evaluation) {
    return (
      <>
        {t('evaluations.recordedAt', {
          ns: 'academics',
          date: formatDateTime(row.evaluation.recordedAt, language),
        })}
      </>
    );
  }
  if (row.absent) return <>{t('evaluations.row.absent')}</>;
  if (row.categories.length === 0) return <>{t('evaluations.row.nothing')}</>;
  return <>{t('evaluations.row.notEvaluated')}</>;
}

/**
 * "Recited as assigned" (0.90.0), per kind, saved with the student's
 * evaluation in the same request: shown while the student's assignment of
 * that kind is not fulfilled yet and the session has not ended; once
 * fulfilled, it says so. Nothing is shown for a kind without an assignment.
 */
function AsAssignedChoices({
  row,
  phase,
  name,
  checked,
  disabled,
  onChange,
}: {
  row: EvaluationRow;
  phase: EvaluationPhase;
  name: string;
  checked: Partial<Record<TeacherStudyKind, boolean>>;
  disabled: boolean;
  onChange: (kind: TeacherStudyKind, value: boolean) => void;
}) {
  const { t } = useTranslation('teacherWorkspace');
  const kinds = STUDY_KINDS.filter(
    (kind) => row.recitation[kind] === 'done' || canRecordAsAssigned(row, phase, kind),
  );
  if (kinds.length === 0) return null;
  return (
    <fieldset className="space-y-2">
      <legend className="mb-2 text-sm font-medium">{t('evaluations.asAssigned.title')}</legend>
      <div className="flex flex-wrap gap-2">
        {kinds.map((kind) =>
          row.recitation[kind] === 'done' ? (
            <p
              key={kind}
              className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-success-soft px-3 text-sm font-medium text-success"
            >
              <CircleCheck aria-hidden className="size-4 shrink-0" />
              {t(`evaluations.asAssigned.done.${kind}`)}
            </p>
          ) : (
            <label
              key={kind}
              className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-input bg-surface px-3 text-sm font-medium has-[:checked]:border-success has-[:checked]:bg-success-soft has-[:checked]:text-success has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring"
            >
              <input
                type="checkbox"
                checked={checked[kind] === true}
                onChange={(event) => onChange(kind, event.target.checked)}
                disabled={disabled}
                aria-label={t(`evaluations.asAssigned.for.${kind}`, { name })}
                className="size-4 accent-current"
              />
              {t(`evaluations.asAssigned.label.${kind}`)}
            </label>
          ),
        )}
      </div>
    </fieldset>
  );
}

/**
 * The students' evaluations for the session's Teacher. The sheet lists the
 * students, easy to read; a student's fields open when the Teacher taps them,
 * one student at a time ("Next student" goes on), and what is typed is kept
 * while they are closed. Each category gets its own score from 0 to 10; a new
 * evaluation needs every category available to the student and may carry ONE
 * note, saved once. Scores are typed as a draft
 * and saved together (`POST /evaluations/sessions/{id}/records`: one atomic
 * batch, ONE GPS reading, at most 200). Scores are recorded and changed (only
 * the changed ones are sent) until 30 minutes after the session's end; until
 * the end itself, the memorization and revision can be ticked "as assigned"
 * and are recorded with the evaluation (0.90.0). Nobody gets a default score.
 */
export function EvaluationSheet({
  groupId,
  sessionId,
  rows,
  phase,
  language,
}: {
  groupId: string;
  sessionId: string;
  rows: EvaluationRow[];
  phase: EvaluationPhase;
  language: string;
}) {
  const { t } = useTranslation('teacherWorkspace');
  const headingId = useId();
  const [draft, setDraft] = useState<EvaluationDraft>({});
  const [showErrors, setShowErrors] = useState(false);
  const record = useRecordEvaluations(groupId, sessionId);
  const gps = useGpsAction();
  const busy = gps.locating || record.isPending;

  const { writes, errors } = useMemo(() => draftChanges(rows, draft, phase), [rows, draft, phase]);
  const errorRows = Object.keys(errors).length;
  const pending = writes.length + errorRows;
  const tooMany = writes.length > MAX_EVALUATION_RECORDS;
  const members = rows.filter((row) => row.member);
  const evaluated = members.filter((row) => row.evaluation !== null).length;
  // One student's fields at a time, opened by the Teacher: the sheet stays easy to read.
  const [openId, setOpenId] = useState<string | null>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const editable = rows.filter((row) => rowAccess(row, phase) !== 'read');

  /** Opens a student's fields (or closes them) and puts the focus on the first score. */
  function open(studentId: string | null) {
    setOpenId(studentId);
    if (studentId === null) return;
    window.requestAnimationFrame(() => {
      const panel = Array.from(
        listRef.current?.querySelectorAll<HTMLElement>('[data-evaluation-panel]') ?? [],
      ).find((element) => element.dataset.evaluationPanel === studentId);
      panel?.closest('li')?.scrollIntoView?.({ block: 'nearest' });
      panel?.querySelector<HTMLInputElement>('input')?.focus();
    });
  }

  /** The editable student after this one, if any. */
  const nextAfter = (studentId: string) => {
    const index = editable.findIndex((row) => row.studentId === studentId);
    return editable[index + 1] ?? null;
  };

  function update(studentId: string, change: (entry: EvaluationEntry) => EvaluationEntry) {
    setDraft((current) => ({
      ...current,
      [studentId]: change(current[studentId] ?? EMPTY_ENTRY),
    }));
  }

  function discard() {
    setDraft({});
    setOpenId(null);
    setShowErrors(false);
    record.reset();
  }

  function save() {
    if (busy || tooMany) return;
    if (errorRows > 0) {
      setShowErrors(true);
      // Opens the first student with something to correct.
      const first = editable.find((row) => errors[row.studentId] !== undefined);
      if (first) open(first.studentId);
      return;
    }
    if (writes.length === 0) return;
    record.reset();
    gps.withGps((reading) => {
      record.mutate(
        { gps: reading, records: writes },
        {
          onSuccess: (result) => {
            const counts = evaluationOutcomes(result);
            setDraft({});
            setShowErrors(false);
            setOpenId(null);
            const saved = t('evaluations.save.done', {
              recorded: formatNumber(counts.recorded, language),
              updated: formatNumber(counts.updated, language),
            });
            toast.success(
              counts.recited > 0
                ? `${saved} ${t('evaluations.save.recited', {
                    count: counts.recited,
                    formatted: formatNumber(counts.recited, language),
                  })}`
                : saved,
            );
          },
        },
      );
    });
  }

  const scoreError = (rowErrors: RowErrors | undefined, category: EvaluationCategory) => {
    const error = showErrors ? rowErrors?.[category] : undefined;
    return error ? t(`evaluations.errors.${error}`) : undefined;
  };

  return (
    <section aria-labelledby={headingId} className="space-y-4">
      <div className="min-w-0">
        <h3 id={headingId} className="font-semibold">
          {t('evaluations.sheet.heading')}
        </h3>
        <p className="text-sm text-muted-foreground" aria-live="polite">
          {t('evaluations.sheet.evaluatedOf', {
            evaluated: formatNumber(evaluated, language),
            total: formatNumber(members.length, language),
          })}
        </p>
        {editable.length > 0 ? (
          <p className="text-sm text-pretty text-muted-foreground">
            {t('evaluations.sheet.openHint')}
          </p>
        ) : null}
      </div>

      {rows.length === 0 ? (
        <EmptyState
          icon={UsersRound}
          title={t('attendance.students.empty')}
          className="rounded-xl border border-border py-10"
        />
      ) : (
        <ul
          ref={listRef}
          className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-surface"
        >
          {rows.map((row) => {
            const name = row.name ?? t('attendance.unknownStudent', { ns: 'academics' });
            const access = rowAccess(row, phase);
            const entry = draft[row.studentId];
            const changed =
              writes.some((write) => write.studentId === row.studentId) ||
              errors[row.studentId] !== undefined;
            const toCorrect = showErrors && errors[row.studentId] !== undefined;
            const expanded = access !== 'read' && openId === row.studentId;
            const panelId = `${headingId}-${row.studentId}`;
            const next = nextAfter(row.studentId);

            const identity = (
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-center gap-2 font-medium break-words">
                  <span className="min-w-0">{name}</span>
                  {row.member ? null : (
                    <StatusBadge
                      tone="neutral"
                      label={t('attendance.leftGroup', { ns: 'academics' })}
                    />
                  )}
                  {row.absent ? (
                    <StatusBadge tone="warning" label={t('evaluations.row.absentBadge')} />
                  ) : null}
                </span>
                <span className="block text-xs text-pretty text-muted-foreground">
                  <RowStatus row={row} language={language} />
                </span>
              </span>
            );

            if (access === 'read') {
              return (
                <li key={row.studentId} className="space-y-3 px-4 py-3">
                  {identity}
                  {row.evaluation ? (
                    <EvaluationScores scores={row.evaluation.scores} language={language} />
                  ) : null}
                  {row.evaluation?.note ? (
                    <p className="text-sm break-words text-muted-foreground">
                      {t('evaluations.row.savedNote', { note: row.evaluation.note })}
                    </p>
                  ) : null}
                </li>
              );
            }

            return (
              <li
                key={row.studentId}
                className={cn(
                  'transition-colors motion-reduce:transition-none',
                  expanded ? 'bg-primary-soft/25' : changed && 'bg-primary-soft/40',
                )}
              >
                <button
                  type="button"
                  aria-expanded={expanded}
                  aria-controls={panelId}
                  onClick={() => open(expanded ? null : row.studentId)}
                  className="flex min-h-16 w-full items-center gap-3 px-4 py-3 text-start hover:bg-primary-soft/40 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none focus-visible:ring-inset"
                >
                  {identity}
                  {toCorrect ? (
                    <span className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-destructive">
                      <CircleAlert aria-hidden className="size-4" />
                      {t('evaluations.row.toCorrect')}
                    </span>
                  ) : changed ? (
                    <span className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-primary">
                      <PencilLine aria-hidden className="size-4" />
                      {t('evaluations.row.unsaved')}
                    </span>
                  ) : null}
                  <ChevronDown
                    aria-hidden
                    className={cn(
                      'size-5 shrink-0 text-muted-foreground transition-transform motion-reduce:transition-none',
                      expanded && 'rotate-180',
                    )}
                  />
                </button>

                {expanded ? (
                  <div
                    id={panelId}
                    data-evaluation-panel={row.studentId}
                    className="animate-step-in space-y-4 px-4 pb-4 motion-reduce:animate-none"
                  >
                    <div
                      role="group"
                      aria-label={t('evaluations.row.scoresOf', { name })}
                      className="grid grid-cols-2 gap-3 lg:grid-cols-4"
                    >
                      {row.categories.map((category) => {
                        const saved = row.evaluation?.scores.find(
                          (score) => score.category === category,
                        )?.score;
                        const value =
                          entry?.scores[category] ?? (saved === undefined ? '' : String(saved));
                        return (
                          <FormField
                            key={category}
                            label={t(`evaluations.category.${category}`, { ns: 'academics' })}
                            error={scoreError(errors[row.studentId], category)}
                            required
                          >
                            {(control) => (
                              <Input
                                {...control}
                                inputMode="decimal"
                                enterKeyHint="next"
                                placeholder={t('evaluations.row.placeholder')}
                                value={value}
                                onChange={(event) => {
                                  const text = event.target.value;
                                  update(row.studentId, (current) => ({
                                    ...current,
                                    scores: { ...current.scores, [category]: text },
                                  }));
                                }}
                                disabled={busy}
                                className="text-center text-base font-semibold tabular-nums"
                              />
                            )}
                          </FormField>
                        );
                      })}
                      {access === 'create' ? (
                        <FormField
                          label={t('evaluations.row.note')}
                          hint={t('evaluations.row.noteHint', {
                            max: formatNumber(MAX_EVALUATION_NOTE_LENGTH, language),
                          })}
                          optional
                          className="col-span-2 lg:col-span-4"
                        >
                          {(control) => (
                            <Input
                              {...control}
                              value={entry?.note ?? ''}
                              maxLength={MAX_EVALUATION_NOTE_LENGTH}
                              onChange={(event) => {
                                const text = event.target.value;
                                update(row.studentId, (current) => ({ ...current, note: text }));
                              }}
                              disabled={busy}
                            />
                          )}
                        </FormField>
                      ) : null}
                    </div>
                    <AsAssignedChoices
                      row={row}
                      phase={phase}
                      name={name}
                      checked={entry?.asAssigned ?? {}}
                      disabled={busy}
                      onChange={(kind, value) =>
                        update(row.studentId, (current) => ({
                          ...current,
                          asAssigned: { ...current.asAssigned, [kind]: value },
                        }))
                      }
                    />
                    {row.evaluation?.note ? (
                      <p className="text-sm break-words text-muted-foreground">
                        {t('evaluations.row.savedNote', { note: row.evaluation.note })}
                      </p>
                    ) : null}
                    <div className="flex flex-wrap justify-end gap-2">
                      {next ? (
                        <Button
                          variant="secondary"
                          onClick={() => open(next.studentId)}
                          disabled={busy}
                          className="w-full sm:w-auto"
                        >
                          {t('evaluations.row.next')}
                        </Button>
                      ) : (
                        <Button
                          variant="secondary"
                          onClick={() => open(null)}
                          disabled={busy}
                          className="w-full sm:w-auto"
                        >
                          {t('evaluations.row.done')}
                        </Button>
                      )}
                    </div>
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}

      {pending > 0 ? (
        <div className="sticky bottom-0 z-10 -mx-1 space-y-3 rounded-xl border border-border bg-surface p-4 shadow-overlay">
          {tooMany ? (
            <Alert tone="warning">
              {t('evaluations.save.tooMany', { max: MAX_EVALUATION_RECORDS })}
            </Alert>
          ) : null}
          {showErrors && errorRows > 0 ? (
            <Alert tone="warning">{t('evaluations.save.fix')}</Alert>
          ) : null}
          <GpsProblemAlert problem={gps.problem} acquisition={gps.acquisition} />
          {record.isError ? <Alert tone="danger">{getErrorMessage(record.error)}</Alert> : null}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm font-medium" aria-live="polite">
              {t('evaluations.save.changes', {
                count: pending,
                formatted: formatNumber(pending, language),
              })}
            </p>
            <div className="flex flex-wrap gap-2">
              <Button variant="ghost" onClick={discard} disabled={busy}>
                {t('attendance.save.discard')}
              </Button>
              <Button onClick={save} loading={busy} disabled={tooMany}>
                {busy ? null : <MapPin aria-hidden className="size-4" />}
                {t('evaluations.save.submit')}
              </Button>
            </div>
          </div>
          <p className="text-xs text-pretty text-muted-foreground">
            {t('attendance.save.gpsNote')}
          </p>
        </div>
      ) : null}
    </section>
  );
}
