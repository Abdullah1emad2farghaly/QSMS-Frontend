import { ArrowLeft } from 'lucide-react';
import { useEffect, useRef, type FormEvent, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { Button, Stepper, type StepDefinition } from '@/components/ui';

interface WizardFrameProps {
  title: string;
  description: string;
  steps: readonly StepDefinition[];
  current: number;
  /** Banner area above the step (API errors). */
  banner?: ReactNode;
  onBack: () => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  submitting: boolean;
  /** Label of the final action, e.g. "Register organization". */
  submitLabel: string;
  children: ReactNode;
}

/**
 * Multi-step form frame: heading, progress, the current step, and a Back /
 * Continue bar that sticks to the bottom of the screen on phones.
 * Focus moves to the step heading on every step change for keyboard and
 * screen-reader users.
 */
export function WizardFrame({
  title,
  description,
  steps,
  current,
  banner,
  onBack,
  onSubmit,
  submitting,
  submitLabel,
  children,
}: WizardFrameProps) {
  const { t } = useTranslation('registration');
  const stepHeading = useRef<HTMLHeadingElement>(null);
  const isLast = current === steps.length - 1;
  const firstRender = useRef(true);

  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    stepHeading.current?.focus();
  }, [current]);

  return (
    <div>
      <div className="mb-8 space-y-2">
        <h1 className="text-[1.75rem] leading-tight font-semibold tracking-tight text-balance">
          {title}
        </h1>
        <p className="text-pretty text-muted-foreground">{description}</p>
      </div>

      <Stepper steps={steps} current={current} className="mb-8" />

      <form onSubmit={onSubmit} noValidate>
        <section
          key={current}
          aria-labelledby="wizard-step-heading"
          className="animate-step-in rounded-2xl border border-border bg-surface p-5 shadow-card sm:p-7"
        >
          <h2
            id="wizard-step-heading"
            ref={stepHeading}
            tabIndex={-1}
            className="mb-6 text-lg font-semibold outline-none"
          >
            {steps[current]?.label}
          </h2>
          {banner ? <div className="mb-6 space-y-3">{banner}</div> : null}
          <div className="space-y-5">{children}</div>
        </section>

        <div className="sticky bottom-0 z-10 -mx-4 mt-6 flex items-center justify-between gap-3 border-t border-border bg-background/95 px-4 py-3 backdrop-blur sm:static sm:mx-0 sm:border-0 sm:bg-transparent sm:p-0 sm:backdrop-blur-none">
          {current > 0 ? (
            <Button variant="ghost" onClick={onBack} disabled={submitting}>
              <ArrowLeft aria-hidden className="size-4 rtl:rotate-180" />
              {t('wizard.back')}
            </Button>
          ) : (
            <span />
          )}
          <Button type="submit" size="lg" loading={submitting} className="min-w-[9rem]">
            {isLast ? submitLabel : t('wizard.continue')}
          </Button>
        </div>
      </form>
    </div>
  );
}
