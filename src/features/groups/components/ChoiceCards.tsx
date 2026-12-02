import { Check } from 'lucide-react';
import { useId } from 'react';

import { cn } from '@/lib/utils/cn';

export interface Choice<TValue extends string> {
  value: TValue;
  label: string;
  description: string;
}

interface ChoiceCardsProps<TValue extends string> {
  legend: string;
  choices: readonly Choice<TValue>[];
  value: TValue | null;
  onChange: (value: TValue) => void;
  error?: string | undefined;
  name: string;
}

/**
 * A required single choice shown as cards (a radio group: arrows move between
 * them). Nothing is preselected: the API defines no default.
 */
export function ChoiceCards<TValue extends string>({
  legend,
  choices,
  value,
  onChange,
  error,
  name,
}: ChoiceCardsProps<TValue>) {
  const errorId = useId();
  return (
    <fieldset aria-describedby={error ? errorId : undefined} className="min-w-0 space-y-2">
      <legend className="text-sm font-medium">{legend}</legend>
      <div className="grid gap-3 sm:grid-cols-2">
        {choices.map((choice) => {
          const selected = choice.value === value;
          return (
            <label
              key={choice.value}
              className={cn(
                'relative flex cursor-pointer flex-col gap-1 rounded-xl border bg-surface p-4 transition-colors',
                'has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring',
                selected
                  ? 'border-primary bg-primary-soft/50'
                  : 'border-input hover:border-primary/40',
                error && !value && 'border-destructive/60',
              )}
            >
              <input
                type="radio"
                name={name}
                value={choice.value}
                checked={selected}
                onChange={() => onChange(choice.value)}
                className="sr-only"
              />
              <span className="flex items-center justify-between gap-2 text-sm font-semibold">
                {choice.label}
                <span
                  aria-hidden
                  className={cn(
                    'flex size-5 shrink-0 items-center justify-center rounded-full border',
                    selected ? 'border-primary bg-primary text-primary-foreground' : 'border-input',
                  )}
                >
                  {selected ? <Check className="size-3" /> : null}
                </span>
              </span>
              <span className="text-sm text-pretty text-muted-foreground">
                {choice.description}
              </span>
            </label>
          );
        })}
      </div>
      {error ? (
        <p id={errorId} className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
    </fieldset>
  );
}
