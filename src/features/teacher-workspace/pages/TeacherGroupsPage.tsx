import { useTranslation } from 'react-i18next';

import { PageContainer, PageHeader } from '@/components/shared';
import { formatNumber } from '@/lib/utils/format-number';

import { GroupCards, GroupsSkeleton } from '../components/MyGroupsSection';
import { QueryContent } from '../components/QueryContent';
import { useMyGroups, useMySchedule } from '../hooks/useTeacherDashboard';

/**
 * The Teacher's ACTIVE groups at the active school (`GET /groups/mine`, every
 * page, kept to the school), each with its weekly times
 * (`GET /group-schedules/mine`) and opening its page. The list refreshes every
 * minute for `sessionState`.
 */
export default function TeacherGroupsPage() {
  const { t, i18n } = useTranslation('teacherWorkspace');
  const language = i18n.resolvedLanguage ?? i18n.language;
  const groups = useMyGroups();
  const schedule = useMySchedule();

  return (
    <PageContainer>
      <PageHeader
        title={t('dashboard.groups.heading')}
        description={t('dashboard.groups.description')}
        meta={
          groups.data ? (
            <span className="text-sm text-muted-foreground">
              {t('groupsPage.count', {
                count: groups.data.length,
                formatted: formatNumber(groups.data.length, language),
              })}
            </span>
          ) : null
        }
      />
      <QueryContent
        query={groups}
        errorTitle={t('dashboard.groups.errorTitle')}
        skeleton={<GroupsSkeleton />}
      >
        {(items) => <GroupCards groups={items} schedule={schedule.data} language={language} />}
      </QueryContent>
    </PageContainer>
  );
}
