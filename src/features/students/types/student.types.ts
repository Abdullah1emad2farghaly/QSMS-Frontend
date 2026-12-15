import type { ParentAddress } from '@/features/parents';

/**
 * Types mirroring the Swagger "Students" contracts (API 0.81.0), School
 * Manager view. Field names and nullability follow Swagger.
 */

/** ACTIVE, INACTIVE or ARCHIVED (final, read-only). */
export type StudentStatus = 'ACTIVE' | 'INACTIVE' | 'ARCHIVED';
export const STUDENT_STATUSES: readonly StudentStatus[] = ['ACTIVE', 'INACTIVE', 'ARCHIVED'];

/** `MALE` or `FEMALE`. */
export type StudentGender = 'MALE' | 'FEMALE';
export const STUDENT_GENDERS: readonly StudentGender[] = ['MALE', 'FEMALE'];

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
  /** Exactly 14 digits, unique across the whole system. Corrected only with a reason (0.81.0). */
  nationalId: string;
  /**
   * Required for every student registered since 0.80.0; null only for an
   * older student whose gender was never set (set it with a correction).
   */
  gender: StudentGender | null;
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
  previousGender: StudentGender | null;
  newGender: StudentGender | null;
  previousJoinDate: string | null;
  newJoinDate: string | null;
  /** 0.81.0: the National ID before a correction; null when it did not change. */
  previousNationalId: string | null;
  newNationalId: string | null;
}

/** `POST /students` body. */
export interface RegisterStudentRequest {
  schoolId: string;
  /**
   * EXACTLY four parts: the student's name, then the Parent's three-part name
   * (a compound name such as «عبد الله» is one part; the API counts them).
   */
  fullName: string;
  nationalId: string;
  gender: StudentGender;
  /** `YYYY-MM-DD`; null lets the API use today (Africa/Cairo). */
  joinDate: string | null;
  /** The Parent's phone, any accepted format: the API finds, links or creates the Parent by it. */
  parentPhone: string;
  /** The village / locality of a NEW Parent (ignored by the API for an existing one). */
  villageName?: string | null;
}

/**
 * `StudentRegistration` (answer of `POST /students`, 0.88.0): the Student,
 * and what happened to the Parent.
 */
export interface StudentRegistration extends Student {
  /** A NEW login account was created for the Parent (first password: the phone's last four digits, changed at the first sign-in). */
  parentAccountCreated: boolean;
  /** The Parent was linked to this school by this registration (a new Parent, or one of another school of the organization). */
  parentLinkedToSchool: boolean;
}

/** What a registration answered about the Parent, carried once to the student's page (navigation state). */
export type RegistrationOutcome = Pick<
  StudentRegistration,
  'parentAccountCreated' | 'parentLinkedToSchool'
>;

/**
 * `PATCH /students/{id}` body (ACTIVE or INACTIVE students only): at least one
 * of the name, the gender, the join date and the National ID. A National ID
 * correction needs a `reason`, kept in the history.
 */
export interface UpdateStudentRequest {
  fullName?: string;
  gender?: StudentGender;
  joinDate?: string;
  nationalId?: string;
  reason?: string;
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
  /**
   * `search` (0.86.0): every word must appear in the name (Arabic letter forms
   * treated as equal) (part of a word is enough); empty means no search. The total counts the matches.
   */
  search: string;
}

/** The API refuses a name longer than this (`INVALID_STUDENT_NAME`). */
export const MAX_STUDENT_NAME_LENGTH = 200;
/** Lifecycle reasons: at most this many characters (`INVALID_STUDENT_REASON`). */
export const MAX_STUDENT_REASON_LENGTH = 500;
