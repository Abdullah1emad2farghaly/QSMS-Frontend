import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { parentKeys } from '@/features/parents';
import { activeSchoolKeys, useActiveSchoolId } from '@/features/schools';
import { teacherKeys } from '@/features/teachers';
import { hasErrorCode } from '@/lib/axios';
import { STALE_TIME } from '@/lib/query';

import { studentsApi } from '../api/students.api';
import { studentKeys } from '../constants/query-keys';
import type {
  RegisterStudentRequest,
  Student,
  StudentListParams,
  StudentTransition,
  StudentWithGroup,
  UpdateStudentRequest,
} from '../types/student.types';

/** The active school id, or a placeholder that keeps queries disabled. */
function useScope() {
  const schoolId = useActiveSchoolId();
  return { schoolId: schoolId ?? 'none', enabled: schoolId !== null };
}

/** One page of the school's students; the previous page stays only within the same school. */
export function useStudentList(params: StudentListParams) {
  const { schoolId, enabled } = useScope();
  return useQuery({
    queryKey: studentKeys.list(schoolId, params),
    queryFn: () => studentsApi.list(schoolId, params),
    enabled,
    staleTime: STALE_TIME.short,
    placeholderData: (previous, previousQuery) =>
      previousQuery?.queryKey[1] === schoolId ? previous : undefined,
  });
}

/** Every ACTIVE student of the active school (to choose one). */
export function useActiveSchoolStudents() {
  const { schoolId, enabled } = useScope();
  return useQuery({
    queryKey: studentKeys.activeEveryone(schoolId),
    queryFn: () => studentsApi.allActive(schoolId),
    enabled,
    staleTime: STALE_TIME.short,
  });
}

export function useStudent(studentId: string) {
  const { schoolId, enabled } = useScope();
  return useQuery({
    queryKey: studentKeys.detail(schoolId, studentId),
    queryFn: () => studentsApi.get(studentId),
    enabled: enabled && studentId !== '',
    staleTime: STALE_TIME.short,
  });
}

export function useStudentHistory(studentId: string, options: { enabled: boolean }) {
  const { schoolId, enabled } = useScope();
  return useQuery({
    queryKey: studentKeys.history(schoolId, studentId),
    queryFn: () => studentsApi.history(studentId),
    enabled: enabled && options.enabled,
    staleTime: STALE_TIME.short,
  });
}

/**
 * After a student changes: keep the API's answer, and refetch what shows it
 * (the school's lists, its history, its Parent's children and children count,
 * the dashboard counts).
 *
 * The change operations answer a plain `Student`: the student's current group
 * is kept from what was known (a new student is in no group). Archiving ends
 * the student's group period (the API's `STUDENT_ARCHIVED`), so the group is
 * cleared and the groups are refreshed.
 */
function useStudentChanged() {
  const queryClient = useQueryClient();
  const { schoolId } = useScope();
  return (student: Student) => {
    const archived = student.status === 'ARCHIVED';
    queryClient.setQueryData<StudentWithGroup>(
      studentKeys.detail(schoolId, student.id),
      (previous) => ({
        ...student,
        groupId: archived ? null : (previous?.groupId ?? null),
        groupName: archived ? null : (previous?.groupName ?? null),
      }),
    );
    void queryClient.invalidateQueries({ queryKey: studentKeys.lists(schoolId) });
    void queryClient.invalidateQueries({ queryKey: studentKeys.activeEveryone(schoolId) });
    void queryClient.invalidateQueries({ queryKey: studentKeys.history(schoolId, student.id) });
    void queryClient.invalidateQueries({
      queryKey: parentKeys.children(schoolId, student.parentId),
    });
    // Parents are listed (and chosen) with their `childrenCount` in this school.
    void queryClient.invalidateQueries({ queryKey: parentKeys.lists(schoolId) });
    void queryClient.invalidateQueries({ queryKey: parentKeys.everyone(schoolId) });
    void queryClient.invalidateQueries({ queryKey: activeSchoolKeys.dashboard(schoolId) });
    if (archived) {
      // The groups feature keys its data under ['groups', schoolId] (it imports
      // this feature, so this one cannot import it): members and counts changed.
      void queryClient.invalidateQueries({ queryKey: ['groups', schoolId] });
      void queryClient.invalidateQueries({ queryKey: teacherKeys.allGroups(schoolId) });
    }
  };
}

/** A change refused because the student changed meanwhile: reload it, so the page shows its real state. */
function useReloadIfStale(studentId: string) {
  const queryClient = useQueryClient();
  const { schoolId } = useScope();
  return (error: unknown) => {
    if (
      hasErrorCode(
        error,
        'STUDENT_INVALID_STATUS_TRANSITION',
        'STUDENT_ARCHIVED',
        'STUDENT_CONCURRENT_MODIFICATION',
        'STUDENT_NOT_FOUND',
      )
    ) {
      void queryClient.invalidateQueries({ queryKey: studentKeys.detail(schoolId, studentId) });
      void queryClient.invalidateQueries({ queryKey: studentKeys.history(schoolId, studentId) });
    }
  };
}

/** `POST /students` in the active school. */
export function useRegisterStudent() {
  const queryClient = useQueryClient();
  const { schoolId } = useScope();
  const onChanged = useStudentChanged();
  return useMutation({
    mutationFn: (body: RegisterStudentRequest) => studentsApi.register(body),
    onSuccess: onChanged,
    onError: (error) => {
      // The Parent of that phone changed meanwhile (unlinked, renamed, deactivated): look again.
      if (
        hasErrorCode(
          error,
          'STUDENT_PARENT_NOT_LINKED_TO_SCHOOL',
          'PARENT_IDENTITY_CONFLICT',
          'PARENT_ACCOUNT_INACTIVE',
          'PARENT_CONCURRENT_MODIFICATION',
        )
      ) {
        void queryClient.invalidateQueries({ queryKey: parentKeys.all(schoolId) });
      }
    },
  });
}

/** `PATCH /students/{id}` */
export function useUpdateStudent(studentId: string) {
  const onChanged = useStudentChanged();
  const onError = useReloadIfStale(studentId);
  return useMutation({
    mutationFn: (body: UpdateStudentRequest) => studentsApi.update(studentId, body),
    onSuccess: onChanged,
    onError,
  });
}

/** `POST /students/{id}/{deactivate|reactivate|archive}` */
export function useStudentTransition(studentId: string) {
  const onChanged = useStudentChanged();
  const onError = useReloadIfStale(studentId);
  return useMutation({
    mutationFn: ({
      transition,
      reason,
    }: {
      transition: StudentTransition;
      reason: string | null;
    }) => studentsApi.transition(studentId, transition, reason),
    onSuccess: onChanged,
    onError,
  });
}
