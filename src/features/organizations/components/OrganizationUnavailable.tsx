import { Building2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { ErrorState } from '@/components/feedback';
import { PageContainer } from '@/components/shared';
import { AUTH_ROUTES } from '@/features/auth';

/** Whole-page message with a way to choose another organization. */
export function OrganizationUnavailable() {
  const { t } = useTranslation('organization');
  return (
    <PageContainer>
      <ErrorState
        fullScreen={false}
        icon={Building2}
        title={t('profile.unavailableTitle')}
        description={t('profile.unavailableDescription')}
        action={
          <Link
            to={`${AUTH_ROUTES.SELECT_CONTEXT}?step=entity`}
            className="inline-flex h-11 items-center rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary-hover focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none"
          >
            {t('profile.chooseOrganization')}
          </Link>
        }
      />
    </PageContainer>
  );
}
