import { SCHOOL_AREA_ROUTES } from '@/features/schools';

/** Pages of Subscriptions & payments, under the School Manager area. */
export const BILLING_ROUTES = {
  OVERVIEW: SCHOOL_AREA_ROUTES.BILLING,
  SUBSCRIPTIONS: `${SCHOOL_AREA_ROUTES.BILLING}/subscriptions`,
  subscription: (id: string) =>
    `${SCHOOL_AREA_ROUTES.BILLING}/subscriptions/${encodeURIComponent(id)}`,
  PAYMENTS: `${SCHOOL_AREA_ROUTES.BILLING}/payments`,
  payment: (id: string) => `${SCHOOL_AREA_ROUTES.BILLING}/payments/${encodeURIComponent(id)}`,
  COLLECTORS: `${SCHOOL_AREA_ROUTES.BILLING}/collectors`,
} as const;
