import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { AuthShell } from '@/components/shared';
import { Alert } from '@/components/ui';
import { SHARED_ROUTES } from '@/constants/routes';

import { AuthHeading } from '../components/AuthHeading';
import { LoginForm } from '../components/LoginForm';
import { useAuth } from '../hooks/useAuth';
import type { SignOutReason } from '../types/auth.types';

const REASON_TONE: Record<SignOutReason, 'info' | 'warning' | 'success'> = {
  logout: 'success',
  'session-expired': 'warning',
  'account-inactive': 'warning',
  'password-reset': 'success',
  'other-device': 'info',
};

export default function LoginPage() {
  const { t } = useTranslation('auth');
  const { signOutReason } = useAuth();

  return (
    <AuthShell>
      <AuthHeading title={t('login.title')} description={t('login.description')} />

      {signOutReason ? (
        <Alert tone={REASON_TONE[signOutReason]} className="mb-6">
          {t(`signOutReasons.${signOutReason}` as const)}
        </Alert>
      ) : null}

      <LoginForm />

      <div className="mt-10 border-t border-border pt-6">
        <p className="text-sm text-muted-foreground">{t('login.registerPrompt')}</p>
        <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2">
          {/* Organizations are created by the QSMS team: visitors are sent to its contact details. */}
          <Link
            to={`${SHARED_ROUTES.HOME}#contact`}
            className="text-sm font-medium text-primary underline-offset-4 hover:underline"
          >
            {t('login.contactForOrganization')}
          </Link>
          <Link
            to={SHARED_ROUTES.SUBMIT_SCHOOL}
            className="text-sm font-medium text-primary underline-offset-4 hover:underline"
          >
            {t('login.submitSchool')}
          </Link>
        </div>
      </div>
    </AuthShell>
  );
}
