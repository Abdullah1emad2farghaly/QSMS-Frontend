import {
  DAYS_OF_WEEK,
  type ClassSession,
  type DayOfWeek,
  type GroupWithSessionState,
} from '@/features/groups';

import type { BusinessMoment, OwnScheduleItem } from '../types/teacher-workspace.types';
import { businessTimeOf } from './business-clock';

/**
 * Where an entry of today stands. With a session, its API status says it all;
 * without one, the slot is compared with the business-zone clock only to say
 * whether it is still ahead ("later") or already reached with no session
 * listed ("noSession"). Nothing is inferred about attendance or completion.
 */
export type TodayEntryPhase =
  | 'live'
  | 'scheduled'
  | 'completed'
  | 'cancelled'
  | 'later'
  | 'noSession';

export interface TodayEntry {
  /** Stable React key: the session id, or the slot id when no session exists yet. */
  key: string;
  groupId: string;
  /** From the schedule or the groups list; `null` when neither names the group (e.g. archived since). */
  groupName: string | null;
  /** Business-zone wall clock `HH:MM`. */
  startTime: string;
  endTime: string;
  session: ClassSession | null;
  phase: TodayEntryPhase;
}

function phaseOfSession(session: ClassSession): TodayEntryPhase {
  switch (session.status) {
    case 'OPEN':
    case 'IN_PROGRESS':
      return 'live';
    case 'SCHEDULED':
      return 'scheduled';
    case 'COMPLETED':
      return 'completed';
    case 'CANCELLED':
      return 'cancelled';
  }
}

/**
 * Today's teaching, in time order: every session the API lists for today,
 * plus every slot of today's weekday that has no session yet (the system only
 * creates a session 15 minutes before its start). Inputs are already kept to
 * the active school.
 */
export function buildToday(
  now: BusinessMoment,
  schedule: readonly OwnScheduleItem[],
  sessions: readonly ClassSession[],
  groups: readonly GroupWithSessionState[] = [],
): TodayEntry[] {
  const slots = schedule.filter((slot) => slot.dayOfWeek === now.dayOfWeek);
  const slotById = new Map(slots.map((slot) => [slot.id, slot]));
  const groupNames = new Map<string, string>([
    ...groups.map((group) => [group.id, group.name] as const),
    ...schedule.map((slot) => [slot.groupId, slot.groupName] as const),
  ]);

  const entries: TodayEntry[] = sessions.map((session) => {
    const slot = slotById.get(session.slotId);
    return {
      key: session.id,
      groupId: session.groupId,
      groupName: slot?.groupName ?? groupNames.get(session.groupId) ?? null,
      startTime: businessTimeOf(session.scheduledStart),
      endTime: businessTimeOf(session.scheduledEnd),
      session,
      phase: phaseOfSession(session),
    };
  });

  const slotsWithSession = new Set(sessions.map((session) => session.slotId));
  for (const slot of slots) {
    if (slotsWithSession.has(slot.id)) continue;
    entries.push({
      key: slot.id,
      groupId: slot.groupId,
      groupName: slot.groupName,
      startTime: slot.startTime,
      endTime: slot.endTime,
      session: null,
      phase: slot.startTime > now.time ? 'later' : 'noSession',
    });
  }

  return entries.sort(
    (a, b) =>
      a.startTime.localeCompare(b.startTime) ||
      (a.groupName ?? '').localeCompare(b.groupName ?? ''),
  );
}

/**
 * What to put first: a session in progress (or open) now, otherwise the next
 * one still ahead today, otherwise nothing.
 */
export function spotlightOf(entries: readonly TodayEntry[]): TodayEntry | null {
  return (
    entries.find((entry) => entry.phase === 'live') ??
    entries.find((entry) => entry.phase === 'scheduled' || entry.phase === 'later') ??
    null
  );
}

export interface WeekDay {
  day: DayOfWeek;
  slots: OwnScheduleItem[];
}

/** The week in the API's order (Saturday first), each day with its slots by start time. */
export function buildWeek(schedule: readonly OwnScheduleItem[]): WeekDay[] {
  return DAYS_OF_WEEK.map((day) => ({
    day,
    slots: schedule
      .filter((slot) => slot.dayOfWeek === day)
      .sort((a, b) => a.startTime.localeCompare(b.startTime)),
  }));
}

/** The next weekday after `today` (wrapping around the week) that has at least one slot. */
export function nextTeachingDay(
  today: DayOfWeek,
  schedule: readonly OwnScheduleItem[],
): DayOfWeek | null {
  const start = DAYS_OF_WEEK.indexOf(today);
  for (let offset = 1; offset <= DAYS_OF_WEEK.length; offset += 1) {
    const day = DAYS_OF_WEEK[(start + offset) % DAYS_OF_WEEK.length];
    if (day && schedule.some((slot) => slot.dayOfWeek === day)) return day;
  }
  return null;
}

/** A group's weekly slots, by weekday order then start time. */
export function slotsOfGroup(
  groupId: string,
  schedule: readonly OwnScheduleItem[],
): OwnScheduleItem[] {
  return schedule
    .filter((slot) => slot.groupId === groupId)
    .sort(
      (a, b) =>
        DAYS_OF_WEEK.indexOf(a.dayOfWeek) - DAYS_OF_WEEK.indexOf(b.dayOfWeek) ||
        a.startTime.localeCompare(b.startTime),
    );
}
