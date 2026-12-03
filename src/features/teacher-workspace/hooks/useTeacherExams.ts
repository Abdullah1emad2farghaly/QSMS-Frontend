import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { hasErrorCode } from '@/lib/axios';
import { STALE_TIME } from '@/lib/query';

import { teacherWorkspaceApi } from '../api/teacher-workspace.api';
import { LIVE_REFRESH_MS, teacherWorkspaceKeys } from '../constants/query-keys';
import type { SubmitExamResultRequest } from '../types/teacher-workspace.types';
import { useTeacherScope } from './useTeacherScope';

/** Refusals meaning the exam itself moved on (not started, closed, examiner removed). */
const EXAM_CHANGED = [
  'EXAM_NOT_STARTED',
  'EXAM_SUBMISSION_CLOSED',
  'EXAM_NOT_EXAMINER',
  'EXAM_NOT_FOUND',
  'SMART_GUARD_OUTSIDE_SESSION_WINDOW',
] as const;
/** Refusals meaning the list of students to examine changed meanwhile. */
const STUDENTS_CHANGED = [
  'EXAM_RESULT_ALREADY_RECORDED',
  'EXAM_STUDENT_NOT_TARGET',
  'EXAM_CONCURRENT_CHANGE',
] as const;

/**
 * The exams the caller is CURRENTLY an examiner of, AT THE ACTIVE SCHOOL
 * (`GET /exams/assigned`, every page; the API also returns those of their other
 * schools, which are left out). Statuses change by themselves at the start and
 * end times, so the list refreshes every minute.
 */
export function useAssignedExams() {
  const { schoolId, enabled } = useTeacherScope();
  return useQuery({
    queryKey: teacherWorkspaceKeys.exams(schoolId),
    queryFn: async () =>
      (await teacherWorkspaceApi.assignedExams()).filter((exam) => exam.schoolId === schoolId),
    enabled,
    staleTime: STALE_TIME.short,
    refetchInterval: LIVE_REFRESH_MS,
  });
}

/** `GET /exams/{id}`, refreshed every minute (its status changes at the start and end times). */
export function useAssignedExam(examId: string) {
  const { schoolId, enabled } = useTeacherScope();
  return useQuery({
    queryKey: teacherWorkspaceKeys.exam(schoolId, examId),
    queryFn: () => teacherWorkspaceApi.exam(examId),
    enabled: enabled && examId !== '',
    staleTime: STALE_TIME.short,
    refetchInterval: LIVE_REFRESH_MS,
  });
}

/** `GET /exams/{id}/groups`: the target groups with their pending counts. */
export function useExamGroups(examId: string, options: { enabled: boolean; live: boolean }) {
  const { schoolId, enabled } = useTeacherScope();
  return useQuery({
    queryKey: teacherWorkspaceKeys.examGroups(schoolId, examId),
    queryFn: () => teacherWorkspaceApi.examGroups(examId),
    enabled: enabled && examId !== '' && options.enabled,
    staleTime: STALE_TIME.short,
    refetchInterval: options.live ? LIVE_REFRESH_MS : false,
  });
}

/** One page of ONE group's pending students; the previous page stays while the next loads. */
export function useExamPendingStudents(
  examId: string,
  groupId: string,
  page: number,
  options: { enabled: boolean; live: boolean },
) {
  const { schoolId, enabled } = useTeacherScope();
  return useQuery({
    queryKey: teacherWorkspaceKeys.examStudents(schoolId, examId, groupId, page),
    queryFn: () => teacherWorkspaceApi.examPendingStudents(examId, groupId, page),
    enabled: enabled && examId !== '' && groupId !== '' && options.enabled,
    staleTime: STALE_TIME.short,
    refetchInterval: options.live ? LIVE_REFRESH_MS : false,
    placeholderData: (previous, previousQuery) =>
      previousQuery?.queryKey[3] === examId && previousQuery.queryKey[5] === groupId
        ? previous
        : undefined,
  });
}

/**
 * `POST /exams/{id}/results`: one student, one GPS reading. No optimistic
 * update: after a save the groups and the pending students are read again
 * (the examined student leaves the list); a refusal reloads what it says changed.
 */
export function useSubmitExamResult(examId: string) {
  const queryClient = useQueryClient();
  const { schoolId } = useTeacherScope();
  const invalidate = (queryKey: readonly unknown[]) =>
    void queryClient.invalidateQueries({ queryKey });
  const students = () => {
    invalidate(teacherWorkspaceKeys.examGroups(schoolId, examId));
    invalidate(teacherWorkspaceKeys.examStudentLists(schoolId, examId));
  };

  return useMutation({
    mutationFn: (body: SubmitExamResultRequest) =>
      teacherWorkspaceApi.submitExamResult(examId, body),
    onSuccess: students,
    onError: (error) => {
      if (hasErrorCode(error, ...STUDENTS_CHANGED)) students();
      if (hasErrorCode(error, ...EXAM_CHANGED)) {
        invalidate(teacherWorkspaceKeys.exam(schoolId, examId));
        invalidate(teacherWorkspaceKeys.exams(schoolId));
      }
    },
  });
}
