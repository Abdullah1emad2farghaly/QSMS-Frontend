import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { activeSchoolKeys, useActiveSchoolId } from '@/features/schools';
import { STALE_TIME } from '@/lib/query';

import { teachersApi } from '../api/teachers.api';
import { teacherKeys } from '../constants/query-keys';
import type {
  RegisterTeacherRequest,
  TeacherListParams,
  UpdateTeacherRequest,
} from '../types/teacher.types';

/** The active school id, or a placeholder that keeps queries disabled. */
function useScope() {
  const schoolId = useActiveSchoolId();
  return { schoolId: schoolId ?? 'none', enabled: schoolId !== null };
}

/** One page of the school's Teachers; the previous page stays only within the same school. */
export function useTeacherList(params: TeacherListParams) {
  const { schoolId, enabled } = useScope();
  return useQuery({
    queryKey: teacherKeys.list(schoolId, params),
    queryFn: () => teachersApi.list(schoolId, params),
    enabled,
    staleTime: STALE_TIME.short,
    placeholderData: (previous, previousQuery) =>
      previousQuery?.queryKey[1] === schoolId ? previous : undefined,
  });
}

/** Every Teacher linked to the active school (to choose one). */
export function useSchoolTeachers() {
  const { schoolId, enabled } = useScope();
  return useQuery({
    queryKey: teacherKeys.everyone(schoolId),
    queryFn: () => teachersApi.all(schoolId),
    enabled,
    staleTime: STALE_TIME.short,
  });
}

export function useTeacher(teacherId: string) {
  const { schoolId, enabled } = useScope();
  return useQuery({
    queryKey: teacherKeys.detail(schoolId, teacherId),
    queryFn: () => teachersApi.get(teacherId),
    enabled: enabled && teacherId !== '',
    staleTime: STALE_TIME.short,
  });
}

/**
 * The Teacher's groups IN THE ACTIVE SCHOOL (`GET /groups/teacher/{id}`; the
 * API also returns other schools the caller manages, which are left out).
 */
export function useTeacherGroups(teacherId: string, options: { enabled?: boolean } = {}) {
  const { schoolId, enabled } = useScope();
  return useQuery({
    queryKey: teacherKeys.groups(schoolId, teacherId),
    queryFn: () => teachersApi.groups(teacherId),
    enabled: enabled && teacherId !== '' && (options.enabled ?? true),
    staleTime: STALE_TIME.short,
    select: (groups) => groups.filter((group) => group.schoolId === schoolId),
  });
}

/** The school's Teacher list and the dashboard's "active teachers" count change together. */
function useTeachersChanged() {
  const queryClient = useQueryClient();
  const { schoolId } = useScope();
  return () => {
    void queryClient.invalidateQueries({ queryKey: teacherKeys.lists(schoolId) });
    void queryClient.invalidateQueries({ queryKey: teacherKeys.everyone(schoolId) });
    void queryClient.invalidateQueries({ queryKey: activeSchoolKeys.dashboard(schoolId) });
  };
}

/** `POST /teachers` for the active school. */
export function useRegisterTeacher() {
  const queryClient = useQueryClient();
  const { schoolId } = useScope();
  const onChanged = useTeachersChanged();
  return useMutation({
    mutationFn: (body: RegisterTeacherRequest) => teachersApi.register(body),
    onSuccess: ({ teacher }) => {
      queryClient.setQueryData(teacherKeys.detail(schoolId, teacher.id), teacher);
      onChanged();
    },
  });
}

/**
 * `PATCH /teachers/{id}`: the account's name and/or phone. The Teacher shows
 * under their name in the lists, groups and sessions, so those are refetched.
 */
export function useUpdateTeacher(teacherId: string) {
  const queryClient = useQueryClient();
  const { schoolId } = useScope();
  const onChanged = useTeachersChanged();
  return useMutation({
    mutationFn: (body: UpdateTeacherRequest) => teachersApi.update(teacherId, body),
    onSuccess: (teacher) => {
      queryClient.setQueryData(teacherKeys.detail(schoolId, teacher.id), teacher);
      onChanged();
      void queryClient.invalidateQueries({ queryKey: ['groups', schoolId] });
    },
  });
}

/** `POST /teachers/{id}/reset-password`: the answer (with the password) lives only in this mutation. */
export function useResetTeacherPassword(teacherId: string) {
  const queryClient = useQueryClient();
  const { schoolId } = useScope();
  return useMutation({
    mutationFn: () => teachersApi.resetPassword(teacherId),
    onSuccess: ({ teacher }) => {
      queryClient.setQueryData(teacherKeys.detail(schoolId, teacher.id), teacher);
    },
  });
}

/** `DELETE /teachers/{id}/schools/{schoolId}` for the active school. */
export function useUnlinkTeacher(teacherId: string) {
  const queryClient = useQueryClient();
  const { schoolId } = useScope();
  const onChanged = useTeachersChanged();
  return useMutation({
    mutationFn: () => teachersApi.unlink(teacherId, schoolId),
    onSuccess: () => {
      // Not refetched now (the page leaves); the next visit asks the API again.
      void queryClient.invalidateQueries({
        queryKey: teacherKeys.detail(schoolId, teacherId),
        refetchType: 'none',
      });
      onChanged();
    },
    onError: () => {
      // Refused (e.g. groups here): show the Teacher and their groups as they are now.
      void queryClient.invalidateQueries({ queryKey: teacherKeys.detail(schoolId, teacherId) });
      void queryClient.invalidateQueries({ queryKey: teacherKeys.groups(schoolId, teacherId) });
    },
  });
}
