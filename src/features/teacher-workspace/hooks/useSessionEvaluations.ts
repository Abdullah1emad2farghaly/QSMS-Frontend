import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';

import { hasErrorCode } from '@/lib/axios';
import { STALE_TIME } from '@/lib/query';

import { teacherWorkspaceApi } from '../api/teacher-workspace.api';
import { LIVE_REFRESH_MS, teacherWorkspaceKeys } from '../constants/query-keys';
import type { RecordEvaluationsRequest } from '../types/teacher-workspace.types';
import { useTeacherScope } from './useTeacherScope';

/** Refusals meaning the session moved (window closed, cancelled, reassigned): the session is read again. */
const SESSION_CHANGED = [
  'SMART_GUARD_OUTSIDE_SESSION_WINDOW',
  'SMART_GUARD_SESSION_CANCELLED',
  'SMART_GUARD_NOT_SESSION_TEACHER',
  'EVALUATION_SESSION_CANCELLED',
  'EVALUATION_WRITE_WINDOW_CLOSED',
] as const;
/** Refusals meaning the evaluations changed meanwhile: they are read again. */
const EVALUATIONS_CHANGED = [
  'EVALUATION_CONCURRENT_CHANGE',
  'EVALUATION_GRACE_CREATE_ONLY',
  'EVALUATION_NOTE_IMMUTABLE',
  'EVALUATION_CATEGORIES_MISMATCH',
  'EVALUATION_NO_APPLICABLE_ASSIGNMENT',
  'EVALUATION_STUDENT_ABSENT',
  'EVALUATION_STUDENT_NOT_IN_GROUP',
  ...SESSION_CHANGED,
] as const;
/** Refusals meaning the categories a student has changed: the session's assignments are read again. */
const ASSIGNMENTS_CHANGED = [
  'EVALUATION_CATEGORIES_MISMATCH',
  'EVALUATION_NO_APPLICABLE_ASSIGNMENT',
  'EVALUATION_NO_ASSIGNMENT_TO_RECORD',
] as const;

const CLOCK_TICK_MS = 30_000;

/** The current time in milliseconds, updated every 30 seconds while the page stays open. */
export function useClock(): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), CLOCK_TICK_MS);
    return () => window.clearInterval(timer);
  }, []);
  return now;
}

/**
 * `GET /evaluations/sessions/{id}`: only for the Teacher assigned to the
 * session (`enabled` says so); refreshed every minute while it can still change.
 */
export function useSessionEvaluations(
  groupId: string,
  sessionId: string,
  options: { enabled: boolean; live: boolean },
) {
  const { schoolId, enabled } = useTeacherScope();
  return useQuery({
    queryKey: teacherWorkspaceKeys.evaluations(schoolId, groupId, sessionId),
    queryFn: () => teacherWorkspaceApi.evaluations(sessionId),
    enabled: enabled && groupId !== '' && sessionId !== '' && options.enabled,
    staleTime: STALE_TIME.short,
    refetchInterval: options.live ? LIVE_REFRESH_MS : false,
  });
}

/**
 * `POST /evaluations/sessions/{id}/records`: one atomic batch with one GPS
 * reading. No optimistic update: the evaluations are read again after a save,
 * and a refusal reloads what it says has changed.
 */
export function useRecordEvaluations(groupId: string, sessionId: string) {
  const queryClient = useQueryClient();
  const { schoolId } = useTeacherScope();
  const invalidate = (queryKey: readonly unknown[]) =>
    void queryClient.invalidateQueries({ queryKey });
  const evaluations = () =>
    invalidate(teacherWorkspaceKeys.evaluations(schoolId, groupId, sessionId));

  const recitation = () =>
    invalidate(teacherWorkspaceKeys.recitation(schoolId, groupId, sessionId));

  return useMutation({
    mutationFn: (body: RecordEvaluationsRequest) =>
      teacherWorkspaceApi.recordEvaluations(sessionId, body),
    onSuccess: (_result, body) => {
      evaluations();
      // 0.90.0: a recitation recorded "as assigned" changes the session's recitation too.
      if (body.records.some((write) => write.memorizationAsAssigned || write.revisionAsAssigned)) {
        recitation();
      }
    },
    onError: (error) => {
      if (hasErrorCode(error, ...EVALUATIONS_CHANGED)) evaluations();
      if (hasErrorCode(error, 'EVALUATION_STUDENT_NOT_IN_GROUP')) {
        invalidate(teacherWorkspaceKeys.roster(schoolId, groupId));
      }
      if (hasErrorCode(error, 'EVALUATION_STUDENT_ABSENT')) {
        invalidate(teacherWorkspaceKeys.attendance(schoolId, groupId, sessionId));
      }
      if (hasErrorCode(error, ...ASSIGNMENTS_CHANGED)) recitation();
      if (hasErrorCode(error, ...SESSION_CHANGED)) {
        invalidate(teacherWorkspaceKeys.session(schoolId, groupId, sessionId));
      }
    },
  });
}
