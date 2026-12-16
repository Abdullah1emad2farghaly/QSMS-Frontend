import { CalendarPlus, Pencil, X } from 'lucide-react';
import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Alert, Button, Dialog, StatusBadge } from '@/components/ui';
import type {
  QuranRange,
  RangeDirection,
  SessionRecitation,
  StudyAssignment,
} from '@/features/academics';
import { getErrorMessage } from '@/lib/api';
import { cn } from '@/lib/utils/cn';
import { formatNumber } from '@/lib/utils/format-number';
import { toast } from '@/stores/toast.store';

import { useDefineRecitationAssignments } from '../hooks/useSessionRecitation';
import type { StudyKit, TeacherStudyKind } from '../types/study-kit.types';
import {
  assignmentsRequest,
  draftCounts,
  EMPTY_DRAFT,
  withStaged,
  type RangeOf,
  type RecitationDraft,
  type RecitationRow,
  type Staged,
} from '../utils/recitation';
import { assignmentFor, fulfilled, type LearningMode } from '../utils/study';
import { RangeDialog } from './RangeDialog';
import { RangeInMushaf } from './RangeInMushaf';
import { StagedEntry } from './StagedEntry';
import { MEMORIZATION_KIT, REVISION_KIT } from './study-kits';

/** One kind of the next session's assignment for one target. */
interface TargetLane {
  /** The ACTIVE assignment set in this session for the next one. */
  active: StudyAssignment | null;
  /** Cancelled ones, kept by the API. */
  cancelled: StudyAssignment[];
  /** A student who did not fulfil their scheduled assignment must get it again in full. */
  repeat: StudyAssignment | null;
}

/** Who an assignment is for: the whole group (key `''`), or one student of an INDIVIDUAL group. */
interface Target {
  key: string;
  name: string;
  memorization: TargetLane;
  revision: TargetLane;
}

type PanelDialog =
  | { kind: TeacherStudyKind; action: 'set'; target: Target }
  | { kind: TeacherStudyKind; action: 'change'; target: Target; active: StudyAssignment }
  | null;

function targetsOf(
  rows: RecitationRow[],
  recitation: SessionRecitation,
  mode: LearningMode,
  wholeGroup: string,
  unknown: string,
): Target[] {
  const lane = (kind: TeacherStudyKind, studentId: string | null, row?: RecitationRow) => {
    const { scheduled, defined } = recitation[kind];
    const own = studentId ? assignmentFor(studentId, scheduled, 'INDIVIDUAL') : null;
    return {
      active: assignmentFor(studentId ?? '', defined, mode),
      cancelled: defined.filter(
        (item) => item.studentId === studentId && item.status === 'CANCELLED',
      ),
      repeat: own && row && !fulfilled(row[kind]) ? own : null,
    };
  };
  if (mode === 'GROUP') {
    return [
      {
        key: '',
        name: wholeGroup,
        memorization: lane('memorization', null),
        revision: lane('revision', null),
      },
    ];
  }
  return rows
    .filter((row) => row.member)
    .map((row) => ({
      key: row.studentId,
      name: row.name ?? unknown,
      memorization: lane('memorization', row.studentId, row),
      revision: lane('revision', row.studentId, row),
    }));
}

function NextLane<TRange>({
  kit,
  target,
  assignable,
  staged,
  busy,
  language,
  onStage,
  onSet,
  onChange,
  onCancel,
}: {
  kit: StudyKit<TRange>;
  target: Target;
  assignable: boolean;
  staged: Staged<TRange> | undefined;
  busy: boolean;
  language: string;
  onStage: (entry: Staged<TRange> | null) => void;
  onSet: () => void;
  onChange: (active: StudyAssignment) => void;
  onCancel: (active: StudyAssignment) => void;
}) {
  const { t } = useTranslation('teacherWorkspace');
  const { kind, RangeSummary } = kit;
  const kindLabel = t(`session.tabs.${kind}`, { ns: 'academics' });
  const { active, cancelled, repeat } = target[kind];
  const label = `${kindLabel}: ${target.name}`;

  return (
    <div
      role="group"
      aria-label={label}
      className="min-w-0 space-y-2 rounded-lg border border-border bg-background/60 p-3"
    >
      <p className="text-sm font-semibold">{kindLabel}</p>
      {active ? (
        <RangeInMushaf range={active.range} language={language} />
      ) : staged ? null : (
        <p className="text-sm text-muted-foreground">{t(`${kind}.next.notSet`)}</p>
      )}
      {repeat && !active ? (
        <p className="text-xs text-pretty text-warning">{t(`${kind}.next.repeatHint`)}</p>
      ) : null}

      {staged ? (
        <StagedEntry
          label={t('recitation.staged')}
          removeLabel={t('recitation.unstage', { kind: kindLabel, name: target.name })}
          onRemove={() => onStage(null)}
          disabled={busy}
        >
          <RangeSummary range={staged.range} language={language} />
        </StagedEntry>
      ) : null}

      {assignable ? (
        <div className="flex flex-wrap gap-2">
          {active ? (
            <>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => onChange(active)}
                aria-label={`${t(`${kind}.next.change`)}: ${target.name}`}
              >
                <Pencil aria-hidden className="size-3.5" />
                {t(`${kind}.next.change`)}
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => onCancel(active)}
                aria-label={`${t(`${kind}.next.cancel`)}: ${target.name}`}
              >
                <X aria-hidden className="size-3.5" />
                {t(`${kind}.next.cancel`)}
              </Button>
            </>
          ) : staged ? null : (
            <Button
              variant="secondary"
              size="sm"
              disabled={busy}
              onClick={onSet}
              aria-label={`${t(`${kind}.next.set`)}: ${target.name}`}
            >
              <CalendarPlus aria-hidden className="size-3.5" />
              {t(`${kind}.next.set`)}
            </Button>
          )}
        </div>
      ) : null}

      {cancelled.length > 0 ? (
        <ul className="space-y-1">
          {cancelled.map((item) => (
            <li key={item.id} className="flex flex-wrap items-start gap-2 opacity-70">
              <StatusBadge tone="neutral" label={t('study.cancelled', { ns: 'academics' })} />
              <RangeInMushaf range={item.range} language={language} />
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

/**
 * The range dialog of one kind: a new assignment is staged (saved later with
 * the others); changing an existing one is sent at once
 * (`PUT /memorization|revision/assignments/{id}`).
 */
function NextDialog<TRange>({
  kit,
  state,
  groupId,
  sessionId,
  direction,
  onStage,
  onClose,
}: {
  kit: StudyKit<TRange>;
  state: PanelDialog;
  groupId: string;
  sessionId: string;
  direction: RangeDirection;
  onStage: (key: string, entry: Staged<TRange>) => void;
  onClose: () => void;
}) {
  const { t } = useTranslation('teacherWorkspace');
  const change = kit.useChange(groupId, sessionId);
  const { kind } = kit;
  const mine = state !== null && state.kind === kind ? state : null;
  const close = () => {
    change.reset();
    onClose();
  };
  const initial: QuranRange | null = !mine
    ? null
    : mine.action === 'change'
      ? mine.active.range
      : (mine.target[kind].repeat?.range ?? null);

  return (
    <RangeDialog
      open={mine !== null}
      onOpenChange={(open) => {
        if (!open) close();
      }}
      title={
        mine?.action === 'change'
          ? t(`${kind}.next.changeTitle`)
          : mine && mine.target.key !== ''
            ? t(`${kind}.next.setTitleFor`, { name: mine.target.name })
            : t(`${kind}.next.setTitle`)
      }
      description={mine?.action === 'set' ? t('recitation.next.stageNote') : undefined}
      notice={
        mine?.action === 'set' && mine.target[kind].repeat ? (
          <Alert tone="warning">{t(`${kind}.next.repeatHint`)}</Alert>
        ) : null
      }
      form={kit.RangeForm}
      direction={direction}
      initial={initial}
      submitLabel={
        mine?.action === 'change' ? t(`${kind}.next.change`) : t('recitation.dialog.add')
      }
      pending={change.isPending}
      error={mine?.action === 'change' ? change.error : null}
      onSubmit={(range) => {
        if (!mine) return;
        if (mine.action === 'set') {
          onStage(mine.target.key, { source: 'other', range });
          close();
          return;
        }
        change.mutate(
          { assignmentId: mine.active.id, range },
          {
            onSuccess: () => {
              close();
              toast.success(t(`${kind}.next.saved`));
            },
          },
        );
      }}
    />
  );
}

/** Cancelling an existing assignment of one kind (`POST …/assignments/{id}/cancel`), confirmed first. */
function CancelDialog<TRange>({
  kit,
  assignment,
  groupId,
  sessionId,
  onClose,
}: {
  kit: StudyKit<TRange>;
  assignment: StudyAssignment | null;
  groupId: string;
  sessionId: string;
  onClose: () => void;
}) {
  const { t } = useTranslation('teacherWorkspace');
  const cancel = kit.useCancel(groupId, sessionId);
  const { kind } = kit;
  const close = () => {
    cancel.reset();
    onClose();
  };
  return (
    <Dialog
      open={assignment !== null}
      onOpenChange={(open) => {
        if (!open && !cancel.isPending) close();
      }}
      title={t(`${kind}.next.cancelTitle`)}
      description={t(`${kind}.next.cancelDescription`)}
      footer={
        <>
          <Button variant="secondary" disabled={cancel.isPending} onClick={close}>
            {t(`${kind}.next.keep`)}
          </Button>
          <Button
            variant="danger"
            loading={cancel.isPending}
            onClick={() => {
              if (!assignment) return;
              cancel.mutate(assignment.id, {
                onSuccess: () => {
                  close();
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
  );
}

/**
 * The next session's memorization and revision, set by the Teacher DURING
 * this session (`IN_PROGRESS` only; no GPS). A GROUP-mode group has ONE shared
 * assignment of each kind; an INDIVIDUAL group one per current student. New
 * assignments of both kinds are staged and saved TOGETHER
 * (`POST /recitation/sessions/{id}/assignments`, all or nothing); an existing
 * one is changed or cancelled on its own while this session is in progress.
 */
export function NextRecitationPanel({
  groupId,
  sessionId,
  rows,
  recitation,
  mode,
  direction,
  assignable,
  lockedNote = null,
  language,
}: {
  groupId: string;
  sessionId: string;
  rows: RecitationRow[];
  recitation: SessionRecitation;
  mode: LearningMode;
  direction: RangeDirection;
  /** The session is IN_PROGRESS. */
  assignable: boolean;
  /** Why nothing can be set now, said in the panel itself (null: nothing to say here). */
  lockedNote?: string | null;
  language: string;
}) {
  const { t } = useTranslation('teacherWorkspace');
  const headingId = useId();
  const [draft, setDraft] = useState<RecitationDraft>(EMPTY_DRAFT);
  const [dialog, setDialog] = useState<PanelDialog>(null);
  const [cancelling, setCancelling] = useState<{
    kind: TeacherStudyKind;
    assignment: StudyAssignment;
  } | null>(null);
  const define = useDefineRecitationAssignments(groupId, sessionId);
  const busy = define.isPending;
  const counts = draftCounts(draft);
  const targets = targetsOf(
    rows,
    recitation,
    mode,
    t('study.wholeGroup', { ns: 'academics' }),
    t('attendance.unknownStudent', { ns: 'academics' }),
  );

  function stage<K extends TeacherStudyKind>(
    kind: K,
    key: string,
    entry: Staged<RangeOf[K]> | null,
  ) {
    setDraft((current) => withStaged(current, kind, key, entry));
  }

  function submit() {
    if (busy || counts.total === 0) return;
    define.reset();
    define.mutate(assignmentsRequest(draft), {
      onSuccess: () => {
        setDraft(EMPTY_DRAFT);
        toast.success(t('recitation.next.saved'));
      },
    });
  }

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
      {!assignable && lockedNote ? <Alert tone="info">{lockedNote}</Alert> : null}

      <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-surface">
        {targets.map((target) => {
          const staged = draft.memorization.has(target.key) || draft.revision.has(target.key);
          return (
            <li
              key={target.key || 'group'}
              className={cn('space-y-3 px-4 py-3', staged && 'bg-primary-soft/20')}
            >
              <p className="font-medium break-words">{target.name}</p>
              <div className="grid gap-3 md:grid-cols-2">
                <NextLane
                  kit={MEMORIZATION_KIT}
                  target={target}
                  assignable={assignable}
                  staged={draft.memorization.get(target.key)}
                  busy={busy}
                  language={language}
                  onStage={(entry) => stage('memorization', target.key, entry)}
                  onSet={() => setDialog({ kind: 'memorization', action: 'set', target })}
                  onChange={(active) =>
                    setDialog({ kind: 'memorization', action: 'change', target, active })
                  }
                  onCancel={(assignment) => setCancelling({ kind: 'memorization', assignment })}
                />
                <NextLane
                  kit={REVISION_KIT}
                  target={target}
                  assignable={assignable}
                  staged={draft.revision.get(target.key)}
                  busy={busy}
                  language={language}
                  onStage={(entry) => stage('revision', target.key, entry)}
                  onSet={() => setDialog({ kind: 'revision', action: 'set', target })}
                  onChange={(active) =>
                    setDialog({ kind: 'revision', action: 'change', target, active })
                  }
                  onCancel={(assignment) => setCancelling({ kind: 'revision', assignment })}
                />
              </div>
            </li>
          );
        })}
      </ul>

      {assignable && counts.total > 0 ? (
        <div className="sticky bottom-0 z-10 -mx-1 space-y-3 rounded-xl border border-border bg-surface p-4 shadow-overlay">
          {define.isError ? <Alert tone="danger">{getErrorMessage(define.error)}</Alert> : null}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0" aria-live="polite">
              <p className="text-sm font-medium">
                {t('recitation.next.changes', {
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
              <Button onClick={submit} loading={busy}>
                {busy ? null : <CalendarPlus aria-hidden className="size-4" />}
                {t('recitation.next.submit')}
              </Button>
            </div>
          </div>
        </div>
      ) : null}

      <NextDialog
        kit={MEMORIZATION_KIT}
        state={dialog}
        groupId={groupId}
        sessionId={sessionId}
        direction={direction}
        onStage={(key, entry) => stage('memorization', key, entry)}
        onClose={() => setDialog(null)}
      />
      <NextDialog
        kit={REVISION_KIT}
        state={dialog}
        groupId={groupId}
        sessionId={sessionId}
        direction={direction}
        onStage={(key, entry) => stage('revision', key, entry)}
        onClose={() => setDialog(null)}
      />
      <CancelDialog
        kit={MEMORIZATION_KIT}
        assignment={cancelling?.kind === 'memorization' ? cancelling.assignment : null}
        groupId={groupId}
        sessionId={sessionId}
        onClose={() => setCancelling(null)}
      />
      <CancelDialog
        kit={REVISION_KIT}
        assignment={cancelling?.kind === 'revision' ? cancelling.assignment : null}
        groupId={groupId}
        sessionId={sessionId}
        onClose={() => setCancelling(null)}
      />
    </section>
  );
}
