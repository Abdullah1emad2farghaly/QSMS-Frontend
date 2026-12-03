import { BellOff, BellRing, MonitorSmartphone } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { DetailSection } from '@/components/shared';
import { Alert, Badge, Button, Skeleton } from '@/components/ui';
import { getErrorMessage } from '@/lib/api';
import { formatDateTime } from '@/lib/utils/format-date';

import { PushPermissionError, usePush, type PushStatus } from '../hooks/usePush';

const STATUS_TONE: Record<PushStatus, 'success' | 'neutral' | 'warning'> = {
  checking: 'neutral',
  unsupported: 'neutral',
  insecure: 'warning',
  'not-configured': 'neutral',
  blocked: 'warning',
  on: 'success',
  off: 'neutral',
};

/**
 * Web Push for THIS browser: what it would do, where it stands (on, off,
 * blocked in the browser, not supported, not set up on the server), the switch,
 * and the browsers subscribed for this account (`GET
 * /notifications/push-subscriptions`: times only, never the endpoints). A
 * subscription belongs to one sign-in and ends with it.
 */
export function PushSettings() {
  const { t, i18n } = useTranslation('notifications');
  const language = i18n.resolvedLanguage ?? i18n.language;
  const { status, subscriptions, enable, disable } = usePush();
  const error = enable.error ?? disable.error;

  const errorMessage =
    error instanceof PushPermissionError
      ? t('push.permissionRefused')
      : error
        ? getErrorMessage(error)
        : null;

  return (
    <DetailSection
      headingId="push-settings"
      title={t('push.title')}
      description={t('push.description')}
    >
      <div className="space-y-4 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2" aria-live="polite">
            {status === 'on' ? (
              <BellRing aria-hidden className="size-4 shrink-0 text-success" />
            ) : (
              <BellOff aria-hidden className="size-4 shrink-0 text-muted-foreground" />
            )}
            <Badge tone={STATUS_TONE[status]}>{t(`push.status.${status}`)}</Badge>
          </div>
          {status === 'on' ? (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => disable.mutate()}
              loading={disable.isPending}
            >
              {t('push.turnOff')}
            </Button>
          ) : status === 'off' ? (
            <Button size="sm" onClick={() => enable.mutate()} loading={enable.isPending}>
              {t('push.turnOn')}
            </Button>
          ) : null}
        </div>

        <p className="text-sm text-pretty text-muted-foreground">{t(`push.explain.${status}`)}</p>

        {errorMessage ? (
          <Alert tone="danger" title={t('push.failed')}>
            {errorMessage}
          </Alert>
        ) : null}

        <div className="space-y-2 border-t border-border pt-4">
          <p className="flex items-center gap-2 text-sm font-medium">
            <MonitorSmartphone aria-hidden className="size-4 text-muted-foreground" />
            {t('push.devices.title')}
          </p>
          {subscriptions.data === undefined ? (
            subscriptions.isError ? (
              <p className="text-sm text-muted-foreground">
                {getErrorMessage(subscriptions.error)}
              </p>
            ) : (
              <Skeleton className="h-10 w-full" />
            )
          ) : subscriptions.data.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t('push.devices.none')}</p>
          ) : (
            <ul aria-label={t('push.devices.title')} className="space-y-2">
              {subscriptions.data.map((item) => (
                <li
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border px-3 py-2 text-sm"
                >
                  <div className="min-w-0 space-y-0.5">
                    <p className="font-medium">
                      {item.isCurrentSession
                        ? t('push.devices.thisSignIn')
                        : t('push.devices.other')}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {t('push.devices.since', { time: formatDateTime(item.createdAt, language) })}
                      {' · '}
                      {item.lastSuccessAt
                        ? t('push.devices.lastDelivered', {
                            time: formatDateTime(item.lastSuccessAt, language),
                          })
                        : t('push.devices.neverDelivered')}
                    </p>
                  </div>
                  {item.isCurrentSession ? (
                    <Badge tone="success">{t('push.devices.current')}</Badge>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
          <p className="text-xs text-pretty text-muted-foreground">{t('push.devices.note')}</p>
        </div>
      </div>
    </DetailSection>
  );
}
