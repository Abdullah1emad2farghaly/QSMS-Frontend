/**
 * Types mirroring the Swagger "Parents" contracts (API 0.81.0). Field names
 * and nullability follow Swagger.
 */

/** `ParentAddress`: follows the school the Parent was registered through; only the locality is typed. */
export interface ParentAddress {
  /** Unit of the registering school; null only for addresses stored before that rule. */
  administrativeUnitId: string | null;
  /** Free-text village / locality. */
  villageName: string | null;
  /** When this address became the current one. */
  since: string;
}

/** `Parent` */
export interface Parent {
  id: string;
  /** The login account. */
  userId: string;
  /** Organization of the school that registered the Parent. Never changes. */
  organizationId: string;
  /** The account's canonical three-part name. */
  name: string;
  /** Normalized phone number (E.164), the login identifier. */
  phone: string;
  address: ParentAddress;
  /** Schools the Parent is currently linked to (all in the same organization). */
  schoolIds: string[];
  createdAt: string;
  updatedAt: string;
}

/**
 * `PATCH /parents/{id}` with the name (exactly three parts) and/or the phone
 * of the Parent's login ACCOUNT (0.81.0). The locality is changed on its own.
 */
export interface UpdateParentAccountRequest {
  name?: string;
  phone?: string;
}

/** Answer of `POST /parents/{id}/reset-password`: the NEW temporary password, returned once. */
export interface ParentPasswordReset {
  parent: Parent;
  /** 8 digits; never stored in plain text and never readable again. */
  temporaryPassword: string;
  /** Always true: the Parent must change it at the next sign-in. */
  mustChangePassword: boolean;
}

/** `ParentWithChildrenCount`: an item of `GET /parents/schools/{schoolId}`. */
export interface ParentWithChildrenCount extends Parent {
  /** The Parent's students in THIS school, every status (other schools are not counted). */
  childrenCount: number;
}

/** `ParentSchoolLink` */
export interface ParentSchoolLink {
  id: string;
  parentId: string;
  schoolId: string;
  linkedAt: string;
  linkedBy: string;
  unlinkedAt: string | null;
  unlinkedBy: string | null;
  isActive: boolean;
}

/** Answer of `POST /parents`. */
export interface ParentRegistration {
  parent: Parent;
  link: ParentSchoolLink;
  /** True when a NEW login account was created; false when an existing account was reused. */
  accountCreated: boolean;
}

/** `POST /parents` body. */
export interface RegisterParentRequest {
  schoolId: string;
  /** Exactly three parts. */
  name: string;
  phone: string;
  villageName: string | null;
}

/** Sorts of `GET /parents/schools/{schoolId}` (the name lives on the account and cannot be sorted). */
export type ParentSort = '-createdAt' | 'createdAt';
export const PARENT_SORTS: readonly ParentSort[] = ['-createdAt', 'createdAt'];

export interface ParentListParams {
  page: number;
  pageSize: number;
  sort: ParentSort;
}

/** Student statuses, as `GET /students/parents/{parentId}` returns them. */
export type ChildStatus = 'ACTIVE' | 'INACTIVE' | 'ARCHIVED';

/** The fields of a Student this feature shows for a Parent's children (`GET /students/parents/{parentId}`). */
export interface ParentChild {
  id: string;
  /** The child's ONE school: only children of the active school are shown. */
  schoolId: string;
  parentId: string;
  fullName: string;
  joinDate: string;
  status: ChildStatus;
  /** The group the child is in now; null when in no group. */
  groupId: string | null;
  /** The name of that group; null when in no group. */
  groupName: string | null;
}
