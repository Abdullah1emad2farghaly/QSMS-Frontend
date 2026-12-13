import { describe, expect, it } from 'vitest';

import type { ClassSession, GroupWithSessionState } from '@/features/groups';

import type { BusinessMoment, OwnScheduleItem } from '../types/teacher-workspace.types';
import { buildToday, buildWeek, nextTeachingDay, slotsOfGroup, spotlightOf } from './teaching-day';

const NOW: BusinessMoment = { date: '2026-12-02', dayOfWeek: 'WEDNESDAY', time: '17:20' };

function slot(overrides: Partial<OwnScheduleItem> & Pick<OwnScheduleItem, 'id'>): OwnScheduleItem {
  return {
    groupId: 'group-1',
    groupName: 'Al Fajr Circle',
    schoolId: 'school-1',
    dayOfWeek: 'WEDNESDAY',
    startTime: '18:00',
    endTime: '19:00',
    ...overrides,
  };
}

function session(
  overrides: Partial<ClassSession> & Pick<ClassSession, 'id' | 'slotId'>,
): ClassSession {
  return {
    schoolId: 'school-1',
    groupId: 'group-1',
    teacherId: 'teacher-1',
    occurrenceDate: '2026-12-02',
    // 16:00–17:00 UTC is 18:00–19:00 in Cairo.
    scheduledStart: '2026-12-02T16:00:00.000Z',
    scheduledEnd: '2026-12-02T17:00:00.000Z',
    status: 'OPEN',
    createdAt: '2026-12-02T15:45:00.000Z',
    startedAt: null,
    completedAt: null,
    cancelledAt: null,
    cancelledBy: null,
    cancelSource: null,
    cancelReason: null,
    slotRetireReason: null,
    substituteTeacherId: null,
    ...overrides,
  };
}

describe('buildToday', () => {
  it('lists the sessions of today and the slots of today that have no session yet, in time order', () => {
    const schedule = [
      slot({
        id: 'slot-evening',
        groupId: 'group-2',
        groupName: 'Al Noor Circle',
        startTime: '20:00',
        endTime: '21:00',
      }),
      slot({
        id: 'slot-afternoon',
        startTime: '15:00',
        endTime: '16:00',
        groupName: 'Morning Stars',
      }),
      slot({ id: 'slot-now' }),
      // Another weekday: not today.
      slot({ id: 'slot-monday', dayOfWeek: 'MONDAY' }),
    ];
    const sessions = [
      session({
        id: 'session-afternoon',
        slotId: 'slot-afternoon',
        status: 'COMPLETED',
        scheduledStart: '2026-12-02T13:00:00.000Z',
        scheduledEnd: '2026-12-02T14:00:00.000Z',
      }),
      session({ id: 'session-now', slotId: 'slot-now', status: 'OPEN' }),
    ];

    const entries = buildToday(NOW, schedule, sessions);

    expect(
      entries.map((entry) => [entry.key, entry.startTime, entry.endTime, entry.phase]),
    ).toEqual([
      ['session-afternoon', '15:00', '16:00', 'completed'],
      ['session-now', '18:00', '19:00', 'live'],
      ['slot-evening', '20:00', '21:00', 'later'],
    ]);
    expect(entries.map((entry) => entry.groupName)).toEqual([
      'Morning Stars',
      'Al Fajr Circle',
      'Al Noor Circle',
    ]);
  });

  it('says a reached slot has no session listed instead of guessing what happened', () => {
    const entries = buildToday(
      NOW,
      [slot({ id: 'slot-1', startTime: '16:00', endTime: '17:00' })],
      [],
    );
    expect(entries).toHaveLength(1);
    expect(entries[0]).toMatchObject({ phase: 'noSession', session: null });
  });

  it('keeps a session whose slot was retired, named from the groups list, or neutrally when unknown', () => {
    const groups = [{ id: 'group-3', name: 'Evening Circle' } as GroupWithSessionState];
    const entries = buildToday(
      NOW,
      [],
      [
        session({ id: 'cancelled', slotId: 'gone', groupId: 'group-3', status: 'CANCELLED' }),
        session({
          id: 'orphan',
          slotId: 'gone-too',
          groupId: 'group-9',
          status: 'COMPLETED',
          scheduledStart: '2026-12-02T17:00:00.000Z',
          scheduledEnd: '2026-12-02T18:00:00.000Z',
        }),
      ],
      groups,
    );

    expect(entries.map((entry) => [entry.key, entry.groupName, entry.phase])).toEqual([
      ['cancelled', 'Evening Circle', 'cancelled'],
      ['orphan', null, 'completed'],
    ]);
  });
});

describe('spotlightOf', () => {
  it('puts the live session first, otherwise the next one, otherwise nothing', () => {
    const later = buildToday(NOW, [slot({ id: 'a', startTime: '20:00', endTime: '21:00' })], []);
    expect(spotlightOf(later)?.key).toBe('a');

    const live = buildToday(
      NOW,
      [slot({ id: 'a', startTime: '20:00', endTime: '21:00' }), slot({ id: 'b' })],
      [session({ id: 'live', slotId: 'b', status: 'IN_PROGRESS' })],
    );
    expect(spotlightOf(live)?.key).toBe('live');

    const done = buildToday(
      NOW,
      [slot({ id: 'b' })],
      [session({ id: 'over', slotId: 'b', status: 'COMPLETED' })],
    );
    expect(spotlightOf(done)).toBeNull();
  });
});

describe('buildWeek and nextTeachingDay', () => {
  const schedule = [
    slot({ id: 'mon-late', dayOfWeek: 'MONDAY', startTime: '19:00' }),
    slot({ id: 'mon-early', dayOfWeek: 'MONDAY', startTime: '08:00' }),
    slot({ id: 'sat', dayOfWeek: 'SATURDAY' }),
  ];

  it('lists every day Saturday first, each with its slots by start time', () => {
    const week = buildWeek(schedule);
    expect(week.map((day) => day.day)).toEqual([
      'SATURDAY',
      'SUNDAY',
      'MONDAY',
      'TUESDAY',
      'WEDNESDAY',
      'THURSDAY',
      'FRIDAY',
    ]);
    expect(week[2]?.slots.map((item) => item.id)).toEqual(['mon-early', 'mon-late']);
    expect(week[1]?.slots).toEqual([]);
  });

  it('finds the next weekday with a slot, wrapping around the week', () => {
    expect(nextTeachingDay('WEDNESDAY', schedule)).toBe('SATURDAY');
    expect(nextTeachingDay('SATURDAY', schedule)).toBe('MONDAY');
    // Only today has slots: the same weekday next week.
    expect(nextTeachingDay('SATURDAY', [slot({ id: 'sat', dayOfWeek: 'SATURDAY' })])).toBe(
      'SATURDAY',
    );
    expect(nextTeachingDay('SATURDAY', [])).toBeNull();
  });

  it('orders the slots of one group by weekday, then time', () => {
    const mixed = [
      slot({ id: 'mon', dayOfWeek: 'MONDAY' }),
      slot({ id: 'sat', dayOfWeek: 'SATURDAY' }),
      slot({ id: 'other', groupId: 'group-2', dayOfWeek: 'SUNDAY' }),
    ];
    expect(slotsOfGroup('group-1', mixed).map((item) => item.id)).toEqual(['sat', 'mon']);
  });
});
