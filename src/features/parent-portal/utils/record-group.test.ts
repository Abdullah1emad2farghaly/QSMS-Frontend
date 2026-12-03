import { describe, expect, it } from 'vitest';

import type { StudentWithGroup } from '@/features/students';

import { recordGroup } from './record-group';

const child = { groupId: 'group-fajr', groupName: 'Al Fajr Circle' } as StudentWithGroup;

describe('recordGroup', () => {
  it('names the current group', () => {
    expect(recordGroup('group-fajr', child)).toEqual({ kind: 'current', name: 'Al Fajr Circle' });
  });

  it('calls any other group an earlier one', () => {
    expect(recordGroup('group-old', child)).toEqual({ kind: 'earlier' });
    expect(recordGroup('group-old', { ...child, groupId: null, groupName: null })).toEqual({
      kind: 'earlier',
    });
  });
});
