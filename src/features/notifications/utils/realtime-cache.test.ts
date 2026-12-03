import { describe, expect, it } from 'vitest';

import type { AppNotification } from '../types/notifications.types';
import { withNewNotification } from './realtime-cache';

const item = (id: string, readAt: string | null = null): AppNotification => ({
  id,
  type: 'EXAM_RESULT_RECORDED',
  title: `Title ${id}`,
  body: '',
  data: null,
  readAt,
  createdAt: '2026-12-03T07:30:00.000Z',
});
const page = (ids: string[], total = ids.length, pageSize = 2) => ({
  items: ids.map((id) => item(id)),
  meta: { page: 1, pageSize, total, totalPages: Math.max(1, Math.ceil(total / pageSize)) },
});
const FIRST = { page: 1, pageSize: 2, filter: 'all' } as const;

describe('withNewNotification', () => {
  it('puts the new one first, keeps the page to its size and grows the total', () => {
    const next = withNewNotification(page(['a', 'b'], 2), FIRST, item('new'));
    expect(next.items.map((entry) => entry.id)).toEqual(['new', 'a']);
    expect(next.meta).toMatchObject({ total: 3, totalPages: 2 });
  });

  it('adds a notification only once', () => {
    const current = page(['new', 'a'], 2);
    expect(withNewNotification(current, FIRST, item('new'))).toBe(current);
  });

  it('leaves later pages, and read notifications in the unread list, as they are', () => {
    const current = page(['a', 'b'], 4);
    expect(withNewNotification(current, { ...FIRST, page: 2 }, item('new'))).toBe(current);
    expect(
      withNewNotification(
        current,
        { ...FIRST, filter: 'unread' },
        item('new', '2026-12-03T08:00:00.000Z'),
      ),
    ).toBe(current);
  });
});
