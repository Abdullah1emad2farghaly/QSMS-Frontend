import { CircleAlert } from 'lucide-react';
import { useId, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { cn } from '@/lib/utils/cn';

export interface FieldControlProps {
  id: string;
  'aria-describedby': string | undefined;
  'aria-invalid': boolean | undefined;
  'aria-required': boolean | undefined;
}

interface FormFieldProps {
  label: ReactNode;
  /** Helper text under the control; replaced visually (not semantically) by the error. */
  hint?: ReactNode;
  error?: string | undefined;
  required?: boolean;
  /** Shows "Optional" next to the label. */
  optional?: boolean;
  className?: string;
  /** Receives the props that wire the control to its label, hint and error. */
  children: (control: FieldControlProps) => ReactNode;
}

/** Label + control + hint + inline error, with accessible wiring. */
export function FormField({
  label,
  hint,
  error,
  required,
  optional,
  className,
  children,
}: FormFieldProps) {
  const { t } = useTranslation();
  const id = useId();
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const describedBy = [error ? errorId : null, hint ? hintId : null].filter(Boolean).join(' ');

  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <label htmlFor={id} className="flex items-baseline gap-2 text-sm font-medium text-foreground">
        {label}
        {optional ? (
          <span className="text-xs font-normal text-muted-foreground">{t('form.optional')}</span>
        ) : null}
      </label>

      {children({
        id,
        'aria-describedby': describedBy || undefined,
        'aria-invalid': error ? true : undefined,
        'aria-required': required || undefined,
      })}

      {error ? (
        <p id={errorId} className="flex items-start gap-1.5 text-sm text-destructive">
          <CircleAlert aria-hidden className="mt-0.5 size-3.5 shrink-0" />
          <span>{error}</span>
        </p>
      ) : null}
      {hint ? (
        <p id={hintId} className={cn('text-sm text-muted-foreground', error && 'sr-only')}>
          {hint}
        </p>
      ) : null}
    </div>
  );
}
