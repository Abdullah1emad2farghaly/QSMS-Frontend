import { Ban, CalendarDays, CircleDot, Clock3, UsersRound, type LucideIcon } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useParams, useSearchParams } from 'react-router';

import type { SectionQuery } from '@/components/feedback';
import { PageContainer, PageHeader, UnavailableRecord } from '@/components/shared';
import {
  Alert,
  Badge,
  Button,
  LiveBadge,
  Skeleton,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '@/components/ui';
import {
  BUSINESS_TIME_ZONE,
  ClassSessionBadge,
  type ClassSession,
  type GroupWithSessionState,
} from '@/features/groups';
import { useActiveSchoolId } from '@/features/schools';
import type { Teacher } from '@/features/teachers';
import { cn } from '@/lib/utils/cn';
import { formatCalendarDate, formatTimeInZone } from '@/lib/utils/format-date';

import { CancelSessionDialog } from '../components/CancelSessionDialog';
import { RecordLoadError } from '../components/RecordLoadError';
import { SessionAttendanceSection } from '../components/SessionAttendanceSection';
import { SessionCancellationNote } from '../components/SessionCancellationNote';
import { SessionEvaluationsSection } from '../components/SessionEvaluationsSection';
import { SessionStudySection } from '../components/SessionStudySection';
import { MEMORIZATION_KIT, REVISION_KIT } from '../components/study-kits';
import { TEACHER_AREA_ROUTES } from '../constants/routes';
import { useMyTeacherProfile } from '../hooks/useTeacherDashboard';
import { useTeacherGroup, useTeacherSession } from '../hooks/useTeacherGroup';
import { canCancelSession, isRecordUnavailable, sessionRoleOf } from '../utils/session-rules';

const SESSION_TABS = ['attendance', 'memorization', 'revision', 'evaluations'] as const;
type SessionTab = (typeof SESSION_TABS)[number];
const isSessionTab = (value: string | null): value is SessionTab =>
  SESSION_TABS.some((tab) => tab === value);

/** The session's records, one tab each (later Teacher phases add theirs), the tab kept in `?tab=`. */
function SessionRecords({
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
  const [searchParams, setSearchParams] = useSearchParams();
  const requested = searchParams.get('tab');
  const tab: SessionTab = isSessionTab(requested) ? requested : 'attendance';
  const select = (value: string) => {
    if (!isSessionTab(value)) return;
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
    <Tabs value={tab} onValueChange={select} className="mt-6">
      <TabsList aria-label={t('session.tabsLabel', { ns: 'academics' })}>
        <TabsTrigger value="attendance">
          {t('session.tabs.attendance', { ns: 'academics' })}
        </TabsTrigger>
        <TabsTrigger value="memorization">
          {t('session.tabs.memorization', { ns: 'academics' })}
        </TabsTrigger>
        <TabsTrigger value="revision">
          {t('session.tabs.revision', { ns: 'academics' })}
        </TabsTrigger>
        <TabsTrigger value="evaluations">
          {t('session.tabs.evaluations', { ns: 'academics' })}
        </TabsTrigger>
      </TabsList>
      <TabsContent value="attendance">
        <SessionAttendanceSection session={session} profile={profile} language={language} />
      </TabsContent>
      <TabsContent value="memorization">
        <SessionStudySection
          kit={MEMORIZATION_KIT}
          session={session}
          group={group}
          profile={profile}
          language={language}
        />
      </TabsContent>
      <TabsContent value="revision">
        <SessionStudySection
          kit={REVISION_KIT}
          session={session}
          group={group}
          profile={profile}
          language={language}
        />
      </TabsContent>
      <TabsContent value="evaluations">
        <SessionEvaluationsSection
          session={session}
          group={group}
          profile={profile}
          language={language}
        />
      </TabsContent>
    </Tabs>
  );
}

function Fact({
  icon: Icon,
  label,
  children,
}: {
  icon: LucideIcon;
  label: string;
  children: ReactNode;
}) {
  return (
    <div className="flex min-w-0 items-start gap-3">
      <span
        aria-hidden
        className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground"
      >
        <Icon className="size-4" />
      </span>
      <div className="min-w-0">
        <dt className="text-xs text-muted-foreground">{label}</dt>
        <dd className="font-medium break-words">{children}</dd>
      </div>
    </div>
  );
}

/** When the system (or the Teacher) moved the session through its states, as the API recorded it. */
function Timeline({ session, language }: { session: ClassSession; language: string }) {
  const { t } = useTranslation('teacherWorkspace');
  const time = (iso: string) =>
    formatTimeInZone(iso, language, BUSINESS_TIME_ZONE, { zoneName: false });
  const steps: { id: string; label: string; at: string | null }[] = [
    { id: 'opened', label: t('session.timeline.opened'), at: session.createdAt },
    ...(session.status === 'CANCELLED'
      ? [
          ...(session.startedAt
            ? [{ id: 'started', label: t('session.timeline.started'), at: session.startedAt }]
            : []),
          { id: 'cancelled', label: t('session.timeline.cancelled'), at: session.cancelledAt },
        ]
      : [
          { id: 'started', label: t('session.timeline.started'), at: session.startedAt },
          { id: 'completed', label: t('session.timeline.completed'), at: session.completedAt },
        ]),
  ];

  return (
    <section
      aria-labelledby="teacher-session-timeline"
      className="min-w-0 rounded-2xl border border-border bg-surface p-5 shadow-card sm:p-6"
    >
      <h2 id="teacher-session-timeline" className="mb-4 text-lg font-semibold">
        {t('session.timeline.heading')}
      </h2>
      <ol className="space-y-4">
        {steps.map((step) => (
          <li key={step.id} className="flex items-start gap-3">
            <span
              aria-hidden
              className={cn(
                'mt-1.5 size-2.5 shrink-0 rounded-full',
                step.at
                  ? step.id === 'cancelled'
                    ? 'bg-destructive'
                    : 'bg-primary'
                  : 'border-2 border-border bg-surface',
              )}
            />
            <div className="min-w-0">
              <p className="text-sm font-medium">{step.label}</p>
              <p className="text-sm text-muted-foreground tabular-nums">
                {step.at ? (
                  <time dateTime={step.at}>{time(step.at)}</time>
                ) : (
                  t('session.timeline.notYet')
                )}
              </p>
              {step.id === 'cancelled' ? (
                <SessionCancellationNote session={session} className="mt-1 text-sm" />
              ) : null}
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}

function SessionView({
  session,
  group,
  profile,
}: {
  session: ClassSession;
  group: GroupWithSessionState;
  profile: SectionQuery<Teacher>;
}) {
  const { t, i18n } = useTranslation('teacherWorkspace');
  const language = i18n.resolvedLanguage ?? i18n.language;
  const [cancelling, setCancelling] = useState(false);
  const time = (iso: string) =>
    formatTimeInZone(iso, language, BUSINESS_TIME_ZONE, { zoneName: false });
  const range = t('schedule.range', {
    ns: 'groups',
    start: time(session.scheduledStart),
    end: time(session.scheduledEnd),
  });
  const live = session.status === 'OPEN' || session.status === 'IN_PROGRESS';
  const cancellable = canCancelSession(session, profile.data?.id ?? null);
  const role = sessionRoleOf(session, profile.data?.id ?? null);

  return (
    <PageContainer>
      <PageHeader
        title={formatCalendarDate(session.occurrenceDate, language)}
        meta={
          <>
            <span className="text-sm font-medium text-primary">{t('session.role')}</span>
            {live ? <LiveBadge label={t('sessionState.OPEN', { ns: 'groups' })} /> : null}
            {role === 'substitute' ? <Badge tone="primary">{t('substitute.badge')}</Badge> : null}
          </>
        }
        description={`${group.name} · ${range}`}
        actions={
          cancellable ? (
            <Button variant="danger-outline" onClick={() => setCancelling(true)}>
              <Ban aria-hidden className="size-4" />
              {t('session.cancel.open')}
            </Button>
          ) : null
        }
      />

      {role === 'substitute' ? (
        <Alert tone="info" className="mb-6" title={t('substitute.youCoverTitle')}>
          {t('substitute.youCover')}
        </Alert>
      ) : role === 'replaced' ? (
        <Alert tone="warning" className="mb-6" title={t('substitute.replacedTitle')}>
          {t('substitute.replaced')}
        </Alert>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-5">
        <section
          aria-labelledby="teacher-session-details"
          className="min-w-0 rounded-2xl border border-border bg-surface p-5 shadow-card sm:p-6 lg:col-span-3"
        >
          <h2 id="teacher-session-details" className="mb-4 text-lg font-semibold">
            {t('session.details')}
          </h2>
          <dl className="grid gap-5 sm:grid-cols-2">
            <Fact icon={UsersRound} label={t('session.fields.group')}>
              <Link
                to={TEACHER_AREA_ROUTES.group(group.id, 'sessions')}
                className="rounded-sm text-primary hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
              >
                {group.name}
              </Link>
            </Fact>
            <Fact icon={CalendarDays} label={t('session.fields.date')}>
              <time dateTime={session.occurrenceDate}>
                {formatCalendarDate(session.occurrenceDate, language, 'medium')}
              </time>
            </Fact>
            <Fact icon={Clock3} label={t('session.fields.time')}>
              <span className="tabular-nums">{range}</span>
            </Fact>
            <Fact icon={CircleDot} label={t('session.fields.status')}>
              <span className="flex flex-col items-start gap-1">
                <ClassSessionBadge status={session.status} />
                <SessionCancellationNote session={session} />
              </span>
            </Fact>
          </dl>
          <p className="mt-5 text-xs text-pretty text-muted-foreground">
            {t('session.zone', { zone: BUSINESS_TIME_ZONE })}
          </p>
        </section>
        <div className="min-w-0 lg:col-span-2">
          <Timeline session={session} language={language} />
        </div>
      </div>

      <SessionRecords session={session} group={group} profile={profile} language={language} />

      {/* Kept while open: a refusal reloads the session, and the dialog must still say why. */}
      {cancellable || cancelling ? (
        <CancelSessionDialog
          session={session}
          groupName={group.name}
          open={cancelling}
          onOpenChange={setCancelling}
        />
      ) : null}
    </PageContainer>
  );
}

/**
 * One class session of one of the Teacher's groups (`GET /sessions/{id}`), with
 * its group (`GET /groups/{id}`). The assigned Teacher may cancel it while it
 * is OPEN or IN_PROGRESS (`POST /sessions/{id}/cancel`), and records the
 * attendance there (§36). A session the API
 * refuses, of another group than the address names, or of another school, is
 * not shown.
 */
export default function TeacherSessionPage() {
  const { t } = useTranslation('teacherWorkspace');
  const { groupId = '', sessionId = '' } = useParams();
  const schoolId = useActiveSchoolId();
  const group = useTeacherGroup(groupId);
  const session = useTeacherSession(groupId, sessionId);
  const profile = useMyTeacherProfile();

  if (
    schoolId === null ||
    isRecordUnavailable(session.error) ||
    isRecordUnavailable(group.error) ||
    (session.data && (session.data.groupId !== groupId || session.data.schoolId !== schoolId)) ||
    (group.data && group.data.schoolId !== schoolId)
  ) {
    return (
      <UnavailableRecord
        title={t('session.unavailableTitle')}
        description={t('session.unavailableDescription')}
        backTo={TEACHER_AREA_ROUTES.group(groupId, 'sessions')}
        backLabel={t('session.backToGroup')}
      />
    );
  }

  if (session.data && group.data) {
    return <SessionView session={session.data} group={group.data} profile={profile} />;
  }
  if (session.isError) return <RecordLoadError title={t('session.error')} query={session} />;
  if (group.isError) {
    return <RecordLoadError title={t('details.error', { ns: 'groups' })} query={group} />;
  }

  return (
    <PageContainer>
      <div role="status" className="space-y-6">
        <span className="sr-only">{t('dashboard.loading')}</span>
        <Skeleton className="h-9 w-72" />
        <div className="grid gap-6 lg:grid-cols-5">
          <Skeleton className="h-56 rounded-2xl lg:col-span-3" />
          <Skeleton className="h-56 rounded-2xl lg:col-span-2" />
        </div>
      </div>
    </PageContainer>
  );
}
