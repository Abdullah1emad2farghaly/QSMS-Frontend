import { describe, expect, it } from 'vitest';

import { AGGREGATED_REPORTS, DETAILED_REPORTS, reportPath } from './report-kinds';

describe('reportPath', () => {
  it('keeps every summary report at its own name', () => {
    for (const kind of [...AGGREGATED_REPORTS, ...DETAILED_REPORTS, 'parents', 'parent'] as const)
      expect(reportPath(kind)).toBe(kind);
  });

  it('puts the per-session student report under the student report (0.91.0)', () => {
    expect(reportPath('studentSessions')).toBe('student/sessions');
  });
});
