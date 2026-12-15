/**
 * Types mirroring the Swagger "Teachers" contracts (API 0.81.0). Field names
 * and nullability follow Swagger.
 */

/** `Teacher` */
export interface Teacher {
  id: string;
  /** The login account. */
  userId: string;
  /** Organization of the school that registered the Teacher. Never changes. */
  organizationId: string;
  /** The account's canonical three-part name. */
  name: string;
  /** Normalized phone number (E.164), the login identifier. */
  phone: string;
  /** Schools the Teacher is currently linked to (all in the same organization). */
  schoolIds: string[];
  createdAt: string;
  updatedAt: string;
}

/** An item of `GET /teachers/schools/{schoolId}`. */
export interface SchoolTeacher extends Teacher {
  /** ACTIVE groups this Teacher teaches in THIS school; 0 when none. */
  groupsCount: number;
}

/** `TeacherSchoolLink` */
export interface TeacherSchoolLink {
  id: string;
  teacherId: string;
  schoolId: string;
  linkedAt: string;
  linkedBy: string;
  unlinkedAt: string | null;
  unlinkedBy: string | null;
  isActive: boolean;
}

/** Answer of `POST /teachers`. */
export interface TeacherRegistration {
  teacher: Teacher;
  link: TeacherSchoolLink;
  /** True when a NEW login account was created; false when an existing account was reused. */
  accountCreated: boolean;
}

/** `POST /teachers` body. */
export interface RegisterTeacherRequest {
  schoolId: string;
  /** Exactly three parts. */
  name: string;
  phone: string;
}

/**
 * `PATCH /teachers/{id}`: the name (exactly three parts) and/or the phone of
 * the Teacher's login ACCOUNT. At least one; a new phone becomes the sign-in
 * number and ends every session of the account.
 */
export interface UpdateTeacherRequest {
  name?: string;
  phone?: string;
}

/** Answer of `POST /teachers/{id}/reset-password`: the NEW temporary password, returned once. */
export interface TeacherPasswordReset {
  teacher: Teacher;
  /** 8 digits; never stored in plain text and never readable again. */
  temporaryPassword: string;
  /** Always true: the Teacher must change it at the next sign-in. */
  mustChangePassword: boolean;
}

/** Sorts of `GET /teachers/schools/{schoolId}` (the name lives on the account and cannot be sorted). */
export type TeacherSort = '-createdAt' | 'createdAt';
export const TEACHER_SORTS: readonly TeacherSort[] = ['-createdAt', 'createdAt'];

export interface TeacherListParams {
  page: number;
  pageSize: number;
  sort: TeacherSort;
  /**
   * `search` (0.86.0): every word must appear in the name (Arabic letter forms
   * treated as equal), or 3+ digits of the phone; empty means no search. The total counts the matches.
   */
  search: string;
}

/** Group statuses, as `GET /groups/teacher/{id}` returns them. */
export type TeacherGroupStatus = 'ACTIVE' | 'ARCHIVED';

/**
 * The fields of a group this feature shows for a Teacher
 * (`GET /groups/teacher/{id}`, `GroupWithSessionState`). The groups feature
 * owns the full contract; this feature only lists them.
 */
export interface TeacherGroup {
  id: string;
  /** The group's ONE school: only groups of the active school are shown. */
  schoolId: string;
  name: string;
  learningMode: 'GROUP' | 'INDIVIDUAL';
  /** The surah NUMBER (1–114) the group starts from. */
  startingSurah: number;
  status: TeacherGroupStatus;
  /** Students CURRENTLY in the group. */
  studentsCount: number;
  /** OPEN while a class session of the group is open or in progress (read at request time). */
  sessionState: 'OPEN' | 'CLOSED';
}
