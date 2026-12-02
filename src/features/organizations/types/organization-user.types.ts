/** How a user is linked to the organization (`OrganizationUser.linkedAs`). */
export type OrganizationLink =
  'ORGANIZATION_MANAGER' | 'SCHOOL_MANAGER' | 'REGION_MANAGER' | 'TEACHER' | 'PARENT';

/**
 * `OrganizationUser`, from `GET /organizations/{id}/users`: an ACTIVE account
 * linked to the organization, offered as a candidate when appointing a School
 * Manager or a Region Manager. Eligibility itself is checked by the operation.
 */
export interface OrganizationUser {
  /** The account id: sent as `userId` when appointing a manager. */
  id: string;
  /** The canonical three-part name, or null for an account that has none. */
  fullName: string | null;
  /** E.164. */
  phone: string;
  linkedAs: OrganizationLink[];
}
