import type {
  ClassSession,
  Group,
  GroupHistoryEntry,
  GroupMember,
  ScheduleSlot,
} from '@/features/groups/types/group.types';

import { ok } from './fake-api';

/*
 * Groups of a school, their schedule and sessions, in the Swagger shapes
 * (School Manager view). The session acts in school-1.
 */

export function group(overrides: Partial<Group> = {}): Group {
  return {
    id: 'group-1',
    schoolId: 'school-1',
    organizationId: 'org-1',
    name: 'Al Fajr Circle',
    teacher: { id: 'teacher-1', name: 'Khaled Ahmed Hassan' },
    learningMode: 'GROUP',
    progression: 'FORWARD',
    startingSurah: 78,
    status: 'ACTIVE',
    studentsCount: 2,
    createdAt: '2026-09-10T08:00:00.000Z',
    updatedAt: '2026-09-10T08:00:00.000Z',
    sessionState: 'CLOSED',
    ...overrides,
  };
}

export function member(overrides: Partial<GroupMember> = {}): GroupMember {
  return {
    studentId: 'student-1',
    fullName: 'Omar Ahmed Mohamed',
    status: 'ACTIVE',
    assignedAt: '2026-09-12T08:00:00.000Z',
    ...overrides,
  };
}

export function slot(overrides: Partial<ScheduleSlot> = {}): ScheduleSlot {
  return {
    id: 'slot-1',
    groupId: 'group-1',
    dayOfWeek: 'MONDAY',
    startTime: '18:00',
    endTime: '19:00',
    status: 'ACTIVE',
    createdAt: '2026-09-10T08:00:00.000Z',
    createdBy: 'user-1',
    retiredAt: null,
    retiredBy: null,
    retireReason: null,
    replacedBySlotId: null,
    ...overrides,
  };
}

export function classSession(overrides: Partial<ClassSession> = {}): ClassSession {
  return {
    id: 'session-1',
    schoolId: 'school-1',
    groupId: 'group-1',
    teacherId: 'teacher-1',
    slotId: 'slot-1',
    occurrenceDate: '2026-11-30',
    // 18:00 in Cairo (UTC+2) on 30 November 2026.
    scheduledStart: '2026-11-30T16:00:00.000Z',
    scheduledEnd: '2026-11-30T17:00:00.000Z',
    status: 'COMPLETED',
    createdAt: '2026-11-30T15:45:00.000Z',
    startedAt: '2026-11-30T16:00:00.000Z',
    completedAt: '2026-11-30T17:00:00.000Z',
    cancelledAt: null,
    cancelledBy: null,
    cancelSource: null,
    cancelReason: null,
    slotRetireReason: null,
    substituteTeacherId: null,
    ...overrides,
  };
}

export function groupHistory(overrides: Partial<GroupHistoryEntry> = {}): GroupHistoryEntry {
  return {
    id: 'gh-1',
    groupId: 'group-1',
    action: 'CREATED',
    actorId: 'user-1',
    occurredAt: '2026-09-10T08:00:00.000Z',
    reason: null,
    previousName: null,
    newName: 'Al Fajr Circle',
    previousTeacherId: null,
    newTeacherId: null,
    previousLearningMode: null,
    newLearningMode: null,
    previousProgression: null,
    newProgression: null,
    previousStartingSurah: null,
    newStartingSurah: null,
    ...overrides,
  };
}

/** `GET /quran/surahs` (only the surahs the tests name). */
export const SURAHS = ok([
  { number: 1, nameAr: 'الفاتحة', ayahCount: 7, firstGlobalPosition: 1 },
  { number: 67, nameAr: 'الملك', ayahCount: 30, firstGlobalPosition: 5242 },
  { number: 78, nameAr: 'النبأ', ayahCount: 40, firstGlobalPosition: 5673 },
]);
