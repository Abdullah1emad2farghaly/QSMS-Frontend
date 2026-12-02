import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { Alert, Button, FormField, Input, PasswordInput } from '@/components/ui';
import { getErrorMessage } from '@/lib/api';
import { hasErrorCode } from '@/lib/axios';
import { applyServerFieldErrors, fieldErrorMessage, zodResolver } from '@/lib/forms';

import { AUTH_ROUTES } from '../constants/routes';
import { useLogin } from '../hooks/useAuthMutations';
import {
  loginSchema,
  type LoginFormInput,
  type LoginFormValues,
} from '../schemas/credentials.schema';

function readMaxSessions(details: unknown): number | null {
  if (typeof details !== 'object' || details === null || !('maxActiveSessions' in details)) {
    return null;
  }
  return typeof details.maxActiveSessions === 'number' ? details.maxActiveSessions : null;
}

/**
 * Phone + password sign-in. A successful login updates the auth store and
 * GuestOnlyRoute moves the user on (role/entity selection or the requested page).
 */
export function LoginForm() {
  const { t } = useTranslation('auth');
  const login = useLogin();

  const form = useForm<LoginFormInput, unknown, LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { phone: '', password: '' },
    mode: 'onTouched',
  });
  const { errors } = form.formState;

  const onSubmit = form.handleSubmit((values) => {
    login.mutate(values, {
      onError: (error) => {
        applyServerFieldErrors(error, form.setError, { fields: ['phone', 'password'] });
        if (hasErrorCode(error, 'INVALID_CREDENTIALS')) {
          form.resetField('password', { keepError: false });
          form.setFocus('password');
        }
      },
    });
  });

  const error = login.error;
  const sessionLimit = hasErrorCode(error, 'SESSION_LIMIT_REACHED');

  return (
    <form onSubmit={(event) => void onSubmit(event)} noValidate className="space-y-5">
      {error && !sessionLimit ? <Alert tone="danger">{getErrorMessage(error)}</Alert> : null}

      {sessionLimit ? (
        <Alert
          tone="warning"
          title={t('login.sessionLimitTitle')}
          action={
            <Link
              to={AUTH_ROUTES.FORGOT_PASSWORD}
              className="text-sm font-medium text-primary underline-offset-4 hover:underline"
            >
              {t('login.sessionLimitAction')}
            </Link>
          }
        >
          {t('login.sessionLimitBody', { count: readMaxSessions(error.details) ?? 3 })}
        </Alert>
      ) : null}

      <FormField label={t('fields.phone')} error={fieldErrorMessage(errors.phone)} required>
        {(control) => (
          <Input
            {...control}
            {...form.register('phone')}
            type="tel"
            inputMode="tel"
            autoComplete="username"
            dir="ltr"
            className="text-start"
            placeholder={t('fields.phonePlaceholder')}
          />
        )}
      </FormField>

      <FormField label={t('fields.password')} error={fieldErrorMessage(errors.password)} required>
        {(control) => (
          <PasswordInput
            {...control}
            {...form.register('password')}
            autoComplete="current-password"
          />
        )}
      </FormField>

      <div className="flex justify-end">
        <Link
          to={AUTH_ROUTES.FORGOT_PASSWORD}
          className="rounded-sm text-sm font-medium text-primary underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        >
          {t('login.forgotPassword')}
        </Link>
      </div>

      <Button type="submit" size="lg" fullWidth loading={login.isPending}>
        {login.isPending ? t('login.submitting') : t('login.submit')}
      </Button>
    </form>
  );
}
