import { BookOpen, GraduationCap } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useParams, useSearchParams } from 'react-router';

import { PageContainer, PageHeader, UnavailableRecord } from '@/components/shared';
import { LiveBadge, Skeleton, Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui';
import type { GroupWithSessionState } from '@/features/groups';
import { SurahName } from '@/features/quran';
import { useActiveSchoolId } from '@/features/schools';
import { formatNumber } from '@/lib/utils/format-number';

import { GroupScheduleTab } from '../components/GroupScheduleTab';
import { GroupSessionsTab } from '../components/GroupSessionsTab';
import { GroupStudentsTab } from '../components/GroupStudentsTab';
import { RecordLoadError } from '../components/RecordLoadError';
import { TEACHER_AREA_ROUTES, type TeacherGroupTab } from '../constants/routes';
import { useTeacherGroup } from '../hooks/useTeacherGroup';
import { isRecordUnavailable } from '../utils/session-rules';

const TABS: readonly TeacherGroupTab[] = ['students', 'schedule', 'sessions'];
const isTab = (value: string | null): value is TeacherGroupTab => TABS.some((tab) => tab === value);

/** The group's Quran settings and students now, as the API stores them. */
function GroupFacts({ group, language }: { group: GroupWithSessionState; language: string }) {
  const { t } = useTranslation('teacherWorkspace');
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <section
        aria-labelledby="teacher-group-quran"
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
            <h2 id="teacher-group-quran" className="text-sm text-muted-foreground">
              {t('details.quranTitle', { ns: 'groups' })}
            </h2>
            <p className="text-base font-semibold break-words">
              <SurahName number={group.startingSurah} />
            </p>
            <p className="text-xs text-muted-foreground">
              {t('fields.startingSurah', { ns: 'groups' })}
            </p>
          </div>
        </div>
        <dl className="grid grid-cols-2 gap-3 text-sm">
          <div className="min-w-0">
            <dt className="text-xs text-muted-foreground">
              {t('fields.learningMode', { ns: 'groups' })}
            </dt>
            <dd className="font-medium">
              {t(`learningMode.${group.learningMode}.label`, { ns: 'groups' })}
            </dd>
          </div>
          <div className="min-w-0">
            <dt className="text-xs text-muted-foreground">
              {t('fields.progression', { ns: 'groups' })}
            </dt>
            <dd className="font-medium">
              {t(`progression.${group.progression}.label`, { ns: 'groups' })}
            </dd>
          </div>
        </dl>
      </section>
      <section
        aria-labelledby="teacher-group-students"
        className="flex min-w-0 items-start gap-3 rounded-2xl border border-border bg-surface p-5 shadow-card"
      >
        <span
          aria-hidden
          className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary"
        >
          <GraduationCap className="size-5" />
        </span>
        <div className="min-w-0">
          <h2 id="teacher-group-students" className="text-sm text-muted-foreground">
            {t('details.studentsNow', { ns: 'groups' })}
          </h2>
          <p className="text-3xl leading-tight font-semibold tracking-tight tabular-nums">
            {formatNumber(group.studentsCount, language)}
          </p>
        </div>
      </section>
    </div>
  );
}

function GroupView({ group }: { group: GroupWithSessionState }) {
  const { t, i18n } = useTranslation('teacherWorkspace');
  const language = i18n.resolvedLanguage ?? i18n.language;
  const [searchParams, setSearchParams] = useSearchParams();
  const requested = searchParams.get('tab');
  const tab: TeacherGroupTab = isTab(requested) ? requested : 'students';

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
          group.sessionState === 'OPEN' ? (
            <LiveBadge label={t('sessionState.OPEN', { ns: 'groups' })} />
          ) : null
        }
      />

      <div className="space-y-6">
        <GroupFacts group={group} language={language} />

        <Tabs value={tab} onValueChange={selectTab}>
          <TabsList aria-label={t('details.tabsLabel', { ns: 'groups' })}>
            <TabsTrigger value="students" badge={formatNumber(group.studentsCount, language)}>
              {t('details.tabs.students', { ns: 'groups' })}
            </TabsTrigger>
            <TabsTrigger value="schedule">
              {t('details.tabs.schedule', { ns: 'groups' })}
            </TabsTrigger>
            <TabsTrigger value="sessions">
              {t('details.tabs.sessions', { ns: 'groups' })}
            </TabsTrigger>
          </TabsList>
          <TabsContent value="students">
            <GroupStudentsTab group={group} />
          </TabsContent>
          <TabsContent value="schedule">
            <GroupScheduleTab group={group} />
          </TabsContent>
          <TabsContent value="sessions">
            <GroupSessionsTab group={group} />
          </TabsContent>
        </Tabs>
      </div>
    </PageContainer>
  );
}

/**
 * One of the Teacher's groups (`GET /groups/{id}`, the Teacher's full view;
 * ACTIVE groups only): its Quran settings and, in tabs, its students, weekly
 * schedule and sessions. A group the API refuses, or one of another school
 * (the Teacher may teach in several), is not shown.
 */
export default function TeacherGroupPage() {
  const { t } = useTranslation('teacherWorkspace');
  const { groupId = '' } = useParams();
  const schoolId = useActiveSchoolId();
  const group = useTeacherGroup(groupId);

  if (
    schoolId === null ||
    isRecordUnavailable(group.error) ||
    (group.data && group.data.schoolId !== schoolId)
  ) {
    return (
      <UnavailableRecord
        title={t('group.unavailableTitle')}
        description={t('group.unavailableDescription')}
        backTo={TEACHER_AREA_ROUTES.GROUPS}
        backLabel={t('group.backToGroups')}
      />
    );
  }
  if (group.data) return <GroupView group={group.data} />;
  if (group.isError) {
    return <RecordLoadError title={t('details.error', { ns: 'groups' })} query={group} />;
  }

  return (
    <PageContainer>
      <div role="status" className="space-y-6">
        <span className="sr-only">{t('dashboard.loading')}</span>
        <Skeleton className="h-9 w-64" />
        <div className="grid gap-4 md:grid-cols-2">
          <Skeleton className="h-36 rounded-2xl" />
          <Skeleton className="h-36 rounded-2xl" />
        </div>
        <Skeleton className="h-64 rounded-2xl" />
      </div>
    </PageContainer>
  );
}
