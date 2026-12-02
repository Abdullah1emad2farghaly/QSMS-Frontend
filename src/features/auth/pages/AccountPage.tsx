import { Building2, KeyRound, MonitorSmartphone, School, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { AuthShell } from '@/components/shared';
import { Button } from '@/components/ui';
import { SHARED_ROUTES } from '@/constants/routes';

import { AccountChip } from '../components/AccountChip';
import { AuthHeading } from '../components/AuthHeading';
import { AUTH_ROUTES } from '../constants/routes';
import { useAuth } from '../hooks/useAuth';
import { useLogout } from '../hooks/useAuthMutations';
import { useEntityLabels } from '../hooks/useEntityLabels';
import { roleName } from '../utils/role-labels';

/**
 * Account overview: who is signed in, the role and entity this session acts
 * as/in, and the account's security actions. Not a dashboard: business
 * screens arrive with their own features.
 */
export default function AccountPage() {
  const { t } = useTranslation('auth');
  const { session } = useAuth();
  const logout = useLogout();
  const labels = useEntityLabels(session?.activeEntity ? [session.activeEntity] : []);

  if (!session) return null;

  const entity = session.activeEntity ? labels.label(session.activeEntity) : null;
  const canChangeRole = session.roles.length > 1;
  const canChangeEntity = session.availableEntities.length > 1;

  return (
    <AuthShell width="wide" headerExtra={<AccountChip />}>
      <AuthHeading title={t('account.title')} description={t('account.description')} />

      <section
        aria-labelledby="context-heading"
        className="rounded-2xl border border-border bg-surface shadow-card"
      >
        <h2 id="context-heading" className="sr-only">
          {t('account.contextHeading')}
        </h2>
        <dl className="divide-y divide-border">
          {session.user.fullName ? (
            <Row label={t('fields.fullName')}>{session.user.fullName}</Row>
          ) : null}
          <Row label={t('fields.phone')}>
            <bdi dir="ltr">{session.user.phone}</bdi>
          </Row>
          <Row
            label={t('account.activeRole')}
            action={
              canChangeRole ? (
                <Link
                  to={`${AUTH_ROUTES.SELECT_CONTEXT}?step=role`}
                  className="text-sm font-medium text-primary underline-offset-4 hover:underline"
                >
                  {t('context.changeRole')}
                </Link>
              ) : null
            }
          >
            {session.activeRole ? roleName(session.activeRole) : '—'}
          </Row>
          {session.entityKind ? (
            <Row
              label={t(`entityKinds.${session.entityKind}` as const)}
              action={
                canChangeEntity ? (
                  <Link
                    to={`${AUTH_ROUTES.SELECT_CONTEXT}?step=entity`}
                    className="text-sm font-medium text-primary underline-offset-4 hover:underline"
                  >
                    {t('context.changeEntity')}
                  </Link>
                ) : null
              }
            >
              {entity ? (
                <>
                  <span className="block">{entity.title}</span>
                  <span className="block text-sm text-muted-foreground">{entity.subtitle}</span>
                </>
              ) : (
                '—'
              )}
            </Row>
          ) : null}
        </dl>
      </section>

      <nav aria-label={t('account.actionsHeading')} className="mt-8 grid gap-3 sm:grid-cols-2">
        <ActionLink
          to={AUTH_ROUTES.SESSIONS}
          icon={MonitorSmartphone}
          title={t('sessions.title')}
          description={t('account.sessionsHint')}
        />
        <ActionLink
          to={AUTH_ROUTES.CHANGE_PASSWORD}
          icon={KeyRound}
          title={t('changePassword.title')}
          description={t('account.passwordHint')}
        />
        <ActionLink
          to={SHARED_ROUTES.REGISTER_ORGANIZATION}
          icon={Building2}
          title={t('login.registerOrganization')}
          description={t('account.registerOrganizationHint')}
        />
        <ActionLink
          to={SHARED_ROUTES.SUBMIT_SCHOOL}
          icon={School}
          title={t('login.submitSchool')}
          description={t('account.submitSchoolHint')}
        />
      </nav>

      <div className="mt-10 border-t border-border pt-6">
        <Button variant="secondary" loading={logout.isPending} onClick={() => logout.mutate()}>
          {t('account.signOut')}
        </Button>
      </div>
    </AuthShell>
  );
}

function Row({
  label,
  action,
  children,
}: {
  label: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-5 py-4">
      <div className="min-w-0">
        <dt className="text-sm text-muted-foreground">{label}</dt>
        <dd className="mt-0.5 font-medium">{children}</dd>
      </div>
      {action}
    </div>
  );
}

function ActionLink({
  to,
  icon: Icon,
  title,
  description,
}: {
  to: string;
  icon: LucideIcon;
  title: string;
  description: string;
}) {
  return (
    <Link
      to={to}
      className="group flex items-start gap-3.5 rounded-xl border border-border bg-surface p-4 transition-colors hover:border-primary/50 focus-visible:border-primary focus-visible:ring-3 focus-visible:ring-ring/20 focus-visible:outline-none"
    >
      <Icon aria-hidden className="mt-0.5 size-5 shrink-0 text-primary" />
      <span>
        <span className="block font-medium">{title}</span>
        <span className="mt-0.5 block text-sm text-muted-foreground">{description}</span>
      </span>
    </Link>
  );
}
