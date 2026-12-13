import { Info } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { QueryContent, type SectionQuery } from '@/components/feedback';
import { Alert, Skeleton } from '@/components/ui';
import type { Evaluation, SessionAttendance, SessionStudy } from '@/features/academics';
import {
  BUSINESS_TIME_ZONE,
  type ClassSession,
  type GroupMember,
  type GroupWithSessionState,
} from '@/features/groups';
import type { Teacher } from '@/features/teachers';
import { formatTimeInZone } from '@/lib/utils/format-date';

import { useGroupRoster, useSessionAttendance } from '../hooks/useSessionAttendance';
import { useClock, useSessionEvaluations } from '../hooks/useSessionEvaluations';
import { useSessionMemorization } from '../hooks/useSessionMemorization';
import { useSessionRevision } from '../hooks/useSessionRevision';
import {
  EVALUATION_GRACE_MS,
  evaluationPhase,
  evaluationRows,
  type EvaluationPhase,
} from '../utils/evaluation-draft';
import { actsForSession, sessionRoleOf } from '../utils/session-rules';
import { EvaluationSheet } from './EvaluationSheet';

function EvaluationsSkeleton() {
  const { t } = useTranslation('teacherWorkspace');
  return (
    <div role="status" className="space-y-4">
      <span className="sr-only">{t('dashboard.loading')}</span>
      <Skeleton className="h-6 w-48" />
      <Skeleton className="h-56 w-full rounded-xl" />
    </div>
  );
}

/** What can be written now, by the session's scheduled times. */
function WindowNotes({
  session,
  phase,
  language,
}: {
  session: ClassSession;
  phase: EvaluationPhase;
  language: string;
}) {
  const { t } = useTranslation('teacherWorkspace');
  const time = (iso: string) =>
    formatTimeInZone(iso, language, BUSINESS_TIME_ZONE, { zoneName: false });
  switch (phase) {
    case 'before':
      return <Alert tone="info">{t('evaluations.window.before')}</Alert>;
    case 'open':
      return (
        <div className="space-y-1 text-sm text-pretty text-muted-foreground">
          <p>{t('evaluations.window.open', { time: time(session.scheduledEnd) })}</p>
          <p>{t('evaluations.window.rules')}</p>
        </div>
      );
    case 'grace':
      return (
        <Alert tone="warning">
          {t('evaluations.window.grace', {
            time: time(
              new Date(Date.parse(session.scheduledEnd) + EVALUATION_GRACE_MS).toISOString(),
            ),
          })}
        </Alert>
      );
    case 'closed':
      return <Alert tone="info">{t('evaluations.window.closed')}</Alert>;
    case 'cancelled':
      return <Alert tone="info">{t('evaluations.window.cancelled')}</Alert>;
  }
}

interface EvaluationData {
  evaluations: Evaluation[];
  roster: GroupMember[];
  attendance: SessionAttendance;
  memorization: SessionStudy;
  revision: SessionStudy;
}

/**
 * The evaluations of a session for the Teacher assigned to it
 * (`GET /evaluations/sessions/{id}`). Who can be evaluated in which categories
 * comes from what the API says about the session: the assignments scheduled
 * for it (`GET /memorization|revision/sessions/{id}`) and who was marked absent
 * (`GET /attendance/sessions/{id}`). Another Teacher's session shows nothing of
 * it, and nothing is read.
 */
export function SessionEvaluationsSection({
  session,
  group,
  profile,
  language,
}: {
  session: ClassSession;
  group: GroupWithSessionState;
  profile: SectionQuery<Teacher>;
  language: string;
}) {
  const { t } = useTranslation('teacherWorkspace');
  const now = useClock();
  const phase = evaluationPhase(session, now);
  const teacherId = profile.data?.id ?? null;
  const role = sessionRoleOf(session, teacherId);
  const own = actsForSession(role);
  const live = phase === 'open' || phase === 'grace';
  const options = { enabled: own, live };
  const evaluations = useSessionEvaluations(session.groupId, session.id, options);
  const roster = useGroupRoster(session.groupId, { enabled: own });
  const attendance = useSessionAttendance(session.groupId, session.id, options);
  const memorization = useSessionMemorization(session.groupId, session.id, options);
  const revision = useSessionRevision(session.groupId, session.id, options);
  const queries = [evaluations, roster, attendance, memorization, revision];

  const sheet: SectionQuery<EvaluationData> = {
    data:
      evaluations.data && roster.data && attendance.data && memorization.data && revision.data
        ? {
            evaluations: evaluations.data.evaluations,
            roster: roster.data,
            attendance: attendance.data,
            memorization: memorization.data,
            revision: revision.data,
          }
        : undefined,
    error: queries.find((query) => query.isError)?.error ?? null,
    isError: queries.some((query) => query.isError),
    isFetching: queries.some((query) => query.isFetching),
    refetch: () => Promise.all(queries.map((query) => query.refetch())),
  };

  return (
    <section
      aria-labelledby="teacher-session-evaluations"
      className="min-w-0 rounded-2xl border border-border bg-surface p-5 shadow-card sm:p-6"
    >
      <div className="mb-4 space-y-2">
        <h2 id="teacher-session-evaluations" className="text-lg font-semibold">
          {t('session.tabs.evaluations', { ns: 'academics' })}
        </h2>
        {own ? <WindowNotes session={session} phase={phase} language={language} /> : null}
      </div>

      {teacherId === null ? (
        <QueryContent
          query={profile}
          errorTitle={t('evaluations.error', { ns: 'academics' })}
          skeleton={<EvaluationsSkeleton />}
        >
          {() => null}
        </QueryContent>
      ) : !own ? (
        <p className="flex items-start gap-2 text-sm text-pretty text-muted-foreground">
          <Info aria-hidden className="mt-0.5 size-4 shrink-0" />
          {role === 'replaced' ? t('substitute.replaced') : t('evaluations.notYours')}
        </p>
      ) : (
        <QueryContent
          query={sheet}
          errorTitle={t('evaluations.error', { ns: 'academics' })}
          skeleton={<EvaluationsSkeleton />}
        >
          {(data) => (
            <EvaluationSheet
              groupId={session.groupId}
              sessionId={session.id}
              rows={evaluationRows({
                roster: data.roster,
                evaluations: data.evaluations,
                attendance: data.attendance,
                memorization: data.memorization.scheduled,
                revision: data.revision.scheduled,
                mode: group.learningMode,
              })}
              phase={phase}
              language={language}
            />
          )}
        </QueryContent>
      )}
    </section>
  );
}
