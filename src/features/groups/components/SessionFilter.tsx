import { useId } from 'react';
import { useTranslation } from 'react-i18next';

import { cn } from '@/lib/utils/cn';

import { SESSION_STATES, type SessionState } from '../types/group.types';

type Choice = SessionState | 'ALL';
const CHOICES: readonly Choice[] = ['ALL', ...SESSION_STATES];

/**
 * "Session now" filter of the groups list: any, in session now, or not. A
 * segmented control built on native radio buttons (one tab stop, arrow keys
 * move the choice, the group is named by its legend).
 */
export function SessionFilter({
  value,
  onChange,
}: {
  value: SessionState | null;
  onChange: (value: SessionState | null) => void;
}) {
  const { t } = useTranslation('groups');
  const name = useId();
  const current: Choice = value ?? 'ALL';

  return (
    <fieldset className="flex min-w-0 flex-col gap-1.5">
      <legend className="mb-1.5 text-sm font-medium text-foreground">
        {t('list.filters.session')}
      </legend>
      <div className="grid h-11 grid-cols-3 gap-1 rounded-lg border border-input bg-surface p-1">
        {CHOICES.map((choice) => (
          <label
            key={choice}
            className={cn(
              'relative flex min-w-0 cursor-pointer items-center justify-center gap-1.5 rounded-md px-2 text-sm font-medium transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring motion-reduce:transition-none',
              current === choice
                ? 'bg-primary-soft text-primary'
                : 'text-muted-foreground hover:bg-muted hover:text-foreground',
            )}
          >
            <input
              type="radio"
              name={name}
              value={choice}
              checked={current === choice}
              onChange={() => onChange(choice === 'ALL' ? null : choice)}
              className="sr-only"
            />
            {choice === 'OPEN' ? (
              <span aria-hidden className="relative flex size-2 shrink-0">
                <span className="absolute inline-flex size-full rounded-full bg-success opacity-60 motion-safe:animate-ping" />
                <span className="relative inline-flex size-2 rounded-full bg-success" />
              </span>
            ) : null}
            <span className="truncate">{t(`list.filters.sessionChoice.${choice}`)}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
