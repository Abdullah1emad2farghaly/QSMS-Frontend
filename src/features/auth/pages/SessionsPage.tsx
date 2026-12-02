import { Monitor, Smartphone } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { AuthShell } from '@/components/shared';
import { Alert, Badge, Button, ConfirmDialog } from '@/components/ui';
import { getErrorMessage } from '@/lib/api';
import { formatDateTime, formatRelativeTime } from '@/lib/utils/format-date';

import { AccountChip } from '../components/AccountChip';
import { AuthHeading } from '../components/AuthHeading';
import { AUTH_ROUTES } from '../constants/routes';
import { useLogoutAll, useRevokeSession, useSessions } from '../hooks/useAuthMutations';
import type { DeviceSession } from '../types/auth.types';

const MOBILE_HINT = /android|iphone|ipad|ios|mobile/i;

/**
 * "My devices": the account's active sessions (at most `maxActiveSessions`, 3).
 * A full account cannot sign in on a 4th device until one is signed out here.
 */
export default function SessionsPage() {
  const { t, i18n } = useTranslation('auth');
  const language = i18n.resolvedLanguage ?? i18n.language;
  const sessions = useSessions();
  const revoke = useRevokeSession();
  const logoutAll = useLogoutAll();
  const [toRevoke, setToRevoke] = useState<DeviceSession | null>(null);
  const [confirmAll, setConfirmAll] = useState(false);

  return (
    <AuthShell width="wide" headerExtra={<AccountChip />}>
      <AuthHeading title={t('sessions.title')} description={t('sessions.description')} />

      {sessions.isPending ? (
        <div role="status" className="space-y-3">
          <span className="sr-only">{t('sessions.loading')}</span>
          {[0, 1].map((row) => (
            <div
              key={row}
              className="h-[5.5rem] animate-pulse rounded-xl bg-muted motion-reduce:animate-none"
            />
          ))}
        </div>
      ) : sessions.isError ? (
        <Alert
          tone="danger"
          action={
            <Button variant="secondary" size="sm" onClick={() => void sessions.refetch()}>
              {t('actions.retry', { ns: 'common' })}
            </Button>
          }
        >
          {getErrorMessage(sessions.error)}
        </Alert>
      ) : sessions.data.items.length === 0 ? (
        <p
          role="status"
          className="rounded-xl border border-dashed border-border px-6 py-10 text-center text-muted-foreground"
        >
          {t('sessions.emptyTitle')}
        </p>
      ) : (
        <>
          <p className="mb-4 text-sm text-muted-foreground">
            {t('sessions.usage', {
              count: sessions.data.items.length,
              max: sessions.data.maxActiveSessions,
            })}
          </p>
          <ul className="space-y-3">
            {sessions.data.items.map((device) => {
              const Icon =
                device.deviceLabel && MOBILE_HINT.test(device.deviceLabel) ? Smartphone : Monitor;
              return (
                <li
                  key={device.id}
                  className="flex flex-col gap-4 rounded-xl border border-border bg-surface p-4 sm:flex-row sm:items-center"
                >
                  <div className="flex min-w-0 flex-1 items-start gap-3.5">
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-muted text-primary">
                      <Icon aria-hidden className="size-5" />
                    </span>
                    <div className="min-w-0">
                      <p className="flex flex-wrap items-center gap-2 font-medium">
                        {device.deviceLabel ?? t('sessions.unknownDevice')}
                        {device.isCurrent ? (
                          <Badge tone="primary">{t('sessions.thisDevice')}</Badge>
                        ) : null}
                      </p>
                      <p className="mt-1 text-sm text-muted-foreground">
                        {t('sessions.lastActive', {
                          time: formatRelativeTime(device.lastActiveAt, language),
                        })}
                      </p>
                      <p className="text-sm text-muted-foreground">
                        {t('sessions.signedIn', {
                          date: formatDateTime(device.createdAt, language),
                        })}
                      </p>
                    </div>
                  </div>
                  <Button
                    variant="danger-outline"
                    size="sm"
                    className="self-start sm:self-center"
                    onClick={() => {
                      revoke.reset();
                      setToRevoke(device);
                    }}
                  >
                    {device.isCurrent ? t('account.signOut') : t('sessions.revoke')}
                  </Button>
                </li>
              );
            })}
          </ul>

          <div className="mt-8 flex flex-col gap-3 rounded-xl border border-destructive/25 bg-destructive-soft/50 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="font-medium">{t('sessions.logoutAllTitle')}</p>
              <p className="text-sm text-muted-foreground">{t('sessions.logoutAllDescription')}</p>
            </div>
            <Button
              variant="danger"
              size="sm"
              onClick={() => {
                logoutAll.reset();
                setConfirmAll(true);
              }}
            >
              {t('sessions.logoutAll')}
            </Button>
          </div>
        </>
      )}

      <div className="mt-8">
        <Link
          to={AUTH_ROUTES.ACCOUNT}
          className="text-sm font-medium text-primary underline-offset-4 hover:underline"
        >
          {t('account.backToAccount')}
        </Link>
      </div>

      <ConfirmDialog
        open={toRevoke !== null}
        onOpenChange={(open) => !open && setToRevoke(null)}
        title={
          toRevoke?.isCurrent ? t('sessions.confirmCurrentTitle') : t('sessions.confirmRevokeTitle')
        }
        description={
          toRevoke?.isCurrent
            ? t('sessions.confirmCurrentDescription')
            : t('sessions.confirmRevokeDescription', {
                device: toRevoke?.deviceLabel ?? t('sessions.unknownDevice'),
              })
        }
        confirmLabel={toRevoke?.isCurrent ? t('account.signOut') : t('sessions.revoke')}
        tone="danger"
        loading={revoke.isPending}
        onConfirm={() => {
          if (!toRevoke) return;
          revoke.mutate(
            { sessionId: toRevoke.id, isCurrent: toRevoke.isCurrent },
            { onSuccess: () => setToRevoke(null) },
          );
        }}
      >
        {revoke.error ? <Alert tone="danger">{getErrorMessage(revoke.error)}</Alert> : null}
      </ConfirmDialog>

      <ConfirmDialog
        open={confirmAll}
        onOpenChange={setConfirmAll}
        title={t('sessions.confirmAllTitle')}
        description={t('sessions.confirmAllDescription')}
        confirmLabel={t('sessions.logoutAll')}
        tone="danger"
        loading={logoutAll.isPending}
        onConfirm={() => logoutAll.mutate()}
      >
        {logoutAll.error ? <Alert tone="danger">{getErrorMessage(logoutAll.error)}</Alert> : null}
      </ConfirmDialog>
    </AuthShell>
  );
}
