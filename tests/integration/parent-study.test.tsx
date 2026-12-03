import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { describe, expect, it } from 'vitest';

import { routeConfig } from '@/app/router/route-config';
import { initAuth } from '@/features/auth';
import { changeLanguage } from '@/lib/i18n';

import { range, studyRecord } from '../setup/academic-fixtures';
import { storeSession } from '../setup/auth-fixtures';
import { apiError, mockApi, ok } from '../setup/fake-api';
import { SURAHS } from '../setup/group-fixtures';
import { parentChildApi, parentTokens } from '../setup/parent-fixtures';
import { page } from '../setup/people-fixtures';
import { renderWithProviders } from '../setup/test-utils';

/*
 * Parent, phase 4: a child's memorization and revision records
 * (`GET /memorization|revision/students/{id}/records`), each in its own tab.
 */

const CHILD_PATH = '/parent/children/student-1';

/** Omar (in Al Fajr now): an-Naba 1–16 as assigned, then a corrected, different range in an earlier group. */
const MEMORIZATION = [
  studyRecord({ groupId: 'group-fajr' }),
  studyRecord({
    id: 'mem-0',
    sessionId: 'session-0',
    groupId: 'group-old',
    range: range({
      request: { start: { surah: 78, ayah: 17 }, unit: 'AYAHS', amount: 5, direction: 'FORWARD' },
      first: { surah: 78, ayah: 17 },
      last: { surah: 78, ayah: 21 },
      segments: [{ surah: 78, firstAyah: 17, lastAyah: 21 }],
      ayahCount: 5,
    }),
    matchesAssignment: false,
    recordedAt: '2026-11-23T16:40:00.000Z',
    updatedAt: '2026-11-24T09:00:00.000Z',
  }),
];

/** A revision of al-Mulk entered as two pages, with nothing assigned. */
const mulkRevision = {
  ...range({
    request: { start: { surah: 67, ayah: 1 }, unit: 'PAGES', amount: 2, direction: 'FORWARD' },
    first: { surah: 67, ayah: 1 },
    last: { surah: 67, ayah: 30 },
    segments: [{ surah: 67, firstAyah: 1, lastAyah: 30 }],
    ayahCount: 30,
  }),
  input: { form: 'START_UNIT_AMOUNT' as const, unit: 'PAGES' as const, start: 562, amount: 2 },
};
const REVISION = [
  studyRecord({
    id: 'rev-1',
    groupId: 'group-fajr',
    assignmentId: null,
    range: mulkRevision,
    matchesAssignment: null,
  }),
];

function studyApi(overrides: Parameters<typeof parentChildApi>[0] = {}) {
  return {
    ...parentChildApi({
      'GET /quran/surahs': SURAHS,
      'GET /memorization/students/student-1/records': page(MEMORIZATION),
      'GET /revision/students/student-1/records': page(REVISION),
      ...overrides,
    }),
    'POST /auth/refresh': ok(parentTokens()),
  };
}

function renderApp(path: string) {
  initAuth();
  const router = createMemoryRouter(routeConfig, { initialEntries: [path] });
  renderWithProviders(<RouterProvider router={router} />);
  return router;
}

describe("a child's memorization and revision", () => {
  it('lists the memorization as the API calculated it, newest first', async () => {
    const user = userEvent.setup();
    storeSession();
    const api = mockApi(studyApi());
    const router = renderApp(`${CHILD_PATH}?tab=memorization`);

    const list = await screen.findByRole('list', { name: 'Memorization' });
    expect(screen.getByText('2 records')).toBeInTheDocument();
    const [recent, earlier] = within(list).getAllByRole('listitem');
    expect(recent).toHaveTextContent('Recorded Nov 30, 2026 · Al Fajr Circle');
    expect(await within(list).findByText('النبأ 1 – 16')).toBeInTheDocument();
    expect(recent).toHaveTextContent('16 ayahs');
    expect(recent).toHaveTextContent('Matches the assignment');
    expect(recent).not.toHaveTextContent('Corrected');
    expect(earlier).toHaveTextContent('Recorded Nov 23, 2026 · An earlier group');
    expect(earlier).toHaveTextContent('النبأ 17 – 21');
    expect(earlier).toHaveTextContent('Different from the assignment');
    expect(earlier).toHaveTextContent('Corrected');
    expect(within(list).queryByRole('link')).not.toBeInTheDocument();

    expect(api.callsTo('GET /memorization/students/student-1/records')[0]?.params).toEqual({
      page: '1',
      pageSize: '20',
      sort: '-scheduledStart',
    });
    expect(api.callsTo('GET /revision/students/student-1/records')).toHaveLength(0);
    expect(api.callsTo('GET /attendance/students/student-1')).toHaveLength(0);

    await user.click(screen.getByLabelText('Order'));
    await user.click(await screen.findByRole('option', { name: 'Oldest first' }));
    await waitFor(() =>
      expect(
        api.callsTo('GET /memorization/students/student-1/records').at(-1)?.params,
      ).toMatchObject({ sort: 'scheduledStart' }),
    );
    expect(router.state.location.search).toContain('tab=memorization');
  });

  it('lists the revision in its own tab, read only when the tab is opened', async () => {
    const user = userEvent.setup();
    storeSession();
    const api = mockApi(studyApi());
    const router = renderApp(CHILD_PATH);

    expect(await screen.findByRole('region', { name: 'Group' })).toBeInTheDocument();
    expect(api.callsTo('GET /revision/students/student-1/records')).toHaveLength(0);

    await user.click(screen.getByRole('tab', { name: 'Revision' }));
    const list = await screen.findByRole('list', { name: 'Revision' });
    const [record] = within(list).getAllByRole('listitem');
    expect(await within(list).findByText('الملك 1 – 30')).toBeInTheDocument();
    expect(record).toHaveTextContent('30 ayahs');
    expect(record).toHaveTextContent('2 pages');
    expect(record).toHaveTextContent('Nothing was assigned');
    expect(router.state.location.search).toBe('?tab=revision');
    expect(api.callsTo('GET /memorization/students/student-1/records')).toHaveLength(0);
  });

  it.each([
    ['memorization', 'No memorization recorded yet'],
    ['revision', 'No revision recorded yet'],
  ])('says in words when no %s is recorded yet', async (tab, empty) => {
    storeSession();
    mockApi(
      studyApi({
        'GET /memorization/students/student-1/records': page([]),
        'GET /revision/students/student-1/records': page([]),
      }),
    );
    renderApp(`${CHILD_PATH}?tab=${tab}`);

    expect(await screen.findByText(empty)).toBeInTheDocument();
    expect(screen.getByText('0 records')).toBeInTheDocument();
  });

  it('shows a failure with a retry, never an empty list', async () => {
    const user = userEvent.setup();
    storeSession();
    mockApi(
      studyApi({
        'GET /memorization/students/student-1/records': [
          apiError(500, 'INTERNAL_ERROR'),
          page(MEMORIZATION),
        ],
      }),
    );
    renderApp(`${CHILD_PATH}?tab=memorization`);

    expect(await screen.findByText('The memorization could not be loaded.')).toBeInTheDocument();
    expect(screen.queryByText('No memorization recorded yet')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('2 records')).toBeInTheDocument();
  });

  it('reads in Arabic, right to left', async () => {
    await changeLanguage('ar');
    storeSession();
    mockApi(studyApi());
    renderApp(`${CHILD_PATH}?tab=memorization`);

    const list = await screen.findByRole('list', { name: 'الحفظ' });
    expect(document.documentElement).toHaveAttribute('dir', 'rtl');
    expect(await within(list).findByText('مطابق للتكليف')).toBeInTheDocument();
    expect(within(list).getByText('صُحّح')).toBeInTheDocument();
  });
});
