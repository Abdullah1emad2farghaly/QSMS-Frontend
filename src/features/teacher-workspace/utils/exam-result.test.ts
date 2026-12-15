import { describe, expect, it } from 'vitest';

import type { Exam } from '@/features/exams';

import {
  examRecording,
  orderAssignedExams,
  parseErrorCount,
  provisionalTotal,
} from './exam-result';
import { parseBoundedScore, roundScore } from './score';

function exam(id: string, status: Exam['status'], startAt: string): Exam {
  return {
    id,
    schoolId: 'school-1',
    status,
    wholeSchool: true,
    groupIds: [],
    startAt,
    endAt: null,
    questionCount: 3,
    maxScore: 10,
    maxTotal: 30,
    examiners: [],
    createdAt: '2026-11-01T08:00:00.000Z',
    resultsApprovedAt: null,
  };
}

describe('scores', () => {
  it('reads a score from 0 to the maximum, in any accepted form', () => {
    expect(parseBoundedScore('2,5', 5)).toBe(2.5);
    expect(parseBoundedScore('٤٫٧٥', 5)).toBe(4.75);
    expect(parseBoundedScore('5', 5)).toBe(5);
    expect(parseBoundedScore('5.01', 5)).toBeNull();
    expect(parseBoundedScore('x', 5)).toBeNull();
    expect(roundScore(2.345)).toBe(2.35);
  });
});

describe('examRecording', () => {
  it('opens only while the exam is STARTED', () => {
    expect(examRecording('SCHEDULED')).toBe('notStarted');
    expect(examRecording('STARTED')).toBe('open');
    expect(examRecording('COMPLETED')).toBe('closed');
    expect(examRecording('ENDED')).toBe('closed');
  });
});

describe('orderAssignedExams', () => {
  it('puts the exam in progress first, then the next to start, then the completed, latest first', () => {
    const ordered = orderAssignedExams([
      exam('done-old', 'COMPLETED', '2026-11-01T08:00:00.000Z'),
      exam('later', 'SCHEDULED', '2026-12-20T08:00:00.000Z'),
      exam('now', 'STARTED', '2026-12-02T08:00:00.000Z'),
      exam('soon', 'SCHEDULED', '2026-12-05T08:00:00.000Z'),
      exam('done-new', 'COMPLETED', '2026-11-20T08:00:00.000Z'),
    ]);
    expect(ordered.map((item) => item.id)).toEqual([
      'now',
      'soon',
      'later',
      'done-new',
      'done-old',
    ]);
  });
});

describe('provisionalTotal', () => {
  it('previews the total as the API computes it, ignoring what is not a score', () => {
    expect(provisionalTotal(['8.255', '1', 'x', ''], 10)).toBe(9.26);
    expect(provisionalTotal([], 10)).toBe(0);
  });
});

describe('error counts', () => {
  it('accepts whole numbers from 0 to 1000, with Arabic-Indic digits', () => {
    expect(parseErrorCount('0')).toBe(0);
    expect(parseErrorCount(' ١٢ ')).toBe(12);
    expect(parseErrorCount('1000')).toBe(1000);
    for (const text of ['', '-1', '1.5', '1001', 'abc']) expect(parseErrorCount(text)).toBeNull();
  });
});
