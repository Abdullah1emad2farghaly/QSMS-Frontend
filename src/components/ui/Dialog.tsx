import { X } from 'lucide-react';
import { Dialog as RadixDialog } from 'radix-ui';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { cn } from '@/lib/utils/cn';

const overlayClassName =
  'fixed inset-0 z-50 bg-foreground/30 backdrop-blur-[2px] data-[state=closed]:animate-fade-out data-[state=open]:animate-fade-in dark:bg-black/60';

interface DialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  /** Visible description; also announced when the dialog opens. */
  description?: ReactNode;
  children?: ReactNode;
  /** Action row, laid out end-aligned on desktop and stacked on phones. */
  footer?: ReactNode;
  className?: string;
  /**
   * The whole screen on phones (a task done step by step, such as recording a
   * result) instead of a bottom sheet; centred from `sm` up either way.
   */
  fullScreenOnPhone?: boolean;
}

/**
 * Modal dialog for forms and details. For a yes/no decision use ConfirmDialog.
 * A bottom sheet on phones (or the whole screen), centred from `sm` up.
 */
export function Dialog({
  open,
  onOpenChange,
  title,
  description,
  children,
  footer,
  className,
  fullScreenOnPhone = false,
}: DialogProps) {
  const { t } = useTranslation();

  return (
    <RadixDialog.Root open={open} onOpenChange={onOpenChange}>
      <RadixDialog.Portal>
        <RadixDialog.Overlay className={overlayClassName} />
        <RadixDialog.Content
          className={cn(
            'fixed inset-x-0 bottom-0 z-50 flex max-h-[92dvh] flex-col rounded-t-2xl border border-border bg-surface shadow-overlay',
            'data-[state=closed]:animate-pop-out data-[state=open]:animate-pop-in',
            'sm:inset-x-4 sm:top-1/2 sm:bottom-auto sm:mx-auto sm:max-w-lg sm:-translate-y-1/2 sm:rounded-2xl',
            fullScreenOnPhone &&
              'max-sm:top-0 max-sm:h-dvh max-sm:max-h-dvh max-sm:rounded-none max-sm:border-0',
            className,
          )}
          {...(description ? {} : { 'aria-describedby': undefined })}
        >
          <div
            className={cn(
              'flex items-start justify-between gap-4 px-6 pt-6',
              fullScreenOnPhone && 'max-sm:px-4 max-sm:pt-[max(1rem,env(safe-area-inset-top))]',
            )}
          >
            <div className="min-w-0 space-y-1.5">
              <RadixDialog.Title className="text-lg font-semibold">{title}</RadixDialog.Title>
              {description ? (
                <RadixDialog.Description className="text-sm text-muted-foreground">
                  {description}
                </RadixDialog.Description>
              ) : null}
            </div>
            <RadixDialog.Close
              aria-label={t('actions.close')}
              className="-me-2 -mt-1 flex size-9 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            >
              <X aria-hidden className="size-4" />
            </RadixDialog.Close>
          </div>
          {children ? (
            <div
              className={cn(
                'min-h-0 flex-1 overflow-y-auto px-6 pt-4 pb-2',
                fullScreenOnPhone && 'max-sm:px-4',
              )}
            >
              {children}
            </div>
          ) : null}
          {footer ? (
            <div
              className={cn(
                'flex flex-col-reverse gap-2 px-6 pt-4 pb-6 sm:flex-row sm:justify-end',
                fullScreenOnPhone &&
                  'max-sm:border-t max-sm:border-border max-sm:px-4 max-sm:pt-3 max-sm:pb-[max(0.75rem,env(safe-area-inset-bottom))]',
              )}
            >
              {footer}
            </div>
          ) : (
            <div className="pb-4" />
          )}
        </RadixDialog.Content>
      </RadixDialog.Portal>
    </RadixDialog.Root>
  );
}

interface SheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Accessible name of the panel (visually hidden). */
  title: string;
  children: ReactNode;
  className?: string;
}

/**
 * Panel sliding in from the inline-start edge (left in English, right in
 * Arabic). Used for the mobile navigation drawer; focus is trapped while open.
 */
export function Sheet({ open, onOpenChange, title, children, className }: SheetProps) {
  return (
    <RadixDialog.Root open={open} onOpenChange={onOpenChange}>
      <RadixDialog.Portal>
        <RadixDialog.Overlay className={overlayClassName} />
        <RadixDialog.Content
          aria-describedby={undefined}
          className={cn(
            'fixed inset-y-0 start-0 z-50 flex w-[min(20rem,86vw)] flex-col border-e border-border bg-surface shadow-overlay',
            'data-[state=closed]:animate-sheet-out data-[state=open]:animate-sheet-in',
            'rtl:data-[state=closed]:animate-sheet-out-rtl rtl:data-[state=open]:animate-sheet-in-rtl',
            className,
          )}
        >
          <RadixDialog.Title className="sr-only">{title}</RadixDialog.Title>
          {children}
        </RadixDialog.Content>
      </RadixDialog.Portal>
    </RadixDialog.Root>
  );
}
