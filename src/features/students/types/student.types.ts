import type { ParentAddress } from '@/features/parents';

/**
 * Types mirroring the Swagger "Students" contracts (API 0.77.2), School
 * Manager view. Field names and nullability follow Swagger.
 */

/** ACTIVE, INACTIVE or ARCHIVED (final, read-only). */
export type StudentStatus = 'ACTIVE' | 'INACTIVE' | 'ARCHIVED';
export const STUDENT_STATUSES: readonly StudentStatus[] = ['ACTIVE', 'INACTIVE', 'ARCHIVED'];

/** `Student` (full view: School Manager). */
export interface Student {
  id: string;
  /** The Student's ONE school. Never changes in V1. */
  schoolId: string;
  organizationId: string;
  /** The Student's ONE Parent. Never changes in V1. */
  parentId: string;
  /** At least three parts; parts 2 and 3 are the Parent's first and second names. */
  fullName: string;
  /** Exactly 14 digits, unique across the whole system. Never changes in V1. */
  nationalId: string;
  /** Business date (`YYYY-MM-DD`, Africa/Cairo). */
  joinDate: string;
  status: StudentStatus;
  /** The Parent's current address (a Student has none of its own). */
  address: ParentAddress;
  createdAt: string;
  updatedAt: string;
}

/** The group a student is currently in (open assignment period), as the student reads return it. */
export interface StudentGroupRef {
  /** Null when the student is in no group. */
  groupId: string | null;
  /** The name of that group; null when in no group. */
  groupName: string | null;
}

/**
 * `StudentWithGroup`: a Student as `GET /students/schools/{schoolId}`,
 * `GET /students/{id}` and `GET /students/parents/{parentId}` return it. The
 * change operations return a plain `Student`.
 */
export interface StudentWithGroup extends Student, StudentGroupRef {}

export type StudentHistoryAction = 'REGISTERED' | 'DETAILS_UPDATED' | 'STATUS_CHANGED';

/** An entry of `GET /students/{id}/history` (oldest first, never changed). */
export interface StudentHistoryEntry {
  id: string;
  studentId: string;
  action: StudentHistoryAction;
  actorId: string;
  occurredAt: string;
  reason: string | null;
  previousStatus: StudentStatus | null;
  newStatus: StudentStatus | null;
  previousFullName: string | null;
  newFullName: string | null;
  previousJoinDate: string | null;
  newJoinDate: string | null;
}

/** `POST /students` body. */
export interface RegisterStudentRequest {
  schoolId: string;
  parentId: string;
  fullName: string;
  nationalId: string;
  /** `YYYY-MM-DD`; null lets the API use today (Africa/Cairo). */
  joinDate: string | null;
}

/** `PATCH /students/{id}` body: the name and/or the join date (ACTIVE or INACTIVE students only). */
export interface UpdateStudentRequest {
  fullName?: string;
  joinDate?: string;
}

/** Lifecycle operations: `POST /students/{id}/{deactivate|reactivate|archive}` with an optional reason. */
export type StudentTransition = 'deactivate' | 'reactivate' | 'archive';

/** Sorts of `GET /students/schools/{schoolId}`. */
export type StudentSort =
  | '-createdAt'
  | 'createdAt'
  | 'fullName'
  | '-fullName'
  | 'joinDate'
  | '-joinDate';
export const STUDENT_SORTS: readonly StudentSort[] = [
  '-createdAt',
  'createdAt',
  'fullName',
  '-fullName',
  'joinDate',
  '-joinDate',
];

export interface StudentListParams {
  page: number;
  pageSize: number;
  sort: StudentSort;
  /** `filter[status]`; empty means every status. */
  statuses: StudentStatus[];
}

/** The API refuses a name longer than this (`INVALID_STUDENT_NAME`). */
export const MAX_STUDENT_NAME_LENGTH = 200;
/** Lifecycle reasons: at most this many characters (`INVALID_STUDENT_REASON`). */
export const MAX_STUDENT_REASON_LENGTH = 500;
