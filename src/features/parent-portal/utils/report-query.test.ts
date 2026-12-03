import { describe, expect, it } from 'vitest';

import { readPeriod, toParentReportQuery, withPeriod } from './report-query';

describe('parent report query', () => {
  it('reads the period from the address, this month by default', () => {
    expect(readPeriod(new URLSearchParams())).toEqual({
      period: 'THIS_MONTH',
      startDate: '',
      endDate: '',
    });
    expect(readPeriod(new URLSearchParams('period=NOPE'))).toMatchObject({ period: 'THIS_MONTH' });
    expect(readPeriod(new URLSearchParams('period=CUSTOM&from=2026-11-01&to=2026-11-30'))).toEqual({
      period: 'CUSTOM',
      startDate: '2026-11-01',
      endDate: '2026-11-30',
    });
  });

  it('sends the dates for a custom period only, and never a parent id', () => {
    expect(
      toParentReportQuery(
        { period: 'LAST_MONTH', startDate: '2026-11-01', endDate: '' },
        { page: 1 },
      ),
    ).toEqual({ period: 'LAST_MONTH', page: '1', pageSize: '20' });
    expect(
      toParentReportQuery(
        { period: 'CUSTOM', startDate: '2026-11-01', endDate: '2026-11-30' },
        { studentId: 'student-1', page: 2 },
      ),
    ).toEqual({
      period: 'CUSTOM',
      startDate: '2026-11-01',
      endDate: '2026-11-30',
      studentId: 'student-1',
      page: '2',
      pageSize: '20',
    });
  });

  it('keeps the period in a link to another report', () => {
    expect(
      withPeriod('/parent/reports', { period: 'THIS_MONTH', startDate: '', endDate: '' }),
    ).toBe('/parent/reports');
    expect(
      withPeriod('/parent/reports/children/student-1', {
        period: 'CUSTOM',
        startDate: '2026-11-01',
        endDate: '2026-11-30',
      }),
    ).toBe('/parent/reports/children/student-1?period=CUSTOM&from=2026-11-01&to=2026-11-30');
  });
});
