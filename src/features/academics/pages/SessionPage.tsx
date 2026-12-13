import { BookOpenText, Clock, RotateCw, UserRoundCheck, Users } from 'lucide-react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useParams, useSearchParams } from 'react-router';

import { DateTile, GeometricPattern, PageContainer, UnavailableRecord } from '@/components/shared';
import { Alert, Button, Skeleton, Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui';
import {
  BUSINESS_TIME_ZONE,
  ClassSessionBadge,
  useClassSession,
  useGroup,
  type ClassSession,
  type Group,
} from '@/features/groups';
import { SCHOOL_AREA_ROUTES, useActiveSchoolId } from '@/features/schools';
import { useSchoolTeachers } from '@/features/teachers';
import { getErrorMessage } from '@/lib/api';
import { hasErrorCode } from '@/lib/axios';
import { formatCalendarDate, formatTimeInZone } from '@/lib/utils/format-date';

import { AttendancePanel } from '../components/AttendancePanel';
import { EvaluationsPanel } from '../components/EvaluationsPanel';
import { StudyPanel } from '../components/StudyPanel';

const TABS = ['attendance', 'memorization', 'revision', 'evaluations'] as const;
type Tab = (typeof TABS)[number];
const isTab = (value: string | null): value is Tab =>
  value !== null && (TABS as readonly string[]).includes(value);

function Fact({
  icon: Icon,
  label,
  children,
}: {
  icon: typeof Clock;
  label: string;
  children: ReactNode;
}) {
  return (
    <li className="inline-flex min-w-0 items-center gap-1.5">
      <Icon aria-hidden className="size-4 shrink-0" />
      <span className="sr-only">{label}</span>
      {children}
    </li>
  );
}

function SessionView({
  session,
  group,
  onSessionStale,
}: {
  session: ClassSession;
  group: Group;
  onSessionStale: () => void;
}) {
  const { t, i18n } = useTranslation('academics');
  const language = i18n.resolvedLanguage ?? i18n.language;
  const teachers = useSchoolTeachers();
  const [searchParams, setSearchParams] = useSearchParams();
  const requested = searchParams.get('tab');
  const tab: Tab = isTab(requested) ? requested : 'attendance';

  const time = (iso: string) =>
    formatTimeInZone(iso, language, BUSINESS_TIME_ZONE, { zoneName: false });
  const teacherName =
    teachers.data?.find((teacher) => teacher.id === session.teacherId)?.name ??
    t('session.teacherNotListed');
  const substituteName =
    session.substituteTeacherId === null
      ? null
      : (teachers.data?.find((teacher) => teacher.id === session.substituteTeacherId)?.name ??
        t('substitute.notListed'));
  const date = formatCalendarDate(session.occurrenceDate, language);

  const selectTab = (value: string) => {
    if (!isTab(value)) return;
    setSearchParams(
      (current) => {
        const next = new URLSearchParams(current);
        if (value === 'attendance') next.delete('tab');
        else next.set('tab', value);
        return next;
      },
      { replace: true },
    );
  };

  return (
    <PageContainer>
      <header className="mb-6 overflow-hidden rounded-2xl border border-border bg-surface shadow-card">
        <div className="relative h-16 overflow-hidden bg-primary-soft sm:h-20">
          <GeometricPattern className="absolute inset-0 size-full text-primary/15" />
        </div>
        <div className="flex flex-col gap-4 px-5 pb-6 sm:flex-row sm:items-end sm:px-6">
          <div className="-mt-10 rounded-2xl ring-4 ring-surface">
            <DateTile date={session.occurrenceDate} language={language} label={date} size="lg" />
          </div>
          <div className="min-w-0 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-medium text-primary">{t('session.role')}</span>
              <ClassSessionBadge status={session.status} />
            </div>
            <h1 className="text-2xl leading-tight font-semibold tracking-tight text-balance sm:text-[1.75rem]">
              {date}
            </h1>
            <ul className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-sm text-muted-foreground">
              <Fact icon={Clock} label={t('session.time')}>
                <span className="tabular-nums">
                  {t('session.range', {
                    start: time(session.scheduledStart),
                    end: time(session.scheduledEnd),
                  })}
                </span>
              </Fact>
              <Fact icon={Users} label={t('session.group')}>
                <Link
                  to={SCHOOL_AREA_ROUTES.group(group.id)}
                  className="font-medium text-foreground hover:text-primary hover:underline focus-visible:rounded-sm focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                >
                  {group.name}
                </Link>
              </Fact>
              <Fact icon={BookOpenText} label={t('session.teacher')}>
                {teacherName}
              </Fact>
              {substituteName === null ? null : (
                <Fact icon={UserRoundCheck} label={t('substitute.badge')}>
                  <span className="font-medium text-primary">
                    {t('substitute.headerFact', { name: substituteName })}
                  </span>
                </Fact>
              )}
            </ul>
          </div>
        </div>
      </header>

      {session.status === 'CANCELLED' ? (
        <Alert tone="warning" className="mb-6" title={t('session.cancelledTitle')}>
          {session.cancelSource === 'TEACHER'
            ? t('session.cancelledByTeacher', { reason: session.cancelReason ?? '' })
            : t('session.cancelledBySystem')}
        </Alert>
      ) : null}

      <Tabs value={tab} onValueChange={selectTab}>
        <TabsList aria-label={t('session.tabsLabel')}>
          {TABS.map((value) => (
            <TabsTrigger key={value} value={value}>
              {t(`session.tabs.${value}`)}
            </TabsTrigger>
          ))}
        </TabsList>
        <TabsContent value="attendance">
          <AttendancePanel
            session={session}
            group={group}
            language={language}
            onSessionStale={onSessionStale}
          />
        </TabsContent>
        <TabsContent value="memorization">
          <StudyPanel
            kind="memorization"
            sessionId={session.id}
            group={group}
            language={language}
          />
        </TabsContent>
        <TabsContent value="revision">
          <StudyPanel kind="revision" sessionId={session.id} group={group} language={language} />
        </TabsContent>
        <TabsContent value="evaluations">
          <EvaluationsPanel sessionId={session.id} group={group} language={language} />
        </TabsContent>
      </Tabs>
    </PageContainer>
  );
}

const UNAVAILABLE_CODES = [
  'ACCESS_DENIED',
  'GROUP_NOT_FOUND',
  'CLASS_SESSION_NOT_FOUND',
  'VALIDATION_FAILED',
] as const;

/**
 * One class session of a group of the active school
 * (`/school/groups/:groupId/sessions/:sessionId`): its attendance, which the
 * School Manager records or corrects, and its memorization, revision and
 * evaluations, read-only. A session of another school or another group, or
 * one the API refuses, is not shown.
 */
export default function SessionPage() {
  const { t } = useTranslation('academics');
  const { groupId = '', sessionId = '' } = useParams();
  const schoolId = useActiveSchoolId();
  const group = useGroup(groupId);
  const session = useClassSession(groupId, sessionId);

  const unavailable = (
    <UnavailableRecord
      title={t('session.unavailableTitle')}
      description={t('session.unavailableDescription')}
      backTo={groupId === '' ? SCHOOL_AREA_ROUTES.GROUPS : SCHOOL_AREA_ROUTES.group(groupId)}
      backLabel={t('session.backToGroup')}
    />
  );

  if (
    schoolId === null ||
    hasErrorCode(group.error, ...UNAVAILABLE_CODES) ||
    hasErrorCode(session.error, ...UNAVAILABLE_CODES)
  ) {
    return unavailable;
  }
  if (group.data && group.data.schoolId !== schoolId) return unavailable;
  if (session.data && (session.data.schoolId !== schoolId || session.data.groupId !== groupId)) {
    return unavailable;
  }
  if (group.data && session.data) {
    return (
      <SessionView
        session={session.data}
        group={group.data}
        onSessionStale={() => void session.refetch()}
      />
    );
  }

  const error = group.error ?? session.error;
  if (error) {
    return (
      <PageContainer>
        <Alert
          tone="danger"
          title={t('session.error')}
          action={
            <Button
              variant="secondary"
              size="sm"
              loading={group.isFetching || session.isFetching}
              onClick={() => {
                void group.refetch();
                void session.refetch();
              }}
            >
              <RotateCw aria-hidden className="size-3.5" />
              {t('actions.retry', { ns: 'common' })}
            </Button>
          }
        >
          {getErrorMessage(error)}
        </Alert>
      </PageContainer>
    );
  }

  return (
    <PageContainer>
      <div role="status" className="space-y-6">
        <span className="sr-only">{t('loading')}</span>
        <Skeleton className="h-44 rounded-2xl" />
        <Skeleton className="h-11 w-full max-w-md" />
        <Skeleton className="h-72 rounded-2xl" />
      </div>
    </PageContainer>
  );
}
