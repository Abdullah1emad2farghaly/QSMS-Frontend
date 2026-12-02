import { currentBillingMonth, shiftMonth } from '@/features/billing/utils/month';
import type {
  Collector,
  CollectorRegistration,
  GroupStudentSubscription,
  GroupSubscriptionSummary,
  Payment,
  Subscription,
} from '@/features/billing/types/billing.types';

/*
 * Subscriptions, payments and Collectors in the Swagger shapes (Modules 33
 * and 34). There is no amount anywhere in the API, so there is none here.
 * Months are relative to the real current Africa/Cairo month.
 */

export const CURRENT = currentBillingMonth();
export const PREVIOUS = shiftMonth(CURRENT, -1);

/** "December 2026"-style label of a month, as the pages show it. */
export function monthLabel(month: string, language = 'en'): string {
  const [year = 1970, number = 1] = month.split('-').map(Number);
  return new Intl.DateTimeFormat(language, {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(year, number - 1, 1)));
}

export function subscription(overrides: Partial<Subscription> = {}): Subscription {
  return {
    id: 'sub-1',
    studentId: 'student-1',
    studentName: 'Omar Ahmed Mohamed',
    schoolId: 'school-1',
    month: CURRENT,
    status: 'UNPAID',
    createdAt: '2026-12-01T06:00:00.000Z',
    paidAt: null,
    waivedAt: null,
    updatedAt: '2026-12-01T06:00:00.000Z',
    ...overrides,
  };
}

export function groupSummary(
  overrides: Partial<GroupSubscriptionSummary> = {},
): GroupSubscriptionSummary {
  return {
    groupId: 'group-1',
    groupName: 'Al Fajr Circle',
    month: CURRENT,
    subscriptionsCreated: true,
    paidStudents: 3,
    unpaidStudents: 2,
    waivedStudents: 1,
    withoutSubscription: 1,
    totalStudents: 7,
    ...overrides,
  };
}

export function groupStudent(
  overrides: Partial<GroupStudentSubscription> = {},
): GroupStudentSubscription {
  return {
    studentId: 'student-1',
    studentName: 'Omar Ahmed Mohamed',
    month: CURRENT,
    subscriptionId: 'sub-1',
    status: 'UNPAID',
    hasSubscription: true,
    ...overrides,
  };
}

export function payment(overrides: Partial<Payment> = {}): Payment {
  return {
    id: 'pay-1',
    subscriptionId: 'sub-1',
    studentId: 'student-1',
    schoolId: 'school-1',
    month: CURRENT,
    method: 'CASH',
    status: 'SUCCESSFUL',
    recordedBy: 'user-77',
    recordedAt: '2026-12-02T09:30:00.000Z',
    reversedBy: null,
    reversedAt: null,
    reversalReason: null,
    updatedAt: '2026-12-02T09:30:00.000Z',
    ...overrides,
  };
}

export function collector(overrides: Partial<Collector> = {}): Collector {
  return {
    userId: 'user-77',
    organizationId: 'org-1',
    name: 'Hassan Ali Mahmoud',
    phone: '+201007778889',
    schoolIds: ['school-1'],
    ...overrides,
  };
}

export function registration(accountCreated: boolean, who = collector()): CollectorRegistration {
  return {
    collector: who,
    link: {
      id: 'link-1',
      userId: who.userId,
      schoolId: 'school-1',
      linkedAt: '2026-12-01T08:00:00.000Z',
      linkedBy: 'manager',
      unlinkedAt: null,
      unlinkedBy: null,
      isActive: true,
    },
    accountCreated,
  };
}
