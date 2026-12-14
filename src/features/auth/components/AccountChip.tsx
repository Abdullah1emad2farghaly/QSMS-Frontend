import {
  Bell,
  CircleUserRound,
  KeyRound,
  LogOut,
  MonitorSmartphone,
  UserRound,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  menuIconClassName,
} from '@/components/ui';
import { SHARED_ROUTES } from '@/constants/routes';

import { AUTH_ROUTES } from '../constants/routes';
import { useAuth } from '../hooks/useAuth';
import { useLogout } from '../hooks/useAuthMutations';

/**
 * Account menu: the signed-in person (`user.fullName`, phone) and account
 * actions. Role and organization live in the separate context switcher.
 * Renders nothing when signed out.
 */
export function AccountChip() {
  const { t } = useTranslation('auth');
  const { session } = useAuth();
  const logout = useLogout();

  if (!session) return null;
  const { fullName, phone } = session.user;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="inline-flex h-9 max-w-[12rem] items-center gap-2 rounded-lg px-2 text-sm font-medium hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none sm:px-2.5">
        <CircleUserRound aria-hidden className="size-5 shrink-0 text-primary" />
        <span className="hidden truncate sm:inline">
          {fullName ?? <bdi dir="ltr">{phone}</bdi>}
        </span>
        <span className="sr-only">{t('account.menu')}</span>
      </DropdownMenuTrigger>
      <DropdownMenuContent>
        <DropdownMenuLabel className="pb-2.5">
          {fullName ? (
            <span className="block text-sm font-medium text-foreground">{fullName}</span>
          ) : null}
          <bdi dir="ltr" className="block">
            {phone}
          </bdi>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link to={AUTH_ROUTES.ACCOUNT}>
            <UserRound aria-hidden className={menuIconClassName} />
            {t('account.title')}
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link to={SHARED_ROUTES.NOTIFICATIONS}>
            <Bell aria-hidden className={menuIconClassName} />
            {t('account.notifications')}
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link to={AUTH_ROUTES.SESSIONS}>
            <MonitorSmartphone aria-hidden className={menuIconClassName} />
            {t('sessions.title')}
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link to={AUTH_ROUTES.CHANGE_PASSWORD}>
            <KeyRound aria-hidden className={menuIconClassName} />
            {t('changePassword.title')}
          </Link>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem icon={<LogOut className="size-4" />} onSelect={() => logout.mutate()}>
          {t('account.signOut')}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
