import { useTranslation } from 'react-i18next';

import { PageContainer } from '@/components/shared';
import { useAuth } from '@/features/auth';
import { hasErrorCode } from '@/lib/axios';

import { MyChildrenSection } from '../components/MyChildrenSection';
import { ParentDetailsSection } from '../components/ParentDetailsSection';
import { ParentUnavailable } from '../components/ParentUnavailable';
import { ParentWelcome } from '../components/ParentWelcome';
import {
  useMyChildren,
  useMyParentProfile,
  useRefreshParentDashboard,
} from '../hooks/useParentDashboard';

/**
 * `GET /parents/me` refused (`403 ACCESS_DENIED`) or found no Parent record
 * (`404 PARENT_NOT_FOUND`): this account has nothing to show here. Other
 * 401/403 codes are handled by the global auth bridge (refresh once, or end the session).
 */
function isProfileUnavailable(error: unknown): boolean {
  return hasErrorCode(error, 'ACCESS_DENIED', 'PARENT_NOT_FOUND');
}

/**
 * Home of the Parent: their children and their own record, from the
 * Parent's own endpoints only (`/parents/me`, `/students/mine`). Each section
 * loads, fails and retries on its own; nothing is computed or assumed.
 */
export default function ParentDashboardPage() {
  const { t, i18n } = useTranslation('parentPortal');
  const language = i18n.resolvedLanguage ?? i18n.language;
  const { session } = useAuth();

  const profile = useMyParentProfile();
  const myChildren = useMyChildren();
  const { refresh, isRefreshing } = useRefreshParentDashboard();

  if (profile.isError && profile.data === undefined && isProfileUnavailable(profile.error)) {
    return <ParentUnavailable />;
  }

  const name = profile.data?.name ?? session?.user.fullName ?? t('dashboard.title');

  return (
    <PageContainer>
      <ParentWelcome
        name={name}
        phone={profile.data?.phone ?? null}
        childrenCount={myChildren.data?.length ?? null}
        language={language}
        onRefresh={() => void refresh()}
        refreshing={isRefreshing}
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="min-w-0 lg:col-span-2">
          <MyChildrenSection query={myChildren} language={language} />
        </div>
        <div className="min-w-0">
          <ParentDetailsSection query={profile} language={language} />
        </div>
      </div>
    </PageContainer>
  );
}
