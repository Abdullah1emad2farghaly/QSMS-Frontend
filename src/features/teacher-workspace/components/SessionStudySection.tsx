import { Info } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { QueryContent, type SectionQuery } from '@/components/feedback';
import { Alert, Skeleton } from '@/components/ui';
import type { SessionStudy } from '@/features/academics';
import {
  BUSINESS_TIME_ZONE,
  type ClassSession,
  type GroupMember,
  type GroupWithSessionState,
} from '@/features/groups';
import type { Teacher } from '@/features/teachers';
import { formatTimeInZone } from '@/lib/utils/format-date';

import { useGroupRoster } from '../hooks/useSessionAttendance';
import type { StudyKit, TeacherStudyKind } from '../types/study-kit.types';
import { actsForSession, sessionRoleOf } from '../utils/session-rules';
import { studyRows } from '../utils/study';
import { NextAssignmentPanel } from './NextAssignmentPanel';
import { RangeInMushaf } from './RangeInMushaf';
import { StudyRecordsSheet } from './StudyRecordsSheet';

function StudySkeleton() {
  const { t } = useTranslation('teacherWorkspace');
  return (
    <div role="status" className="space-y-4">
      <span className="sr-only">{t('dashboard.loading')}</span>
      <Skeleton className="h-20 w-full rounded-xl" />
      <Skeleton className="h-48 w-full rounded-xl" />
    </div>
  );
}

/** When records and the next assignment can be written, from the session's own status. */
function WindowNotes({
  kind,
  session,
  language,
}: {
  kind: TeacherStudyKind;
  session: ClassSession;
  language: string;
}) {
  const { t } = useTranslation('teacherWorkspace');
  const time = formatTimeInZone(session.scheduledEnd, language, BUSINESS_TIME_ZONE, {
    zoneName: false,
  });
  switch (session.status) {
    case 'OPEN':
      return (
        <div className="space-y-1 text-sm text-muted-foreground">
          <p>{t(`${kind}.window.open`, { time })}</p>
          <p>{t(`${kind}.window.assignNotYet`)}</p>
        </div>
      );
    case 'IN_PROGRESS':
      return (
        <div className="space-y-1 text-sm text-muted-foreground">
          <p>{t(`${kind}.window.open`, { time })}</p>
          <p>{t(`${kind}.window.assignOpen`)}</p>
        </div>
      );
    case 'SCHEDULED':
      return <Alert tone="info">{t('attendance.window.before')}</Alert>;
    case 'COMPLETED':
      return <Alert tone="info">{t(`${kind}.window.ended`)}</Alert>;
    case 'CANCELLED':
      return <Alert tone="info">{t(`${kind}.window.cancelled`)}</Alert>;
  }
}

/**
 * The memorization or revision of a session for the Teacher assigned to it
 * (`GET /memorization/sessions/{id}`, `GET /revision/sessions/{id}`): what was
 * scheduled for it, what was recorded (and, while the session is OPEN or
 * IN_PROGRESS, recording and correcting through Smart Guard), and the next
 * session's assignment (set while IN_PROGRESS). Another Teacher's session
 * shows nothing of it, and it is not even read.
 */
export function SessionStudySection<TRange>({
  kit,
  session,
  group,
  profile,
  language,
}: {
  kit: StudyKit<TRange>;
  session: ClassSession;
  group: GroupWithSessionState;
  profile: SectionQuery<Teacher>;
  language: string;
}) {
  const { t } = useTranslation('teacherWorkspace');
  const teacherId = profile.data?.id ?? null;
  const role = sessionRoleOf(session, teacherId);
  const own = actsForSession(role);
  const editable = session.status === 'OPEN' || session.status === 'IN_PROGRESS';
  const assignable = session.status === 'IN_PROGRESS';
  const { kind } = kit;
  const study = kit.useStudy(session.groupId, session.id, { enabled: own, live: editable });
  const roster = useGroupRoster(session.groupId, { enabled: own });

  const sheet: SectionQuery<{ study: SessionStudy; roster: GroupMember[] }> = {
    data: study.data && roster.data ? { study: study.data, roster: roster.data } : undefined,
    error: study.error ?? roster.error,
    isError: study.isError || roster.isError,
    isFetching: study.isFetching || roster.isFetching,
    refetch: () => Promise.all([study.refetch(), roster.refetch()]),
  };

  return (
    <section
      aria-labelledby={`teacher-session-${kind}`}
      className="min-w-0 rounded-2xl border border-border bg-surface p-5 shadow-card sm:p-6"
    >
      <div className="mb-4 space-y-2">
        <h2 id={`teacher-session-${kind}`} className="text-lg font-semibold">
          {t(`session.tabs.${kind}`, { ns: 'academics' })}
        </h2>
        {own ? <WindowNotes kind={kind} session={session} language={language} /> : null}
      </div>

      {teacherId === null ? (
        <QueryContent
          query={profile}
          errorTitle={t(`study.${kind}.error`, { ns: 'academics' })}
          skeleton={<StudySkeleton />}
        >
          {() => null}
        </QueryContent>
      ) : !own ? (
        <p className="flex items-start gap-2 text-sm text-pretty text-muted-foreground">
          <Info aria-hidden className="mt-0.5 size-4 shrink-0" />
          {role === 'replaced' ? t('substitute.replaced') : t(`${kind}.notYours`)}
        </p>
      ) : (
        <QueryContent
          query={sheet}
          errorTitle={t(`study.${kind}.error`, { ns: 'academics' })}
          skeleton={<StudySkeleton />}
        >
          {({ study: sessionStudy, roster: members }) => {
            const rows = studyRows(members, sessionStudy);
            const shared = sessionStudy.scheduled.find(
              (item) => item.studentId === null && item.status === 'ACTIVE',
            );
            return (
              <div className="space-y-8">
                {group.learningMode === 'GROUP' ? (
                  <section
                    aria-labelledby={`teacher-${kind}-scheduled`}
                    className="rounded-xl border border-border bg-background p-4"
                  >
                    <h3 id={`teacher-${kind}-scheduled`} className="font-semibold">
                      {t('study.scheduledTitle', { ns: 'academics' })}
                    </h3>
                    <div className="mt-2">
                      {shared ? (
                        <RangeInMushaf range={shared.range} language={language} />
                      ) : (
                        <p className="text-sm text-muted-foreground">
                          {t('study.scheduledEmpty', { ns: 'academics' })}
                        </p>
                      )}
                    </div>
                  </section>
                ) : null}
                <StudyRecordsSheet
                  kit={kit}
                  groupId={session.groupId}
                  sessionId={session.id}
                  rows={rows}
                  scheduled={sessionStudy.scheduled}
                  mode={group.learningMode}
                  direction={group.progression}
                  editable={editable}
                  language={language}
                />
                <NextAssignmentPanel
                  kit={kit}
                  groupId={session.groupId}
                  sessionId={session.id}
                  rows={rows}
                  scheduled={sessionStudy.scheduled}
                  defined={sessionStudy.defined}
                  mode={group.learningMode}
                  direction={group.progression}
                  assignable={assignable}
                  language={language}
                />
              </div>
            );
          }}
        </QueryContent>
      )}
    </section>
  );
}
