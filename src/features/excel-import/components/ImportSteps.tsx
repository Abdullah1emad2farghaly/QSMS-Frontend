import { Check } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { cn } from '@/lib/utils/cn';

const STEPS = ['template', 'upload', 'review'] as const;
type Step = (typeof STEPS)[number];

/** Where the manager is in the import: template, upload, then review and confirm. */
export function ImportSteps({ current }: { current: Step }) {
  const { t } = useTranslation('excelImport');
  const currentIndex = STEPS.indexOf(current);
  return (
    <ol aria-label={t('steps.label')} className="mb-6 grid grid-cols-3 gap-2">
      {STEPS.map((step, index) => {
        const done = index < currentIndex;
        const active = index === currentIndex;
        return (
          <li
            key={step}
            aria-current={active ? 'step' : undefined}
            className={cn(
              'flex min-w-0 items-center gap-2 rounded-xl border px-3 py-2.5 text-sm',
              active
                ? 'border-primary bg-primary-soft text-foreground'
                : 'border-border bg-surface text-muted-foreground',
            )}
          >
            <span
              aria-hidden
              className={cn(
                'grid size-6 shrink-0 place-items-center rounded-full text-xs font-semibold',
                done || active ? 'bg-primary text-primary-foreground' : 'bg-muted',
              )}
            >
              {done ? <Check className="size-3.5" /> : index + 1}
            </span>
            <span className="min-w-0 truncate font-medium">{t(`steps.${step}`)}</span>
          </li>
        );
      })}
    </ol>
  );
}
