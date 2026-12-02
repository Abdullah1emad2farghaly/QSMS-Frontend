import { Archive, BookOpen, Pencil, RotateCw, Users } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useParams, useSearchParams } from 'react-router';

import { PageContainer, PageHeader, ReportLink, UnavailableRecord } from '@/components/shared';
import { Alert, Button, Skeleton, Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui';
import { SurahName } from '@/features/quran';
import { SCHOOL_AREA_ROUTES, useActiveSchoolId } from '@/features/schools';
import { getErrorMessage } from '@/lib/api';
import { formatDate } from '@/lib/utils/format-date';
import { formatNumber } from '@/lib/utils/format-number';

import { ArchiveGroupDialog } from '../components/ArchiveGroupDialog';
import { EditGroupDialog } from '../components/EditGroupDialog';
import { GroupStatusBadge, SessionStateBadge } from '../components/GroupBadges';
import { GroupHistoryTab } from '../components/GroupHistoryTab';
import { GroupTeacherCard } from '../components/GroupTeacherCard';
import { MembersTab } from '../components/MembersTab';
import { ScheduleTab } from '../components/ScheduleTab';
import { SessionsTab } from '../components/SessionsTab';
import { useGroup } from '../hooks/useGroups';
import type { Group } from '../types/group.types';
import { isGroupUnavailable } from '../utils/group-errors';

const TABS = ['students', 'schedule', 'sessions', 'history'] as const;
type Tab = (typeof TABS)[number];
const isTab = (value: string | null): value is Tab => TABS.some((tab) => tab === value);

/** The group's Quran settings, as the API stores them (the surah is named from the Quran structure). */
function QuranSettingsCard({ group }: { group: Group }) {
  const { t } = useTranslation('groups');

  return (
    <section
      aria-labelledby="group-quran"
      className="flex min-w-0 flex-col gap-4 rounded-2xl border border-border bg-surface p-5 shadow-card"
    >
      <div className="flex items-start gap-3">
        <span
          aria-hidden
          className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary"
        >
          <BookOpen className="size-5" />
        </span>
        <div className="min-w-0">
          <h2 id="group-quran" className="text-sm text-muted-foreground">
            {t('details.quranTitle')}
          </h2>
          <p className="text-base font-semibold break-words">
            <SurahName number={group.startingSurah} />
          </p>
          <p className="text-xs text-muted-foreground">{t('fields.startingSurah')}</p>
        </div>
      </div>
      <dl className="grid grid-cols-2 gap-3 text-sm">
        <div className="min-w-0">
          <dt className="text-xs text-muted-foreground">{t('fields.learningMode')}</dt>
          <dd className="font-medium">{t(`learningMode.${group.learningMode}.label`)}</dd>
        </div>
        <div className="min-w-0">
          <dt className="text-xs text-muted-foreground">{t('fields.progression')}</dt>
          <dd className="font-medium">{t(`progression.${group.progression}.label`)}</dd>
        </div>
      </dl>
    </section>
  );
}

function StudentsCountCard({ group, language }: { group: Group; language: string }) {
  const { t } = useTranslation('groups');
  return (
    <section
      aria-labelledby="group-students-count"
      className="flex min-w-0 items-start gap-3 rounded-2xl border border-border bg-surface p-5 shadow-card"
    >
      <span
        aria-hidden
        className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-muted text-muted-foreground"
      >
        <Users className="size-5" />
      </span>
      <div className="min-w-0">
        <h2 id="group-students-count" className="text-sm text-muted-foreground">
          {t('details.studentsNow')}
        </h2>
        <p className="text-3xl leading-tight font-semibold tracking-tight tabular-nums">
          {formatNumber(group.studentsCount, language)}
        </p>
        <p className="text-xs text-muted-foreground">
          {t('details.createdOn', { date: formatDate(group.createdAt, language) })}
        </p>
      </div>
    </section>
  );
}

function GroupDetails({ group }: { group: Group }) {
  const { t, i18n } = useTranslation('groups');
  const language = i18n.resolvedLanguage ?? i18n.language;
  const [searchParams, setSearchParams] = useSearchParams();
  const requested = searchParams.get('tab');
  const tab: Tab = isTab(requested) ? requested : 'students';
  const [dialog, setDialog] = useState<'edit' | 'archive' | null>(null);
  const active = group.status === 'ACTIVE';

  const selectTab = (value: string) => {
    if (!isTab(value)) return;
    setSearchParams(
      (current) => {
        const next = new URLSearchParams(current);
        if (value === 'students') next.delete('tab');
        else next.set('tab', value);
        return next;
      },
      { replace: true },
    );
  };

  return (
    <PageContainer>
      <PageHeader
        title={group.name}
        meta={
          <>
            <GroupStatusBadge status={group.status} />
            {group.sessionState === 'OPEN' ? (
              <>
                <SessionStateBadge state="OPEN" />
                {tab === 'sessions' ? null : (
                  <button
                    type="button"
                    onClick={() => selectTab('sessions')}
                    className="text-sm font-medium text-primary hover:underline focus-visible:rounded-sm focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                  >
                    {t('details.viewSessions')}
                  </button>
                )}
              </>
            ) : null}
          </>
        }
        actions={
          <>
            <ReportLink to={SCHOOL_AREA_ROUTES.reportOn('group', group.id)} />
            {active ? (
              <>
                <Button variant="secondary" onClick={() => setDialog('edit')}>
                  <Pencil aria-hidden className="size-4" />
                  {t('edit.open')}
                </Button>
                <Button variant="danger-outline" onClick={() => setDialog('archive')}>
                  <Archive aria-hidden className="size-4" />
                  {t('archive.open')}
                </Button>
              </>
            ) : null}
          </>
        }
      />

      <div className="space-y-6">
        {active ? null : <Alert tone="info">{t('details.archivedNotice')}</Alert>}

        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          <GroupTeacherCard group={group} />
          <QuranSettingsCard group={group} />
          <StudentsCountCard group={group} language={language} />
        </div>

        <Tabs value={tab} onValueChange={selectTab}>
          <TabsList aria-label={t('details.tabsLabel')}>
            <TabsTrigger value="students" badge={formatNumber(group.studentsCount, language)}>
              {t('details.tabs.students')}
            </TabsTrigger>
            <TabsTrigger value="schedule">{t('details.tabs.schedule')}</TabsTrigger>
            <TabsTrigger value="sessions">{t('details.tabs.sessions')}</TabsTrigger>
            <TabsTrigger value="history">{t('details.tabs.history')}</TabsTrigger>
          </TabsList>
          <TabsContent value="students">
            <MembersTab group={group} />
          </TabsContent>
          <TabsContent value="schedule">
            <ScheduleTab group={group} />
          </TabsContent>
          <TabsContent value="sessions">
            <SessionsTab group={group} />
          </TabsContent>
          <TabsContent value="history">
            <GroupHistoryTab group={group} />
          </TabsContent>
        </Tabs>
      </div>

      {active ? (
        <>
          <EditGroupDialog
            group={group}
            open={dialog === 'edit'}
            onOpenChange={(open) => setDialog(open ? 'edit' : null)}
          />
          <ArchiveGroupDialog
            group={group}
            open={dialog === 'archive'}
            onOpenChange={(open) => setDialog(open ? 'archive' : null)}
          />
        </>
      ) : null}
    </PageContainer>
  );
}

/**
 * One group of the active school (`GET /groups/{id}`): its Teacher, its Quran
 * settings, and in tabs its students, weekly schedule, class sessions and
 * history. A group the API refuses, or one of another school (the API also
 * serves the caller's other schools), is not shown.
 */
export default function GroupDetailsPage() {
  const { t } = useTranslation('groups');
  const { groupId = '' } = useParams();
  const schoolId = useActiveSchoolId();
  const group = useGroup(groupId);

  const unavailable = (
    <UnavailableRecord
      title={t('details.unavailableTitle')}
      description={t('details.unavailableDescription')}
      backTo={SCHOOL_AREA_ROUTES.GROUPS}
      backLabel={t('details.backToList')}
    />
  );

  if (schoolId === null || isGroupUnavailable(group.error)) return unavailable;
  if (group.data && group.data.schoolId !== schoolId) return unavailable;
  if (group.data) return <GroupDetails group={group.data} />;

  if (group.isError) {
    return (
      <PageContainer>
        <Alert
          tone="danger"
          title={t('details.error')}
          action={
            <Button
              variant="secondary"
              size="sm"
              loading={group.isFetching}
              onClick={() => void group.refetch()}
            >
              {group.isFetching ? null : <RotateCw aria-hidden className="size-3.5" />}
              {t('actions.retry', { ns: 'common' })}
            </Button>
          }
        >
          {getErrorMessage(group.error)}
        </Alert>
      </PageContainer>
    );
  }

  return (
    <PageContainer>
      <div role="status" className="space-y-6">
        <span className="sr-only">{t('loading')}</span>
        <Skeleton className="h-8 w-full max-w-72" />
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          <Skeleton className="h-36 rounded-2xl" />
          <Skeleton className="h-36 rounded-2xl" />
          <Skeleton className="h-36 rounded-2xl" />
        </div>
        <Skeleton className="h-64 rounded-2xl" />
      </div>
    </PageContainer>
  );
}
