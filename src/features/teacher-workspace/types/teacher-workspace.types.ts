/**
 * Types of the Teacher's own endpoints (Swagger 0.77.2). Field names and
 * nullability follow Swagger. `Teacher` (`GET /teachers/me`), `ClassSession`
 * (`GET /sessions/mine`) and `GroupWithSessionState` (`GET /groups/mine`) are
 * the same schemas the School Manager reads, so their types are reused.
 */
import type { DayOfWeek } from '@/features/groups';

/** `OwnScheduleItem`: one ACTIVE weekly slot of an ACTIVE group the caller teaches. */
export interface OwnScheduleItem {
  /** The slot id. */
  id: string;
  groupId: string;
  groupName: string;
  schoolId: string;
  dayOfWeek: DayOfWeek;
  /** Local wall-clock `HH:MM` (the school's time, no zone). */
  startTime: string;
  endTime: string;
}

/** A moment read in the business zone (Africa/Cairo). */
export interface BusinessMoment {
  /** Calendar date `YYYY-MM-DD`. */
  date: string;
  dayOfWeek: DayOfWeek;
  /** Wall-clock `HH:MM`, 24-hour. */
  time: string;
}
