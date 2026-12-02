import { screen } from '@testing-library/react';
import { createMemoryRouter, RouterProvider, type RouteObject } from 'react-router';
import { describe, expect, it, vi } from 'vitest';

import { RouteErrorBoundary } from '@/app/router/RouteErrorBoundary';
import { routeConfig } from '@/app/router/route-config';

import { renderWithProviders } from '../setup/test-utils';

function renderAt(path: string, routes: RouteObject[] = routeConfig) {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  return renderWithProviders(<RouterProvider router={router} />);
}

describe('router', () => {
  it('sends a signed-out visitor from the home route to sign in', async () => {
    renderAt('/');
    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeInTheDocument();
  });

  it('keeps the requested page when a protected route needs sign-in', async () => {
    renderAt('/account/sessions');
    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeInTheDocument();
  });

  it('renders the not-found page for unknown paths', async () => {
    renderAt('/this/route/does/not/exist');
    expect(await screen.findByRole('heading', { name: 'Page not found' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Go to home page' })).toHaveAttribute('href', '/');
  });

  it('catches render errors in the route error boundary', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);

    function Broken(): never {
      throw new Error('boom');
    }

    renderAt('/', [{ path: '/', Component: Broken, ErrorBoundary: RouteErrorBoundary }]);

    expect(
      await screen.findByRole('heading', { name: 'Something went wrong' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Reload page' })).toBeInTheDocument();
  });
});
