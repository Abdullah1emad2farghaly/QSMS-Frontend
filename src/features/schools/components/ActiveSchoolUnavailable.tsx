import { School } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { ErrorState } from '@/components/feedback';
import { PageContainer } from '@/components/shared';
import { AUTH_ROUTES } from '@/features/auth';

/**
 * The session's active school can no longer be served (403 `ACCESS_DENIED`,
 * 404 `SCHOOL_NOT_FOUND`, an answer for another school, or no active school):
 * nothing of it is shown, and the user can choose another school.
 */
export function ActiveSchoolUnavailable() {
  const { t } = useTranslation('schools');
  return (
    <PageContainer>
      <ErrorState
        fullScreen={false}
        icon={School}
        title={t('dashboard.unavailableTitle')}
        description={t('dashboard.unavailableDescription')}
        action={
          <Link
            to={`${AUTH_ROUTES.SELECT_CONTEXT}?step=entity`}
            className="inline-flex h-11 items-center rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary-hover focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none"
          >
            {t('dashboard.chooseSchool')}
          </Link>
        }
      />
    </PageContainer>
  );
}
