import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate, useSearchParams } from 'react-router';

import { AuthShell } from '@/components/shared';
import { Alert, Button, FormField, PasswordInput } from '@/components/ui';
import { getErrorMessage } from '@/lib/api';
import { hasErrorCode } from '@/lib/axios';
import { applyServerFieldErrors, fieldErrorMessage, zodResolver } from '@/lib/forms';

import { AccountChip } from '../components/AccountChip';
import { AuthHeading } from '../components/AuthHeading';
import { AUTH_ROUTES } from '../constants/routes';
import { useAuth } from '../hooks/useAuth';
import { useChangePassword, useLogout } from '../hooks/useAuthMutations';
import { changePasswordSchema, type ChangePasswordFormValues } from '../schemas/credentials.schema';
import { useAuthStore } from '../stores/auth.store';
import { destinationAfterAuth, sanitizeRedirect } from '../utils/auth-flow';

const FIELD_CODES = {
  CURRENT_PASSWORD_INCORRECT: 'currentPassword',
  INVALID_PASSWORD: 'newPassword',
  NEW_PASSWORD_SAME_AS_CURRENT: 'newPassword',
} as const;

/**
 * Change password. Also the mandatory first-login step: while
 * `mustChangePassword` is true the backend refuses everything else (403).
 * A successful change signs out every OTHER device; this session stays.
 */
export default function ChangePasswordPage() {
  const { t } = useTranslation('auth');
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { session } = useAuth();
  const forced = session?.mustChangePassword ?? false;
  const change = useChangePassword();
  const logout = useLogout();

  const form = useForm<ChangePasswordFormValues>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: { currentPassword: '', newPassword: '', confirmPassword: '' },
    mode: 'onTouched',
  });
  const { errors } = form.formState;

  const onSubmit = form.handleSubmit(({ currentPassword, newPassword }) => {
    change.mutate(
      { currentPassword, newPassword },
      {
        onSuccess: () => {
          form.reset();
          if (forced) {
            const next = useAuthStore.getState().session;
            const redirect = sanitizeRedirect(searchParams.get('redirect'));
            if (next) void navigate(destinationAfterAuth(next, redirect), { replace: true });
          }
        },
        onError: (error) =>
          applyServerFieldErrors(error, form.setError, {
            fields: ['currentPassword', 'newPassword'],
            codeFields: FIELD_CODES,
          }),
      },
    );
  });

  const fieldError = hasErrorCode(change.error, ...Object.keys(FIELD_CODES));

  return (
    <AuthShell headerExtra={<AccountChip />}>
      <AuthHeading
        title={forced ? t('changePassword.forcedTitle') : t('changePassword.title')}
        description={
          forced ? t('changePassword.forcedDescription') : t('changePassword.description')
        }
      />

      {change.isSuccess ? (
        <Alert tone="success" className="mb-6" title={t('changePassword.successTitle')}>
          {t('changePassword.successDescription')}
        </Alert>
      ) : null}
      {change.error && !fieldError ? (
        <Alert tone="danger" className="mb-6">
          {getErrorMessage(change.error)}
        </Alert>
      ) : null}

      <form onSubmit={(event) => void onSubmit(event)} noValidate className="space-y-5">
        <FormField
          label={t('fields.currentPassword')}
          error={fieldErrorMessage(errors.currentPassword)}
          required
        >
          {(control) => (
            <PasswordInput
              {...control}
              {...form.register('currentPassword')}
              autoComplete="current-password"
            />
          )}
        </FormField>
        <FormField
          label={t('fields.newPassword')}
          hint={t('passwordPolicy')}
          error={fieldErrorMessage(errors.newPassword)}
          required
        >
          {(control) => (
            <PasswordInput
              {...control}
              {...form.register('newPassword')}
              autoComplete="new-password"
            />
          )}
        </FormField>
        <FormField
          label={t('fields.confirmPassword')}
          error={fieldErrorMessage(errors.confirmPassword)}
          required
        >
          {(control) => (
            <PasswordInput
              {...control}
              {...form.register('confirmPassword')}
              autoComplete="new-password"
            />
          )}
        </FormField>

        <p className="text-sm text-muted-foreground">{t('changePassword.otherDevicesNote')}</p>

        <Button type="submit" size="lg" fullWidth loading={change.isPending}>
          {t('changePassword.submit')}
        </Button>
      </form>

      <div className="mt-8 border-t border-border pt-6">
        {forced ? (
          <Button
            variant="ghost"
            size="sm"
            loading={logout.isPending}
            onClick={() => logout.mutate()}
          >
            {t('account.signOut')}
          </Button>
        ) : (
          <Link
            to={AUTH_ROUTES.ACCOUNT}
            className="text-sm font-medium text-primary underline-offset-4 hover:underline"
          >
            {t('account.backToAccount')}
          </Link>
        )}
      </div>
    </AuthShell>
  );
}
