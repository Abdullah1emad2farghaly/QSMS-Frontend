import type { PaymentListParams, SubscriptionListParams } from '../types/billing.types';

/**
 * Every key starts with the ACTIVE school id (switching also clears the whole
 * cache). Subscriptions, statistics and payments change together (a payment
 * marks its subscription PAID), so a change refreshes `all`.
 */
export const billingKeys = {
  all: (schoolId: string) => ['billing', schoolId] as const,
  groups: (schoolId: string, month: string, page: number, sort: string) =>
    ['billing', schoolId, 'groups', month, page, sort] as const,
  groupStudents: (schoolId: string, groupId: string, month: string, page: number) =>
    ['billing', schoolId, 'group-students', groupId, month, page] as const,
  subscriptions: (schoolId: string, params: SubscriptionListParams) =>
    ['billing', schoolId, 'subscriptions', params] as const,
  subscription: (schoolId: string, subscriptionId: string) =>
    ['billing', schoolId, 'subscription', subscriptionId] as const,
  payments: (schoolId: string, params: PaymentListParams) =>
    ['billing', schoolId, 'payments', params] as const,
  payment: (schoolId: string, paymentId: string) =>
    ['billing', schoolId, 'payment', paymentId] as const,
  collectors: (schoolId: string, page: number) =>
    ['billing', schoolId, 'collectors', page] as const,
  /** Every Collector (names of who recorded a payment). */
  allCollectors: (schoolId: string) => ['billing', schoolId, 'collectors', 'all'] as const,
};
