import { BellRing, CheckCheck, Inbox, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router';

import { EmptyState, QueryContent } from '@/components/feedback';
import { PageContainer, PageHeader } from '@/components/shared';
import { Button, ConfirmDialog, Pagination, Skeleton } from '@/components/ui';
import { getErrorMessage } from '@/lib/api';
import { cn } from '@/lib/utils/cn';
import { formatNumber } from '@/lib/utils/format-number';
import { toast } from '@/stores/toast.store';

import { NotificationItem } from '../components/NotificationItem';
import { PushSettings } from '../components/PushSettings';
import { NOTIFICATIONS_PAGE_SIZE } from '../constants/query-keys';
import {
  useClearNotifications,
  useDeleteNotification,
  useMarkAllRead,
  useMarkRead,
  useNotificationList,
  useUnreadCount,
} from '../hooks/useNotifications';
import { NOTIFICATION_FILTERS, type NotificationFilter } from '../types/notifications.types';

function ListSkeleton() {
  const { t } = useTranslation('notifications');
  return (
    <div role="status" className="space-y-3">
      <span className="sr-only">{t('loading')}</span>
      {[0, 1, 2].map((row) => (
        <Skeleton key={row} className="h-24 rounded-2xl" />
      ))}
    </div>
  );
}

/**
 * The account's notifications (every role): all or unread only (`?filter=unread`),
 * newest first, a page at a time (`?page=`), each marked read or deleted on its
 * own, all marked read at once, or all cleared (permanently, after a
 * confirmation); and Web Push for this browser. Every change acts on the
 * account (every device) and is followed by reading the list and count again.
 */
export default function NotificationsPage() {
  const { t, i18n } = useTranslation('notifications');
  const language = i18n.resolvedLanguage ?? i18n.language;
  const [params, setParams] = useSearchParams();
  const filter: NotificationFilter = params.get('filter') === 'unread' ? 'unread' : 'all';
  const parsedPage = Number.parseInt(params.get('page') ?? '', 10);
  const page = Number.isInteger(parsedPage) && parsedPage > 0 ? parsedPage : 1;
  const listParams = useMemo(
    () => ({ page, pageSize: NOTIFICATIONS_PAGE_SIZE, filter }),
    [page, filter],
  );

  const list = useNotificationList(listParams);
  const unread = useUnreadCount();
  const markRead = useMarkRead();
  const markAllRead = useMarkAllRead();
  const remove = useDeleteNotification();
  const clearAll = useClearNotifications();
  const [confirmClear, setConfirmClear] = useState(false);

  const failed = (error: unknown) => toast.danger(t('errors.action'), getErrorMessage(error));
  const setUrl = (next: { filter?: NotificationFilter; page?: number }) =>
    setParams(
      (current) => {
        const search = new URLSearchParams(current);
        const nextFilter = next.filter ?? filter;
        if (nextFilter === 'unread') search.set('filter', 'unread');
        else search.delete('filter');
        const nextPage = next.filter !== undefined ? 1 : (next.page ?? page);
        if (nextPage > 1) search.set('page', String(nextPage));
        else search.delete('page');
        return search;
      },
      { replace: true },
    );

  const unreadCount = unread.data ?? 0;
  const total = list.data?.meta.total;
  const hasAny = filter === 'all' ? (total ?? 0) > 0 : true;
  const busyId = markRead.isPending
    ? markRead.variables
    : remove.isPending
      ? remove.variables
      : undefined;

  return (
    <PageContainer>
      <PageHeader
        title={t('title')}
        description={t('description')}
        actions={
          <>
            <Button
              variant="secondary"
              size="sm"
              disabled={unreadCount === 0}
              loading={markAllRead.isPending}
              onClick={() => markAllRead.mutate(undefined, { onError: failed })}
            >
              {markAllRead.isPending ? null : <CheckCheck aria-hidden className="size-3.5" />}
              {t('actions.markAllRead')}
            </Button>
            <Button
              variant="secondary"
              size="sm"
              disabled={!hasAny || list.data === undefined}
              onClick={() => setConfirmClear(true)}
            >
              <Trash2 aria-hidden className="size-3.5" />
              {t('actions.clearAll')}
            </Button>
          </>
        }
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <section aria-labelledby="notifications-list" className="min-w-0 space-y-4 lg:col-span-2">
          <h2 id="notifications-list" className="sr-only">
            {t('title')}
          </h2>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div
              role="group"
              aria-label={t('filter.label')}
              className="inline-grid grid-cols-2 gap-1 rounded-xl bg-muted p-1"
            >
              {NOTIFICATION_FILTERS.map((value) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={filter === value}
                  onClick={() => setUrl({ filter: value })}
                  className={cn(
                    'h-9 rounded-lg px-4 text-sm font-medium whitespace-nowrap transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none motion-reduce:transition-none',
                    filter === value
                      ? 'bg-surface text-foreground shadow-sm'
                      : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  {value === 'unread' && unread.data !== undefined
                    ? t('filter.unreadCount', { formatted: formatNumber(unreadCount, language) })
                    : t(`filter.${value}`)}
                </button>
              ))}
            </div>
            <p className="text-sm text-muted-foreground" aria-live="polite">
              {total === undefined
                ? null
                : t('count', { count: total, formatted: formatNumber(total, language) })}
            </p>
          </div>

          <QueryContent query={list} errorTitle={t('errors.list')} skeleton={<ListSkeleton />}>
            {(data) =>
              data.items.length === 0 ? (
                <div className="rounded-2xl border border-border bg-surface shadow-card">
                  {filter === 'unread' ? (
                    <EmptyState
                      icon={BellRing}
                      title={t('empty.unreadTitle')}
                      description={t('empty.unreadDescription')}
                    />
                  ) : (
                    <EmptyState
                      icon={Inbox}
                      title={t('empty.allTitle')}
                      description={t('empty.allDescription')}
                    />
                  )}
                </div>
              ) : (
                <div className="space-y-4">
                  <ul
                    aria-label={t(`filter.${filter}`)}
                    className={cn(
                      'space-y-3',
                      list.isPlaceholderData &&
                        'opacity-60 transition-opacity motion-reduce:transition-none',
                    )}
                  >
                    {data.items.map((notification) => (
                      <NotificationItem
                        key={notification.id}
                        notification={notification}
                        language={language}
                        variant="full"
                        onMarkRead={(id) => markRead.mutate(id, { onError: failed })}
                        onDelete={(id) =>
                          remove.mutate(id, {
                            onError: failed,
                            onSuccess: () => toast.success(t('done.deleted')),
                          })
                        }
                        busy={busyId === notification.id}
                      />
                    ))}
                  </ul>
                  <Pagination
                    page={page}
                    totalPages={data.meta.totalPages}
                    total={data.meta.total}
                    disabled={list.isFetching}
                    onPageChange={(next) => setUrl({ page: next })}
                  />
                </div>
              )
            }
          </QueryContent>
        </section>

        <div className="min-w-0">
          <PushSettings />
        </div>
      </div>

      <ConfirmDialog
        open={confirmClear}
        onOpenChange={(open) => {
          setConfirmClear(open);
          if (!open) clearAll.reset();
        }}
        title={t('clear.title')}
        description={t('clear.description')}
        confirmLabel={t('clear.confirm')}
        tone="danger"
        loading={clearAll.isPending}
        onConfirm={() =>
          clearAll.mutate(undefined, {
            onSuccess: () => {
              setConfirmClear(false);
              setUrl({ page: 1 });
              toast.success(t('done.cleared'));
            },
          })
        }
      >
        {clearAll.isError ? (
          <p className="text-sm text-destructive">{getErrorMessage(clearAll.error)}</p>
        ) : null}
      </ConfirmDialog>
    </PageContainer>
  );
}
