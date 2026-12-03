import { UserRoundX } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { ErrorState } from '@/components/feedback';
import { PageContainer } from '@/components/shared';
import { AUTH_ROUTES } from '@/features/auth';

const linkClassName =
  'inline-flex h-11 items-center rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary-hover focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none';

/**
 * The Parent area cannot be shown, and nothing of it is: `GET /parents/me`
 * answered `403 ACCESS_DENIED` or `404 PARENT_NOT_FOUND` (no Parent record
 * for this account). Other 401/403 codes are the global auth bridge's.
 */
export function ParentUnavailable() {
  const { t } = useTranslation('parentPortal');

  return (
    <PageContainer>
      <ErrorState
        fullScreen={false}
        icon={UserRoundX}
        title={t('dashboard.unavailable.title')}
        description={t('dashboard.unavailable.description')}
        action={
          <Link to={AUTH_ROUTES.ACCOUNT} className={linkClassName}>
            {t('dashboard.unavailable.account')}
          </Link>
        }
      />
    </PageContainer>
  );
}
