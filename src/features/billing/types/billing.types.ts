/**
 * Types mirroring the Swagger "Subscriptions" (Module 33) and "Payments"
 * (Module 34) contracts, API 0.77.2, School Manager view. There is NO amount,
 * price, currency or balance anywhere in these contracts.
 */

/** `YYYY-MM`, the billing month in Africa/Cairo. */
export type BillingMonth = string;

export type SubscriptionStatus = 'PAID' | 'UNPAID' | 'WAIVED';
export const SUBSCRIPTION_STATUSES: readonly SubscriptionStatus[] = ['UNPAID', 'PAID', 'WAIVED'];

/** `Subscription`: Student + Month + Status. */
export interface Subscription {
  id: string;
  studentId: string;
  /** Read from the Students module on reads and lists. */
  studentName?: string | null;
  schoolId: string;
  month: BillingMonth;
  status: SubscriptionStatus;
  createdAt: string;
  paidAt: string | null;
  waivedAt: string | null;
  updatedAt: string;
}

export type SubscriptionSort = '-month' | 'month';
export const SUBSCRIPTION_SORTS: readonly SubscriptionSort[] = ['-month', 'month'];

export interface SubscriptionListParams {
  page: number;
  pageSize: number;
  sort: SubscriptionSort;
  /** `filter[month]`; null for every month. */
  month: BillingMonth | null;
  /** `filter[status]`; empty for every status. */
  statuses: SubscriptionStatus[];
  /** `filter[studentId]` */
  studentId: string | null;
}

/** `BulkCreationResult` of `POST …/monthly`. */
export interface BulkCreationResult {
  batchId: string;
  schoolId: string;
  month: BillingMonth;
  /** UNPAID subscriptions created (one per ACTIVE student). */
  count: number;
  createdAt: string;
}

/** `GroupSubscriptionSummary`: counts as returned; total = paid + unpaid + waived + without. */
export interface GroupSubscriptionSummary {
  groupId: string;
  groupName: string;
  month: BillingMonth;
  /** Whether the school's bulk creation for the month was done. */
  subscriptionsCreated: boolean;
  paidStudents: number;
  unpaidStudents: number;
  waivedStudents: number;
  /** Active students with NO record for the month (never paid or unpaid). */
  withoutSubscription: number;
  totalStudents: number;
}

/** `GroupStudentSubscription`: status null = no record (never inferred as UNPAID). */
export interface GroupStudentSubscription {
  studentId: string;
  studentName: string;
  month: BillingMonth;
  subscriptionId: string | null;
  status: SubscriptionStatus | null;
  hasSubscription: boolean;
}

export type NameSort = 'name' | '-name';

/** `Collector` */
export interface Collector {
  /** The Collector's login account. */
  userId: string;
  organizationId: string;
  name: string;
  phone: string;
  /** Schools currently linked (same organization). */
  schoolIds: string[];
}

/** `CollectorSchoolLink` */
export interface CollectorSchoolLink {
  id: string;
  userId: string;
  schoolId: string;
  linkedAt: string;
  linkedBy: string;
  unlinkedAt: string | null;
  unlinkedBy: string | null;
  isActive: boolean;
}

/** `CollectorRegistration`: no password is ever returned. */
export interface CollectorRegistration {
  collector: Collector;
  link: CollectorSchoolLink;
  /** true: a NEW account (initial password + mandatory change); false: an existing account reused. */
  accountCreated: boolean;
}

export type PaymentStatus = 'SUCCESSFUL' | 'REVERSED';
export const PAYMENT_STATUSES: readonly PaymentStatus[] = ['SUCCESSFUL', 'REVERSED'];

/** `Payment`: CASH only, no amount; a reversed payment stays as history. */
export interface Payment {
  id: string;
  subscriptionId: string;
  studentId: string;
  schoolId: string;
  month: BillingMonth;
  method: 'CASH';
  status: PaymentStatus;
  recordedBy: string;
  recordedAt: string;
  reversedBy: string | null;
  reversedAt: string | null;
  reversalReason: string | null;
  updatedAt: string;
}

export type PaymentSort = '-recordedAt' | 'recordedAt';
export const PAYMENT_SORTS: readonly PaymentSort[] = ['-recordedAt', 'recordedAt'];

export interface PaymentListParams {
  page: number;
  pageSize: number;
  sort: PaymentSort;
  month: BillingMonth | null;
  statuses: PaymentStatus[];
  studentId: string | null;
  subscriptionId: string | null;
}

export const MAX_REVERSAL_REASON_LENGTH = 500;
export const BILLING_TIME_ZONE = 'Africa/Cairo';
