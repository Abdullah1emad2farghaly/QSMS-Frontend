import { Info } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { QueryContent, type SectionQuery } from '@/components/feedback';
import { Alert, Skeleton } from '@/components/ui';
import type { SessionAttendance } from '@/features/academics';
import { BUSINESS_TIME_ZONE, type ClassSession, type GroupMember } from '@/features/groups';
import type { Teacher } from '@/features/teachers';
import { formatTimeInZone } from '@/lib/utils/format-date';

import { useGroupRoster, useSessionAttendance } from '../hooks/useSessionAttendance';
import { attendanceRows } from '../utils/attendance-draft';
import { actsForSession, sessionRoleOf } from '../utils/session-rules';
import { StudentAttendanceSheet } from './StudentAttendanceSheet';
import { TeacherCheckInCard } from './TeacherCheckInCard';

function AttendanceSkeleton() {
  const { t } = useTranslation('teacherWorkspace');
  return (
    <div role="status" className="space-y-4">
      <span className="sr-only">{t('dashboard.loading')}</span>
      <Skeleton className="h-24 w-full rounded-xl" />
      <Skeleton className="h-48 w-full rounded-xl" />
    </div>
  );
}

/** Whether attendance can be written now, from the session's own status (Smart Guard's window). */
function WindowNote({ session, language }: { session: ClassSession; language: string }) {
  const { t } = useTranslation('teacherWorkspace');
  switch (session.status) {
    case 'OPEN':
    case 'IN_PROGRESS':
      return (
        <p className="text-sm text-muted-foreground">
          {t('attendance.window.open', {
            time: formatTimeInZone(session.scheduledEnd, language, BUSINESS_TIME_ZONE, {
              zoneName: false,
            }),
          })}
        </p>
      );
    case 'SCHEDULED':
      return <Alert tone="info">{t('attendance.window.before')}</Alert>;
    case 'COMPLETED':
      return <Alert tone="info">{t('attendance.window.ended')}</Alert>;
    case 'CANCELLED':
      return <Alert tone="info">{t('attendance.cancelledNotice', { ns: 'academics' })}</Alert>;
  }
}

/**
 * The attendance of a session for the Teacher assigned to it: their own
 * check-in and the students' sheet, writable only while the session is OPEN
 * or IN_PROGRESS (from 15 minutes before the start to the scheduled end), and
 * otherwise read only. Another Teacher's session shows no attendance: the API
 * gives it to the assigned Teacher only. While a substitute covers the session
 * (0.82.0), the substitute records it without checking in, and the group's
 * Teacher reads that it is covered.
 */
export function SessionAttendanceSection({
  session,
  profile,
  language,
}: {
  session: ClassSession;
  /** `GET /teachers/me`: its `id` says whether the session is the caller's. */
  profile: SectionQuery<Teacher>;
  language: string;
}) {
  const { t } = useTranslation('teacherWorkspace');
  const teacherId = profile.data?.id ?? null;
  const role = sessionRoleOf(session, teacherId);
  const own = actsForSession(role);
  const editable = session.status === 'OPEN' || session.status === 'IN_PROGRESS';
  const attendance = useSessionAttendance(session.groupId, session.id, {
    enabled: own,
    live: editable,
  });
  const roster = useGroupRoster(session.groupId, { enabled: own });

  const sheet: SectionQuery<{ attendance: SessionAttendance; roster: GroupMember[] }> = {
    data:
      attendance.data && roster.data
        ? { attendance: attendance.data, roster: roster.data }
        : undefined,
    error: attendance.error ?? roster.error,
    isError: attendance.isError || roster.isError,
    isFetching: attendance.isFetching || roster.isFetching,
    refetch: () => Promise.all([attendance.refetch(), roster.refetch()]),
  };

  return (
    <section
      aria-labelledby="teacher-session-attendance"
      className="min-w-0 rounded-2xl border border-border bg-surface p-5 shadow-card sm:p-6"
    >
      <div className="mb-4 space-y-2">
        <h2 id="teacher-session-attendance" className="text-lg font-semibold">
          {t('attendance.heading')}
        </h2>
        {own ? <WindowNote session={session} language={language} /> : null}
      </div>

      {teacherId === null ? (
        // Whose session this is comes from the profile: its failure is shown with a retry.
        <QueryContent
          query={profile}
          errorTitle={t('attendance.error', { ns: 'academics' })}
          skeleton={<AttendanceSkeleton />}
        >
          {() => null}
        </QueryContent>
      ) : !own ? (
        <p className="flex items-start gap-2 text-sm text-pretty text-muted-foreground">
          <Info aria-hidden className="mt-0.5 size-4 shrink-0" />
          {role === 'replaced' ? t('substitute.replaced') : t('attendance.notYours')}
        </p>
      ) : (
        <QueryContent
          query={sheet}
          errorTitle={t('attendance.error', { ns: 'academics' })}
          skeleton={<AttendanceSkeleton />}
        >
          {(data) => (
            <div className="space-y-6">
              {role === 'substitute' ? (
                // A substitute does not check in: the School Manager's assignment is their attendance.
                <Alert tone="info">{t('substitute.noCheckIn')}</Alert>
              ) : (
                <TeacherCheckInCard
                  groupId={session.groupId}
                  sessionId={session.id}
                  record={data.attendance.teacher}
                  editable={editable}
                  language={language}
                />
              )}
              <StudentAttendanceSheet
                groupId={session.groupId}
                sessionId={session.id}
                rows={attendanceRows(data.roster, data.attendance)}
                editable={editable}
                language={language}
              />
            </div>
          )}
        </QueryContent>
      )}
    </section>
  );
}
