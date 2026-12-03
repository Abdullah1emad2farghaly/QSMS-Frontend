import { Check, Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { Button, Tooltip } from '@/components/ui';
import { cn } from '@/lib/utils/cn';
import { formatDateTime, formatRelativeTime } from '@/lib/utils/format-date';

import type { AppNotification } from '../types/notifications.types';
import { notificationIcon } from '../utils/notification-display';

interface NotificationItemProps {
  notification: AppNotification;
  language: string;
  /** `compact` for the header list (the text clamped), `full` for the page. */
  variant: 'compact' | 'full';
  onMarkRead?: (id: string) => void;
  onDelete?: (id: string) => void;
  /** An action on THIS notification is running. */
  busy?: boolean;
}

/**
 * One notification as the API rendered it: its title and text (in the
 * language of the account when it was created: `dir="auto"`), when it came,
 * whether it is unread, and its actions. Nothing is rewritten here.
 */
export function NotificationItem({
  notification,
  language,
  variant,
  onMarkRead,
  onDelete,
  busy = false,
}: NotificationItemProps) {
  const { t } = useTranslation('notifications');
  const unread = notification.readAt === null;
  const Icon = notificationIcon(notification.type);

  return (
    <li
      className={cn(
        'relative flex gap-3',
        variant === 'compact'
          ? 'px-4 py-3'
          : 'rounded-2xl border border-border bg-surface px-4 py-3.5 shadow-card sm:px-5',
        unread &&
          (variant === 'compact' ? 'bg-primary-soft/40' : 'border-primary/30 bg-primary-soft/30'),
      )}
    >
      <span
        aria-hidden
        className={cn(
          'flex size-9 shrink-0 items-center justify-center rounded-full',
          unread ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground',
        )}
      >
        <Icon className="size-4" />
      </span>

      <div className="min-w-0 flex-1 space-y-1">
        <div className="flex items-start justify-between gap-2">
          {unread ? <span className="sr-only">{`${t('item.unread')} `}</span> : null}
          <p
            dir="auto"
            className={cn(
              'min-w-0 flex-1 text-sm break-words',
              unread ? 'font-semibold' : 'font-medium text-foreground/90',
            )}
          >
            {notification.title}
          </p>
          {unread ? (
            <span aria-hidden className="mt-1.5 size-2 shrink-0 rounded-full bg-primary" />
          ) : null}
        </div>
        {notification.body ? (
          <p
            dir="auto"
            className={cn(
              'text-sm break-words text-muted-foreground',
              variant === 'compact' ? 'line-clamp-2' : 'whitespace-pre-line',
            )}
          >
            {notification.body}
          </p>
        ) : null}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
          <time
            dateTime={notification.createdAt}
            title={formatDateTime(notification.createdAt, language)}
            className="text-xs text-muted-foreground"
          >
            {formatRelativeTime(notification.createdAt, language)}
          </time>
          {onMarkRead || onDelete ? (
            <div className="flex items-center gap-1">
              {unread && onMarkRead ? (
                variant === 'compact' ? (
                  <Tooltip content={t('item.markRead')}>
                    <button
                      type="button"
                      onClick={() => onMarkRead(notification.id)}
                      disabled={busy}
                      aria-label={t('item.markReadOf', { title: notification.title })}
                      className="flex size-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:opacity-50"
                    >
                      <Check aria-hidden className="size-4" />
                    </button>
                  </Tooltip>
                ) : (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => onMarkRead(notification.id)}
                    disabled={busy}
                    aria-label={t('item.markReadOf', { title: notification.title })}
                  >
                    <Check aria-hidden className="size-3.5" />
                    {t('item.markRead')}
                  </Button>
                )
              ) : null}
              {onDelete ? (
                <Tooltip content={t('item.delete')}>
                  <button
                    type="button"
                    onClick={() => onDelete(notification.id)}
                    disabled={busy}
                    aria-label={t('item.deleteOf', { title: notification.title })}
                    className="flex size-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-destructive-soft hover:text-destructive focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:opacity-50"
                  >
                    <Trash2 aria-hidden className="size-4" />
                  </button>
                </Tooltip>
              ) : null}
            </div>
          ) : null}
        </div>
      </div>
    </li>
  );
}
