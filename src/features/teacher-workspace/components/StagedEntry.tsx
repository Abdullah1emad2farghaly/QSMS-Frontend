import { X } from 'lucide-react';
import type { ReactNode } from 'react';

import { Button } from '@/components/ui';

/** An entry the Teacher staged and has not saved yet, with a way to remove it. */
export function StagedEntry({
  label,
  children,
  removeLabel,
  onRemove,
  disabled,
}: {
  label: string;
  children: ReactNode;
  removeLabel: string;
  onRemove: () => void;
  disabled: boolean;
}) {
  return (
    <div className="flex items-start justify-between gap-2 rounded-lg border border-dashed border-primary/50 bg-primary-soft/40 px-3 py-2 text-sm">
      <div className="min-w-0 space-y-0.5">
        <p className="text-xs font-medium text-primary">{label}</p>
        {children}
      </div>
      <Button
        variant="ghost"
        size="sm"
        className="-me-1 shrink-0"
        onClick={onRemove}
        disabled={disabled}
        aria-label={removeLabel}
      >
        <X aria-hidden className="size-3.5" />
      </Button>
    </div>
  );
}
