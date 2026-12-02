import { School, UserRoundX } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { ErrorState } from '@/components/feedback';
import { PageContainer } from '@/components/shared';
import { AUTH_ROUTES } from '@/features/auth';

const linkClassName =
  'inline-flex h-11 items-center rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary-hover focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none';

/**
 * The Teacher area cannot be shown, and nothing of it is:
 * - `school`: no active school, or the profile no longer lists it among the
 *   Teacher's schools; another school can be chosen.
 * - `profile`: `GET /teachers/me` answered 403 or 404 (`TEACHER_NOT_FOUND`).
 */
export function TeachingUnavailable({ reason }: { reason: 'school' | 'profile' }) {
  const { t } = useTranslation('teacherWorkspace');

  return (
    <PageContainer>
      {reason === 'school' ? (
        <ErrorState
          fullScreen={false}
          icon={School}
          title={t('dashboard.unavailable.schoolTitle')}
          description={t('dashboard.unavailable.schoolDescription')}
          action={
            <Link to={`${AUTH_ROUTES.SELECT_CONTEXT}?step=entity`} className={linkClassName}>
              {t('dashboard.unavailable.chooseSchool')}
            </Link>
          }
        />
      ) : (
        <ErrorState
          fullScreen={false}
          icon={UserRoundX}
          title={t('dashboard.unavailable.profileTitle')}
          description={t('dashboard.unavailable.profileDescription')}
          action={
            <Link to={AUTH_ROUTES.ACCOUNT} className={linkClassName}>
              {t('dashboard.unavailable.account')}
            </Link>
          }
        />
      )}
    </PageContainer>
  );
}
