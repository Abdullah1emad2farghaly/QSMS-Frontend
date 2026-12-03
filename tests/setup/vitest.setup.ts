import '@testing-library/jest-dom/vitest';

import { cleanup, configure } from '@testing-library/react';
import { afterEach, vi } from 'vitest';

import { resetSessionManagerForTests } from '@/features/auth/services/session-manager';
import { useAuthStore } from '@/features/auth/stores/auth.store';
import { i18n } from '@/lib/i18n';

import { restoreApi } from './fake-api';
import { resetSockets } from './fake-socket';

// The live notifications channel never touches the network in tests: every
// `io()` is a FakeSocket that tests drive as the server would (./fake-socket).
vi.mock('socket.io-client', () => import('./fake-socket'));

// Pages are lazy route chunks. The first test in a file pays for transforming
// them, which on a busy machine (parallel workers, Windows) can exceed the
// default 1 s of findBy*/waitFor. Give async queries room so cold starts don't
// fail tests; real failures still surface, just later.
configure({ asyncUtilTimeout: 5000 });

// jsdom lacks matchMedia (used by ThemeProvider). Plain functions, not vi.fn,
// so `restoreMocks` never wipes the implementation. Override with vi.spyOn per test.
if (typeof window.matchMedia !== 'function') {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    configurable: true,
    value: (query: string): MediaQueryList => ({
      matches: false,
      media: query,
      onchange: null,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
      addListener: () => undefined,
      removeListener: () => undefined,
      dispatchEvent: () => false,
    }),
  });
}

// Radix positions popovers with ResizeObserver, which jsdom does not implement.
if (typeof window.ResizeObserver !== 'function') {
  window.ResizeObserver = class {
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
  };
}

// Floating UI (used by Radix popovers) may watch layout shifts with IntersectionObserver.
if (typeof window.IntersectionObserver !== 'function') {
  window.IntersectionObserver = class {
    readonly root = null;
    readonly rootMargin = '0px';
    readonly thresholds: readonly number[] = [];
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
    takeRecords(): IntersectionObserverEntry[] {
      return [];
    }
  };
}

// Radix (toasts, sliders) uses pointer capture, which jsdom does not implement.
if (typeof Element.prototype.hasPointerCapture !== 'function') {
  Element.prototype.hasPointerCapture = () => false;
  Element.prototype.setPointerCapture = () => undefined;
  Element.prototype.releasePointerCapture = () => undefined;
}

// React Router's data routers create `new Request(url, { signal })` on every
// navigation. Under jsdom the global AbortSignal is jsdom's, while Request is
// Node's (undici), which rejects a foreign signal and the navigation never
// completes. Tests never abort navigations, so the signal is dropped here.
const NodeRequest = globalThis.Request;
class TestRequest extends NodeRequest {
  constructor(input: RequestInfo | URL, init?: RequestInit) {
    if (init?.signal) {
      const { signal: _signal, ...rest } = init;
      super(input, rest);
    } else {
      super(input, init);
    }
  }
}
globalThis.Request = TestRequest;

// jsdom does not implement scrolling (React Router's ScrollRestoration, combobox active option).
window.scrollTo = () => undefined;
Element.prototype.scrollIntoView = () => undefined;

afterEach(async () => {
  cleanup();
  restoreApi();
  resetSockets();
  resetSessionManagerForTests();
  useAuthStore.setState({ status: 'initializing', session: null, signOutReason: null });
  window.localStorage.clear();
  document.documentElement.className = '';
  document.documentElement.removeAttribute('data-theme');
  if (i18n.language !== 'en') await i18n.changeLanguage('en');
});
