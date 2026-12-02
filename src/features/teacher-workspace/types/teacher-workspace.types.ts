/**
 * Types of the Teacher's endpoints (Swagger 0.77.2). Field names and
 * nullability follow Swagger. `Teacher` (`GET /teachers/me`), `ClassSession`
 * (`GET /sessions/…`), `GroupWithSessionState` (`GET /groups/mine`,
 * `GET /groups/{id}`), `GroupMember` (`GroupStudent`, `GET /groups/{id}/students`)
 * and `ScheduleSlot` (`GET /group-schedules/{id}/slots`) are the same schemas the
 * School Manager reads, so their types are reused from their features.
 */
import type { AttendanceStatus } from '@/features/academics';
import type { ClassSessionStatus, DayOfWeek, SessionSort } from '@/features/groups';
import type { Gps } from '@/features/public-creation';
import type { StudentStatus } from '@/features/students';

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

/**
 * `StudentTeacherView`: what `GET /students/{id}` answers a TEACHER (the
 * minimal view: no National ID, no Parent reference, no address, no group).
 */
export interface StudentTeacherView {
  id: string;
  schoolId: string;
  fullName: string;
  /** Business date (`YYYY-MM-DD`, Africa/Cairo). */
  joinDate: string;
  status: StudentStatus;
}

/** `GET /groups/{id}/students`: sort by `assignedAt` only. */
export type GroupStudentSort = 'assignedAt' | '-assignedAt';
export const GROUP_STUDENT_SORTS: readonly GroupStudentSort[] = ['assignedAt', '-assignedAt'];

export interface GroupStudentParams {
  page: number;
  pageSize: number;
  sort: GroupStudentSort;
}

/** `GET /sessions/groups/{id}`: sort by `scheduledStart`, optional `filter[status]`. */
export const GROUP_SESSION_SORTS: readonly SessionSort[] = ['-scheduledStart', 'scheduledStart'];

export interface GroupSessionParams {
  page: number;
  pageSize: number;
  sort: SessionSort;
  statuses: ClassSessionStatus[];
}

/** A moment read in the business zone (Africa/Cairo). */
export interface BusinessMoment {
  /** Calendar date `YYYY-MM-DD`. */
  date: string;
  dayOfWeek: DayOfWeek;
  /** Wall-clock `HH:MM`, 24-hour. */
  time: string;
}

/** One record of `POST /attendance/sessions/{id}/students`. `reason` only for a correction (1–500). */
export interface StudentAttendanceWrite {
  studentId: string;
  status: AttendanceStatus;
  reason?: string;
}

/** Body of `POST /attendance/sessions/{id}/students`: ONE GPS reading and 1–200 records, atomic. */
export interface RecordStudentsRequest {
  gps: Gps;
  records: StudentAttendanceWrite[];
}

/** Body of `POST /attendance/sessions/{id}/teacher/check-in`; `reason` only to correct an ABSENT record. */
export interface CheckInRequest {
  gps: Gps;
  reason?: string;
}

/** The API's limit of student records per request. */
export const MAX_ATTENDANCE_RECORDS = 200;
