import { describe, expect, it } from 'vitest';

import type {
  Evaluation,
  EvaluationCategory,
  SessionAttendance,
  StudyAssignment,
  StudyRecord,
} from '@/features/academics';
import type { GroupMember } from '@/features/groups';

import {
  availableCategories,
  canRecordAsAssigned,
  draftChanges,
  evaluationOutcomes,
  evaluationPhase,
  evaluationRows,
  parseScore,
  rowAccess,
  rowChange,
  type EvaluationRow,
} from './evaluation-draft';

const SESSION = {
  status: 'OPEN' as const,
  scheduledStart: '2026-12-02T16:00:00.000Z',
  scheduledEnd: '2026-12-02T17:00:00.000Z',
};
const at = (iso: string) => Date.parse(iso);

function evaluation(studentId: string, scores: Partial<Record<EvaluationCategory, number>>) {
  return {
    id: `evaluation-${studentId}`,
    sessionId: 'session-1',
    schoolId: 'school-1',
    groupId: 'group-1',
    studentId,
    occurrenceDate: '2026-12-02',
    scheduledStart: SESSION.scheduledStart,
    scores: Object.entries(scores).map(([category, score]) => ({
      category: category as EvaluationCategory,
      score: score ?? 0,
      memorizationAssignmentId: null,
      revisionAssignmentId: null,
    })),
    note: null,
    recordedAt: '2026-12-02T16:30:00.000Z',
  } satisfies Evaluation;
}

function row(overrides: Partial<EvaluationRow>): EvaluationRow {
  return {
    studentId: 'student-1',
    name: 'Omar',
    member: true,
    evaluation: null,
    absent: false,
    categories: ['MEMORIZATION', 'PERFORMANCE', 'TAJWEED'],
    recitation: { memorization: 'none', revision: 'none' },
    ...overrides,
  };
}

describe('evaluationPhase', () => {
  it('follows the scheduled times: 15 minutes before the start, the end, then 30 minutes more', () => {
    expect(evaluationPhase(SESSION, at('2026-12-02T15:44:59.000Z'))).toBe('before');
    expect(evaluationPhase(SESSION, at('2026-12-02T15:45:00.000Z'))).toBe('open');
    expect(evaluationPhase(SESSION, at('2026-12-02T17:00:00.000Z'))).toBe('open');
    expect(evaluationPhase(SESSION, at('2026-12-02T17:00:01.000Z'))).toBe('grace');
    expect(evaluationPhase(SESSION, at('2026-12-02T17:30:00.000Z'))).toBe('grace');
    expect(evaluationPhase(SESSION, at('2026-12-02T17:30:01.000Z'))).toBe('closed');
    expect(
      evaluationPhase({ ...SESSION, status: 'CANCELLED' }, at('2026-12-02T16:10:00.000Z')),
    ).toBe('cancelled');
  });
});

describe('availableCategories and rows', () => {
  it('gives the categories of the assignments, in the API order', () => {
    expect(availableCategories(true, false)).toEqual(['MEMORIZATION', 'PERFORMANCE', 'TAJWEED']);
    expect(availableCategories(false, true)).toEqual(['REVISION', 'PERFORMANCE', 'TAJWEED']);
    expect(availableCategories(true, true)).toEqual([
      'MEMORIZATION',
      'REVISION',
      'PERFORMANCE',
      'TAJWEED',
    ]);
    expect(availableCategories(false, false)).toEqual([]);
  });

  it('takes absence from attendance, categories from the scheduled assignments or the evaluation', () => {
    const member = (studentId: string, fullName: string) =>
      ({ studentId, fullName }) as unknown as GroupMember;
    const shared = { id: 'a', studentId: null, status: 'ACTIVE' } as StudyAssignment;
    const own = { id: 'b', studentId: 'student-2', status: 'ACTIVE' } as StudyAssignment;
    const attendance = {
      students: [
        { subjectId: 'student-3', status: 'ABSENT' },
        { subjectId: 'student-1', status: 'PRESENT' },
      ],
    } as unknown as SessionAttendance;

    const group = evaluationRows({
      roster: [member('student-1', 'Omar'), member('student-3', 'Yusuf')],
      evaluations: [evaluation('student-9', { REVISION: 7, PERFORMANCE: 8, TAJWEED: 9 })],
      attendance,
      memorization: [shared],
      revision: [],
      mode: 'GROUP',
    });
    expect(
      group.map((item) => [item.studentId, item.member, item.absent, item.categories]),
    ).toEqual([
      ['student-1', true, false, ['MEMORIZATION', 'PERFORMANCE', 'TAJWEED']],
      ['student-3', true, true, ['MEMORIZATION', 'PERFORMANCE', 'TAJWEED']],
      ['student-9', false, false, ['REVISION', 'PERFORMANCE', 'TAJWEED']],
    ]);

    const individual = evaluationRows({
      roster: [member('student-1', 'Omar'), member('student-2', 'Ali')],
      evaluations: [],
      attendance,
      memorization: [],
      revision: [own, { ...own, id: 'c', studentId: 'student-1', status: 'CANCELLED' }],
      mode: 'INDIVIDUAL',
    });
    expect(individual.map((item) => item.categories)).toEqual([
      [],
      ['REVISION', 'PERFORMANCE', 'TAJWEED'],
    ]);
  });

  it('allows creating and modifying until 30 minutes after the end', () => {
    const saved = row({ evaluation: evaluation('student-1', { MEMORIZATION: 8 }) });
    expect(rowAccess(row({}), 'open')).toBe('create');
    expect(rowAccess(row({}), 'grace')).toBe('create');
    expect(rowAccess(saved, 'open')).toBe('modify');
    expect(rowAccess(saved, 'grace')).toBe('modify');
    expect(rowAccess(saved, 'closed')).toBe('read');
    expect(rowAccess(row({}), 'before')).toBe('read');
    expect(rowAccess(row({ absent: true }), 'open')).toBe('read');
    expect(rowAccess(row({ categories: [] }), 'open')).toBe('read');
    expect(rowAccess(row({ member: false }), 'open')).toBe('read');
  });
});

describe('parseScore', () => {
  it('reads 0 to 10 with a decimal point, comma or Arabic separator and digits', () => {
    expect(parseScore('8.5')).toBe(8.5);
    expect(parseScore(' 7,25 ')).toBe(7.25);
    expect(parseScore('٩٫٥')).toBe(9.5);
    expect(parseScore('10')).toBe(10);
    expect(parseScore('0')).toBe(0);
    expect(parseScore('.5')).toBe(0.5);
    expect(parseScore('10.01')).toBeNull();
    expect(parseScore('-1')).toBeNull();
    expect(parseScore('abc')).toBeNull();
    expect(parseScore('')).toBeNull();
  });
});

describe('rowChange and draftChanges', () => {
  it('creates with every category and the note only when written', () => {
    const scores = { MEMORIZATION: '8', PERFORMANCE: '9.5', TAJWEED: '٧' };
    expect(rowChange(row({}), { scores, note: '  ' }, 'create')).toEqual({
      write: {
        studentId: 'student-1',
        scores: [
          { category: 'MEMORIZATION', score: 8 },
          { category: 'PERFORMANCE', score: 9.5 },
          { category: 'TAJWEED', score: 7 },
        ],
      },
      errors: {},
    });
    expect(rowChange(row({}), { scores, note: ' Excellent ' }, 'create').write?.note).toBe(
      'Excellent',
    );
  });

  it('asks for every category of a new evaluation once one is touched', () => {
    expect(rowChange(row({}), { scores: { MEMORIZATION: '' }, note: '' }, 'create')).toEqual({
      write: null,
      errors: {},
    });
    expect(
      rowChange(row({}), { scores: { MEMORIZATION: '11' }, note: '' }, 'create').errors,
    ).toEqual({ MEMORIZATION: 'invalid', PERFORMANCE: 'required', TAJWEED: 'required' });
  });

  it('modifies only the scores that differ, never sending a note', () => {
    const saved = row({
      evaluation: evaluation('student-1', { MEMORIZATION: 8, PERFORMANCE: 9, TAJWEED: 7 }),
    });
    expect(
      rowChange(saved, { scores: { MEMORIZATION: '8', TAJWEED: '7.5' }, note: 'x' }, 'modify'),
    ).toEqual({
      write: { studentId: 'student-1', scores: [{ category: 'TAJWEED', score: 7.5 }] },
      errors: {},
    });
    expect(rowChange(saved, { scores: { MEMORIZATION: '8.0' }, note: '' }, 'modify').write).toBe(
      null,
    );
    expect(rowChange(saved, { scores: { PERFORMANCE: '' }, note: '' }, 'modify').errors).toEqual({
      PERFORMANCE: 'required',
    });
  });

  it('sends nothing for read rows, and gathers writes and errors per student', () => {
    const rows = [
      row({}),
      row({ studentId: 'student-2' }),
      row({ studentId: 'student-3', absent: true }),
    ];
    const full = { scores: { MEMORIZATION: '8', PERFORMANCE: '8', TAJWEED: '8' }, note: '' };
    const result = draftChanges(
      rows,
      {
        'student-1': full,
        'student-2': { scores: { MEMORIZATION: '8' }, note: '' },
        'student-3': full,
      },
      'open',
    );
    expect(result.writes.map((write) => write.studentId)).toEqual(['student-1']);
    expect(Object.keys(result.errors)).toEqual(['student-2']);
    expect(draftChanges(rows, { 'student-1': full }, 'closed').writes).toEqual([]);
  });

  it('counts what the API recorded and changed', () => {
    const item = (
      outcome: 'RECORDED' | 'UPDATED' | 'UNCHANGED',
      memorizationRecordOutcome: 'RECORDED' | 'ALREADY_RECORDED' | null = null,
    ) => ({
      studentId: 's',
      outcome,
      evaluation: evaluation('s', {}),
      memorizationRecord: null,
      memorizationRecordOutcome,
      revisionRecord: null,
      revisionRecordOutcome: null,
    });
    expect(
      evaluationOutcomes({
        sessionId: 'session-1',
        results: [
          item('RECORDED', 'RECORDED'),
          item('UPDATED', 'ALREADY_RECORDED'),
          item('UNCHANGED'),
          item('RECORDED'),
        ],
      }),
    ).toEqual({ recorded: 2, updated: 1, recited: 1 });
  });
});

describe('"as assigned" with the evaluation (0.90.0)', () => {
  const record = (studentId: string, matchesAssignment: boolean | null) =>
    ({ id: `r-${studentId}`, studentId, matchesAssignment }) as unknown as StudyRecord;

  it('knows, per kind, whether a student has an assignment and whether it is fulfilled', () => {
    const shared = { id: 'a', studentId: null, status: 'ACTIVE' } as StudyAssignment;
    const rows = evaluationRows({
      roster: [
        { studentId: 'student-1', fullName: 'Omar' },
        { studentId: 'student-2', fullName: 'Ali' },
      ] as unknown as GroupMember[],
      evaluations: [],
      attendance: { students: [] } as unknown as SessionAttendance,
      memorization: [shared],
      revision: [],
      memorizationRecords: [record('student-1', true), record('student-2', false)],
      revisionRecords: [],
      mode: 'GROUP',
    });
    expect(rows.map((item) => item.recitation)).toEqual([
      { memorization: 'done', revision: 'none' },
      { memorization: 'open', revision: 'none' },
    ]);
  });

  it('can be ticked until the end only, for an assignment not fulfilled yet', () => {
    const open = row({ recitation: { memorization: 'open', revision: 'done' } });
    expect(canRecordAsAssigned(open, 'open', 'memorization')).toBe(true);
    expect(canRecordAsAssigned(open, 'open', 'revision')).toBe(false);
    expect(canRecordAsAssigned(open, 'grace', 'memorization')).toBe(false);
    expect(
      canRecordAsAssigned(
        row({ absent: true, recitation: open.recitation }),
        'open',
        'memorization',
      ),
    ).toBe(false);
  });

  it('sends the flag with a new evaluation, never for a kind that cannot be ticked', () => {
    const open = row({ recitation: { memorization: 'open', revision: 'none' } });
    const entry = {
      scores: { MEMORIZATION: '9', PERFORMANCE: '9', TAJWEED: '8' },
      note: '',
      asAssigned: { memorization: true, revision: true },
    };
    expect(rowChange(open, entry, 'create', 'open').write).toEqual({
      studentId: 'student-1',
      scores: [
        { category: 'MEMORIZATION', score: 9 },
        { category: 'PERFORMANCE', score: 9 },
        { category: 'TAJWEED', score: 8 },
      ],
      memorizationAsAssigned: true,
    });
    // After the end the scores are still saved, without the recitation.
    expect(rowChange(open, entry, 'create', 'grace').write?.memorizationAsAssigned).toBe(undefined);
    // Ticked alone, a new evaluation still needs its scores.
    expect(
      rowChange(
        open,
        { scores: {}, note: '', asAssigned: { memorization: true } },
        'create',
        'open',
      ).errors,
    ).toEqual({ MEMORIZATION: 'required', PERFORMANCE: 'required', TAJWEED: 'required' });
  });

  it('ticked alone on a saved evaluation, sends the saved scores again with the flag', () => {
    const saved = row({
      evaluation: evaluation('student-1', { MEMORIZATION: 8, PERFORMANCE: 9, TAJWEED: 7 }),
      recitation: { memorization: 'open', revision: 'none' },
    });
    expect(
      rowChange(
        saved,
        { scores: {}, note: '', asAssigned: { memorization: true } },
        'modify',
        'open',
      ).write,
    ).toEqual({
      studentId: 'student-1',
      scores: [
        { category: 'MEMORIZATION', score: 8 },
        { category: 'PERFORMANCE', score: 9 },
        { category: 'TAJWEED', score: 7 },
      ],
      memorizationAsAssigned: true,
    });
    expect(
      rowChange(
        saved,
        { scores: {}, note: '', asAssigned: { memorization: false } },
        'modify',
        'open',
      ).write,
    ).toBeNull();
  });
});
