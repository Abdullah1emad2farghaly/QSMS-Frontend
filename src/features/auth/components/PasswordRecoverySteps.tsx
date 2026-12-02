import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { Alert, Button, FormField, Input, PasswordInput } from '@/components/ui';
import { getErrorMessage } from '@/lib/api';
import { hasErrorCode } from '@/lib/axios';
import { applyServerFieldErrors, fieldErrorMessage, zodResolver } from '@/lib/forms';

import { useRequestRecovery, useResetPassword, useVerifyRecovery } from '../hooks/useAuthMutations';
import {
  recoveryOtpSchema,
  recoveryPhoneSchema,
  resetPasswordSchema,
  type RecoveryOtpInput,
  type RecoveryOtpValues,
  type RecoveryPhoneInput,
  type RecoveryPhoneValues,
  type ResetPasswordFormValues,
} from '../schemas/credentials.schema';

/** Seconds left until `deadline` (epoch ms), updated every second. */
function useCountdown(deadline: number | null): number {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (deadline === null) return undefined;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [deadline]);

  return deadline === null ? 0 : Math.max(0, Math.ceil((deadline - now) / 1000));
}

function formatDuration(totalSeconds: number): string {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${seconds.toString().padStart(2, '0')}`;
}

/* ------------------------------------------------------------------ Step 1 */

export function RecoveryPhoneStep({
  defaultPhone,
  onSent,
}: {
  defaultPhone: string;
  onSent: (phone: string, expiresInSeconds: number) => void;
}) {
  const { t } = useTranslation('auth');
  const request = useRequestRecovery();
  const form = useForm<RecoveryPhoneInput, unknown, RecoveryPhoneValues>({
    resolver: zodResolver(recoveryPhoneSchema),
    defaultValues: { phone: defaultPhone },
    mode: 'onTouched',
  });

  const onSubmit = form.handleSubmit(({ phone }) => {
    request.mutate(phone, {
      onSuccess: (result) => onSent(phone, result.expiresInSeconds),
      onError: (error) => applyServerFieldErrors(error, form.setError, { fields: ['phone'] }),
    });
  });

  return (
    <form onSubmit={(event) => void onSubmit(event)} noValidate className="space-y-5">
      {request.error ? <Alert tone="danger">{getErrorMessage(request.error)}</Alert> : null}
      <FormField
        label={t('fields.phone')}
        hint={t('recovery.phoneHint')}
        error={fieldErrorMessage(form.formState.errors.phone)}
        required
      >
        {(control) => (
          <Input
            {...control}
            {...form.register('phone')}
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            dir="ltr"
            className="text-start"
            placeholder={t('fields.phonePlaceholder')}
          />
        )}
      </FormField>
      <Button type="submit" size="lg" fullWidth loading={request.isPending}>
        {t('recovery.sendCode')}
      </Button>
    </form>
  );
}

/* ------------------------------------------------------------------ Step 2 */

export function RecoveryOtpStep({
  phone,
  expiresAt,
  onResent,
  onVerified,
  onChangePhone,
}: {
  phone: string;
  /** When the current code expires (epoch ms). */
  expiresAt: number;
  onResent: (expiresInSeconds: number) => void;
  onVerified: (resetToken: string) => void;
  onChangePhone: () => void;
}) {
  const { t } = useTranslation('auth');
  const verify = useVerifyRecovery();
  const resend = useRequestRecovery();
  const secondsLeft = useCountdown(expiresAt);

  const form = useForm<RecoveryOtpInput, unknown, RecoveryOtpValues>({
    resolver: zodResolver(recoveryOtpSchema),
    defaultValues: { otp: '' },
    mode: 'onSubmit',
  });

  const onSubmit = form.handleSubmit(({ otp }) => {
    verify.mutate(
      { phone, otp },
      {
        onSuccess: (result) => onVerified(result.resetToken),
        onError: (error) => {
          if (hasErrorCode(error, 'OTP_INVALID')) {
            form.setError(
              'otp',
              { type: 'OTP_INVALID', message: getErrorMessage(error) },
              { shouldFocus: true },
            );
          } else {
            applyServerFieldErrors(error, form.setError, { fields: ['otp'] });
          }
        },
      },
    );
  });

  const verifyBanner =
    verify.error && !hasErrorCode(verify.error, 'OTP_INVALID')
      ? getErrorMessage(verify.error)
      : null;

  return (
    <form onSubmit={(event) => void onSubmit(event)} noValidate className="space-y-5">
      <p className="text-sm text-muted-foreground">
        {t('recovery.codeSentTo')}{' '}
        <bdi dir="ltr" className="font-medium text-foreground">
          {phone}
        </bdi>
      </p>

      {verifyBanner ? <Alert tone="danger">{verifyBanner}</Alert> : null}
      {resend.error ? <Alert tone="danger">{getErrorMessage(resend.error)}</Alert> : null}
      {resend.isSuccess && !resend.error ? (
        <Alert tone="success">{t('recovery.codeResent')}</Alert>
      ) : null}

      <FormField
        label={t('fields.otp')}
        hint={
          secondsLeft > 0
            ? t('recovery.codeExpiresIn', { time: formatDuration(secondsLeft) })
            : t('recovery.codeExpired')
        }
        error={fieldErrorMessage(form.formState.errors.otp)}
        required
      >
        {(control) => (
          <Input
            {...control}
            {...form.register('otp')}
            inputMode="numeric"
            autoComplete="one-time-code"
            dir="ltr"
            autoFocus
            className="text-start text-lg tracking-[0.3em] tabular-nums"
          />
        )}
      </FormField>

      <Button
        type="submit"
        size="lg"
        fullWidth
        loading={verify.isPending}
        disabled={secondsLeft === 0}
      >
        {t('recovery.verifyCode')}
      </Button>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button variant="link" onClick={onChangePhone}>
          {t('recovery.changePhone')}
        </Button>
        <Button
          variant="link"
          loading={resend.isPending}
          onClick={() =>
            resend.mutate(phone, {
              onSuccess: (result) => {
                form.reset({ otp: '' });
                verify.reset();
                onResent(result.expiresInSeconds);
              },
            })
          }
        >
          {t('recovery.resendCode')}
        </Button>
      </div>
    </form>
  );
}

/* ------------------------------------------------------------------ Step 3 */

export function RecoveryResetStep({
  resetToken,
  onDone,
  onRestart,
}: {
  resetToken: string;
  onDone: () => void;
  onRestart: () => void;
}) {
  const { t } = useTranslation('auth');
  const reset = useResetPassword();
  const form = useForm<ResetPasswordFormValues>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { newPassword: '', confirmPassword: '' },
    mode: 'onTouched',
  });
  const { errors } = form.formState;

  const onSubmit = form.handleSubmit(({ newPassword }) => {
    reset.mutate(
      { resetToken, newPassword },
      {
        onSuccess: onDone,
        onError: (error) =>
          applyServerFieldErrors(error, form.setError, {
            fields: ['newPassword'],
            codeFields: { INVALID_PASSWORD: 'newPassword' },
          }),
      },
    );
  });

  const tokenInvalid = hasErrorCode(reset.error, 'RESET_TOKEN_INVALID');

  return (
    <form onSubmit={(event) => void onSubmit(event)} noValidate className="space-y-5">
      {tokenInvalid ? (
        <Alert
          tone="warning"
          action={
            <Button variant="secondary" size="sm" onClick={onRestart}>
              {t('recovery.startOver')}
            </Button>
          }
        >
          {getErrorMessage(reset.error)}
        </Alert>
      ) : reset.error && !hasErrorCode(reset.error, 'INVALID_PASSWORD') ? (
        <Alert tone="danger">{getErrorMessage(reset.error)}</Alert>
      ) : null}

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
            autoFocus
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

      <Alert tone="info">{t('recovery.allDevicesNote')}</Alert>

      <Button type="submit" size="lg" fullWidth loading={reset.isPending} disabled={tokenInvalid}>
        {t('recovery.setPassword')}
      </Button>
    </form>
  );
}
