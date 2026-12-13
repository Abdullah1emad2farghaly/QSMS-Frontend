import { describe, expect, it } from 'vitest';

import type { ClassSession, ClassSessionStatus } from '@/features/groups';
import { HttpError } from '@/lib/axios';

import {
  actsForSession,
  canCancelSession,
  isCancelReasonError,
  isRecordUnavailable,
  sessionRoleOf,
  slotMinutes,
} from './session-rules';

function session(status: ClassSessionStatus, teacherId = 'teacher-1'): ClassSession {
  return {
    id: 'session-1',
    schoolId: 'school-1',
    groupId: 'group-1',
    teacherId,
    slotId: 'slot-1',
    occurrenceDate: '2026-12-02',
    scheduledStart: '2026-12-02T16:00:00.000Z',
    scheduledEnd: '2026-12-02T17:00:00.000Z',
    status,
    createdAt: '2026-12-02T15:45:00.000Z',
    startedAt: null,
    completedAt: null,
    cancelledAt: null,
    cancelledBy: null,
    cancelSource: null,
    cancelReason: null,
    slotRetireReason: null,
    substituteTeacherId: null,
  };
}

const httpError = (status: number, code: string) =>
  new HttpError({ message: code, kind: 'http', status, code });

describe('canCancelSession', () => {
  it.each([
    ['OPEN', true],
    ['IN_PROGRESS', true],
    ['SCHEDULED', false],
    ['COMPLETED', false],
    ['CANCELLED', false],
  ] as const)('a %s session of the caller: %s', (status, expected) => {
    expect(canCancelSession(session(status), 'teacher-1')).toBe(expected);
  });

  it('is never offered for another Teacher’s session, or before the profile is known', () => {
    expect(canCancelSession(session('OPEN', 'teacher-2'), 'teacher-1')).toBe(false);
    expect(canCancelSession(session('OPEN'), null)).toBe(false);
  });
});

describe('sessionRoleOf', () => {
  const covered = { teacherId: 'teacher-1', substituteTeacherId: 'teacher-2' };

  it.each([
    [
      'the group teacher, without a substitute',
      { teacherId: 'teacher-1', substituteTeacherId: null },
      'teacher-1',
      'teacher',
      true,
    ],
    ['the substitute', covered, 'teacher-2', 'substitute', true],
    ['the group teacher, while a substitute covers', covered, 'teacher-1', 'replaced', false],
    ['another teacher', covered, 'teacher-3', 'other', false],
    ['an unknown caller', covered, null, 'other', false],
  ] as const)('%s', (_case, value, teacherId, role, acts) => {
    expect(sessionRoleOf(value, teacherId)).toBe(role);
    expect(actsForSession(sessionRoleOf(value, teacherId))).toBe(acts);
  });
});

describe('error codes', () => {
  it('treats refusals and unknown records as unavailable, not other failures', () => {
    for (const code of [
      'ACCESS_DENIED',
      'VALIDATION_FAILED',
      'GROUP_NOT_FOUND',
      'STUDENT_NOT_FOUND',
      'CLASS_SESSION_NOT_FOUND',
    ]) {
      expect(isRecordUnavailable(httpError(403, code))).toBe(true);
    }
    expect(isRecordUnavailable(httpError(500, 'INTERNAL_ERROR'))).toBe(false);
    expect(isRecordUnavailable(new Error('offline'))).toBe(false);
  });

  it('puts the reason codes of the cancellation on the reason field', () => {
    expect(isCancelReasonError(httpError(400, 'CLASS_SESSION_CANCEL_REASON_REQUIRED'))).toBe(true);
    expect(isCancelReasonError(httpError(400, 'CLASS_SESSION_CANCEL_REASON_TOO_LONG'))).toBe(true);
    expect(isCancelReasonError(httpError(409, 'CLASS_SESSION_NOT_CANCELLABLE'))).toBe(false);
  });
});

describe('slotMinutes', () => {
  it('is the length of a slot in minutes', () => {
    expect(slotMinutes('18:00', '19:00')).toBe(60);
    expect(slotMinutes('16:15', '17:45')).toBe(90);
  });

  it('is 0 for malformed or reversed times', () => {
    expect(slotMinutes('6pm', '19:00')).toBe(0);
    expect(slotMinutes('19:00', '18:00')).toBe(0);
  });
});
