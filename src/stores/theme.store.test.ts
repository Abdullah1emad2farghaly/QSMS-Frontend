import { beforeEach, describe, expect, it } from 'vitest';

import { STORAGE_KEYS } from '@/constants/storage-keys';

import { useThemeStore } from './theme.store';

describe('useThemeStore', () => {
  beforeEach(() => {
    useThemeStore.setState({ preference: 'system', resolvedTheme: 'light' });
  });

  it('defaults to following the system', () => {
    expect(useThemeStore.getState().preference).toBe('system');
  });

  it('persists only the preference', () => {
    useThemeStore.getState().setPreference('dark');
    useThemeStore.getState().setResolvedTheme('dark');

    const stored = JSON.parse(window.localStorage.getItem(STORAGE_KEYS.THEME) ?? '{}') as {
      state?: Record<string, unknown>;
    };
    expect(stored.state).toEqual({ preference: 'dark' });
  });
});
