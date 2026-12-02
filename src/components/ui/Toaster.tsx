import { CircleAlert, CircleCheck, Info, X, type LucideIcon } from 'lucide-react';
import { Toast } from 'radix-ui';
import { useTranslation } from 'react-i18next';

import { cn } from '@/lib/utils/cn';
import { useToastStore, type ToastTone } from '@/stores/toast.store';

const ICONS: Record<ToastTone, { icon: LucideIcon; className: string }> = {
  success: { icon: CircleCheck, className: 'text-success' },
  info: { icon: Info, className: 'text-primary' },
  danger: { icon: CircleAlert, className: 'text-destructive' },
};

/**
 * Renders the toast queue (`stores/toast.store.ts`). Mounted once in AppProviders.
 * Announced politely to screen readers; pauses on hover and focus.
 */
export function Toaster() {
  const { t } = useTranslation();
  const toasts = useToastStore((state) => state.toasts);
  const dismiss = useToastStore((state) => state.dismiss);

  return (
    <Toast.Provider duration={5000} swipeDirection="down" label={t('toast.label')}>
      {toasts.map((item) => {
        const { icon: Icon, className } = ICONS[item.tone];
        return (
          <Toast.Root
            key={item.id}
            type={item.tone === 'danger' ? 'foreground' : 'background'}
            onOpenChange={(open) => !open && dismiss(item.id)}
            className="flex items-start gap-3 rounded-xl border border-border bg-surface-raised p-4 shadow-overlay data-[state=closed]:animate-fade-out data-[state=open]:animate-pop-in data-[swipe=end]:animate-fade-out"
          >
            <Icon aria-hidden className={cn('mt-0.5 size-[1.125rem] shrink-0', className)} />
            <div className="min-w-0 flex-1">
              <Toast.Title className="text-sm font-semibold">{item.title}</Toast.Title>
              {item.description ? (
                <Toast.Description className="mt-0.5 text-sm text-muted-foreground">
                  {item.description}
                </Toast.Description>
              ) : null}
            </div>
            <Toast.Close
              aria-label={t('actions.close')}
              className="-me-1 -mt-1 flex size-7 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            >
              <X aria-hidden className="size-4" />
            </Toast.Close>
          </Toast.Root>
        );
      })}
      <Toast.Viewport className="fixed inset-x-3 bottom-3 z-[60] flex flex-col gap-2 outline-none sm:inset-x-auto sm:end-6 sm:bottom-6 sm:w-[24rem]" />
    </Toast.Provider>
  );
}
