import { RefreshCw } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { PageContainer, PageHeader } from '@/components/shared';
import { Button } from '@/components/ui';
import { useAuth } from '@/features/auth';
import { formatDateTime, formatRelativeTime } from '@/lib/utils/format-date';

import { KeyFigures } from '../components/dashboard/KeyFigures';
import { PendingRequestsPanel } from '../components/dashboard/PendingRequestsPanel';
import { RecentActivityPanel } from '../components/dashboard/RecentActivityPanel';
import { SchoolStatusBreakdown } from '../components/dashboard/SchoolStatusBreakdown';
import { ShortcutsPanel } from '../components/dashboard/ShortcutsPanel';
import { OrganizationUnavailable } from '../components/OrganizationUnavailable';
import { useActiveOrganization } from '../hooks/useActiveOrganization';
import {
  useDashboardCounts,
  useOrganizationStatistics,
  useRefreshDashboard,
} from '../hooks/useDashboard';
import { isOrganizationUnavailable } from '../utils/organization-errors';

/**
 * Home of the Organization Manager: a summary of the ACTIVE organization only.
 * Each section has its own query (keyed by the organization id), so one slow
 * or failing endpoint never blanks the others, and a failure is never shown as 0.
 */
export default function OrganizationDashboardPage() {
  const { t, i18n } = useTranslation('organization');
  const language = i18n.resolvedLanguage ?? i18n.language;
  const { session } = useAuth();
  const organization = useActiveOrganization();
  const counts = useDashboardCounts();
  const statistics = useOrganizationStatistics();
  const { refresh, isRefreshing } = useRefreshDashboard();

  if (isOrganizationUnavailable(organization.error) || isOrganizationUnavailable(counts.error)) {
    return <OrganizationUnavailable />;
  }

  // The confirmed session already names the organization; the API's name wins once loaded.
  const name = organization.data?.name ?? session?.activeEntity?.name ?? t('dashboard.title');
  const updatedAt = Math.max(counts.dataUpdatedAt, statistics.dataUpdatedAt);

  return (
    <PageContainer>
      <PageHeader
        title={name}
        description={t('dashboard.description')}
        actions={
          <div className="flex items-center gap-3">
            {updatedAt > 0 ? (
              <span
                className="text-xs text-muted-foreground"
                title={formatDateTime(new Date(updatedAt).toISOString(), language)}
              >
                {t('dashboard.updated', {
                  time: formatRelativeTime(new Date(updatedAt).toISOString(), language),
                })}
              </span>
            ) : null}
            <Button
              variant="secondary"
              size="sm"
              onClick={() => void refresh()}
              loading={isRefreshing}
            >
              {isRefreshing ? null : <RefreshCw aria-hidden className="size-3.5" />}
              {t('dashboard.refresh')}
            </Button>
          </div>
        }
      />

      <div className="space-y-6">
        <KeyFigures counts={counts} statistics={statistics} />
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="grid lg:col-span-7">
            <SchoolStatusBreakdown />
          </div>
          <div className="grid lg:col-span-5">
            <PendingRequestsPanel />
          </div>
          <div className="grid lg:col-span-7">
            <RecentActivityPanel />
          </div>
          <div className="grid lg:col-span-5">
            <ShortcutsPanel />
          </div>
        </div>
      </div>
    </PageContainer>
  );
}
