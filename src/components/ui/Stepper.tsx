import { Check } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { cn } from '@/lib/utils/cn';

export interface StepDefinition {
  id: string;
  label: string;
}

interface StepperProps {
  steps: readonly StepDefinition[];
  /** Zero-based index of the current step. */
  current: number;
  className?: string;
}

/**
 * Progress through a multi-step form. Compact bar on small screens,
 * full labelled sequence from `sm` up. Steps are not clickable on purpose:
 * moving forward always goes through validation.
 */
export function Stepper({ steps, current, className }: StepperProps) {
  const { t } = useTranslation();
  const currentStep = steps[current];
  const progress = steps.length > 1 ? (current / (steps.length - 1)) * 100 : 100;

  return (
    <nav aria-label={t('stepper.label')} className={className}>
      <div className="sm:hidden">
        <p className="text-sm text-muted-foreground">
          {t('stepper.position', { current: current + 1, total: steps.length })}
        </p>
        <p className="mt-0.5 font-semibold">{currentStep?.label}</p>
        <div className="mt-3 h-1 overflow-hidden rounded-full bg-muted">
          <div
            className="h-full rounded-full bg-primary transition-[width] duration-300 motion-reduce:transition-none"
            style={{ width: `${Math.max(progress, 6)}%` }}
          />
        </div>
      </div>

      <ol className="hidden items-center gap-2 sm:flex">
        {steps.map((step, index) => {
          const state = index < current ? 'done' : index === current ? 'current' : 'upcoming';
          return (
            <li key={step.id} className="flex min-w-0 flex-1 items-center gap-2 last:flex-none">
              <span
                aria-current={state === 'current' ? 'step' : undefined}
                className="flex min-w-0 items-center gap-2.5"
              >
                <span
                  className={cn(
                    'flex size-7 shrink-0 items-center justify-center rounded-full border text-xs font-semibold tabular-nums transition-colors',
                    state === 'done' && 'border-primary bg-primary text-primary-foreground',
                    state === 'current' && 'border-primary bg-primary-soft text-primary',
                    state === 'upcoming' && 'border-border text-muted-foreground',
                  )}
                >
                  {state === 'done' ? <Check aria-hidden className="size-3.5" /> : index + 1}
                </span>
                <span
                  className={cn(
                    'truncate text-sm',
                    state === 'current' ? 'font-semibold text-foreground' : 'text-muted-foreground',
                  )}
                >
                  {step.label}
                  {state === 'done' ? (
                    <span className="sr-only"> ({t('stepper.completed')})</span>
                  ) : null}
                </span>
              </span>
              {index < steps.length - 1 ? (
                <span
                  aria-hidden
                  className={cn(
                    'h-px min-w-4 flex-1',
                    index < current ? 'bg-primary' : 'bg-border',
                  )}
                />
              ) : null}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
