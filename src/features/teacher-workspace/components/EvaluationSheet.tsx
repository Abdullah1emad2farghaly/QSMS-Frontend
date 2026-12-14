import { MapPin, UsersRound } from 'lucide-react';
import { useId, useMemo, useState } from 'react';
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
import {
  MAX_EVALUATION_NOTE_LENGTH,
  MAX_EVALUATION_RECORDS,
} from '../types/teacher-workspace.types';
import {
  draftChanges,
  evaluationOutcomes,
  rowAccess,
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
 * The students' evaluations for the session's Teacher. Each category gets its
 * own score from 0 to 10; a new evaluation needs every category available to
 * the student and may carry ONE note, saved once. Scores are typed as a draft
 * and saved together (`POST /evaluations/sessions/{id}/records`: one atomic
 * batch, ONE GPS reading, at most 200). While the session lasts, saved scores
 * can be changed (only the changed ones are sent); in the 15 minutes after its
 * end only missing evaluations can be recorded. Nobody gets a default score.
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

  function update(studentId: string, change: (entry: EvaluationEntry) => EvaluationEntry) {
    setDraft((current) => ({
      ...current,
      [studentId]: change(current[studentId] ?? EMPTY_ENTRY),
    }));
  }

  function discard() {
    setDraft({});
    setShowErrors(false);
    record.reset();
  }

  function save() {
    if (busy || tooMany) return;
    if (errorRows > 0) {
      setShowErrors(true);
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
            toast.success(
              t('evaluations.save.done', {
                recorded: formatNumber(counts.recorded, language),
                updated: formatNumber(counts.updated, language),
              }),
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
            const name = row.name ?? t('attendance.unknownStudent', { ns: 'academics' });
            const access = rowAccess(row, phase);
            const entry = draft[row.studentId];
            const changed =
              writes.some((write) => write.studentId === row.studentId) ||
              errors[row.studentId] !== undefined;
            return (
              <li
                key={row.studentId}
                className={cn('space-y-3 px-4 py-3', changed && 'bg-primary-soft/40')}
              >
                <div className="min-w-0">
                  <p className="flex flex-wrap items-center gap-2 font-medium break-words">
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
                  </p>
                  <p className="text-xs text-pretty text-muted-foreground">
                    <RowStatus row={row} language={language} />
                  </p>
                </div>

                {access === 'read' ? (
                  row.evaluation ? (
                    <EvaluationScores scores={row.evaluation.scores} language={language} />
                  ) : null
                ) : (
                  <div
                    role="group"
                    aria-label={t('evaluations.row.scoresOf', { name })}
                    className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4"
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
                        className="sm:col-span-2 lg:col-span-4"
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
                )}

                {row.evaluation?.note ? (
                  <p className="text-sm break-words text-muted-foreground">
                    {t('evaluations.row.savedNote', { note: row.evaluation.note })}
                  </p>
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
