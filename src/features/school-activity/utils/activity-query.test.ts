import { describe, expect, it } from 'vitest';

import { datesInverted, readActivityFilters, toSchoolActivityQuery } from './activity-query';

describe('toSchoolActivityQuery', () => {
  it('always names the active school and sends only the chosen filters', () => {
    expect(
      toSchoolActivityQuery('school-1', readActivityFilters(new URLSearchParams()), 1),
    ).toEqual({
      page: '1',
      pageSize: '20',
      sort: '-timestamp',
      'filter[schoolId]': 'school-1',
    });
    const filters = readActivityFilters(
      new URLSearchParams(
        'action=WAIVER,PAYMENT,NOPE&actor=u-1&from=2026-12-01&to=bad&sort=timestamp',
      ),
    );
    expect(toSchoolActivityQuery('school-1', filters, 3)).toEqual({
      page: '3',
      pageSize: '20',
      sort: 'timestamp',
      'filter[schoolId]': 'school-1',
      'filter[action]': 'PAYMENT,WAIVER',
      'filter[actorUserId]': 'u-1',
      'filter[from]': '2026-12-01',
    });
  });

  it('knows an end date before the start date', () => {
    expect(datesInverted({ from: '2026-12-05', to: '2026-12-01' })).toBe(true);
    expect(datesInverted({ from: '2026-12-01', to: '2026-12-01' })).toBe(false);
    expect(datesInverted({ from: '', to: '2026-12-01' })).toBe(false);
  });
});
