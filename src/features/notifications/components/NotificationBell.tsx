import { ArrowRight, Bell, CheckCheck, Inbox, RotateCw } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { Button, Popover, PopoverContent, PopoverTrigger, Skeleton } from '@/components/ui';
import { SHARED_ROUTES } from '@/constants/routes';
import { getErrorMessage } from '@/lib/api';
import { formatNumber } from '@/lib/utils/format-number';
import { toast } from '@/stores/toast.store';

import { LATEST_COUNT } from '../constants/query-keys';
import {
  useMarkAllRead,
  useMarkRead,
  useNotificationList,
  useUnreadCount,
} from '../hooks/useNotifications';
import { badgeCount } from '../utils/notification-display';
import { NotificationItem } from './NotificationItem';

const LATEST = { page: 1, pageSize: LATEST_COUNT, filter: 'all' } as const;

/**
 * The bell in the app header (every role): the account's unread count, and on
 * opening, its latest notifications with "mark as read" and "mark all as read",
 * and a way to the full page. The latest are read only while the panel is open.
 * The count stays live through `NotificationsRealtime`, mounted at the app's root.
 */
export function NotificationBell() {
  const { t, i18n } = useTranslation('notifications');
  const language = i18n.resolvedLanguage ?? i18n.language;
  const [open, setOpen] = useState(false);
  const unread = useUnreadCount();
  const latest = useNotificationList(LATEST, { enabled: open });
  const markRead = useMarkRead();
  const markAllRead = useMarkAllRead();

  const failed = (error: unknown) => toast.danger(t('errors.action'), getErrorMessage(error));

  const count = unread.data ?? 0;
  const label =
    unread.data === undefined
      ? t('bell.label')
      : t('bell.labelWithCount', { count, formatted: formatNumber(count, language) });

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        aria-label={label}
        className="relative flex size-10 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none data-[state=open]:bg-muted data-[state=open]:text-foreground"
      >
        <Bell aria-hidden className="size-5" />
        {count > 0 ? (
          <span
            aria-hidden
            className="absolute -top-0.5 -end-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-destructive px-1 text-[0.6875rem] leading-none font-semibold text-destructive-foreground tabular-nums ring-2 ring-background"
          >
            {badgeCount(count, (value) => formatNumber(value, language))}
          </span>
        ) : null}
      </PopoverTrigger>
      <PopoverContent
        className="w-[min(24rem,calc(100vw-1.5rem))] p-0"
        aria-label={t('bell.panel')}
      >
        <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
          <p className="text-sm font-semibold">{t('title')}</p>
          {count > 0 ? (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => markAllRead.mutate(undefined, { onError: failed })}
              loading={markAllRead.isPending}
            >
              {markAllRead.isPending ? null : <CheckCheck aria-hidden className="size-3.5" />}
              {t('actions.markAllRead')}
            </Button>
          ) : null}
        </div>

        <div className="max-h-[min(26rem,60dvh)] overflow-y-auto">
          {latest.data === undefined ? (
            latest.isError ? (
              <div className="space-y-3 px-4 py-6 text-center text-sm">
                <p className="font-medium">{t('errors.list')}</p>
                <p className="text-muted-foreground">{getErrorMessage(latest.error)}</p>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => void latest.refetch()}
                  loading={latest.isFetching}
                >
                  {latest.isFetching ? null : <RotateCw aria-hidden className="size-3.5" />}
                  {t('actions.retry', { ns: 'common' })}
                </Button>
              </div>
            ) : (
              <div role="status" className="space-y-3 px-4 py-4">
                <span className="sr-only">{t('loading')}</span>
                {[0, 1, 2].map((row) => (
                  <div key={row} className="flex gap-3">
                    <Skeleton className="size-9 shrink-0 rounded-full" />
                    <div className="flex-1 space-y-2">
                      <Skeleton className="h-4 w-3/4" />
                      <Skeleton className="h-3 w-1/2" />
                    </div>
                  </div>
                ))}
              </div>
            )
          ) : latest.data.items.length === 0 ? (
            <div className="flex flex-col items-center gap-2 px-4 py-10 text-center">
              <Inbox aria-hidden className="size-8 text-muted-foreground" />
              <p className="text-sm font-medium">{t('empty.allTitle')}</p>
              <p className="text-sm text-muted-foreground">{t('empty.allDescription')}</p>
            </div>
          ) : (
            <ul aria-label={t('bell.latest')} className="divide-y divide-border">
              {latest.data.items.map((notification) => (
                <NotificationItem
                  key={notification.id}
                  notification={notification}
                  language={language}
                  variant="compact"
                  onMarkRead={(id) => markRead.mutate(id, { onError: failed })}
                  busy={markRead.isPending && markRead.variables === notification.id}
                />
              ))}
            </ul>
          )}
        </div>

        <div className="border-t border-border p-2">
          <Link
            to={SHARED_ROUTES.NOTIFICATIONS}
            onClick={() => setOpen(false)}
            className="flex h-10 items-center justify-center gap-1.5 rounded-lg text-sm font-medium text-primary hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          >
            {t('bell.seeAll')}
            <ArrowRight aria-hidden className="size-4 rtl:rotate-180" />
          </Link>
        </div>
      </PopoverContent>
    </Popover>
  );
}
