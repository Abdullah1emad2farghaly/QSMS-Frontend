import type { AuthTokens } from '@/features/auth/types/auth.types';
import type { ScheduleSlot } from '@/features/groups/types/group.types';
import type { GroupParentView } from '@/features/parent-portal/types/parent-portal.types';
import type { Parent } from '@/features/parents/types/parent.types';
import type { StudentWithGroup } from '@/features/students/types/student.types';

import { tokens } from './auth-fixtures';
import { ok, type FakeResponse, type mockApi } from './fake-api';
import { ADDRESS, student, UNIT_7 } from './people-fixtures';

/*
 * The Parent's own endpoints (Swagger, Parents and Students tags):
 * `GET /parents/me` and `GET /students/mine`. The Parent acts in no entity.
 */

/** A login/refresh answer of a Parent (no entity: `entityKind` null). */
export function parentTokens(overrides: Partial<AuthTokens> = {}): AuthTokens {
  return tokens({
    roles: ['PARENT'],
    activeRole: 'PARENT',
    entityKind: null,
    activeEntity: null,
    availableEntities: [],
    schoolId: null,
    ...overrides,
  });
}

/** `Parent` (`GET /parents/me`). */
export function myParentProfile(overrides: Partial<Parent> = {}): Parent {
  return {
    id: 'parent-1',
    userId: '3f6b1d52-8a4e-4c1b-9d77-2b6f0c9a1e10',
    organizationId: 'org-1',
    name: 'Ahmed Mohamed Ali',
    phone: '+201001234567',
    address: ADDRESS,
    schoolIds: ['school-1'],
    createdAt: '2026-09-01T08:00:00.000Z',
    updatedAt: '2026-09-01T08:00:00.000Z',
    ...overrides,
  };
}

/** An ARCHIVED child, listed first by name, shown last. */
export const CHILD_ARCHIVED = student({
  id: 'student-3',
  fullName: 'Ali Ahmed Mohamed',
  status: 'ARCHIVED',
  joinDate: '2025-09-01',
});
/** An ACTIVE child in a group. */
export const CHILD_IN_GROUP = student({
  id: 'student-1',
  fullName: 'Omar Ahmed Mohamed',
  groupId: 'group-fajr',
  groupName: 'Al Fajr Circle',
});
/** An ACTIVE child in no group now. */
export const CHILD_NO_GROUP = student({
  id: 'student-2',
  fullName: 'Yusuf Ahmed Mohamed',
  joinDate: '2026-11-02',
});

/** A page of `GET /students/mine`, with `meta`. */
export function childrenPage(
  items: StudentWithGroup[],
  {
    page = 1,
    pageSize = 100,
    total = items.length,
  }: { page?: number; pageSize?: number; total?: number } = {},
): FakeResponse {
  return ok(items, { page, pageSize, total, totalPages: Math.max(1, Math.ceil(total / pageSize)) });
}

/** Answers of every request the Parent dashboard makes. */
export function parentDashboardApi(
  overrides: Parameters<typeof mockApi>[0] = {},
): Parameters<typeof mockApi>[0] {
  return {
    'GET /parents/me': ok(myParentProfile()),
    'GET /students/mine': childrenPage([CHILD_ARCHIVED, CHILD_IN_GROUP, CHILD_NO_GROUP]),
    'GET /administrative-units/unit-7': UNIT_7,
    ...overrides,
  };
}

/** `GroupParentView` (`GET /groups/{id}` for a Parent): the name and the Teacher's name only. */
export function groupParentView(overrides: Partial<GroupParentView> = {}): GroupParentView {
  return {
    id: 'group-fajr',
    schoolId: 'school-1',
    name: 'Al Fajr Circle',
    teacherName: 'Khaled Ahmed Hassan',
    ...overrides,
  };
}

/** `ScheduleSlot` of Al Fajr (`GET /group-schedules/{id}/slots`). */
export function fajrSlot(
  overrides: Partial<ScheduleSlot> & Pick<ScheduleSlot, 'id' | 'dayOfWeek'>,
): ScheduleSlot {
  return {
    groupId: 'group-fajr',
    startTime: '16:00',
    endTime: '17:00',
    status: 'ACTIVE',
    createdAt: '2026-09-01T08:00:00.000Z',
    createdBy: 'user-1',
    retiredAt: null,
    retiredBy: null,
    retireReason: null,
    replacedBySlotId: null,
    ...overrides,
  };
}

export const FAJR_SLOTS: ScheduleSlot[] = [
  fajrSlot({ id: 'slot-sat', dayOfWeek: 'SATURDAY' }),
  fajrSlot({ id: 'slot-wed', dayOfWeek: 'WEDNESDAY', startTime: '18:00', endTime: '19:00' }),
];

/** Answers of every request a child's page makes (plus the dashboard's, to open it from there). */
export function parentChildApi(
  overrides: Parameters<typeof mockApi>[0] = {},
): Parameters<typeof mockApi>[0] {
  return parentDashboardApi({
    'GET /students/student-1': ok(CHILD_IN_GROUP),
    'GET /students/student-2': ok(CHILD_NO_GROUP),
    'GET /groups/group-fajr': ok(groupParentView()),
    'GET /group-schedules/group-fajr/slots': ok(FAJR_SLOTS),
    ...overrides,
  });
}
