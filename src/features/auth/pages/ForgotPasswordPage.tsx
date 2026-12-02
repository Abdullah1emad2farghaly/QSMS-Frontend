import { CircleCheck } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { AuthShell } from '@/components/shared';
import { Stepper } from '@/components/ui';

import { AuthHeading } from '../components/AuthHeading';
import {
  RecoveryOtpStep,
  RecoveryPhoneStep,
  RecoveryResetStep,
} from '../components/PasswordRecoverySteps';
import { AUTH_ROUTES } from '../constants/routes';

type RecoveryState =
  | { step: 'phone'; phone: string }
  | { step: 'otp'; phone: string; expiresAt: number }
  | { step: 'reset'; phone: string; resetToken: string }
  | { step: 'done' };

const STEP_INDEX = { phone: 0, otp: 1, reset: 2, done: 3 } as const;

/**
 * Password recovery: phone → one-time code → new password.
 * The reset token lives only in this component's memory and is single-use.
 */
export default function ForgotPasswordPage() {
  const { t } = useTranslation('auth');
  const [state, setState] = useState<RecoveryState>({ step: 'phone', phone: '' });

  const steps = [
    { id: 'phone', label: t('recovery.steps.phone') },
    { id: 'otp', label: t('recovery.steps.code') },
    { id: 'reset', label: t('recovery.steps.password') },
  ];

  if (state.step === 'done') {
    return (
      <AuthShell>
        <div className="animate-step-in">
          <CircleCheck aria-hidden className="mb-5 size-10 text-success" />
          <AuthHeading
            title={t('recovery.doneTitle')}
            description={t('recovery.doneDescription')}
          />
          <Link
            to={AUTH_ROUTES.LOGIN}
            className="inline-flex h-12 w-full items-center justify-center rounded-lg bg-primary px-5 font-medium text-primary-foreground hover:bg-primary-hover focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none"
          >
            {t('recovery.goToLogin')}
          </Link>
        </div>
      </AuthShell>
    );
  }

  return (
    <AuthShell>
      <AuthHeading
        title={t('recovery.title')}
        description={t(`recovery.descriptions.${state.step}` as const)}
      />
      <Stepper steps={steps} current={STEP_INDEX[state.step]} className="mb-8" />

      <div key={state.step} className="animate-step-in">
        {state.step === 'phone' ? (
          <RecoveryPhoneStep
            defaultPhone={state.phone}
            onSent={(phone, expiresInSeconds) =>
              setState({ step: 'otp', phone, expiresAt: Date.now() + expiresInSeconds * 1000 })
            }
          />
        ) : null}

        {state.step === 'otp' ? (
          <RecoveryOtpStep
            phone={state.phone}
            expiresAt={state.expiresAt}
            onResent={(expiresInSeconds) =>
              setState({ ...state, expiresAt: Date.now() + expiresInSeconds * 1000 })
            }
            onVerified={(resetToken) => setState({ step: 'reset', phone: state.phone, resetToken })}
            onChangePhone={() => setState({ step: 'phone', phone: state.phone })}
          />
        ) : null}

        {state.step === 'reset' ? (
          <RecoveryResetStep
            resetToken={state.resetToken}
            onDone={() => setState({ step: 'done' })}
            onRestart={() => setState({ step: 'phone', phone: state.phone })}
          />
        ) : null}
      </div>

      <p className="mt-8 text-sm text-muted-foreground">
        <Link
          to={AUTH_ROUTES.LOGIN}
          className="font-medium text-primary underline-offset-4 hover:underline"
        >
          {t('recovery.backToLogin')}
        </Link>
      </p>
    </AuthShell>
  );
}
