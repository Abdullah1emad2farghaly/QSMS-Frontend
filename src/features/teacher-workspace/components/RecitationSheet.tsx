import { MapPin, Pencil, Plus, UsersRound } from 'lucide-react';
import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { EmptyState } from '@/components/feedback';
import { Alert, Button, StatusBadge } from '@/components/ui';
import {
  MatchBadge,
  type RangeDirection,
  type SessionRecitation,
  type StudyAssignment,
  type StudyRecord,
} from '@/features/academics';
import { getErrorMessage } from '@/lib/api';
import { cn } from '@/lib/utils/cn';
import { formatDateTime } from '@/lib/utils/format-date';
import { formatNumber } from '@/lib/utils/format-number';
import { toast } from '@/stores/toast.store';

import { useGpsAction } from '../hooks/useGpsAction';
import { useRecordRecitation } from '../hooks/useSessionRecitation';
import type { StudyKit, TeacherStudyKind } from '../types/study-kit.types';
import {
  draftCounts,
  EMPTY_DRAFT,
  recordRequest,
  withStaged,
  type RangeOf,
  type RecitationDraft,
  type RecitationRow,
  type RecitationWindow,
  type Staged,
} from '../utils/recitation';
import { assignmentFor, fulfilled, isCorrectedRecord, type LearningMode } from '../utils/study';
import { GpsProblemAlert } from './GpsProblemAlert';
import { RangeDialog } from './RangeDialog';
import { RangeInMushaf } from './RangeInMushaf';
import { StagedEntry } from './StagedEntry';
import { MEMORIZATION_KIT, REVISION_KIT } from './study-kits';

type SheetDialog =
  | { kind: TeacherStudyKind; action: 'stage'; row: RecitationRow }
  | { kind: TeacherStudyKind; action: 'correct'; row: RecitationRow; record: StudyRecord }
  | null;

/** One kind (memorization or revision) of one student: assigned, recorded, staged, and the ways to add. */
function Lane<TRange>({
  kit,
  row,
  name,
  scheduled,
  mode,
  allowed,
  staged,
  busy,
  language,
  onStage,
  onOpen,
}: {
  kit: StudyKit<TRange>;
  row: RecitationRow;
  name: string;
  scheduled: StudyAssignment[];
  mode: LearningMode;
  allowed: RecitationWindow;
  staged: Staged<TRange> | undefined;
  busy: boolean;
  language: string;
  onStage: (entry: Staged<TRange> | null) => void;
  onOpen: (action: 'stage' | 'correct', record?: StudyRecord) => void;
}) {
  const { t } = useTranslation('teacherWorkspace');
  const { kind, RangeSummary } = kit;
  const kindLabel = t(`session.tabs.${kind}`, { ns: 'academics' });
  const records = row[kind];
  const assignment = assignmentFor(row.studentId, scheduled, mode);
  const asAssigned = assignment ? kit.requestOf(assignment.range) : null;
  const canTick = allowed.record && row.member && asAssigned !== null && !fulfilled(records);
  const checkboxId = useId();

  return (
    <div
      role="group"
      aria-label={`${kindLabel}: ${name}`}
      className="min-w-0 space-y-2 rounded-lg border border-border bg-background/60 p-3"
    >
      <p className="text-sm font-semibold">{kindLabel}</p>
      <div className="flex flex-wrap items-start gap-x-2 gap-y-1 text-sm">
        <span className="text-muted-foreground">{t(`${kind}.records.assigned`)}</span>
        {assignment ? (
          <RangeInMushaf range={assignment.range} language={language} />
        ) : (
          <MatchBadge value={null} />
        )}
      </div>

      {records.length > 0 ? (
        <ol className="space-y-2">
          {records.map((record) => (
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
              {allowed.correct ? (
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={busy}
                  onClick={() => onOpen('correct', record)}
                  aria-label={t('recitation.correctFor', { kind: kindLabel, name })}
                >
                  <Pencil aria-hidden className="size-3.5" />
                  {t(`${kind}.records.correct`)}
                </Button>
              ) : null}
            </li>
          ))}
        </ol>
      ) : null}

      {staged?.source === 'other' ? (
        <StagedEntry
          label={t('recitation.staged')}
          removeLabel={t('recitation.unstage', { kind: kindLabel, name })}
          onRemove={() => onStage(null)}
          disabled={busy}
        >
          <RangeSummary range={staged.range} language={language} />
        </StagedEntry>
      ) : null}

      {allowed.record && row.member ? (
        <div className="flex flex-wrap items-center gap-2">
          {canTick ? (
            <label
              htmlFor={checkboxId}
              className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-lg border border-input bg-surface px-3 text-sm font-medium has-[:checked]:border-success has-[:checked]:bg-success-soft has-[:checked]:text-success has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring"
            >
              <input
                id={checkboxId}
                type="checkbox"
                checked={staged?.source === 'assigned'}
                onChange={(event) =>
                  onStage(
                    event.target.checked && asAssigned !== null
                      ? { source: 'assigned', range: asAssigned }
                      : null,
                  )
                }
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
            disabled={busy}
            onClick={() => onOpen('stage')}
            aria-label={t('recitation.otherFor', { kind: kindLabel, name })}
          >
            <Plus aria-hidden className="size-3.5" />
            {t(`${kind}.records.other`)}
          </Button>
        </div>
      ) : null}
    </div>
  );
}

/**
 * The range dialog of one kind: "another range" is staged on the sheet (saved
 * later with everything else); a correction is sent at once
 * (`PUT /memorization|revision/records/{id}`, with one GPS reading).
 */
function LaneDialog<TRange>({
  kit,
  state,
  groupId,
  sessionId,
  scheduled,
  mode,
  direction,
  onStage,
  onClose,
}: {
  kit: StudyKit<TRange>;
  state: SheetDialog;
  groupId: string;
  sessionId: string;
  scheduled: StudyAssignment[];
  mode: LearningMode;
  direction: RangeDirection;
  onStage: (studentId: string, entry: Staged<TRange>) => void;
  onClose: () => void;
}) {
  const { t } = useTranslation('teacherWorkspace');
  const correct = kit.useCorrect(groupId, sessionId);
  const gps = useGpsAction();
  const { kind } = kit;
  const mine = state !== null && state.kind === kind ? state : null;
  const name = mine ? (mine.row.name ?? t('attendance.unknownStudent', { ns: 'academics' })) : '';
  const pending = gps.locating || correct.isPending;
  const close = () => {
    correct.reset();
    onClose();
  };

  return (
    <RangeDialog
      form={kit.RangeForm}
      direction={direction}
      open={mine !== null}
      onOpenChange={(open) => {
        if (!open) close();
      }}
      title={
        mine?.action === 'correct'
          ? t(`${kind}.dialog.correctTitle`, { name })
          : t(`${kind}.dialog.recordTitle`, { name })
      }
      description={
        mine?.action === 'correct'
          ? t(`${kind}.dialog.correctDescription`)
          : `${t(`${kind}.dialog.recordDescription`)} ${t('recitation.dialog.stageNote')}`
      }
      initial={
        !mine
          ? null
          : mine.action === 'correct'
            ? mine.record.range
            : (assignmentFor(mine.row.studentId, scheduled, mode)?.range ?? null)
      }
      submitLabel={
        mine?.action === 'correct' ? t(`${kind}.dialog.correctSubmit`) : t('recitation.dialog.add')
      }
      withReason={mine?.action === 'correct'}
      pending={pending}
      error={mine?.action === 'correct' ? correct.error : null}
      gpsProblem={mine?.action === 'correct' ? gps.problem : null}
      gpsAcquisition={mine?.action === 'correct' ? gps.acquisition : null}
      onSubmit={(range, reason) => {
        if (!mine) return;
        if (mine.action === 'stage') {
          onStage(mine.row.studentId, { source: 'other', range });
          close();
          return;
        }
        const recordId = mine.record.id;
        correct.reset();
        gps.withGps((reading) => {
          correct.mutate(
            {
              recordId,
              body:
                reason === undefined ? { gps: reading, range } : { gps: reading, range, reason },
            },
            {
              onSuccess: (result) => {
                close();
                toast.success(
                  result.outcome === 'UNCHANGED'
                    ? t(`${kind}.dialog.unchanged`)
                    : t(`${kind}.dialog.corrected`),
                );
              },
            },
          );
        });
      }}
    />
  );
}

/**
 * The students' memorization and revision in this session, for its Teacher.
 * Each student has both, side by side: what was assigned, what was recorded
 * (with the API's match), and what the Teacher stages: the assignment ticked
 * "As assigned" (resent as it was entered) or another range. Everything staged,
 * of both kinds, is saved TOGETHER (`POST /recitation/sessions/{id}/records`):
 * one GPS reading, all saved or none. Records are corrected one by one.
 */
export function RecitationSheet({
  groupId,
  sessionId,
  rows,
  recitation,
  mode,
  direction,
  allowed,
  language,
}: {
  groupId: string;
  sessionId: string;
  rows: RecitationRow[];
  recitation: SessionRecitation;
  mode: LearningMode;
  /** The group's progression: the default direction of a new range. */
  direction: RangeDirection;
  allowed: RecitationWindow;
  language: string;
}) {
  const { t } = useTranslation('teacherWorkspace');
  const headingId = useId();
  const [draft, setDraft] = useState<RecitationDraft>(EMPTY_DRAFT);
  const [dialog, setDialog] = useState<SheetDialog>(null);
  const save = useRecordRecitation(groupId, sessionId);
  const saveGps = useGpsAction();
  const busy = saveGps.locating || save.isPending;
  const counts = draftCounts(draft);
  const tooMany = {
    memorization: counts.memorization > MEMORIZATION_KIT.maxRecords,
    revision: counts.revision > REVISION_KIT.maxRecords,
  };
  const unknown = t('attendance.unknownStudent', { ns: 'academics' });

  function stage<K extends TeacherStudyKind>(
    kind: K,
    studentId: string,
    entry: Staged<RangeOf[K]> | null,
  ) {
    setDraft((current) => withStaged(current, kind, studentId, entry));
  }

  function submit() {
    if (busy || counts.total === 0 || tooMany.memorization || tooMany.revision) return;
    save.reset();
    saveGps.withGps((gps) => {
      save.mutate(recordRequest(draft, gps), {
        onSuccess: (result) => {
          setDraft(EMPTY_DRAFT);
          const saved = (part: { results: readonly unknown[] } | null) =>
            formatNumber(part?.results.length ?? 0, language);
          toast.success(
            t('recitation.save.done', {
              memorization: saved(result.memorization),
              revision: saved(result.revision),
            }),
          );
        },
      });
    });
  }

  return (
    <section aria-labelledby={headingId} className="space-y-4">
      <div className="min-w-0">
        <h3 id={headingId} className="font-semibold">
          {t('study.recordsTitle', { ns: 'academics' })}
        </h3>
        <p className="text-sm text-pretty text-muted-foreground">
          {t('recitation.recordsDescription')}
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
            const staged =
              draft.memorization.has(row.studentId) || draft.revision.has(row.studentId);
            return (
              <li
                key={row.studentId}
                className={cn('space-y-3 px-4 py-3', staged && 'bg-primary-soft/20')}
              >
                <p className="flex flex-wrap items-center gap-2 font-medium break-words">
                  <span className="min-w-0">{name}</span>
                  {row.member ? null : (
                    <StatusBadge
                      tone="neutral"
                      label={t('attendance.leftGroup', { ns: 'academics' })}
                    />
                  )}
                </p>
                <div className="grid gap-3 md:grid-cols-2">
                  <Lane
                    kit={MEMORIZATION_KIT}
                    row={row}
                    name={name}
                    scheduled={recitation.memorization.scheduled}
                    mode={mode}
                    allowed={allowed}
                    staged={draft.memorization.get(row.studentId)}
                    busy={busy}
                    language={language}
                    onStage={(entry) => stage('memorization', row.studentId, entry)}
                    onOpen={(action, record) =>
                      setDialog(
                        action === 'correct' && record
                          ? { kind: 'memorization', action, row, record }
                          : { kind: 'memorization', action: 'stage', row },
                      )
                    }
                  />
                  <Lane
                    kit={REVISION_KIT}
                    row={row}
                    name={name}
                    scheduled={recitation.revision.scheduled}
                    mode={mode}
                    allowed={allowed}
                    staged={draft.revision.get(row.studentId)}
                    busy={busy}
                    language={language}
                    onStage={(entry) => stage('revision', row.studentId, entry)}
                    onOpen={(action, record) =>
                      setDialog(
                        action === 'correct' && record
                          ? { kind: 'revision', action, row, record }
                          : { kind: 'revision', action: 'stage', row },
                      )
                    }
                  />
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {allowed.record && counts.total > 0 ? (
        <div className="sticky bottom-0 z-10 -mx-1 space-y-3 rounded-xl border border-border bg-surface p-4 shadow-overlay">
          {tooMany.memorization || tooMany.revision ? (
            <Alert tone="warning">
              {t('recitation.save.tooMany', { max: MEMORIZATION_KIT.maxRecords })}
            </Alert>
          ) : null}
          <GpsProblemAlert problem={saveGps.problem} acquisition={saveGps.acquisition} />
          {save.isError ? <Alert tone="danger">{getErrorMessage(save.error)}</Alert> : null}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0" aria-live="polite">
              <p className="text-sm font-medium">
                {t('recitation.save.changes', {
                  count: counts.total,
                  formatted: formatNumber(counts.total, language),
                })}
              </p>
              <p className="text-xs text-muted-foreground">
                {t('recitation.save.split', {
                  memorization: formatNumber(counts.memorization, language),
                  revision: formatNumber(counts.revision, language),
                })}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button variant="ghost" onClick={() => setDraft(EMPTY_DRAFT)} disabled={busy}>
                {t('attendance.save.discard')}
              </Button>
              <Button
                onClick={submit}
                loading={busy}
                disabled={tooMany.memorization || tooMany.revision}
              >
                {busy ? null : <MapPin aria-hidden className="size-4" />}
                {t('recitation.save.submit')}
              </Button>
            </div>
          </div>
          <p className="text-xs text-pretty text-muted-foreground">
            {t('attendance.save.gpsNote')}
          </p>
        </div>
      ) : null}

      <LaneDialog
        kit={MEMORIZATION_KIT}
        state={dialog}
        groupId={groupId}
        sessionId={sessionId}
        scheduled={recitation.memorization.scheduled}
        mode={mode}
        direction={direction}
        onStage={(studentId, entry) => stage('memorization', studentId, entry)}
        onClose={() => setDialog(null)}
      />
      <LaneDialog
        kit={REVISION_KIT}
        state={dialog}
        groupId={groupId}
        sessionId={sessionId}
        scheduled={recitation.revision.scheduled}
        mode={mode}
        direction={direction}
        onStage={(studentId, entry) => stage('revision', studentId, entry)}
        onClose={() => setDialog(null)}
      />
    </section>
  );
}
