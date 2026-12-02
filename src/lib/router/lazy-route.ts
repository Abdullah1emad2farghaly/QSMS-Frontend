import type { ComponentType } from 'react';

interface PageModule {
  default: ComponentType;
}

/**
 * Adapts a page module with a default export to React Router's `lazy` API,
 * so every page becomes its own chunk loaded on first navigation.
 *
 * @example
 *   { path: 'things', lazy: lazyRoute(() => import('./pages/ThingsPage')) }
 */
export function lazyRoute(load: () => Promise<PageModule>) {
  return async (): Promise<{ Component: ComponentType }> => {
    const module = await load();
    return { Component: module.default };
  };
}
