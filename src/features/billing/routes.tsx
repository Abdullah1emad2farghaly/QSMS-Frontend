import type { RouteObject } from 'react-router';

import { lazyRoute } from '@/lib/router';

/**
 * Subscriptions & payments of the School Manager area (Modules 33 and 34),
 * children of the app shell at `/school` (same guards as the area).
 */
export const routes: RouteObject[] = [
  {
    path: 'billing',
    handle: { crumb: 'shell:nav.billing' },
    children: [
      { index: true, lazy: lazyRoute(() => import('./pages/BillingOverviewPage')) },
      {
        path: 'subscriptions',
        handle: { crumb: 'billing:nav.subscriptions' },
        children: [
          { index: true, lazy: lazyRoute(() => import('./pages/SubscriptionsListPage')) },
          {
            path: ':subscriptionId',
            handle: { crumb: 'billing:subscription.crumb' },
            lazy: lazyRoute(() => import('./pages/SubscriptionDetailsPage')),
          },
        ],
      },
      {
        path: 'payments',
        handle: { crumb: 'billing:nav.payments' },
        children: [
          { index: true, lazy: lazyRoute(() => import('./pages/PaymentsListPage')) },
          {
            path: ':paymentId',
            handle: { crumb: 'billing:payment.crumb' },
            lazy: lazyRoute(() => import('./pages/PaymentDetailsPage')),
          },
        ],
      },
      {
        path: 'collectors',
        handle: { crumb: 'billing:nav.collectors' },
        lazy: lazyRoute(() => import('./pages/CollectorsPage')),
      },
    ],
  },
];
