import { CalendarDays, Users } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useParams } from 'react-router';

import { QueryContent } from '@/components/feedback';
import { PageContainer, ProfileHeader, ReportLink, UnavailableRecord } from '@/components/shared';
import { Skeleton, Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui';
import { HISTORY_SORTS, type HistorySort } from '@/features/academics';
import { StudentStatusBadge, type StudentWithGroup } from '@/features/students';
import { useListSearchParams } from '@/hooks/useListSearchParams';
import { hasErrorCode } from '@/lib/axios';
import { formatCalendarDate } from '@/lib/utils/format-date';

import { ChildAttendanceTab } from '../components/ChildAttendanceTab';
import { ChildDetailsSection } from '../components/ChildDetailsSection';
import { ChildEvaluationsTab } from '../components/ChildEvaluationsTab';
import { ChildExamsTab } from '../components/ChildExamsTab';
import { ChildGroupSection } from '../components/ChildGroupSection';
import { ChildStudyTab } from '../components/ChildStudyTab';
import { PARENT_AREA_ROUTES } from '../constants/routes';
import { useChild } from '../hooks/useChild';

const TABS = [
  'overview',
  'attendance',
  'memorization',
  'revision',
  'evaluations',
  'exams',
] as const;
type Tab = (typeof TABS)[number];
const isTab = (value: string | null): value is Tab =>
  value !== null && (TABS as readonly string[]).includes(value);

function ChildSkeleton() {
  const { t } = useTranslation('parentPortal');
  return (
    <div role="status" className="space-y-6">
      <span className="sr-only">{t('dashboard.loading')}</span>
      <Skeleton className="h-44 w-full rounded-2xl" />
      <div className="grid gap-6 lg:grid-cols-2">
        <Skeleton className="h-56 w-full rounded-2xl" />
        <Skeleton className="h-56 w-full rounded-2xl" />
      </div>
    </div>
  );
}

/**
 * The child's tabs, kept in the URL (`?tab=attendance`; the overview is the
 * default). Only the open tab is shown, so only its data is read; a history
 * keeps the API's page and sort in the URL too.
 */
function ChildTabs({ child, language }: { child: StudentWithGroup; language: string }) {
  const { t } = useTranslation('parentPortal');
  const { page, sort, get, update } = useListSearchParams<HistorySort>({
    sorts: HISTORY_SORTS,
    defaultSort: '-scheduledStart',
  });
  const requested = get('tab');
  const tab: Tab = isTab(requested) ? requested : 'overview';
  // Each history keeps the API's page and sort; switching tab starts from page 1.
  const paging = {
    page,
    sort,
    onPageChange: (next: number) => update({ page: next }),
    onSortChange: (next: HistorySort) => update({ sort: next }),
  };

  return (
    <Tabs
      value={tab}
      onValueChange={(value) => update({ extra: { tab: value === 'overview' ? null : value } })}
    >
      <TabsList aria-label={t('child.tabsLabel')}>
        {TABS.map((value) => (
          <TabsTrigger key={value} value={value}>
            {t(`child.tabs.${value}`)}
          </TabsTrigger>
        ))}
      </TabsList>
      <TabsContent value="overview" className="pt-4">
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="min-w-0">
            <ChildDetailsSection child={child} language={language} />
          </div>
          <div className="min-w-0">
            <ChildGroupSection
              groupId={child.groupId}
              groupName={child.groupName}
              language={language}
            />
          </div>
        </div>
      </TabsContent>
      <TabsContent value="attendance" className="pt-4">
        <ChildAttendanceTab child={child} {...paging} />
      </TabsContent>
      <TabsContent value="memorization" className="pt-4">
        <ChildStudyTab kind="memorization" child={child} {...paging} />
      </TabsContent>
      <TabsContent value="revision" className="pt-4">
        <ChildStudyTab kind="revision" child={child} {...paging} />
      </TabsContent>
      <TabsContent value="evaluations" className="pt-4">
        <ChildEvaluationsTab child={child} {...paging} />
      </TabsContent>
      <TabsContent value="exams" className="pt-4">
        <ChildExamsTab child={child} {...paging} />
      </TabsContent>
    </Tabs>
  );
}

/**
 * One of the Parent's children (`GET /students/{id}`): the overview (their
 * record, the group they are in now with its Teacher, and its weekly
 * schedule), their attendance, memorization, revision, evaluations and exams. A student
 * who is not the caller's child is refused by the API (`403 ACCESS_DENIED`, or
 * `404 STUDENT_NOT_FOUND`): nothing of it is shown.
 */
export default function ParentChildPage() {
  const { t, i18n } = useTranslation('parentPortal');
  const language = i18n.resolvedLanguage ?? i18n.language;
  const { studentId = '' } = useParams();
  const child = useChild(studentId);

  if (
    child.data === undefined &&
    child.isError &&
    hasErrorCode(child.error, 'ACCESS_DENIED', 'STUDENT_NOT_FOUND')
  ) {
    return (
      <UnavailableRecord
        title={t('child.unavailable.title')}
        description={t('child.unavailable.description')}
        backTo={PARENT_AREA_ROUTES.DASHBOARD}
        backLabel={t('child.unavailable.back')}
      />
    );
  }

  return (
    <PageContainer>
      <QueryContent query={child} errorTitle={t('child.errorTitle')} skeleton={<ChildSkeleton />}>
        {(data) => (
          <>
            <ProfileHeader
              name={data.fullName}
              role={t('child.role')}
              badges={<StudentStatusBadge status={data.status} />}
              facts={[
                {
                  icon: CalendarDays,
                  label: t('child.details.joinDate'),
                  value: (
                    <time dateTime={data.joinDate}>
                      {t('dashboard.children.joined', {
                        date: formatCalendarDate(data.joinDate, language, 'medium'),
                      })}
                    </time>
                  ),
                },
                {
                  icon: Users,
                  label: t('child.group.heading'),
                  value: data.groupName ?? t('dashboard.children.noGroup'),
                },
              ]}
              actions={<ReportLink to={PARENT_AREA_ROUTES.childReport(data.id)} />}
            />
            <ChildTabs child={data} language={language} />
          </>
        )}
      </QueryContent>
    </PageContainer>
  );
}
