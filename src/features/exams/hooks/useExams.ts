import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useActiveSchoolId } from '@/features/schools';
import { hasErrorCode } from '@/lib/axios';
import { STALE_TIME } from '@/lib/query';

import { examsApi, type ExamTransition } from '../api/exams.api';
import { examKeys } from '../constants/query-keys';
import type {
  CreateExamRequest,
  Exam,
  ExamListParams,
  ExamSort,
  UpdateExamRequest,
} from '../types/exam.types';

/** The active school id, or a placeholder that keeps queries disabled. */
export function useExamScope() {
  const schoolId = useActiveSchoolId();
  return { schoolId: schoolId ?? 'none', enabled: schoolId !== null };
}

/**
 * An exam's status moves on its own at its start and end times, so pages that
 * show it are refreshed every minute while open (never simulated here).
 */
const LIVE_REFRESH_MS = 60_000;

export function useExamList(params: ExamListParams) {
  const { schoolId, enabled } = useExamScope();
  return useQuery({
    queryKey: examKeys.list(schoolId, params),
    queryFn: () => examsApi.list(schoolId, params),
    enabled,
    staleTime: STALE_TIME.short,
    refetchInterval: LIVE_REFRESH_MS,
    placeholderData: (previous, previousQuery) =>
      previousQuery?.queryKey[1] === schoolId ? previous : undefined,
  });
}

export function useExam(examId: string) {
  const { schoolId, enabled } = useExamScope();
  return useQuery({
    queryKey: examKeys.detail(schoolId, examId),
    queryFn: () => examsApi.get(examId),
    enabled: enabled && examId !== '',
    staleTime: STALE_TIME.short,
    refetchInterval: LIVE_REFRESH_MS,
  });
}

export function useExamGroups(examId: string) {
  const { schoolId, enabled } = useExamScope();
  return useQuery({
    queryKey: examKeys.groups(schoolId, examId),
    queryFn: () => examsApi.groups(examId),
    enabled: enabled && examId !== '',
    staleTime: STALE_TIME.short,
    refetchInterval: LIVE_REFRESH_MS,
  });
}

export const PENDING_PAGE_SIZE = 20;

export function usePendingStudents(
  examId: string,
  groupId: string,
  page: number,
  options: { enabled?: boolean } = {},
) {
  const { schoolId, enabled } = useExamScope();
  return useQuery({
    queryKey: examKeys.pending(schoolId, examId, groupId, page),
    queryFn: () => examsApi.pendingStudents(examId, groupId, page, PENDING_PAGE_SIZE),
    enabled: enabled && examId !== '' && (options.enabled ?? true),
    staleTime: STALE_TIME.short,
    placeholderData: (previous, previousQuery) =>
      previousQuery?.queryKey[1] === schoolId ? previous : undefined,
  });
}

export function useExamResults(examId: string, options: { enabled?: boolean } = {}) {
  const { schoolId, enabled } = useExamScope();
  return useQuery({
    queryKey: examKeys.results(schoolId, examId),
    queryFn: () => examsApi.results(examId),
    enabled: enabled && examId !== '' && (options.enabled ?? true),
    staleTime: STALE_TIME.short,
  });
}

export const STUDENT_EXAMS_PAGE_SIZE = 20;

export function useStudentExams(studentId: string, page: number, sort: ExamSort) {
  const { schoolId, enabled } = useExamScope();
  return useQuery({
    queryKey: examKeys.student(schoolId, studentId, page, sort),
    queryFn: () => examsApi.student(studentId, page, STUDENT_EXAMS_PAGE_SIZE, sort),
    enabled: enabled && studentId !== '',
    staleTime: STALE_TIME.short,
    placeholderData: (previous, previousQuery) =>
      previousQuery?.queryKey[1] === schoolId ? previous : undefined,
  });
}

/**
 * After an exam changes: keep the API's answer as the exam, and refetch the
 * lists, its targets and pending counts, its results and students' exam
 * histories (completion marks the unexamined students ABSENT).
 */
function useExamChanged() {
  const queryClient = useQueryClient();
  const { schoolId } = useExamScope();
  return (exam: Exam) => {
    queryClient.setQueryData(examKeys.detail(schoolId, exam.id), exam);
    void queryClient.invalidateQueries({ queryKey: examKeys.lists(schoolId) });
    void queryClient.invalidateQueries({ queryKey: examKeys.groups(schoolId, exam.id) });
    void queryClient.invalidateQueries({ queryKey: examKeys.results(schoolId, exam.id) });
    void queryClient.invalidateQueries({ queryKey: examKeys.students(schoolId) });
  };
}

/** Codes after which the exam is shown again as it is now (its status may have moved on). */
const STALE_CODES = [
  'EXAM_INVALID_TRANSITION',
  'EXAM_CONFIG_LOCKED',
  'EXAM_LOCKED',
  'EXAM_START_NOT_IN_FUTURE',
  'EXAM_END_TIME_DEFINED',
  'EXAM_END_TIME_NOT_EDITABLE',
  'EXAM_EXAMINER_ALREADY_ASSIGNED',
  'EXAM_EXAMINER_NOT_ASSIGNED',
  'EXAM_NOT_FOUND',
  'EXAM_RESULTS_ALREADY_APPROVED',
  'EXAM_RESULTS_NOT_COMPLETED',
] as const;

function useReloadExamIfStale(examId: string) {
  const queryClient = useQueryClient();
  const { schoolId } = useExamScope();
  return (error: unknown) => {
    if (hasErrorCode(error, ...STALE_CODES)) {
      void queryClient.invalidateQueries({ queryKey: examKeys.detail(schoolId, examId) });
      void queryClient.invalidateQueries({ queryKey: examKeys.lists(schoolId) });
    }
  };
}

export function useCreateExam() {
  const onChanged = useExamChanged();
  return useMutation({
    mutationFn: (body: CreateExamRequest) => examsApi.create(body),
    onSuccess: onChanged,
  });
}

export function useUpdateExam(examId: string) {
  const onChanged = useExamChanged();
  const onError = useReloadExamIfStale(examId);
  return useMutation({
    mutationFn: (body: UpdateExamRequest) => examsApi.update(examId, body),
    onSuccess: onChanged,
    onError,
  });
}

export function useExamTransition(examId: string) {
  const onChanged = useExamChanged();
  const onError = useReloadExamIfStale(examId);
  return useMutation({
    mutationFn: (action: ExamTransition) => examsApi.transition(examId, action),
    onSuccess: onChanged,
    onError,
  });
}

/** `POST /exams/{id}/approve-results`: the answer is the exam with `resultsApprovedAt` set. */
export function useApproveExamResults(examId: string) {
  const onChanged = useExamChanged();
  const onError = useReloadExamIfStale(examId);
  return useMutation({
    mutationFn: () => examsApi.approveResults(examId),
    onSuccess: onChanged,
    onError,
  });
}

export function useChangeEndTime(examId: string) {
  const onChanged = useExamChanged();
  const onError = useReloadExamIfStale(examId);
  return useMutation({
    mutationFn: (endAt: string) => examsApi.changeEndTime(examId, endAt),
    onSuccess: onChanged,
    onError,
  });
}

export function useExaminers(examId: string) {
  const onChanged = useExamChanged();
  const onError = useReloadExamIfStale(examId);
  const add = useMutation({
    mutationFn: (teacherId: string) => examsApi.addExaminer(examId, teacherId),
    onSuccess: onChanged,
    onError,
  });
  const remove = useMutation({
    mutationFn: (teacherId: string) => examsApi.removeExaminer(examId, teacherId),
    onSuccess: onChanged,
    onError,
  });
  return { add, remove };
}

/** `DELETE /exams/{id}`: the exam disappears from every read. */
export function useDeleteExam(examId: string) {
  const queryClient = useQueryClient();
  const { schoolId } = useExamScope();
  const onError = useReloadExamIfStale(examId);
  return useMutation({
    mutationFn: () => examsApi.remove(examId),
    onSuccess: () => {
      queryClient.removeQueries({ queryKey: examKeys.detail(schoolId, examId) });
      void queryClient.invalidateQueries({ queryKey: examKeys.lists(schoolId) });
    },
    onError,
  });
}
