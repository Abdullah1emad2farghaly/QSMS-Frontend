import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { describe, expect, it } from 'vitest';

import { routeConfig } from '@/app/router/route-config';
import { initAuth } from '@/features/auth';
import { changeLanguage } from '@/lib/i18n';

import { entity, storeSession, tokens, USER } from '../setup/auth-fixtures';
import { apiError, mockApi, ok, type FakeRequest } from '../setup/fake-api';
import { auditIn, requestLanguage } from '../setup/audit-fixtures';
import { auditRecord } from '../setup/import-fixtures';
import {
  page,
  PEOPLE_BASE,
  SCHOOL_1,
  SCHOOL_2,
  schoolManagerTokens,
  teacher,
} from '../setup/people-fixtures';
import { renderWithProviders } from '../setup/test-utils';

/*
 * School Manager, phase 8: the activity log of the ACTIVE school
 * (`GET /audit-logs`, scoped by the API to the active school, with
 * `filter[schoolId]` naming it).
 */

const RECORDS = [
  auditRecord(),
  auditRecord({
    id: 'audit-2',
    action: 'PAYMENT',
    actorUserId: 'collector-user',
    actorName: null,
    entityType: 'Payment',
    entityTypeName: { ar: 'دفعة', en: 'Payment' },
    entityName: null,
    timestamp: '2026-12-01T15:00:00.000Z',
  }),
];

const BASE = {
  ...PEOPLE_BASE,
  'POST /auth/refresh': ok(schoolManagerTokens()),
  // The API writes the readable fields in the request's language (0.84.0).
  'GET /audit-logs': (request: FakeRequest) =>
    page(
      RECORDS.map((record) => auditIn(record, requestLanguage(request))),
      41,
    ),
  'GET /teachers/schools/school-1': page([teacher()]),
  'GET /subscriptions/schools/school-1/collectors': page([], 0, 1, 100),
};

function renderApp(path: string) {
  initAuth();
  const router = createMemoryRouter(routeConfig, { initialEntries: [path] });
  renderWithProviders(<RouterProvider router={router} />);
  return router;
}

const paramsOf = (calls: FakeRequest[]) =>
  calls
    .filter((call) => call.method === 'GET' && call.path === '/audit-logs')
    .map((call) => call.params);

describe('school activity log', () => {
  it("lists the active school's activity, newest first, as a timeline", async () => {
    storeSession();
    const api = mockApi(BASE);
    renderApp('/school/activity');

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Activity log' }),
    ).toBeInTheDocument();
    const timeline = await screen.findByRole('list', { name: 'Activity of your school' });
    const entries = within(timeline).getAllByRole('link');
    expect(entries).toHaveLength(2);
    // The API's own sentence, then its action and record type.
    expect(entries[0]).toHaveTextContent(
      /Ahmed Ali Hassan created the Student Omar Ahmed Mohamed\.[\s\S]*Created[\s\S]*Student/,
    );
    // A name the API can no longer read stays as the API words it, never an id.
    expect(entries[1]).toHaveTextContent('(unknown) recorded the Payment.');
    expect(entries[1]).not.toHaveTextContent('collector-user');
    expect(screen.getByText('41 entries')).toBeInTheDocument();
    expect(paramsOf(api.calls)[0]).toEqual({
      page: '1',
      pageSize: '20',
      sort: '-timestamp',
      'filter[schoolId]': 'school-1',
    });
  });

  it('filters by action, person and dates through the API, all kept in the address', async () => {
    const user = userEvent.setup();
    storeSession();
    const api = mockApi(BASE);
    const router = renderApp('/school/activity');

    await screen.findByRole('list', { name: 'Activity of your school' });
    await user.click(screen.getByRole('combobox', { name: 'Action' }));
    await user.click(await screen.findByRole('option', { name: 'Payment' }));
    await user.keyboard('{Escape}');
    await user.click(screen.getByRole('combobox', { name: /Done by/ }));
    await user.click(await screen.findByRole('option', { name: /^You/ }));
    fireEvent.change(screen.getByLabelText('From'), { target: { value: '2026-12-01' } });
    fireEvent.change(screen.getByLabelText('To'), { target: { value: '2026-12-02' } });

    await waitFor(() =>
      expect(paramsOf(api.calls).at(-1)).toEqual({
        page: '1',
        pageSize: '20',
        sort: '-timestamp',
        'filter[schoolId]': 'school-1',
        'filter[action]': 'PAYMENT',
        'filter[actorUserId]': USER.id,
        'filter[from]': '2026-12-01',
        'filter[to]': '2026-12-02',
      }),
    );
    expect(router.state.location.search).toContain('action=PAYMENT');
    expect(router.state.location.search).toContain(`actor=${USER.id}`);
  });

  it('offers the school teachers by their account, not their teacher record', async () => {
    const user = userEvent.setup();
    storeSession();
    const api = mockApi(BASE);
    renderApp('/school/activity');

    await user.click(await screen.findByRole('combobox', { name: /Done by/ }));
    await user.click(await screen.findByRole('option', { name: /Khaled Ahmed Hassan/ }));
    await waitFor(() =>
      expect(
        (paramsOf(api.calls).at(-1) as Record<string, string> | undefined)?.['filter[actorUserId]'],
      ).toBe(teacher().userId),
    );
  });

  it('refuses an end date before the start date without asking the API', async () => {
    storeSession();
    const api = mockApi(BASE);
    renderApp('/school/activity');

    await screen.findByRole('list', { name: 'Activity of your school' });
    const before = paramsOf(api.calls).length;
    fireEvent.change(screen.getByLabelText('From'), { target: { value: '2026-12-05' } });
    fireEvent.change(screen.getByLabelText('To'), { target: { value: '2026-12-01' } });
    expect(
      await screen.findByText('The end date must be on or after the start date.'),
    ).toBeInTheDocument();
    expect(paramsOf(api.calls).length).toBe(before + 1);
  });

  it('pages and sorts through the API', async () => {
    const user = userEvent.setup();
    storeSession();
    const api = mockApi(BASE);
    const router = renderApp('/school/activity');

    await screen.findByRole('list', { name: 'Activity of your school' });
    await user.click(screen.getByRole('button', { name: 'Next' }));
    await waitFor(() => expect(paramsOf(api.calls).at(-1)).toMatchObject({ page: '2' }));
    await user.click(screen.getByRole('combobox', { name: 'Order' }));
    await user.click(await screen.findByRole('option', { name: 'Oldest first' }));
    await waitFor(() =>
      expect(paramsOf(api.calls).at(-1)).toMatchObject({ page: '1', sort: 'timestamp' }),
    );
    expect(router.state.location.search).toBe('?sort=timestamp');
  });

  it('opens the details of one entry from the API', async () => {
    const user = userEvent.setup();
    storeSession();
    const api = mockApi({ ...BASE, 'GET /audit-logs/audit-1': ok(auditRecord()) });
    const router = renderApp('/school/activity');

    const timeline = await screen.findByRole('list', { name: 'Activity of your school' });
    await user.click(within(timeline).getAllByRole('link')[0] as HTMLElement);
    const dialog = await screen.findByRole('dialog', { name: 'Activity details' });
    expect(router.state.location.search).toBe('?record=audit-1');
    expect(
      within(dialog).getByText('Ahmed Ali Hassan created the Student Omar Ahmed Mohamed.'),
    ).toBeInTheDocument();
    // A creation: only the recorded values, by their labels; nothing to compare.
    const recorded = within(dialog).getByRole('table', { name: 'Recorded values' });
    expect(within(recorded).getByRole('rowheader', { name: 'Full name' })).toBeInTheDocument();
    expect(within(recorded).getByText('Omar Ahmed Mohamed')).toBeInTheDocument();
    expect(within(recorded).queryByText('Before')).not.toBeInTheDocument();
    // What the system stored stays available, closed by default, as technical details.
    const technical = within(dialog).getByRole('button', { name: 'Technical details' });
    expect(technical).toHaveAttribute('aria-expanded', 'false');
    expect(within(dialog).queryByText('10.0.0.7')).not.toBeInTheDocument();
    await user.click(technical);
    expect(technical).toHaveAttribute('aria-expanded', 'true');
    expect(within(dialog).getByText('10.0.0.7')).toBeInTheDocument();
    expect(within(dialog).getByText(/"fullName": "Omar Ahmed Mohamed"/)).toBeInTheDocument();
    expect(api.callsTo('GET /audit-logs/audit-1')).toHaveLength(1);
  });

  it('says plainly when an entry is not available (unknown or outside the school)', async () => {
    storeSession();
    mockApi({ ...BASE, 'GET /audit-logs/audit-9': apiError(404, 'AUDIT_RECORD_NOT_FOUND') });
    renderApp('/school/activity?record=audit-9');

    const dialog = await screen.findByRole('dialog', { name: 'Activity details' });
    expect(await within(dialog).findByText('This entry is not available.')).toBeInTheDocument();
  });

  it('shows an empty log and a load error as such', async () => {
    storeSession();
    mockApi({ ...BASE, 'GET /audit-logs': page([], 0) });
    renderApp('/school/activity');
    expect(await screen.findByText('No activity yet')).toBeInTheDocument();
  });

  it('explains a failed load and retries', async () => {
    const user = userEvent.setup();
    storeSession();
    const api = mockApi({
      ...BASE,
      'GET /audit-logs': [apiError(500, 'INTERNAL_ERROR'), page(RECORDS, 2)],
    });
    renderApp('/school/activity');

    expect(await screen.findByText('The activity log could not be loaded.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Try again' }));
    expect(
      await screen.findByRole('list', { name: 'Activity of your school' }),
    ).toBeInTheDocument();
    expect(paramsOf(api.calls).length).toBeGreaterThanOrEqual(2);
  });

  it('switching school reads the new school, never showing the previous one', async () => {
    const user = userEvent.setup();
    storeSession();
    const api = mockApi({
      ...BASE,
      'POST /auth/refresh': ok(schoolManagerTokens([SCHOOL_1, SCHOOL_2])),
      'GET /audit-logs': (request) =>
        (request.params as Record<string, string>)['filter[schoolId]'] === 'school-2'
          ? page(
              [
                auditRecord({
                  id: 'audit-7',
                  entityName: 'Karim Adel Fathy',
                  schoolId: 'school-2',
                }),
              ],
              1,
            )
          : page(RECORDS, 2),
      'GET /teachers/schools/school-2': page([]),
      'GET /subscriptions/schools/school-2/collectors': page([], 0, 1, 100),
      'GET /schools/school-2/dashboard': apiError(500, 'INTERNAL_ERROR'),
      'POST /auth/switch-entity': ok({
        roles: ['SCHOOL_MANAGER'],
        activeRole: 'SCHOOL_MANAGER',
        schoolId: 'school-2',
        entityKind: 'SCHOOL',
        activeEntity: SCHOOL_2,
        availableEntities: [SCHOOL_1, SCHOOL_2],
        autoSelected: false,
        selectionRequired: false,
      }),
    });
    const router = renderApp('/school/activity');
    expect(await screen.findByText(/Omar Ahmed Mohamed/)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Change role or workspace/ }));
    const switcher = await screen.findByRole('dialog', { name: 'Role and workspace' });
    await user.click(within(switcher).getByRole('button', { name: /Al Huda School/ }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/school'));

    await router.navigate('/school/activity');
    expect(await screen.findByText(/Karim Adel Fathy/)).toBeInTheDocument();
    expect(screen.queryByText(/Omar Ahmed Mohamed/)).toBeNull();
    expect(paramsOf(api.calls).at(-1)).toMatchObject({ 'filter[schoolId]': 'school-2' });
  });

  it('keeps another role out of the school activity log', async () => {
    const org = entity('ORGANIZATION', 'org-1', null, 'Al Furqan Foundation');
    const session = {
      roles: ['ORGANIZATION_MANAGER'],
      activeRole: 'ORGANIZATION_MANAGER',
      entityKind: 'ORGANIZATION' as const,
      availableEntities: [org],
      activeEntity: org,
    };
    storeSession(session);
    const api = mockApi({ ...PEOPLE_BASE, 'POST /auth/refresh': ok(tokens(session)) });
    renderApp('/school/activity');

    expect(
      await screen.findByRole('heading', { name: 'This area belongs to another role' }),
    ).toBeInTheDocument();
    expect(paramsOf(api.calls)).toHaveLength(0);
  });

  it('reads in Arabic, right to left', async () => {
    await changeLanguage('ar');
    storeSession();
    mockApi(BASE);
    renderApp('/school/activity');

    expect(
      await screen.findByRole('heading', { level: 1, name: 'سجل النشاط' }),
    ).toBeInTheDocument();
    expect(document.documentElement).toHaveAttribute('dir', 'rtl');
    // Asked in Arabic, the API writes the sentence and the labels in Arabic.
    const sentence = await screen.findByText('Ahmed Ali Hassan أنشأ طالب Omar Ahmed Mohamed.');
    expect(sentence).toHaveAttribute('lang', 'ar');
    expect(screen.getByText('طالب')).toBeInTheDocument();
    expect(screen.getAllByText('إنشاء').length).toBeGreaterThan(0);
  });
});
