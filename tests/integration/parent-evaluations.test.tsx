import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { describe, expect, it } from 'vitest';

import { routeConfig } from '@/app/router/route-config';
import { initAuth } from '@/features/auth';
import { changeLanguage } from '@/lib/i18n';

import { evaluation } from '../setup/academic-fixtures';
import { storeSession } from '../setup/auth-fixtures';
import { apiError, mockApi, ok } from '../setup/fake-api';
import { parentChildApi, parentTokens } from '../setup/parent-fixtures';
import { page } from '../setup/people-fixtures';
import { renderWithProviders } from '../setup/test-utils';

/*
 * Parent, phase 5: a child's evaluations (`GET /evaluations/students/{id}`),
 * current scores and the Teacher's note, in the child's "Evaluations" tab.
 */

const EVALUATIONS_PATH = '/parent/children/student-1?tab=evaluations';

/** Omar (in Al Fajr now): two scores and a note, then an earlier group's evaluation without a note. */
const EVALUATIONS = [
  evaluation({ groupId: 'group-fajr' }),
  evaluation({
    id: 'ev-0',
    sessionId: 'session-0',
    groupId: 'group-old',
    occurrenceDate: '2026-11-23',
    scheduledStart: '2026-11-23T16:00:00.000Z',
    scores: [
      {
        category: 'PERFORMANCE',
        score: 6.25,
        memorizationAssignmentId: null,
        revisionAssignmentId: null,
      },
    ],
    note: null,
    recordedAt: '2026-11-23T16:55:00.000Z',
  }),
];

function evaluationsApi(overrides: Parameters<typeof parentChildApi>[0] = {}) {
  return {
    ...parentChildApi({
      'GET /evaluations/students/student-1': page(EVALUATIONS),
      ...overrides,
    }),
    'POST /auth/refresh': ok(parentTokens()),
  };
}

function renderApp(path = EVALUATIONS_PATH) {
  initAuth();
  const router = createMemoryRouter(routeConfig, { initialEntries: [path] });
  renderWithProviders(<RouterProvider router={router} />);
  return router;
}

describe("a child's evaluations", () => {
  it('lists the scores and the note as the API returns them, newest first', async () => {
    const user = userEvent.setup();
    storeSession();
    const api = mockApi(evaluationsApi());
    const router = renderApp();

    const list = await screen.findByRole('list', { name: 'Evaluations' });
    expect(screen.getByRole('tab', { name: 'Evaluations' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    expect(screen.getByText('2 records')).toBeInTheDocument();
    const [recent, earlier] = within(list).getAllByRole('listitem');
    expect(recent).toHaveTextContent('Nov 30, 2026');
    expect(recent).toHaveTextContent(/6:00\sPM · Al Fajr Circle/);
    expect(recent).toHaveTextContent('Memorization8.5 / 10');
    expect(recent).toHaveTextContent('Tajweed7 / 10');
    expect(recent).toHaveTextContent('Steady progress this week');
    expect(earlier).toHaveTextContent('An earlier group');
    expect(earlier).toHaveTextContent('Performance6.25 / 10');
    expect(earlier).not.toHaveTextContent("Teacher's note");
    // Only the categories the API returned: nothing is invented or averaged.
    expect(earlier).not.toHaveTextContent('Memorization');

    expect(api.callsTo('GET /evaluations/students/student-1')[0]?.params).toEqual({
      page: '1',
      pageSize: '20',
      sort: '-scheduledStart',
    });

    await user.click(screen.getByLabelText('Order'));
    await user.click(await screen.findByRole('option', { name: 'Oldest first' }));
    await waitFor(() =>
      expect(api.callsTo('GET /evaluations/students/student-1').at(-1)?.params).toMatchObject({
        sort: 'scheduledStart',
      }),
    );
    expect(router.state.location.search).toContain('tab=evaluations');
  });

  it('is read only when its tab is opened', async () => {
    const user = userEvent.setup();
    storeSession();
    const api = mockApi(evaluationsApi());
    renderApp('/parent/children/student-1');

    expect(await screen.findByRole('region', { name: 'Group' })).toBeInTheDocument();
    expect(api.callsTo('GET /evaluations/students/student-1')).toHaveLength(0);
    await user.click(screen.getByRole('tab', { name: 'Evaluations' }));
    expect(await screen.findByText('Steady progress this week')).toBeInTheDocument();
  });

  it('says in words when there is no evaluation yet', async () => {
    storeSession();
    mockApi(evaluationsApi({ 'GET /evaluations/students/student-1': page([]) }));
    renderApp();

    expect(await screen.findByText('No evaluations yet')).toBeInTheDocument();
    expect(screen.getByText('0 records')).toBeInTheDocument();
  });

  it('shows a failure with a retry, never an empty list', async () => {
    const user = userEvent.setup();
    storeSession();
    mockApi(
      evaluationsApi({
        'GET /evaluations/students/student-1': [apiError(500, 'INTERNAL_ERROR'), page(EVALUATIONS)],
      }),
    );
    renderApp();

    expect(await screen.findByText('The evaluations could not be loaded.')).toBeInTheDocument();
    expect(screen.queryByText('No evaluations yet')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('2 records')).toBeInTheDocument();
  });

  it('reads in Arabic, right to left', async () => {
    await changeLanguage('ar');
    storeSession();
    mockApi(evaluationsApi());
    renderApp();

    const list = await screen.findByRole('list', { name: 'التقييمات' });
    expect(document.documentElement).toHaveAttribute('dir', 'rtl');
    expect(within(list).getAllByText('التجويد').length).toBeGreaterThan(0);
  });
});
