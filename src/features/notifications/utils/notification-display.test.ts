import { Bell, ClipboardCheck } from 'lucide-react';
import { describe, expect, it } from 'vitest';

import { badgeCount, notificationIcon } from './notification-display';

describe('notification display', () => {
  it('gives a documented kind its icon and any other kind the bell', () => {
    expect(notificationIcon('EXAM_RESULT_RECORDED')).toBe(ClipboardCheck);
    expect(notificationIcon('SOMETHING_NEW')).toBe(Bell);
  });

  it('shows the exact count up to 99', () => {
    const format = (value: number) => String(value);
    expect(badgeCount(7, format)).toBe('7');
    expect(badgeCount(99, format)).toBe('99');
    expect(badgeCount(240, format)).toBe('99+');
  });
});
