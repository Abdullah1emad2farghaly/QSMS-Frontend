import { describe, expect, it } from 'vitest';

import type { AuditDetail } from '../types/activity.types';
import { auditChanges, sameValue } from './audit-changes';

const detail = (field: string, value: unknown, displayValue = String(value)): AuditDetail => ({
  field,
  label: field.toUpperCase(),
  value,
  displayValue: value === null ? null : displayValue,
});

describe('auditChanges', () => {
  it('says when nothing was recorded', () => {
    expect(auditChanges({ beforeDetails: null, afterDetails: null })).toEqual({
      kind: 'none',
      rows: [],
    });
    expect(auditChanges({ beforeDetails: [], afterDetails: [] }).kind).toBe('none');
  });

  it('lists only the new state of a creation, with nothing to compare', () => {
    const changes = auditChanges({
      beforeDetails: null,
      afterDetails: [detail('fullName', 'Omar'), detail('status', 'ACTIVE', 'Active')],
    });
    expect(changes.kind).toBe('after');
    expect(changes.rows.map((row) => [row.label, row.after?.displayValue, row.changed])).toEqual([
      ['FULLNAME', 'Omar', false],
      ['STATUS', 'Active', false],
    ]);
  });

  it('lists only the previous state when that is all the event carried', () => {
    const changes = auditChanges({
      beforeDetails: [detail('status', 'ACTIVE')],
      afterDetails: null,
    });
    expect(changes.kind).toBe('before');
    expect(changes.rows[0]?.before?.value).toBe('ACTIVE');
    expect(changes.rows[0]?.after).toBeNull();
  });

  it('pairs both states field by field and marks what changed', () => {
    const changes = auditChanges({
      beforeDetails: [detail('status', 'PENDING'), detail('reason', null), detail('note', 'old')],
      afterDetails: [detail('status', 'APPROVED'), detail('reason', null), detail('by', 'u-1')],
    });
    if (changes.kind !== 'both') throw new Error('expected both');
    expect(changes.rows.map((row) => [row.field, row.changed])).toEqual([
      ['status', true],
      ['reason', false],
      // Only in the new state, then only in the previous one: both count as changes.
      ['by', true],
      ['note', true],
    ]);
    expect(changes.changedCount).toBe(3);
    expect(changes.rows[3]?.after).toBeNull();
  });

  it('compares recorded lists and objects by value, not by reference', () => {
    const changes = auditChanges({
      beforeDetails: [detail('days', ['SAT', 'MON']), detail('gps', { lat: 30, lng: 31 })],
      afterDetails: [detail('days', ['SAT', 'MON']), detail('gps', { lng: 31, lat: 30 })],
    });
    expect(changes.kind === 'both' && changes.changedCount).toBe(0);
  });
});

describe('sameValue', () => {
  it.each([
    [1, 1, true],
    ['a', 'a', true],
    [null, null, true],
    [null, 0, false],
    [[1, 2], [2, 1], false],
    [{ a: 1 }, { a: 1, b: 2 }, false],
    [{ a: [1, { b: 2 }] }, { a: [1, { b: 2 }] }, true],
    [[], {}, false],
  ])('%j and %j: %s', (a, b, expected) => {
    expect(sameValue(a, b)).toBe(expected);
  });
});
