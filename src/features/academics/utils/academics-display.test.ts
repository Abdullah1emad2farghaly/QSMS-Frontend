import { describe, expect, it } from 'vitest';

import { substituteWindow } from './academics-display';

describe('substituteWindow', () => {
  // 18:00–19:00 in Cairo (UTC+2) on 30 November 2026.
  const session = {
    status: 'IN_PROGRESS',
    scheduledStart: '2026-11-30T16:00:00.000Z',
    scheduledEnd: '2026-11-30T17:00:00.000Z',
  };
  const at = (iso: string) => Date.parse(iso);

  it('opens 15 minutes before the start and closes 30 minutes after the scheduled end', () => {
    expect(substituteWindow(session, at('2026-11-30T15:44:59.000Z')).state).toBe('notYet');
    expect(substituteWindow(session, at('2026-11-30T15:45:00.000Z')).state).toBe('open');
    expect(substituteWindow(session, at('2026-11-30T17:30:00.000Z')).state).toBe('open');
    expect(substituteWindow(session, at('2026-11-30T17:30:01.000Z')).state).toBe('closed');
  });

  it('gives the bounds it used', () => {
    const { from, until } = substituteWindow(session, at('2026-11-30T16:10:00.000Z'));
    expect(from.toISOString()).toBe('2026-11-30T15:45:00.000Z');
    expect(until.toISOString()).toBe('2026-11-30T17:30:00.000Z');
  });

  it('is never open for a cancelled session', () => {
    expect(
      substituteWindow({ ...session, status: 'CANCELLED' }, at('2026-11-30T16:10:00.000Z')).state,
    ).toBe('cancelled');
  });
});
