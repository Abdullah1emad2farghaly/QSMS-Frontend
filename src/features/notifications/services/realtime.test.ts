import { describe, expect, it } from 'vitest';

import { isNotification, realtimeOrigin } from './realtime';

describe('realtime helpers', () => {
  it('connects to the API origin, not under its path', () => {
    expect(realtimeOrigin('https://api.qsms.test/api/v1', 'https://app.qsms.test')).toBe(
      'https://api.qsms.test',
    );
    expect(realtimeOrigin('/api/v1', 'https://app.qsms.test')).toBe('https://app.qsms.test');
  });

  it('accepts only payloads shaped like a notification', () => {
    expect(
      isNotification({
        id: 'n-1',
        type: 'EXAM_RESULT_RECORDED',
        title: 'Exam result',
        body: '',
        data: null,
        readAt: null,
        createdAt: '2026-12-03T07:30:00.000Z',
      }),
    ).toBe(true);
    expect(isNotification({ id: 'n-1' })).toBe(false);
    expect(isNotification('n-1')).toBe(false);
    expect(isNotification(null)).toBe(false);
  });
});
