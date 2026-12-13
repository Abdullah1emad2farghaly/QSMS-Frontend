import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useActiveSchoolId } from '@/features/schools';
import { STALE_TIME } from '@/lib/query';

import { parentsApi } from '../api/parents.api';
import { parentKeys } from '../constants/query-keys';
import type {
  Parent,
  ParentListParams,
  RegisterParentRequest,
  UpdateParentAccountRequest,
} from '../types/parent.types';

/** The active school id, or a placeholder that keeps queries disabled. */
function useScope() {
  const schoolId = useActiveSchoolId();
  return { schoolId: schoolId ?? 'none', enabled: schoolId !== null };
}

/** One page of the school's Parents; the previous page stays only within the same school. */
export function useParentList(params: ParentListParams) {
  const { schoolId, enabled } = useScope();
  return useQuery({
    queryKey: parentKeys.list(schoolId, params),
    queryFn: () => parentsApi.list(schoolId, params),
    enabled,
    staleTime: STALE_TIME.short,
    placeholderData: (previous, previousQuery) =>
      previousQuery?.queryKey[1] === schoolId ? previous : undefined,
  });
}

/** Every Parent of the active school (to choose one). */
export function useSchoolParents() {
  const { schoolId, enabled } = useScope();
  return useQuery({
    queryKey: parentKeys.everyone(schoolId),
    queryFn: () => parentsApi.all(schoolId),
    enabled,
    staleTime: STALE_TIME.short,
  });
}

export function useParent(parentId: string, options: { enabled?: boolean } = {}) {
  const { schoolId, enabled } = useScope();
  return useQuery({
    queryKey: parentKeys.detail(schoolId, parentId),
    queryFn: () => parentsApi.get(parentId),
    enabled: enabled && parentId !== '' && (options.enabled ?? true),
    staleTime: STALE_TIME.short,
  });
}

/** The Parent's children IN THE ACTIVE SCHOOL only (the API also returns other schools the caller manages). */
export function useParentChildren(parentId: string) {
  const { schoolId, enabled } = useScope();
  return useQuery({
    queryKey: parentKeys.children(schoolId, parentId),
    queryFn: async () =>
      (await parentsApi.children(parentId)).filter((child) => child.schoolId === schoolId),
    enabled: enabled && parentId !== '',
    staleTime: STALE_TIME.short,
  });
}

/** After a Parent changes: keep the API's answer and refetch the school's Parent lists. */
function useParentChanged() {
  const queryClient = useQueryClient();
  const { schoolId } = useScope();
  return (parent: Parent) => {
    queryClient.setQueryData(parentKeys.detail(schoolId, parent.id), parent);
    void queryClient.invalidateQueries({ queryKey: parentKeys.lists(schoolId) });
    void queryClient.invalidateQueries({ queryKey: parentKeys.everyone(schoolId) });
  };
}

/** `POST /parents` for the active school. */
export function useRegisterParent() {
  const onChanged = useParentChanged();
  return useMutation({
    mutationFn: (body: RegisterParentRequest) => parentsApi.register(body),
    onSuccess: ({ parent }) => onChanged(parent),
  });
}

/** `PATCH /parents/{id}`: the locality. Students read their address from the Parent, so they are refetched too. */
export function useUpdateParentLocality(parentId: string) {
  const queryClient = useQueryClient();
  const { schoolId } = useScope();
  const onChanged = useParentChanged();
  return useMutation({
    mutationFn: (villageName: string | null) => parentsApi.updateLocality(parentId, villageName),
    onSuccess: (parent) => {
      onChanged(parent);
      // The students feature keys its data under ['students', schoolId] (its address is the Parent's).
      void queryClient.invalidateQueries({ queryKey: ['students', schoolId] });
    },
  });
}

/**
 * `PATCH /parents/{id}` with the account's name and/or phone. Students show
 * their Parent's name and phone, so they are refetched too.
 */
export function useUpdateParentAccount(parentId: string) {
  const queryClient = useQueryClient();
  const { schoolId } = useScope();
  const onChanged = useParentChanged();
  return useMutation({
    mutationFn: (body: UpdateParentAccountRequest) => parentsApi.updateAccount(parentId, body),
    onSuccess: (parent) => {
      onChanged(parent);
      void queryClient.invalidateQueries({ queryKey: ['students', schoolId] });
    },
  });
}

/** `POST /parents/{id}/reset-password`: the answer (with the password) lives only in this mutation. */
export function useResetParentPassword(parentId: string) {
  const queryClient = useQueryClient();
  const { schoolId } = useScope();
  return useMutation({
    mutationFn: () => parentsApi.resetPassword(parentId),
    onSuccess: ({ parent }) => {
      queryClient.setQueryData(parentKeys.detail(schoolId, parent.id), parent);
    },
  });
}

/** `DELETE /parents/{id}/schools/{schoolId}` for the active school. */
export function useUnlinkParent(parentId: string) {
  const queryClient = useQueryClient();
  const { schoolId } = useScope();
  return useMutation({
    mutationFn: () => parentsApi.unlink(parentId, schoolId),
    onSuccess: () => {
      // Not refetched now (the page leaves); the next visit asks the API again.
      void queryClient.invalidateQueries({
        queryKey: parentKeys.detail(schoolId, parentId),
        refetchType: 'none',
      });
      void queryClient.invalidateQueries({ queryKey: parentKeys.lists(schoolId) });
      void queryClient.invalidateQueries({ queryKey: parentKeys.everyone(schoolId) });
    },
    onError: () => {
      // The link may have ended meanwhile, or children appeared: show the real state.
      void queryClient.invalidateQueries({ queryKey: parentKeys.detail(schoolId, parentId) });
    },
  });
}
