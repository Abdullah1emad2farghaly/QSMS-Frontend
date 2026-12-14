import type { AuditRecord } from '@/features/activity-log';

import { readableAudit } from './audit-fixtures';
import type { FakeRequest, FakeResponse } from './fake-api';
import { ok } from './fake-api';

/*
 * Dashboard answers shaped like the Swagger schemas (OrganizationDashboard,
 * OrganizationStatistics, School, AuditRecord). Test data only.
 */

export interface DashboardFixture {
  counts: { total: number; active: number; pending: number; inactive: number; rejected: number };
  statistics: { schoolsCount: number; groupsCount: number; studentsCount: number };
  requests: { id: string; name: string; code: string; place?: string; applicantName?: string | null }[];
  /** Total PENDING schools behind the page (meta.total). */
  requestsTotal?: number;
  activity: {
    id: string;
    actorName: string | null;
    actorUserId?: string | null;
    action: string;
    entityType: string;
  }[];
}

export const NO_DASHBOARD_DATA: DashboardFixture = {
  counts: { total: 0, active: 0, pending: 0, inactive: 0, rejected: 0 },
  statistics: { schoolsCount: 0, groupsCount: 0, studentsCount: 0 },
  requests: [],
  activity: [],
};

const page = (items: unknown[], total = items.length) =>
  ok(items, { page: 1, pageSize: 5, total, totalPages: total === 0 ? 0 : 1 });

export function countsAnswer(organizationId: string, fixture: DashboardFixture): FakeResponse {
  return ok({
    organizationId,
    schools: fixture.counts,
    schoolRequests: { pending: fixture.counts.pending },
  });
}

export function statisticsAnswer(organizationId: string, fixture: DashboardFixture): FakeResponse {
  return ok({ organizationId, ...fixture.statistics });
}

export function requestsAnswer(organizationId: string, fixture: DashboardFixture): FakeResponse {
  return page(
    fixture.requests.map((request, index) => ({
      id: request.id,
      code: request.code,
      name: request.name,
      status: 'PENDING',
      organizationId,
      countryId: 'eg',
      villageName: null,
      gps: { latitude: 30.05, longitude: 31.33, accuracyMeters: 8 },
      administrativeUnitId: request.place ? 'unit-1' : null,
      administrativeUnit: request.place ? { id: 'unit-1', name: request.place } : null,
      createdBy: 'user-9',
      applicantUserId: request.applicantName ? 'user-9' : null,
      applicantName: request.applicantName ?? null,
      decidedBy: null,
      decidedAt: null,
      rejectionReason: null,
      createdAt: new Date(Date.now() - (index + 1) * 3_600_000).toISOString(),
      updatedAt: new Date(Date.now() - (index + 1) * 3_600_000).toISOString(),
    })),
    fixture.requestsTotal ?? fixture.requests.length,
  );
}

export function activityAnswer(organizationId: string, fixture: DashboardFixture): FakeResponse {
  return page(
    fixture.activity.map((record, index) =>
      // With the readable fields the API writes for an English request (0.84.0).
      readableAudit({
        id: record.id,
        actorUserId: record.actorUserId === undefined ? 'user-1' : record.actorUserId,
        actorName: record.actorName,
        action: record.action as AuditRecord['action'],
        module: 'schools',
        entityType: record.entityType,
        entityTypeName: null,
        entityId: `entity-${index}`,
        entityName: null,
        before: null,
        after: null,
        ipAddress: null,
        userAgent: null,
        organizationId,
        organizationName: null,
        schoolId: null,
        schoolName: null,
        timestamp: new Date(Date.now() - (index + 1) * 60_000 * 20).toISOString(),
      }),
    ),
  );
}

/** Fake routes for the four dashboard endpoints of one organization. */
export function dashboardRoutes(organizationId: string, fixture: DashboardFixture) {
  return {
    [`GET /organizations/${organizationId}/dashboard`]: countsAnswer(organizationId, fixture),
    [`GET /organizations/${organizationId}/statistics`]: statisticsAnswer(organizationId, fixture),
    'GET /schools': requestsAnswer(organizationId, fixture),
    'GET /audit-logs': activityAnswer(organizationId, fixture),
  };
}

/**
 * `/schools` and `/audit-logs` carry no organization in the path (the server
 * scopes them to the session's active organization), so a test that switches
 * organizations answers them by the organization the session acts in.
 */
export function byActiveOrganization(
  answers: Record<string, FakeResponse>,
  activeOrganization: () => string,
): (request: FakeRequest) => FakeResponse {
  return () => answers[activeOrganization()] ?? ok([], { page: 1, pageSize: 5, total: 0, totalPages: 0 });
}
