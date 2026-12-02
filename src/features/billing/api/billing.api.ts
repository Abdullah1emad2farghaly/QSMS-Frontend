import { api } from '@/lib/api';

import type {
  BillingMonth,
  BulkCreationResult,
  Collector,
  CollectorRegistration,
  CollectorSchoolLink,
  GroupStudentSubscription,
  GroupSubscriptionSummary,
  NameSort,
  Payment,
  PaymentListParams,
  Subscription,
  SubscriptionListParams,
} from '../types/billing.types';

const id = (value: string) => encodeURIComponent(value);
const school = (schoolId: string) => `/subscriptions/schools/${id(schoolId)}`;
const paging = (page: number, pageSize: number) => ({
  page: String(page),
  pageSize: String(pageSize),
});

/**
 * Subscriptions (Swagger tag "Subscriptions", Module 33) for the School
 * Manager. The month of a creation is NEVER sent: the API uses the current
 * Africa/Cairo month. The school id is always the session's active school.
 */
export const subscriptionsApi = {
  /** `POST …/monthly`: one UNPAID subscription per ACTIVE student, for the current month. */
  createMonthly: (schoolId: string) => api.post<BulkCreationResult>(`${school(schoolId)}/monthly`),

  /** `POST …/students/{studentId}`: one student who joined after the bulk creation. */
  createForStudent: (schoolId: string, studentId: string) =>
    api.post<Subscription>(`${school(schoolId)}/students/${id(studentId)}`),

  /** `GET /subscriptions/schools/{schoolId}`: newest month first by default. */
  list: (schoolId: string, params: SubscriptionListParams) => {
    const query: Record<string, string> = {
      ...paging(params.page, params.pageSize),
      sort: params.sort,
    };
    if (params.month !== null) query['filter[month]'] = params.month;
    if (params.statuses.length > 0) query['filter[status]'] = params.statuses.join(',');
    if (params.studentId !== null) query['filter[studentId]'] = params.studentId;
    return api.getPage<Subscription>(school(schoolId), { params: query });
  },

  /** `GET …/groups`: ACTIVE groups with their counts for the month. */
  groups: (schoolId: string, month: BillingMonth, page: number, pageSize: number, sort: NameSort) =>
    api.getPage<GroupSubscriptionSummary>(`${school(schoolId)}/groups`, {
      params: { ...paging(page, pageSize), sort, 'filter[month]': month },
    }),

  /** `GET …/groups/{groupId}/students`: each active student with the month's status (or none). */
  groupStudents: (
    schoolId: string,
    groupId: string,
    month: BillingMonth,
    page: number,
    pageSize: number,
  ) =>
    api.getPage<GroupStudentSubscription>(`${school(schoolId)}/groups/${id(groupId)}/students`, {
      params: { ...paging(page, pageSize), sort: 'name', 'filter[month]': month },
    }),

  /** `GET /subscriptions/{id}` */
  get: (subscriptionId: string) => api.get<Subscription>(`/subscriptions/${id(subscriptionId)}`),

  /** `POST /subscriptions/{id}/waive`: UNPAID → WAIVED (School Manager only). */
  waive: (subscriptionId: string) =>
    api.post<Subscription>(`/subscriptions/${id(subscriptionId)}/waive`),
};

/** Subscription Collectors of the active school (School Manager only). */
export const collectorsApi = {
  /** `POST …/collectors`: registers, or reuses an account whose three-part name matches. */
  register: (schoolId: string, body: { name: string; phone: string }) =>
    api.post<CollectorRegistration, { name: string; phone: string }>(
      `${school(schoolId)}/collectors`,
      body,
    ),

  /** `GET …/collectors`: Collectors with an ACTIVE link (ended links are not listed). */
  list: (schoolId: string, page: number, pageSize: number) =>
    api.getPage<Collector>(`${school(schoolId)}/collectors`, {
      params: { ...paging(page, pageSize), sort: 'createdAt' },
    }),

  /** `DELETE …/collectors/{userId}`: ends the link to THIS school only. */
  unlink: (schoolId: string, userId: string) =>
    api.delete<CollectorSchoolLink>(`${school(schoolId)}/collectors/${id(userId)}`),
};

/**
 * Payments (Swagger tag "Payments", Module 34). CASH only; no amount is ever
 * sent or stored. A reversed payment is kept as history.
 */
export const paymentsApi = {
  /** `POST /payments/subscriptions/{subscriptionId}`: UNPAID → PAID with one CASH payment. */
  record: (subscriptionId: string) =>
    api.post<Payment, { method: 'CASH' }>(`/payments/subscriptions/${id(subscriptionId)}`, {
      method: 'CASH',
    }),

  /** `GET /payments/schools/{schoolId}`: newest first by default; reversed ones included. */
  list: (schoolId: string, params: PaymentListParams) => {
    const query: Record<string, string> = {
      ...paging(params.page, params.pageSize),
      sort: params.sort,
    };
    if (params.month !== null) query['filter[month]'] = params.month;
    if (params.statuses.length > 0) query['filter[status]'] = params.statuses.join(',');
    if (params.studentId !== null) query['filter[studentId]'] = params.studentId;
    if (params.subscriptionId !== null) query['filter[subscriptionId]'] = params.subscriptionId;
    return api.getPage<Payment>(`/payments/schools/${id(schoolId)}`, { params: query });
  },

  /** `GET /payments/{id}` */
  get: (paymentId: string) => api.get<Payment>(`/payments/${id(paymentId)}`),

  /** `POST /payments/{id}/reverse`: a reason (1–500 after trimming); PAID → UNPAID. */
  reverse: (paymentId: string, reason: string) =>
    api.post<Payment, { reason: string }>(`/payments/${id(paymentId)}/reverse`, { reason }),
};
