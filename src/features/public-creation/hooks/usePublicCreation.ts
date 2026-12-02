import { useMutation } from '@tanstack/react-query';

import { publicCreationApi } from '../api/public-creation.api';
import type {
  RegisterOrganizationRequest,
  SubmitSchoolRequest,
} from '../types/public-creation.types';

export function useRegisterOrganization() {
  return useMutation({
    mutationFn: (body: RegisterOrganizationRequest) => publicCreationApi.registerOrganization(body),
  });
}

export function useSubmitSchool() {
  return useMutation({
    mutationFn: (body: SubmitSchoolRequest) => publicCreationApi.submitSchool(body),
  });
}
