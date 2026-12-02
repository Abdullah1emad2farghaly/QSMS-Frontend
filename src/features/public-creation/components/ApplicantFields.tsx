import { UserRoundCheck } from 'lucide-react';
import { useFormContext } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { FormField, Input, PasswordInput } from '@/components/ui';
import { fieldErrorMessage } from '@/lib/forms';

import type { ApplicantFormInput } from '../schemas/registration.schema';

interface ApplicantFieldsProps {
  /** Signed out: a new account is created from these details. */
  isGuest: boolean;
}

/**
 * The applicant block shared by both public forms (`applicant.*` in the form).
 * Signed in: the phone is the account's own and cannot be edited (the backend
 * rejects a different one with SCHOOL_APPLICANT_IDENTITY_MISMATCH).
 */
export function ApplicantFields({ isGuest }: ApplicantFieldsProps) {
  const { t } = useTranslation('registration');
  const {
    register,
    formState: { errors },
  } = useFormContext<{ applicant: ApplicantFormInput }>();
  const applicantErrors = errors.applicant;

  return (
    <>
      {isGuest ? (
        <p className="text-sm text-muted-foreground">{t('applicant.guestIntro')}</p>
      ) : (
        <div className="flex gap-3 rounded-lg bg-primary-soft/60 px-4 py-3 text-sm">
          <UserRoundCheck aria-hidden className="mt-0.5 size-[1.125rem] shrink-0 text-primary" />
          <p>{t('applicant.memberIntro')}</p>
        </div>
      )}

      <FormField
        label={t('applicant.name')}
        error={fieldErrorMessage(applicantErrors?.name)}
        required
      >
        {(control) => <Input {...control} {...register('applicant.name')} autoComplete="name" />}
      </FormField>

      <FormField
        label={t('applicant.phone')}
        hint={isGuest ? t('applicant.phoneHint') : undefined}
        error={fieldErrorMessage(applicantErrors?.phone)}
        required
      >
        {(control) => (
          <Input
            {...control}
            {...register('applicant.phone')}
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            dir="ltr"
            readOnly={!isGuest}
            className="text-start"
          />
        )}
      </FormField>

      {isGuest ? (
        <div className="grid gap-5 sm:grid-cols-2">
          <FormField
            label={t('applicant.password')}
            hint={t('passwordPolicy', { ns: 'auth' })}
            error={fieldErrorMessage(applicantErrors?.password)}
            required
          >
            {(control) => (
              <PasswordInput
                {...control}
                {...register('applicant.password')}
                autoComplete="new-password"
              />
            )}
          </FormField>
          <FormField
            label={t('applicant.confirmPassword')}
            error={fieldErrorMessage(applicantErrors?.confirmPassword)}
            required
          >
            {(control) => (
              <PasswordInput
                {...control}
                {...register('applicant.confirmPassword')}
                autoComplete="new-password"
              />
            )}
          </FormField>
        </div>
      ) : null}
    </>
  );
}
