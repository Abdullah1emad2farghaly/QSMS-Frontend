import { describe, expect, it } from 'vitest';

import {
  readFilters,
  toSchoolReportQuery,
  withPeriod,
  type SchoolReportFilters,
} from './school-report-query';

const MONTH: SchoolReportFilters = {
  period: 'THIS_MONTH',
  startDate: '',
  endDate: '',
  group: null,
};

describe('toSchoolReportQuery', () => {
  it.each(['payment', 'attendance'] as const)(
    'always narrows %s to the active school (the API would cover every school the manager runs)',
    (kind) => {
      expect(toSchoolReportQuery(kind, 'school-1', MONTH)).toEqual({
        period: 'THIS_MONTH',
        schoolId: 'school-1',
      });
    },
  );

  it('pages the paged reports and sends the group filter only where the API takes it', () => {
    const filters = { ...MONTH, group: 'group-1' };
    expect(toSchoolReportQuery('memorization', 'school-1', filters, { page: 3 })).toEqual({
      period: 'THIS_MONTH',
      schoolId: 'school-1',
      groupId: 'group-1',
      page: '3',
      pageSize: '20',
    });
    expect(toSchoolReportQuery('payment', 'school-1', filters)).not.toHaveProperty('groupId');
  });

  it('sends CUSTOM dates only with CUSTOM, and never an area', () => {
    const query = toSchoolReportQuery('evaluation', 'school-1', {
      ...MONTH,
      period: 'CUSTOM',
      startDate: '2026-11-01',
      endDate: '2026-11-15',
    });
    expect(query).toMatchObject({ startDate: '2026-11-01', endDate: '2026-11-15' });
    expect(query).not.toHaveProperty('administrativeUnitId');
    expect(
      toSchoolReportQuery('evaluation', 'school-1', { ...MONTH, startDate: '2026-11-01' }),
    ).not.toHaveProperty('startDate');
  });

  it('names the subject of a detailed report, which takes no schoolId', () => {
    expect(toSchoolReportQuery('teacher', 'school-1', MONTH, { subjectId: 'teacher-1' })).toEqual({
      period: 'THIS_MONTH',
      teacherId: 'teacher-1',
      page: '1',
      pageSize: '20',
    });
    expect(
      toSchoolReportQuery(
        'group',
        'school-1',
        { ...MONTH, group: 'group-9' },
        { subjectId: 'group-1' },
      ),
    ).toMatchObject({
      groupId: 'group-1',
    });
  });

  it('gives the Parents list no period', () => {
    expect(toSchoolReportQuery('parents', 'school-1', { ...MONTH, period: 'LAST_MONTH' })).toEqual({
      schoolId: 'school-1',
      page: '1',
      pageSize: '20',
    });
  });
});

describe('address', () => {
  it('reads unknown periods as this month and keeps the period in links', () => {
    expect(readFilters(new URLSearchParams('period=YESTERDAY&group=g'))).toEqual({
      ...MONTH,
      group: 'g',
    });
    const custom = {
      ...MONTH,
      period: 'CUSTOM' as const,
      startDate: '2026-11-01',
      endDate: '2026-11-30',
    };
    expect(withPeriod('/school/reports/student', custom, { studentId: 's-1' })).toBe(
      '/school/reports/student?period=CUSTOM&from=2026-11-01&to=2026-11-30&studentId=s-1',
    );
    expect(withPeriod('/school/reports', MONTH)).toBe('/school/reports');
  });
});
