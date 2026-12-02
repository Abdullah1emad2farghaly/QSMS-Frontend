import { api } from '@/lib/api';

import type {
  OrganizationRegistration,
  RegisterOrganizationRequest,
  SchoolSubmission,
  SubmitSchoolRequest,
} from '../types/public-creation.types';

/**
 * Public creation endpoints. Authentication is optional: the HTTP client
 * attaches the access token when a session exists, which tells the backend
 * the applicant is the signed-in account.
 */
export const publicCreationApi = {
  registerOrganization: (body: RegisterOrganizationRequest) =>
    api.post<OrganizationRegistration>('/organizations', body),

  submitSchool: (body: SubmitSchoolRequest) =>
    api.post<SchoolSubmission>('/schools/submissions', body),
};
