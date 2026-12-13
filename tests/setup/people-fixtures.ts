import type { AuthTokens } from '@/features/auth/types/auth.types';
import type { ParentWithChildrenCount } from '@/features/parents/types/parent.types';
import type {
  StudentHistoryEntry,
  StudentWithGroup,
} from '@/features/students/types/student.types';
import type { SchoolTeacher } from '@/features/teachers/types/teacher.types';

import { entity, tokens } from './auth-fixtures';
import { ok, type FakeResponse } from './fake-api';

/*
 * People of a school (Parents, Teachers, Students) in the Swagger shapes, for
 * the School Manager area. The session acts in SCHOOL_1; SCHOOL_2 is another
 * school the same manager may hold, used to prove isolation.
 */

export const SCHOOL_1 = entity('SCHOOL', 'school-1', 'org-1', 'Al Noor School');
export const SCHOOL_2 = entity('SCHOOL', 'school-2', 'org-1', 'Al Huda School');

export function schoolManagerTokens(
  entities = [SCHOOL_1],
  overrides: Partial<AuthTokens> = {},
): AuthTokens {
  return tokens({
    roles: ['SCHOOL_MANAGER'],
    activeRole: 'SCHOOL_MANAGER',
    entityKind: 'SCHOOL',
    availableEntities: entities,
    activeEntity: SCHOOL_1,
    schoolId: SCHOOL_1.id,
    autoSelected: entities.length === 1,
    ...overrides,
  });
}

const PAGE = (total: number, page = 1, pageSize = 20) => ({
  page,
  pageSize,
  total,
  totalPages: Math.max(1, Math.ceil(total / pageSize)),
});

/** A page of items with `meta`, as every paginated endpoint answers. */
export const page = <T>(
  items: T[],
  total = items.length,
  pageNumber = 1,
  pageSize = 20,
): FakeResponse => ok(items, PAGE(total, pageNumber, pageSize));

export const ADDRESS = {
  administrativeUnitId: 'unit-7',
  villageName: 'Barmasha',
  since: '2026-09-01T08:00:00.000Z',
};

/** A Parent as the school list returns it (`childrenCount`); the other reads ignore the count. */
export function parent(overrides: Partial<ParentWithChildrenCount> = {}): ParentWithChildrenCount {
  return {
    id: 'parent-1',
    userId: 'user-11',
    organizationId: 'org-1',
    name: 'Ahmed Mohamed Ali',
    phone: '+201001234567',
    address: ADDRESS,
    schoolIds: ['school-1'],
    createdAt: '2026-09-01T08:00:00.000Z',
    updatedAt: '2026-09-01T08:00:00.000Z',
    childrenCount: 0,
    ...overrides,
  };
}

export function teacher(overrides: Partial<SchoolTeacher> = {}): SchoolTeacher {
  return {
    id: 'teacher-1',
    userId: 'user-21',
    organizationId: 'org-1',
    name: 'Khaled Ahmed Hassan',
    phone: '+201001234568',
    schoolIds: ['school-1'],
    createdAt: '2026-09-02T08:00:00.000Z',
    updatedAt: '2026-09-02T08:00:00.000Z',
    groupsCount: 0,
    ...overrides,
  };
}

/** A Student as the reads return it (`groupId` / `groupName`); the change operations ignore them. */
export function student(overrides: Partial<StudentWithGroup> = {}): StudentWithGroup {
  return {
    id: 'student-1',
    schoolId: 'school-1',
    organizationId: 'org-1',
    parentId: 'parent-1',
    fullName: 'Omar Ahmed Mohamed',
    nationalId: '30001010123456',
    gender: 'MALE',
    joinDate: '2026-10-18',
    status: 'ACTIVE',
    address: ADDRESS,
    createdAt: '2026-10-18T08:00:00.000Z',
    updatedAt: '2026-10-18T08:00:00.000Z',
    groupId: null,
    groupName: null,
    ...overrides,
  };
}

export function historyEntry(overrides: Partial<StudentHistoryEntry> = {}): StudentHistoryEntry {
  return {
    id: 'history-1',
    studentId: 'student-1',
    action: 'REGISTERED',
    actorId: 'user-1',
    occurredAt: '2026-10-18T08:00:00.000Z',
    reason: null,
    previousStatus: null,
    newStatus: 'ACTIVE',
    previousFullName: null,
    newFullName: 'Omar Ahmed Mohamed',
    previousGender: null,
    newGender: 'MALE',
    previousJoinDate: null,
    newJoinDate: '2026-10-18',
    previousNationalId: null,
    newNationalId: null,
    ...overrides,
  };
}

/** `GET /administrative-units/{id}`: the area every Parent of the school takes. */
export const UNIT_7 = ok({
  id: 'unit-7',
  code: null,
  name: 'Qalyub',
  divisionType: { id: 'dt-2', code: 'MARKAZ', name: 'Markaz', pluralName: 'Marakiz' },
  hasChildren: false,
  nextStep: 'ENTER_LOCALITY',
  isTerminal: true,
  latitude: null,
  longitude: null,
  country: { id: 'eg', iso2: 'EG', name: 'Egypt' },
  path: [
    {
      id: 'unit-1',
      name: 'Qalyubia',
      divisionType: { id: 'dt-1', code: 'GOV', name: 'Governorate', pluralName: null },
    },
  ],
  status: 'ACTIVE',
});

/** Answers every School Manager page needs (entity labels and the parents' area). */
export const PEOPLE_BASE: Record<string, FakeResponse> = {
  'GET /organizations/lookup': page([{ id: 'org-1', name: 'Al Furqan Foundation' }], 1, 1, 100),
  'GET /administrative-units/unit-7': UNIT_7,
  // The Teacher page lists the Teacher's groups.
  'GET /groups/teacher/teacher-1': page([]),
};
