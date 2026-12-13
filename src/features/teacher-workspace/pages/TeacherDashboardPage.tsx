import { ArrowLeftRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import type { SectionQuery } from '@/components/feedback';
import { PageContainer } from '@/components/shared';
import { Alert } from '@/components/ui';
import { AUTH_ROUTES, useAuth } from '@/features/auth';
import { BUSINESS_TIME_ZONE } from '@/features/groups';
import { useActiveSchoolId } from '@/features/schools';
import { hasErrorCode } from '@/lib/axios';
import { formatNumber } from '@/lib/utils/format-number';

import { MyGroupsSection } from '../components/MyGroupsSection';
import { TeacherWelcome } from '../components/TeacherWelcome';
import { TeachingAtAGlance } from '../components/TeachingAtAGlance';
import { TeachingUnavailable } from '../components/TeachingUnavailable';
import { TodayPanel, type TodayData } from '../components/TodayPanel';
import { WeekPanel } from '../components/WeekPanel';
import { useBusinessNow } from '../hooks/useBusinessNow';
import {
  useMyGroups,
  useMySchedule,
  useMySessionsOn,
  useMyTeacherProfile,
  useRefreshTeacherDashboard,
} from '../hooks/useTeacherDashboard';
import { buildToday, nextTeachingDay } from '../utils/teaching-day';

/**
 * `GET /teachers/me` refused (`403 ACCESS_DENIED`) or found no Teacher
 * (`404 TEACHER_NOT_FOUND`): this account has no profile to show. Other 401/403
 * codes are handled by the global auth bridge (refresh once, or end the session).
 */
function isProfileUnavailable(error: unknown): boolean {
  return hasErrorCode(error, 'ACCESS_DENIED', 'TEACHER_NOT_FOUND');
}

/**
 * Home of the Teacher: today's teaching at the session's ACTIVE school, the
 * week, and their groups, from the Teacher's own endpoints only
 * (`/teachers/me`, `/groups/mine`, `/group-schedules/mine`, `/sessions/mine`).
 * Those answer for every school of the Teacher; everything shown is kept to
 * the active school, and the other schools are only named as a count.
 */
export default function TeacherDashboardPage() {
  const { t, i18n } = useTranslation('teacherWorkspace');
  const language = i18n.resolvedLanguage ?? i18n.language;
  const { session } = useAuth();
  const schoolId = useActiveSchoolId();
  const now = useBusinessNow();

  const profile = useMyTeacherProfile();
  const groups = useMyGroups();
  const schedule = useMySchedule();
  const sessions = useMySessionsOn(now.date);
  const { refresh, isRefreshing } = useRefreshTeacherDashboard();

  if (schoolId === null) return <TeachingUnavailable reason="school" />;
  if (profile.isError && profile.data === undefined && isProfileUnavailable(profile.error)) {
    return <TeachingUnavailable reason="profile" />;
  }
  // The profile lists the schools the Teacher is linked to NOW: the active one must be among them.
  if (profile.data && !profile.data.schoolIds.includes(schoolId)) {
    return <TeachingUnavailable reason="school" />;
  }

  const schoolName = session?.activeEntity?.name ?? null;
  const name = profile.data?.name ?? session?.user.fullName ?? t('dashboard.title');
  const otherSchools = profile.data
    ? profile.data.schoolIds.filter((id) => id !== schoolId).length
    : 0;
  // A failed refresh keeps the profile already loaded; only a profile never loaded is reported.
  const profileMissing = profile.isError && profile.data === undefined;

  const today: SectionQuery<TodayData> = {
    data:
      schedule.data && sessions.data
        ? {
            entries: buildToday(now, schedule.data, sessions.data, groups.data),
            nextDay: nextTeachingDay(now.dayOfWeek, schedule.data),
          }
        : undefined,
    error: sessions.error ?? schedule.error,
    isError: sessions.isError || schedule.isError,
    isFetching: sessions.isFetching || schedule.isFetching,
    refetch: () => Promise.all([schedule.refetch(), sessions.refetch()]),
  };
  const teachingNow =
    sessions.data?.some((item) => item.status === 'OPEN' || item.status === 'IN_PROGRESS') ?? false;

  return (
    <PageContainer>
      <TeacherWelcome
        name={name}
        schoolName={schoolName}
        now={now}
        language={language}
        teachingNow={teachingNow}
        onRefresh={() => void refresh()}
        refreshing={isRefreshing}
      />

      <div className="space-y-4">
        {profileMissing ? <Alert tone="warning">{t('dashboard.profileError')}</Alert> : null}
        {otherSchools > 0 ? (
          <Alert
            tone="info"
            title={t('dashboard.otherSchools.title', {
              count: otherSchools,
              formatted: formatNumber(otherSchools, language),
            })}
            action={
              <Link
                to={`${AUTH_ROUTES.SELECT_CONTEXT}?step=entity`}
                className="inline-flex h-9 items-center gap-1.5 rounded-md border border-input bg-surface px-3 text-sm font-medium whitespace-nowrap hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
              >
                <ArrowLeftRight aria-hidden className="size-3.5" />
                {t('dashboard.otherSchools.action')}
              </Link>
            }
          >
            {t('dashboard.otherSchools.body', { school: schoolName ?? '' })}
          </Alert>
        ) : null}
      </div>

      <div className={profileMissing || otherSchools > 0 ? 'mt-6' : undefined}>
        <TeachingAtAGlance groups={groups} schedule={schedule} language={language} />
      </div>

      <div className="grid gap-6 lg:grid-cols-5">
        <div className="min-w-0 lg:col-span-3">
          <TodayPanel
            query={today}
            now={now}
            language={language}
            teacherId={profile.data?.id ?? null}
          />
        </div>
        <div className="min-w-0 lg:col-span-2">
          <WeekPanel query={schedule} today={now.dayOfWeek} language={language} />
        </div>
      </div>

      <MyGroupsSection query={groups} schedule={schedule.data} language={language} />

      <p className="mt-6 text-xs text-pretty text-muted-foreground">
        {t('dashboard.footnote', { zone: BUSINESS_TIME_ZONE })}
      </p>
    </PageContainer>
  );
}
