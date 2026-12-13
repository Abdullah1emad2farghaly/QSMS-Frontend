import { describe, expect, it } from 'vitest';

import type { StudentWithGroup } from '@/features/students';

import { orderChildren } from './children';

const child = (id: string, status: StudentWithGroup['status']): StudentWithGroup => ({
  id,
  schoolId: 'school-1',
  organizationId: 'org-1',
  parentId: 'parent-1',
  fullName: id,
  nationalId: '29001010101010',
  gender: 'MALE',
  joinDate: '2026-09-15',
  status,
  address: { administrativeUnitId: null, villageName: null, since: '2026-09-01T08:00:00.000Z' },
  createdAt: '2026-09-15T08:00:00.000Z',
  updatedAt: '2026-09-15T08:00:00.000Z',
  groupId: null,
  groupName: null,
});

describe('orderChildren', () => {
  it('lists active children first, then inactive, then archived, keeping the API order within each', () => {
    const ordered = orderChildren([
      child('a-archived', 'ARCHIVED'),
      child('b-active', 'ACTIVE'),
      child('c-inactive', 'INACTIVE'),
      child('d-active', 'ACTIVE'),
    ]);
    expect(ordered.map((item) => item.id)).toEqual([
      'b-active',
      'd-active',
      'c-inactive',
      'a-archived',
    ]);
  });

  it('does not change the list it is given', () => {
    const input = [child('a', 'ARCHIVED'), child('b', 'ACTIVE')];
    orderChildren(input);
    expect(input.map((item) => item.id)).toEqual(['a', 'b']);
  });
});
