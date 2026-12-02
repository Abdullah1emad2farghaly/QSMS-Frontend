/**
 * Public API of the "billing" feature (School Manager: subscriptions,
 * payments and Collectors of the active school, Modules 33 and 34). Routes are
 * exposed separately through `./routes`.
 */
export { billingKeys } from './constants/query-keys';
export { BILLING_ROUTES } from './constants/routes';
export { useAllCollectors } from './hooks/useBilling';
export type {
  BillingMonth,
  Collector,
  Payment,
  PaymentStatus,
  Subscription,
  SubscriptionStatus,
} from './types/billing.types';
