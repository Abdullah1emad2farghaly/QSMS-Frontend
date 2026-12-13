import { Check, Mars, Venus, type LucideIcon } from 'lucide-react';
import { useId } from 'react';
import { useTranslation } from 'react-i18next';

import { cn } from '@/lib/utils/cn';

import { STUDENT_GENDERS, type StudentGender } from '../types/student.types';

const GENDER_ICON: Record<StudentGender, LucideIcon> = { MALE: Mars, FEMALE: Venus };

interface GenderChoiceProps {
  /** The chosen gender, or '' when none is chosen yet. */
  value: string;
  onChange: (value: StudentGender) => void;
  onBlur?: () => void;
  error?: string | undefined;
  hint?: string;
}

/**
 * The student's gender as two large, tappable options (a radio group: arrow
 * keys move between them). Nothing is preselected: the API has no default.
 */
export function GenderChoice({ value, onChange, onBlur, error, hint }: GenderChoiceProps) {
  const { t } = useTranslation('students');
  const name = useId();
  const hintId = `${name}-hint`;
  const errorId = `${name}-error`;
  const describedBy = [error ? errorId : null, hint ? hintId : null].filter(Boolean).join(' ');

  return (
    <fieldset
      aria-describedby={describedBy || undefined}
      aria-invalid={error ? true : undefined}
      className="min-w-0 space-y-1.5"
    >
      <legend className="mb-1.5 text-sm font-medium">{t('fields.gender')}</legend>
      <div className="grid max-w-md grid-cols-2 gap-3">
        {STUDENT_GENDERS.map((gender) => {
          const Icon = GENDER_ICON[gender];
          const selected = value === gender;
          return (
            <label
              key={gender}
              className={cn(
                'flex h-12 cursor-pointer items-center gap-2.5 rounded-xl border bg-surface px-3.5 text-sm font-medium transition-colors',
                'has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring',
                selected
                  ? 'border-primary bg-primary-soft/60 text-primary'
                  : 'border-input hover:border-primary/40',
                error && !selected && 'border-destructive/60',
              )}
            >
              <input
                type="radio"
                name={name}
                value={gender}
                checked={selected}
                onChange={() => onChange(gender)}
                onBlur={onBlur}
                className="sr-only"
              />
              <Icon aria-hidden className="size-4 shrink-0" />
              <span className="flex-1">{t(`gender.${gender}`)}</span>
              <span
                aria-hidden
                className={cn(
                  'flex size-5 shrink-0 items-center justify-center rounded-full border',
                  selected ? 'border-primary bg-primary text-primary-foreground' : 'border-input',
                )}
              >
                {selected ? <Check className="size-3" /> : null}
              </span>
            </label>
          );
        })}
      </div>
      {error ? (
        <p id={errorId} className="text-sm text-destructive">
          {error}
        </p>
      ) : hint ? (
        <p id={hintId} className="text-sm text-muted-foreground">
          {hint}
        </p>
      ) : null}
    </fieldset>
  );
}
