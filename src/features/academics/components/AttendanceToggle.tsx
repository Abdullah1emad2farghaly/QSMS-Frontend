import { Check, LoaderCircle, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { cn } from '@/lib/utils/cn';

import type { AttendanceStatus } from '../types/academics.types';

const CHOICES: { status: AttendanceStatus; icon: typeof Check; on: string }[] = [
  { status: 'PRESENT', icon: Check, on: 'bg-success text-surface border-success' },
  { status: 'ABSENT', icon: X, on: 'bg-destructive text-surface border-destructive' },
];

/**
 * Present / Absent for one subject. Two toggle buttons (`aria-pressed`), so
 * moving the focus never marks anyone; the current status is pressed, and
 * nothing is pressed while the subject is not marked.
 */
export function AttendanceToggle({
  value,
  onChoose,
  label,
  disabled = false,
  pending = false,
}: {
  value: AttendanceStatus | null;
  onChoose: (status: AttendanceStatus) => void;
  /** e.g. "Attendance of Omar Ahmed": names the group of buttons. */
  label: string;
  disabled?: boolean;
  pending?: boolean;
}) {
  const { t } = useTranslation('academics');
  return (
    <div
      role="group"
      aria-label={label}
      aria-busy={pending}
      className="inline-flex shrink-0 gap-1.5"
    >
      {CHOICES.map(({ status, icon: Icon, on }) => {
        const pressed = value === status;
        return (
          <button
            key={status}
            type="button"
            aria-pressed={pressed}
            disabled={disabled || pending}
            onClick={() => onChoose(status)}
            className={cn(
              'inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-sm font-medium transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50 motion-reduce:transition-none',
              pressed
                ? on
                : 'border-input bg-surface text-muted-foreground hover:bg-muted hover:text-foreground',
            )}
          >
            {pending && !pressed ? (
              <LoaderCircle
                aria-hidden
                className="size-4 shrink-0 animate-spin motion-reduce:animate-none"
              />
            ) : (
              <Icon aria-hidden className="size-4 shrink-0" />
            )}
            {t(`attendance.mark.${status}`)}
          </button>
        );
      })}
    </div>
  );
}
