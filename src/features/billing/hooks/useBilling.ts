import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useActiveSchoolId } from '@/features/schools';
import { fetchAllPages, MAX_PAGE_SIZE } from '@/lib/api';
import { hasErrorCode } from '@/lib/axios';
import { STALE_TIME } from '@/lib/query';

import { collectorsApi, paymentsApi, subscriptionsApi } from '../api/billing.api';
import { billingKeys } from '../constants/query-keys';
import type {
  BillingMonth,
  NameSort,
  PaymentListParams,
  SubscriptionListParams,
} from '../types/billing.types';

/** The active school id, or a placeholder that keeps queries disabled. */
export function useBillingScope() {
  const schoolId = useActiveSchoolId();
  return { schoolId: schoolId ?? 'none', enabled: schoolId !== null };
}

export const BILLING_PAGE_SIZE = 20;

export function useGroupStatistics(month: BillingMonth, page: number, sort: NameSort) {
  const { schoolId, enabled } = useBillingScope();
  return useQuery({
    queryKey: billingKeys.groups(schoolId, month, page, sort),
    queryFn: () => subscriptionsApi.groups(schoolId, month, page, BILLING_PAGE_SIZE, sort),
    enabled,
    staleTime: STALE_TIME.short,
    placeholderData: (previous, previousQuery) =>
      previousQuery?.queryKey[1] === schoolId ? previous : undefined,
  });
}

export function useGroupStudents(
  groupId: string,
  month: BillingMonth,
  page: number,
  options: { enabled?: boolean } = {},
) {
  const { schoolId, enabled } = useBillingScope();
  return useQuery({
    queryKey: billingKeys.groupStudents(schoolId, groupId, month, page),
    queryFn: () =>
      subscriptionsApi.groupStudents(schoolId, groupId, month, page, BILLING_PAGE_SIZE),
    enabled: enabled && (options.enabled ?? true),
    staleTime: STALE_TIME.short,
    placeholderData: (previous, previousQuery) =>
      previousQuery?.queryKey[1] === schoolId ? previous : undefined,
  });
}

export function useSubscriptionList(params: SubscriptionListParams) {
  const { schoolId, enabled } = useBillingScope();
  return useQuery({
    queryKey: billingKeys.subscriptions(schoolId, params),
    queryFn: () => subscriptionsApi.list(schoolId, params),
    enabled,
    staleTime: STALE_TIME.short,
    placeholderData: (previous, previousQuery) =>
      previousQuery?.queryKey[1] === schoolId ? previous : undefined,
  });
}

export function useSubscription(subscriptionId: string) {
  const { schoolId, enabled } = useBillingScope();
  return useQuery({
    queryKey: billingKeys.subscription(schoolId, subscriptionId),
    queryFn: () => subscriptionsApi.get(subscriptionId),
    enabled: enabled && subscriptionId !== '',
    staleTime: STALE_TIME.short,
  });
}

export function usePaymentList(params: PaymentListParams, options: { enabled?: boolean } = {}) {
  const { schoolId, enabled } = useBillingScope();
  return useQuery({
    queryKey: billingKeys.payments(schoolId, params),
    queryFn: () => paymentsApi.list(schoolId, params),
    enabled: enabled && (options.enabled ?? true),
    staleTime: STALE_TIME.short,
    placeholderData: (previous, previousQuery) =>
      previousQuery?.queryKey[1] === schoolId ? previous : undefined,
  });
}

export function usePayment(paymentId: string) {
  const { schoolId, enabled } = useBillingScope();
  return useQuery({
    queryKey: billingKeys.payment(schoolId, paymentId),
    queryFn: () => paymentsApi.get(paymentId),
    enabled: enabled && paymentId !== '',
    staleTime: STALE_TIME.short,
  });
}

export function useCollectorList(page: number) {
  const { schoolId, enabled } = useBillingScope();
  return useQuery({
    queryKey: billingKeys.collectors(schoolId, page),
    queryFn: () => collectorsApi.list(schoolId, page, BILLING_PAGE_SIZE),
    enabled,
    staleTime: STALE_TIME.short,
    placeholderData: (previous, previousQuery) =>
      previousQuery?.queryKey[1] === schoolId ? previous : undefined,
  });
}

/** Every Collector currently linked (to name who recorded or reversed a payment). */
export function useAllCollectors() {
  const { schoolId, enabled } = useBillingScope();
  return useQuery({
    queryKey: billingKeys.allCollectors(schoolId),
    queryFn: () => fetchAllPages((page) => collectorsApi.list(schoolId, page, MAX_PAGE_SIZE)),
    enabled,
    staleTime: STALE_TIME.short,
  });
}

/**
 * Subscriptions, statistics and payments move together (a payment makes its
 * subscription PAID, a reversal makes it UNPAID): after any change, or a
 * refusal caused by a change meanwhile, everything of the school's billing is
 * read again from the API. Nothing is updated locally.
 */
function useRefreshBilling() {
  const queryClient = useQueryClient();
  const { schoolId } = useBillingScope();
  return () => void queryClient.invalidateQueries({ queryKey: billingKeys.all(schoolId) });
}

const STALE_CODES = [
  'SUBSCRIPTIONS_ALREADY_CREATED_FOR_MONTH',
  'SUBSCRIPTION_ALREADY_EXISTS',
  'SUBSCRIPTION_NOT_UNPAID',
  'SUBSCRIPTION_NOT_PAID',
  'SUBSCRIPTION_ALREADY_PAID',
  'PAYMENT_ALREADY_RECORDED',
  'PAYMENT_ALREADY_REVERSED',
  'SUBSCRIPTION_CONCURRENT_MODIFICATION',
  'PAYMENT_CONCURRENT_MODIFICATION',
  'COLLECTOR_SCHOOL_LINK_NOT_FOUND',
  'COLLECTOR_CONCURRENT_MODIFICATION',
] as const;

function useMutationRefresh() {
  const refresh = useRefreshBilling();
  return {
    onSuccess: refresh,
    onError: (error: unknown) => {
      if (hasErrorCode(error, ...STALE_CODES)) refresh();
    },
  };
}

/** `POST …/monthly` for the current Cairo month. */
export function useCreateMonthly() {
  const { schoolId } = useBillingScope();
  return useMutation({
    mutationFn: () => subscriptionsApi.createMonthly(schoolId),
    ...useMutationRefresh(),
  });
}

/** `POST …/students/{studentId}` for the current Cairo month. */
export function useCreateStudentSubscription() {
  const { schoolId } = useBillingScope();
  return useMutation({
    mutationFn: (studentId: string) => subscriptionsApi.createForStudent(schoolId, studentId),
    ...useMutationRefresh(),
  });
}

export function useWaiveSubscription() {
  return useMutation({
    mutationFn: (subscriptionId: string) => subscriptionsApi.waive(subscriptionId),
    ...useMutationRefresh(),
  });
}

export function useRecordPayment() {
  return useMutation({
    mutationFn: (subscriptionId: string) => paymentsApi.record(subscriptionId),
    ...useMutationRefresh(),
  });
}

export function useReversePayment() {
  return useMutation({
    mutationFn: ({ paymentId, reason }: { paymentId: string; reason: string }) =>
      paymentsApi.reverse(paymentId, reason),
    ...useMutationRefresh(),
  });
}

export function useRegisterCollector() {
  const { schoolId } = useBillingScope();
  return useMutation({
    mutationFn: (body: { name: string; phone: string }) => collectorsApi.register(schoolId, body),
    ...useMutationRefresh(),
  });
}

export function useUnlinkCollector() {
  const { schoolId } = useBillingScope();
  return useMutation({
    mutationFn: (userId: string) => collectorsApi.unlink(schoolId, userId),
    ...useMutationRefresh(),
  });
}
