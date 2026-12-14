import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { activeSchoolKeys, useActiveSchoolId } from '@/features/schools';
import { hasErrorCode } from '@/lib/axios';
import { STALE_TIME } from '@/lib/query';

import { attendanceApi, evaluationsApi, studyApi } from '../api/academics.api';
import { academicKeys } from '../constants/query-keys';
import type {
  AssignSubstituteRequest,
  AttendanceBatchResult,
  AttendanceMarkRequest,
  HistoryParams,
  SessionAttendance,
  SessionRecitation,
  SessionStudy,
  SessionSubstituteChange,
  StudyKind,
} from '../types/academics.types';

/** The active school id, or a placeholder that keeps queries disabled. */
function useScope() {
  const schoolId = useActiveSchoolId();
  return { schoolId: schoolId ?? 'none', enabled: schoolId !== null };
}

// ---------------------------------------------------------------- one session

export function useSessionAttendance(sessionId: string, options: { enabled?: boolean } = {}) {
  const { schoolId, enabled } = useScope();
  return useQuery({
    queryKey: academicKeys.sessionAttendance(schoolId, sessionId),
    queryFn: () => attendanceApi.session(sessionId),
    enabled: enabled && sessionId !== '' && (options.enabled ?? true),
    staleTime: STALE_TIME.short,
  });
}

/**
 * One kind of a session's study. Memorization and revision come from the same
 * answer (`GET /recitation/sessions/{id}`) under one key, so the two panels
 * share one request; each keeps only its own part.
 */
export function useSessionStudy(
  kind: StudyKind,
  sessionId: string,
  options: { enabled?: boolean } = {},
) {
  const { schoolId, enabled } = useScope();
  return useQuery({
    queryKey: academicKeys.sessionRecitation(schoolId, sessionId),
    queryFn: () => studyApi.session(sessionId),
    select: (recitation: SessionRecitation): SessionStudy =>
      kind === 'memorization' ? recitation.memorization : recitation.revision,
    enabled: enabled && sessionId !== '' && (options.enabled ?? true),
    staleTime: STALE_TIME.short,
  });
}

export function useSessionEvaluations(sessionId: string, options: { enabled?: boolean } = {}) {
  const { schoolId, enabled } = useScope();
  return useQuery({
    queryKey: academicKeys.sessionEvaluations(schoolId, sessionId),
    queryFn: () => evaluationsApi.session(sessionId),
    enabled: enabled && sessionId !== '' && (options.enabled ?? true),
    staleTime: STALE_TIME.short,
  });
}

/** Codes after which the session's attendance (and the session itself) is shown again as it is now. */
const STALE_ATTENDANCE_CODES = [
  'ATTENDANCE_CONCURRENT_CHANGE',
  'ATTENDANCE_SESSION_CANCELLED',
  'ATTENDANCE_STUDENT_NOT_IN_GROUP',
  'ATTENDANCE_CORRECTION_REASON_REQUIRED',
  'CLASS_SESSION_NOT_FOUND',
] as const;

/** Substitute refusals after which the session is shown again as it is now (someone else changed it). */
const STALE_SUBSTITUTE_CODES = [
  'CLASS_SESSION_SUBSTITUTE_ALREADY_ASSIGNED',
  'CLASS_SESSION_NO_SUBSTITUTE',
  'ATTENDANCE_CONCURRENT_CHANGE',
  'ATTENDANCE_SESSION_CANCELLED',
] as const;

/**
 * Record or correct ONE subject's attendance in a session (School Manager,
 * `PUT /attendance/sessions/{id}/teacher` or `/students/{studentId}`). The
 * answer's record replaces the known one; the student's history and the
 * dashboard's attendance counts are refreshed. A refusal caused by a change
 * meanwhile reloads the session's attendance. `onStale` lets the page reload
 * what it shows of the session (its status may have changed).
 */
export function useMarkAttendance(sessionId: string, options: { onStale?: () => void } = {}) {
  const queryClient = useQueryClient();
  const { schoolId } = useScope();
  const attendanceKey = academicKeys.sessionAttendance(schoolId, sessionId);

  return useMutation({
    mutationFn: ({
      subject,
      body,
    }: {
      subject: { type: 'TEACHER' } | { type: 'STUDENT'; studentId: string };
      body: AttendanceMarkRequest;
    }): Promise<AttendanceBatchResult> =>
      subject.type === 'TEACHER'
        ? attendanceApi.markTeacher(sessionId, body)
        : attendanceApi.markStudent(sessionId, subject.studentId, body),
    onSuccess: (result) => {
      queryClient.setQueryData<SessionAttendance>(attendanceKey, (current) => {
        if (!current) return current;
        let next = current;
        for (const { record } of result.results) {
          next =
            record.subjectType === 'TEACHER'
              ? { ...next, teacher: record }
              : {
                  ...next,
                  students: [
                    ...next.students.filter((entry) => entry.subjectId !== record.subjectId),
                    record,
                  ],
                };
        }
        return next;
      });
      void queryClient.invalidateQueries({ queryKey: attendanceKey });
      for (const { record } of result.results) {
        if (record.subjectType === 'STUDENT') {
          void queryClient.invalidateQueries({
            queryKey: academicKeys.studentAttendance(schoolId, record.subjectId),
          });
        }
      }
      void queryClient.invalidateQueries({ queryKey: activeSchoolKeys.dashboard(schoolId) });
    },
    onError: (error) => {
      if (hasErrorCode(error, ...STALE_ATTENDANCE_CODES)) {
        void queryClient.invalidateQueries({ queryKey: attendanceKey });
        options.onStale?.();
      }
    },
  });
}

/**
 * Assigns (`teacherId` + optional reason) or removes (`teacherId: null`) the
 * session's substitute. The answer carries the group Teacher's new record and
 * the substitute; the session itself (`GET /sessions/{id}`) is read again for
 * its `substituteTeacherId`.
 */
export function useSessionSubstitute(sessionId: string, options: { onStale?: () => void } = {}) {
  const queryClient = useQueryClient();
  const { schoolId } = useScope();
  const attendanceKey = academicKeys.sessionAttendance(schoolId, sessionId);

  return useMutation({
    mutationFn: (
      change: AssignSubstituteRequest | { teacherId: null; reason: string | null },
    ): Promise<SessionSubstituteChange> =>
      change.teacherId === null
        ? attendanceApi.removeSubstitute(sessionId, change.reason)
        : attendanceApi.assignSubstitute(sessionId, {
            teacherId: change.teacherId,
            reason: change.reason,
          }),
    onSuccess: (result) => {
      queryClient.setQueryData<SessionAttendance>(attendanceKey, (current) =>
        current
          ? {
              ...current,
              teacher: result.groupTeacherAttendance,
              substituteTeacherId: result.substituteTeacherId,
            }
          : current,
      );
      void queryClient.invalidateQueries({ queryKey: attendanceKey });
      // The groups feature keys the session under ['groups', schoolId, …].
      void queryClient.invalidateQueries({ queryKey: ['groups', schoolId] });
      void queryClient.invalidateQueries({ queryKey: activeSchoolKeys.dashboard(schoolId) });
    },
    onError: (error) => {
      if (hasErrorCode(error, ...STALE_SUBSTITUTE_CODES)) {
        void queryClient.invalidateQueries({ queryKey: attendanceKey });
        options.onStale?.();
      }
    },
  });
}

// ---------------------------------------------------------------- one student's history

export function useStudentAttendance(
  studentId: string,
  params: HistoryParams,
  options: { enabled?: boolean } = {},
) {
  const { schoolId, enabled } = useScope();
  return useQuery({
    queryKey: academicKeys.studentAttendance(schoolId, studentId, params),
    queryFn: () => attendanceApi.student(studentId, params),
    enabled: enabled && studentId !== '' && (options.enabled ?? true),
    staleTime: STALE_TIME.short,
    // The previous page stays while the next loads, only within the same school.
    placeholderData: (previous, previousQuery) =>
      previousQuery?.queryKey[1] === schoolId ? previous : undefined,
  });
}

export function useStudentStudy(
  kind: StudyKind,
  studentId: string,
  params: HistoryParams,
  options: { enabled?: boolean } = {},
) {
  const { schoolId, enabled } = useScope();
  return useQuery({
    queryKey: academicKeys.studentStudy(schoolId, studentId, kind, params),
    queryFn: () => studyApi.student(kind, studentId, params),
    enabled: enabled && studentId !== '' && (options.enabled ?? true),
    staleTime: STALE_TIME.short,
    // The previous page stays while the next loads, only within the same school.
    placeholderData: (previous, previousQuery) =>
      previousQuery?.queryKey[1] === schoolId ? previous : undefined,
  });
}

export function useStudentEvaluations(
  studentId: string,
  params: HistoryParams,
  options: { enabled?: boolean } = {},
) {
  const { schoolId, enabled } = useScope();
  return useQuery({
    queryKey: academicKeys.studentEvaluations(schoolId, studentId, params),
    queryFn: () => evaluationsApi.student(studentId, params),
    enabled: enabled && studentId !== '' && (options.enabled ?? true),
    staleTime: STALE_TIME.short,
    // The previous page stays while the next loads, only within the same school.
    placeholderData: (previous, previousQuery) =>
      previousQuery?.queryKey[1] === schoolId ? previous : undefined,
  });
}
