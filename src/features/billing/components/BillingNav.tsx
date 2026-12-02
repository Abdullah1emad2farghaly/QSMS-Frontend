import { CreditCard, LayoutGrid, ListChecks, UserCog } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { NavLink } from 'react-router';

import { cn } from '@/lib/utils/cn';

import { BILLING_ROUTES } from '../constants/routes';

const LINKS = [
  { to: BILLING_ROUTES.OVERVIEW, key: 'overview', icon: LayoutGrid, end: true },
  { to: BILLING_ROUTES.SUBSCRIPTIONS, key: 'subscriptions', icon: ListChecks, end: false },
  { to: BILLING_ROUTES.PAYMENTS, key: 'payments', icon: CreditCard, end: false },
  { to: BILLING_ROUTES.COLLECTORS, key: 'collectors', icon: UserCog, end: false },
] as const;

/** The sections of Subscriptions & payments (links, so each has its own URL). */
export function BillingNav() {
  const { t } = useTranslation('billing');
  return (
    <nav aria-label={t('nav.label')} className="mb-6">
      <ul className="flex min-w-0 flex-wrap gap-x-1 border-b border-border">
        {LINKS.map(({ to, key, icon: Icon, end }) => (
          <li key={key}>
            <NavLink
              to={to}
              end={end}
              className={({ isActive }) =>
                cn(
                  'relative -mb-px inline-flex h-11 items-center gap-2 border-b-2 px-3 text-sm font-medium whitespace-nowrap transition-colors focus-visible:rounded-t-md focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none motion-reduce:transition-none',
                  isActive
                    ? 'border-primary text-foreground'
                    : 'border-transparent text-muted-foreground hover:text-foreground',
                )
              }
            >
              <Icon aria-hidden className="size-4" />
              {t(`nav.${key}`)}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}
