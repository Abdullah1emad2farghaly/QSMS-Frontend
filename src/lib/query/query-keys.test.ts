import { describe, expect, it } from 'vitest';

import { createQueryKeys } from './query-keys';

describe('createQueryKeys', () => {
  const keys = createQueryKeys('things');

  it('builds hierarchical keys under the scope', () => {
    expect(keys.all).toEqual(['things']);
    expect(keys.lists()).toEqual(['things', 'list']);
    expect(keys.list({ page: 2 })).toEqual(['things', 'list', { page: 2 }]);
    expect(keys.details()).toEqual(['things', 'detail']);
    expect(keys.detail(7)).toEqual(['things', 'detail', 7]);
  });

  it('keeps every key prefixed by its parent so invalidation cascades', () => {
    expect(keys.list().slice(0, keys.lists().length)).toEqual(keys.lists());
    expect(keys.detail('a').slice(0, keys.all.length)).toEqual(keys.all);
  });
});
