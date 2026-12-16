import { Info } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { QueryContent, type SectionQuery } from '@/components/feedback';
import { Alert, Skeleton } from '@/components/ui';
import type { SessionRecitation, StudyAssignment } from '@/features/academics';
import {
  BUSINESS_TIME_ZONE,
  type ClassSession,
  type GroupMember,
  type GroupWithSessionState,
} from '@/features/groups';
import type { Teacher } from '@/features/teachers';
import { formatTimeInZone } from '@/lib/utils/format-date';

import { TEACHER_AREA_ROUTES } from '../constants/routes';
import { useGroupRoster } from '../hooks/useSessionAttendance';
import { useClock } from '../hooks/useSessionEvaluations';
import { useSessionRecitation } from '../hooks/useSessionRecitation';
import type { TeacherStudyKind } from '../types/study-kit.types';
import { recitationRows, recitationWindow, type RecitationWindow } from '../utils/recitation';
import { actsForSession, sessionRoleOf } from '../utils/session-rules';
import { NextRecitationPanel } from './NextRecitationPanel';
import { RangeInMushaf } from './RangeInMushaf';
import { RecitationSheet } from './RecitationSheet';

function RecitationSkeleton() {
  const { t } = useTranslation('teacherWorkspace');
  return (
    <div role="status" className="space-y-4">
      <span className="sr-only">{t('dashboard.loading')}</span>
      <Skeleton className="h-20 w-full rounded-xl" />
      <Skeleton className="h-48 w-full rounded-xl" />
    </div>
  );
}

/** What can be written now and until when, from the session's status and scheduled end. */
function WindowNotes({
  session,
  allowed,
  collective,
  language,
}: {
  session: ClassSession;
  allowed: RecitationWindow;
  /** A GROUP-mode group: only the group's assignments are written on this tab. */
  collective: boolean;
  language: string;
}) {
  const { t } = useTranslation('teacherWorkspace');
  const time = (iso: string) =>
    formatTimeInZone(iso, language, BUSINESS_TIME_ZONE, { zoneName: false });
  if (session.status === 'SCHEDULED') {
    return <Alert tone="info">{t('attendance.window.before')}</Alert>;
  }
  if (session.status === 'CANCELLED') {
    return <Alert tone="info">{t('recitation.window.cancelled')}</Alert>;
  }
  if (collective) {
    return allowed.record ? (
      <p className="text-sm text-pretty text-muted-foreground">
        {allowed.assign ? t('recitation.window.assignOpen') : t('recitation.window.assignNotYet')}
      </p>
    ) : (
      <Alert tone="info">{t('recitation.window.ended')}</Alert>
    );
  }
  if (allowed.record) {
    return (
      <div className="space-y-1 text-sm text-muted-foreground">
        <p>
          {t('recitation.window.open', {
            time: time(session.scheduledEnd),
            correctUntil: time(allowed.correctUntil),
          })}
        </p>
        <p>
          {allowed.assign ? t('recitation.window.assignOpen') : t('recitation.window.assignNotYet')}
        </p>
      </div>
    );
  }
  return (
    <Alert tone="info">
      {allowed.correct
        ? t('recitation.window.grace', { time: time(allowed.correctUntil) })
        : t('recitation.window.ended')}
    </Alert>
  );
}

/** The shared assignment of each kind scheduled for this session (GROUP-mode groups). */
function Scheduled({ recitation, language }: { recitation: SessionRecitation; language: string }) {
  const { t } = useTranslation('teacherWorkspace');
  const shared = (items: StudyAssignment[]) =>
    items.find((item) => item.studentId === null && item.status === 'ACTIVE');
  const kinds: TeacherStudyKind[] = ['memorization', 'revision'];
  return (
    <section
      aria-labelledby="teacher-recitation-scheduled"
      className="rounded-xl border border-border bg-background p-4"
    >
      <h3 id="teacher-recitation-scheduled" className="font-semibold">
        {t('study.scheduledTitle', { ns: 'academics' })}
      </h3>
      <dl className="mt-3 grid gap-4 md:grid-cols-2">
        {kinds.map((kind) => {
          const assignment = shared(recitation[kind].scheduled);
          return (
            <div key={kind} className="min-w-0 space-y-1">
              <dt className="text-sm font-medium text-muted-foreground">
                {t(`session.tabs.${kind}`, { ns: 'academics' })}
              </dt>
              <dd>
                {assignment ? (
                  <RangeInMushaf range={assignment.range} language={language} />
                ) : (
                  <p className="text-sm text-muted-foreground">
                    {t('study.scheduledEmpty', { ns: 'academics' })}
                  </p>
                )}
              </dd>
            </div>
          );
        })}
      </dl>
    </section>
  );
}

/**
 * A session's memorization and revision for the Teacher assigned to it, read
 * together (`GET /recitation/sessions/{id}`): what was scheduled, each
 * student's records of both kinds (recorded together, from the opening through
 * the scheduled end; corrected until 30 minutes after it), and the next
 * session's assignments of both kinds (set together while IN_PROGRESS).
 * Another Teacher's session shows nothing of it, and it is not even read.
 */
export function SessionRecitationSection({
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
  const teacherId = profile.data?.id ?? null;
  const role = sessionRoleOf(session, teacherId);
  const own = actsForSession(role);
  const allowed = recitationWindow(session, now);
  const recitation = useSessionRecitation(session.groupId, session.id, {
    enabled: own,
    live: allowed.record || allowed.correct,
  });
  const roster = useGroupRoster(session.groupId, { enabled: own });
  // Said where the Teacher looks for it: the next session's assignments open at the start.
  const nextLockedNote =
    session.status === 'OPEN'
      ? t('recitation.next.lockedUntilStart', {
          time: formatTimeInZone(session.scheduledStart, language, BUSINESS_TIME_ZONE, {
            zoneName: false,
          }),
        })
      : session.status === 'COMPLETED'
        ? t('recitation.next.lockedEnded')
        : null;

  const sheet: SectionQuery<{ recitation: SessionRecitation; roster: GroupMember[] }> = {
    data:
      recitation.data && roster.data
        ? { recitation: recitation.data, roster: roster.data }
        : undefined,
    error: recitation.error ?? roster.error,
    isError: recitation.isError || roster.isError,
    isFetching: recitation.isFetching || roster.isFetching,
    refetch: () => Promise.all([recitation.refetch(), roster.refetch()]),
  };

  return (
    <section
      aria-labelledby="teacher-session-recitation"
      className="min-w-0 rounded-2xl border border-border bg-surface p-5 shadow-card sm:p-6"
    >
      <div className="mb-4 space-y-2">
        <h2 id="teacher-session-recitation" className="text-lg font-semibold">
          {t('recitation.title')}
        </h2>
        {own ? (
          <WindowNotes
            session={session}
            allowed={allowed}
            collective={group.learningMode === 'GROUP'}
            language={language}
          />
        ) : null}
      </div>

      {teacherId === null ? (
        <QueryContent
          query={profile}
          errorTitle={t('recitation.error')}
          skeleton={<RecitationSkeleton />}
        >
          {() => null}
        </QueryContent>
      ) : !own ? (
        <p className="flex items-start gap-2 text-sm text-pretty text-muted-foreground">
          <Info aria-hidden className="mt-0.5 size-4 shrink-0" />
          {role === 'replaced' ? t('substitute.replaced') : t('recitation.notYours')}
        </p>
      ) : (
        <QueryContent
          query={sheet}
          errorTitle={t('recitation.error')}
          skeleton={<RecitationSkeleton />}
        >
          {({ recitation: data, roster: members }) => {
            const rows = recitationRows(members, data);
            return (
              <div className="space-y-8">
                {group.learningMode === 'GROUP' ? (
                  <>
                    <Scheduled recitation={data} language={language} />
                    <p className="flex items-start gap-2 text-sm text-pretty text-muted-foreground">
                      <Info aria-hidden className="mt-0.5 size-4 shrink-0" />
                      <span>
                        {t('recitation.groupNote')}{' '}
                        <Link
                          to={`${TEACHER_AREA_ROUTES.session(session.groupId, session.id)}?tab=evaluations`}
                          className="font-medium text-primary underline-offset-4 hover:underline"
                        >
                          {t('recitation.openEvaluations')}
                        </Link>
                      </span>
                    </p>
                  </>
                ) : (
                  <RecitationSheet
                    groupId={session.groupId}
                    sessionId={session.id}
                    rows={rows}
                    recitation={data}
                    mode={group.learningMode}
                    direction={group.progression}
                    allowed={allowed}
                    language={language}
                  />
                )}
                <NextRecitationPanel
                  groupId={session.groupId}
                  sessionId={session.id}
                  rows={rows}
                  recitation={data}
                  mode={group.learningMode}
                  direction={group.progression}
                  assignable={allowed.assign}
                  lockedNote={nextLockedNote}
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
