/**
 * The Teacher's evaluation sheet as plain data: who can be evaluated in which
 * categories, what the API allows at this moment, and what saving would send.
 * Every rule here restates the Swagger (Module 29); the API stays the judge.
 */
import {
  EVALUATION_CATEGORIES,
  MAX_SCORE,
  type Evaluation,
  type EvaluationCategory,
  type SessionAttendance,
  type StudyAssignment,
  type StudyRecord,
} from '@/features/academics';
import type { ClassSession, GroupMember } from '@/features/groups';

import type { TeacherStudyKind } from '../types/study-kit.types';
import type { EvaluationBatchResult, EvaluationWrite } from '../types/teacher-workspace.types';
import { parseBoundedScore } from './score';
import { assignmentFor, fulfilled, type LearningMode } from './study';

const MINUTE = 60_000;
/** Smart Guard opens writes 15 minutes before the scheduled start. */
export const EVALUATION_OPENS_BEFORE_MS = 15 * MINUTE;
/** Recording and modifying go on until 30 minutes after the scheduled end. */
export const EVALUATION_GRACE_MS = 30 * MINUTE;

/**
 * What the API allows now, by the session's SCHEDULED times (Africa/Cairo):
 * from 15 minutes before the start through 30 minutes after the end the
 * Teacher records and modifies scores. `open` runs to the end; `grace` is the
 * 30 minutes after it, kept apart because a recitation can no longer be
 * recorded then ("as assigned", 0.90.0: Modules 27 / 28 close at the end).
 * `before`, `closed` and `cancelled` write nothing.
 */
export type EvaluationPhase = 'before' | 'open' | 'grace' | 'closed' | 'cancelled';

export function evaluationPhase(
  session: Pick<ClassSession, 'status' | 'scheduledStart' | 'scheduledEnd'>,
  nowMs: number,
): EvaluationPhase {
  if (session.status === 'CANCELLED') return 'cancelled';
  const start = Date.parse(session.scheduledStart);
  const end = Date.parse(session.scheduledEnd);
  if (nowMs < start - EVALUATION_OPENS_BEFORE_MS) return 'before';
  if (nowMs <= end) return 'open';
  if (nowMs <= end + EVALUATION_GRACE_MS) return 'grace';
  return 'closed';
}

/**
 * The categories available to a student: Memorization only gives MEMORIZATION,
 * PERFORMANCE, TAJWEED; Revision only gives REVISION, PERFORMANCE, TAJWEED;
 * both give all four; neither gives none. In the API's category order.
 */
export function availableCategories(
  memorization: boolean,
  revision: boolean,
): EvaluationCategory[] {
  return EVALUATION_CATEGORIES.filter((category) => {
    if (category === 'MEMORIZATION') return memorization;
    if (category === 'REVISION') return revision;
    return memorization || revision;
  });
}

/** One student on the evaluation sheet. */
export interface EvaluationRow {
  studentId: string;
  /** From the roster; `null` for a former member (not named to a Teacher). */
  name: string | null;
  /** In the group now: only they can be written (`EVALUATION_STUDENT_NOT_IN_GROUP`). */
  member: boolean;
  /** The API's evaluation, or null: a missing one is simply absent. */
  evaluation: Evaluation | null;
  /** Marked ABSENT in this session: cannot be evaluated. Unmarked is not absent. */
  absent: boolean;
  /**
   * The categories to score: an existing evaluation's own; otherwise those the
   * session's scheduled assignments give the student (empty = nothing to evaluate).
   */
  categories: EvaluationCategory[];
  /** Per kind, whether the recitation can be recorded "as assigned" with the evaluation (0.90.0). */
  recitation: Record<TeacherStudyKind, AsAssignedState>;
}

/**
 * The recitation of one kind, for "as assigned": `none` (no ACTIVE assignment
 * of this kind for the student in this session: the API would refuse,
 * EVALUATION_NO_ASSIGNMENT_TO_RECORD), `done` (a record of this session
 * already fulfils it, `matchesAssignment`), `open` (can be recorded now).
 */
export type AsAssignedState = 'none' | 'done' | 'open';

export const STUDY_KINDS: readonly TeacherStudyKind[] = ['memorization', 'revision'];

/** Current members in roster order, then anyone evaluated here who left the group since. */
export function evaluationRows({
  roster,
  evaluations,
  attendance,
  memorization,
  revision,
  memorizationRecords = [],
  revisionRecords = [],
  mode,
}: {
  roster: readonly GroupMember[];
  evaluations: readonly Evaluation[];
  attendance: SessionAttendance;
  /** The memorization assignments scheduled for this session. */
  memorization: readonly StudyAssignment[];
  /** The revision assignments scheduled for this session. */
  revision: readonly StudyAssignment[];
  /** This session's records of each kind (whether an assignment is already fulfilled). */
  memorizationRecords?: readonly StudyRecord[];
  revisionRecords?: readonly StudyRecord[];
  mode: LearningMode;
}): EvaluationRow[] {
  const byStudent = new Map(evaluations.map((evaluation) => [evaluation.studentId, evaluation]));
  const absent = new Set(
    attendance.students
      .filter((record) => record.status === 'ABSENT')
      .map((record) => record.subjectId),
  );
  const recitationOf = (
    studentId: string,
    assignments: readonly StudyAssignment[],
    records: readonly StudyRecord[],
  ): AsAssignedState => {
    if (assignmentFor(studentId, assignments, mode) === null) return 'none';
    return fulfilled(records.filter((record) => record.studentId === studentId)) ? 'done' : 'open';
  };
  const row = (studentId: string, name: string | null, member: boolean): EvaluationRow => {
    const evaluation = byStudent.get(studentId) ?? null;
    return {
      studentId,
      name,
      member,
      evaluation,
      absent: absent.has(studentId),
      categories: evaluation
        ? EVALUATION_CATEGORIES.filter((category) =>
            evaluation.scores.some((score) => score.category === category),
          )
        : availableCategories(
            assignmentFor(studentId, memorization, mode) !== null,
            assignmentFor(studentId, revision, mode) !== null,
          ),
      recitation: {
        memorization: recitationOf(studentId, memorization, memorizationRecords),
        revision: recitationOf(studentId, revision, revisionRecords),
      },
    };
  };
  const members = new Set(roster.map((member) => member.studentId));
  return [
    ...roster.map((member) => row(member.studentId, member.fullName, true)),
    ...evaluations
      .filter((evaluation) => !members.has(evaluation.studentId))
      .map((evaluation) => row(evaluation.studentId, null, false)),
  ];
}

/** What can be done with a row now. */
export type RowAccess = 'create' | 'modify' | 'read';

export function rowAccess(row: EvaluationRow, phase: EvaluationPhase): RowAccess {
  if (!row.member || row.absent || row.categories.length === 0) return 'read';
  const writable = phase === 'open' || phase === 'grace';
  if (!writable) return 'read';
  return row.evaluation ? 'modify' : 'create';
}

/** The Teacher's typed values not saved yet, by student id. Scores are text as typed. */
export interface EvaluationEntry {
  scores: Partial<Record<EvaluationCategory, string>>;
  note: string;
  /** "Recited as assigned", ticked per kind (0.90.0). */
  asAssigned?: Partial<Record<TeacherStudyKind, boolean>>;
}

/**
 * Whether "as assigned" can be ticked for this kind now: a student who can be
 * written, with an assignment of this kind not fulfilled yet, until the
 * session's scheduled END (a recitation follows Modules 27 / 28, which close
 * then; the 30 minutes after it are for scores only).
 */
export function canRecordAsAssigned(
  row: EvaluationRow,
  phase: EvaluationPhase,
  kind: TeacherStudyKind,
): boolean {
  return phase === 'open' && rowAccess(row, phase) !== 'read' && row.recitation[kind] === 'open';
}

/** The "as assigned" flags of a row that can be sent now. */
function asAssignedFlags(
  row: EvaluationRow,
  entry: EvaluationEntry,
  phase: EvaluationPhase,
): Pick<EvaluationWrite, 'memorizationAsAssigned' | 'revisionAsAssigned'> {
  const ticked = (kind: TeacherStudyKind) =>
    entry.asAssigned?.[kind] === true && canRecordAsAssigned(row, phase, kind);
  return {
    ...(ticked('memorization') ? { memorizationAsAssigned: true } : {}),
    ...(ticked('revision') ? { revisionAsAssigned: true } : {}),
  };
}
export type EvaluationDraft = Readonly<Record<string, EvaluationEntry>>;

/**
 * A score typed as text: 0 to 10, a decimal point or comma (Arabic-Indic
 * digits and the Arabic decimal separator accepted). Null if not a score.
 * The API rounds to two decimals; nothing is rounded here.
 */
export function parseScore(text: string): number | null {
  return parseBoundedScore(text, MAX_SCORE);
}

export type ScoreError = 'required' | 'invalid';
export type RowErrors = Partial<Record<EvaluationCategory, ScoreError>>;

/** What one row of the draft amounts to: a write, errors to fix, or nothing. */
export interface RowChange {
  write: EvaluationWrite | null;
  errors: RowErrors;
}

/**
 * Creating needs every available category scored (the note is optional and
 * only sent when not blank); an untouched new row is no change. Modifying
 * sends only the scores that differ from the API's; an emptied score is an
 * error (a score cannot be removed). "As assigned" (0.90.0) goes with the
 * write; ticked alone on a saved evaluation, the saved scores are sent again
 * (the API answers UNCHANGED) so that the request carries the student.
 */
export function rowChange(
  row: EvaluationRow,
  entry: EvaluationEntry | undefined,
  access: RowAccess,
  phase: EvaluationPhase = 'closed',
): RowChange {
  if (!entry || access === 'read') return { write: null, errors: {} };
  const errors: RowErrors = {};
  const scores: EvaluationWrite['scores'] = [];
  const flags = asAssignedFlags(row, entry, phase);
  const recites = Object.keys(flags).length > 0;

  if (access === 'create') {
    const note = entry.note.trim();
    const touched =
      note !== '' ||
      recites ||
      row.categories.some((category) => (entry.scores[category] ?? '').trim() !== '');
    if (!touched) return { write: null, errors: {} };
    for (const category of row.categories) {
      const text = entry.scores[category] ?? '';
      const score = parseScore(text);
      if (text.trim() === '') errors[category] = 'required';
      else if (score === null) errors[category] = 'invalid';
      else scores.push({ category, score });
    }
    if (Object.keys(errors).length > 0) return { write: null, errors };
    return {
      write: {
        studentId: row.studentId,
        scores,
        ...(note === '' ? {} : { note }),
        ...flags,
      },
      errors,
    };
  }

  for (const category of row.categories) {
    const text = entry.scores[category];
    if (text === undefined) continue;
    const saved = row.evaluation?.scores.find((item) => item.category === category)?.score;
    const score = parseScore(text);
    if (text.trim() === '') errors[category] = 'required';
    else if (score === null) errors[category] = 'invalid';
    else if (score !== saved) scores.push({ category, score });
  }
  if (Object.keys(errors).length > 0) return { write: null, errors };
  if (scores.length > 0) return { write: { studentId: row.studentId, scores, ...flags }, errors };
  if (!recites) return { write: null, errors };
  const saved = (row.evaluation?.scores ?? []).map(({ category, score }) => ({ category, score }));
  return { write: { studentId: row.studentId, scores: saved, ...flags }, errors };
}

/** Every row's change: the writes saving would send, and the rows to fix first. */
export function draftChanges(
  rows: readonly EvaluationRow[],
  draft: EvaluationDraft,
  phase: EvaluationPhase,
): { writes: EvaluationWrite[]; errors: Record<string, RowErrors> } {
  const writes: EvaluationWrite[] = [];
  const errors: Record<string, RowErrors> = {};
  for (const row of rows) {
    const change = rowChange(row, draft[row.studentId], rowAccess(row, phase), phase);
    if (change.write) writes.push(change.write);
    if (Object.keys(change.errors).length > 0) errors[row.studentId] = change.errors;
  }
  return { writes, errors };
}

/** How many evaluations the API created and modified, and recitations it recorded "as assigned". */
export function evaluationOutcomes(result: EvaluationBatchResult): {
  recorded: number;
  updated: number;
  recited: number;
} {
  const recited = (outcome: string | null | undefined) => (outcome === 'RECORDED' ? 1 : 0);
  return {
    recorded: result.results.filter((item) => item.outcome === 'RECORDED').length,
    updated: result.results.filter((item) => item.outcome === 'UPDATED').length,
    recited: result.results.reduce(
      (sum, item) =>
        sum + recited(item.memorizationRecordOutcome) + recited(item.revisionRecordOutcome),
      0,
    ),
  };
}
