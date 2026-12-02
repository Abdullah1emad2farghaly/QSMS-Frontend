import { describe, expect, it } from 'vitest';

import { fileNameFrom } from '../api/reports.api';
import { DEFAULT_FILTERS, periodProblem, toReportQuery, type ReportFilters } from './report-query';

const filters = (patch: Partial<ReportFilters> = {}): ReportFilters => ({
  ...DEFAULT_FILTERS,
  ...patch,
});

describe('toReportQuery', () => {
  it('sends only the period by default, and no page for the reports that are not paginated', () => {
    expect(toReportQuery('payment', filters(), { page: 2, pageSize: 20 })).toEqual({
      period: 'THIS_MONTH',
    });
    expect(toReportQuery('attendance', filters(), { page: 2, pageSize: 20 })).toEqual({
      period: 'THIS_MONTH',
    });
  });

  it('pages the paginated reports', () => {
    expect(toReportQuery('memorization', filters(), { page: 3, pageSize: 20 })).toEqual({
      period: 'THIS_MONTH',
      page: '3',
      pageSize: '20',
    });
  });

  it('sends dates only for a CUSTOM period', () => {
    expect(
      toReportQuery(
        'payment',
        filters({ period: 'LAST_MONTH', startDate: '2026-01-01', endDate: '2026-01-31' }),
      ),
    ).toEqual({
      period: 'LAST_MONTH',
    });
    expect(
      toReportQuery(
        'payment',
        filters({ period: 'CUSTOM', startDate: '2026-01-01', endDate: '2026-01-31' }),
      ),
    ).toEqual({
      period: 'CUSTOM',
      startDate: '2026-01-01',
      endDate: '2026-01-31',
    });
  });

  it('narrows by school only where documented, and by area everywhere', () => {
    const narrowed = filters({ schoolId: 's-1', administrativeUnitId: 'gov-1' });
    expect(toReportQuery('evaluation', narrowed)).toEqual({
      period: 'THIS_MONTH',
      schoolId: 's-1',
      administrativeUnitId: 'gov-1',
    });
    expect(toReportQuery('student', { ...narrowed, studentId: 'st-1' })).toEqual({
      period: 'THIS_MONTH',
      administrativeUnitId: 'gov-1',
      studentId: 'st-1',
    });
  });

  it('sends the subject of each detailed report, and only its own', () => {
    const subjects = filters({ studentId: 'st-1', groupId: 'g-1', teacherId: 't-1' });
    expect(toReportQuery('group', subjects)).toEqual({ period: 'THIS_MONTH', groupId: 'g-1' });
    expect(toReportQuery('teacher', subjects)).toEqual({ period: 'THIS_MONTH', teacherId: 't-1' });
  });
});

describe('periodProblem', () => {
  it('accepts the fixed periods without dates', () => {
    expect(periodProblem(filters({ period: 'ACROSS_TIME' }))).toBeNull();
  });

  it('requires both valid dates, in order, for a CUSTOM period', () => {
    expect(periodProblem(filters({ period: 'CUSTOM' }))).toBe('startRequired');
    expect(periodProblem(filters({ period: 'CUSTOM', startDate: '2026-01-01' }))).toBe(
      'endRequired',
    );
    expect(
      periodProblem(filters({ period: 'CUSTOM', startDate: '2026-1-1', endDate: '2026-01-31' })),
    ).toBe('invalidDate');
    expect(
      periodProblem(filters({ period: 'CUSTOM', startDate: '2026-02-01', endDate: '2026-01-31' })),
    ).toBe('startAfterEnd');
    expect(
      periodProblem(filters({ period: 'CUSTOM', startDate: '2026-01-31', endDate: '2026-01-31' })),
    ).toBeNull();
  });
});

describe('fileNameFrom', () => {
  it('reads the suggested file name of Content-Disposition', () => {
    expect(fileNameFrom('attachment; filename="payment-report.csv"')).toBe('payment-report.csv');
    expect(fileNameFrom("attachment; filename*=UTF-8''%D8%AA%D9%82%D8%B1%D9%8A%D8%B1.xlsx")).toBe(
      'تقرير.xlsx',
    );
    expect(fileNameFrom(undefined)).toBeNull();
  });
});

describe('toReportQuery for the Parent reports (0.74.0)', () => {
  it('sends no period to the Parents list, only its documented filters and pages', () => {
    const custom = filters({
      period: 'CUSTOM',
      startDate: '2026-01-01',
      endDate: '2026-01-31',
      schoolId: 's-1',
      administrativeUnitId: 'gov-1',
    });
    expect(toReportQuery('parents', custom, { page: 2, pageSize: 20 })).toEqual({
      schoolId: 's-1',
      administrativeUnitId: 'gov-1',
      page: '2',
      pageSize: '20',
    });
  });

  it('sends the period, the parent and pages of children to the Parent report, never a school', () => {
    expect(
      toReportQuery('parent', filters({ schoolId: 's-1', parentId: 'p-1', studentId: 'st-1' }), {
        page: 1,
        pageSize: 20,
      }),
    ).toEqual({ period: 'THIS_MONTH', parentId: 'p-1', page: '1', pageSize: '20' });
  });
});
