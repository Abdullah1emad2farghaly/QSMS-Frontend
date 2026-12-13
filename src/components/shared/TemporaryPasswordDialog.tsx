import { Check, Copy, KeyRound, LogOut, ShieldAlert, type LucideIcon } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Alert, Button, Dialog } from '@/components/ui';
import { getErrorMessage } from '@/lib/api';

interface TemporaryPasswordDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Whose password it is (a Teacher or a Parent). */
  name: string;
  /** The issued password; null until the API answered. Shown once, never stored. */
  password: string | null;
  pending: boolean;
  error: unknown;
  onIssue: () => void;
}

function Consequence({ icon: Icon, children }: { icon: LucideIcon; children: string }) {
  return (
    <li className="flex gap-3">
      <span
        aria-hidden
        className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground"
      >
        <Icon className="size-4" />
      </span>
      <span className="pt-1.5 text-sm text-pretty">{children}</span>
    </li>
  );
}

/**
 * `POST /teachers|parents/{id}/reset-password` in two steps: what happens,
 * then the NEW temporary password (8 digits), shown in large type with a copy
 * action. The API returns it once and never stores it in plain text, so it
 * cannot be shown again after this dialog closes.
 */
export function TemporaryPasswordDialog({
  open,
  onOpenChange,
  name,
  password,
  pending,
  error,
  onIssue,
}: TemporaryPasswordDialogProps) {
  const { t } = useTranslation();
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), 2500);
    return () => window.clearTimeout(timer);
  }, [copied]);

  function close(next: boolean) {
    if (pending) return;
    if (!next) setCopied(false);
    onOpenChange(next);
  }

  async function copy(value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
    } catch {
      // No clipboard access (an insecure page or a refused permission): the digits stay readable.
    }
  }

  if (password !== null) {
    return (
      <Dialog
        open={open}
        onOpenChange={close}
        title={t('temporaryPassword.issuedTitle', { name })}
        description={t('temporaryPassword.issuedDescription')}
        footer={<Button onClick={() => close(false)}>{t('temporaryPassword.done')}</Button>}
      >
        <div className="space-y-4 pb-2">
          <div className="flex flex-col items-center gap-3 rounded-2xl border border-primary/30 bg-primary-soft/40 px-4 py-5">
            <p className="text-sm font-medium text-muted-foreground">
              {t('temporaryPassword.label')}
            </p>
            <p
              dir="ltr"
              className="font-mono text-4xl font-semibold tracking-[0.3em] text-foreground tabular-nums select-all sm:text-5xl"
            >
              {password}
            </p>
            <Button variant="secondary" size="sm" onClick={() => void copy(password)}>
              {copied ? (
                <Check aria-hidden className="size-3.5 text-success" />
              ) : (
                <Copy aria-hidden className="size-3.5" />
              )}
              {copied ? t('temporaryPassword.copied') : t('temporaryPassword.copy')}
            </Button>
            <span role="status" className="sr-only">
              {copied ? t('temporaryPassword.copied') : ''}
            </span>
          </div>
          <Alert tone="warning">{t('temporaryPassword.onlyOnce', { name })}</Alert>
        </div>
      </Dialog>
    );
  }

  return (
    <Dialog
      open={open}
      onOpenChange={close}
      title={t('temporaryPassword.confirmTitle', { name })}
      description={t('temporaryPassword.confirmDescription')}
      footer={
        <>
          <Button variant="secondary" disabled={pending} onClick={() => close(false)}>
            {t('actions.cancel')}
          </Button>
          <Button loading={pending} onClick={onIssue}>
            {pending ? null : <KeyRound aria-hidden className="size-4" />}
            {t('temporaryPassword.issue')}
          </Button>
        </>
      }
    >
      <div className="space-y-4 pb-2">
        <ul className="space-y-3">
          <Consequence icon={KeyRound}>{t('temporaryPassword.consequences.replaced')}</Consequence>
          <Consequence icon={LogOut}>{t('temporaryPassword.consequences.signedOut')}</Consequence>
          <Consequence icon={ShieldAlert}>
            {t('temporaryPassword.consequences.mustChange')}
          </Consequence>
        </ul>
        {error ? <Alert tone="danger">{getErrorMessage(error)}</Alert> : null}
      </div>
    </Dialog>
  );
}
