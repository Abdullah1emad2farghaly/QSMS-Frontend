import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { describe, expect, it } from 'vitest';

import { routeConfig } from '@/app/router/route-config';
import { initAuth } from '@/features/auth';
import { changeLanguage } from '@/lib/i18n';

import { storeSession } from '../setup/auth-fixtures';
import { apiError, created, mockApi, ok, type FakeRequest } from '../setup/fake-api';
import {
  page,
  parent,
  PEOPLE_BASE,
  SCHOOL_1,
  SCHOOL_2,
  schoolManagerTokens,
  student,
} from '../setup/people-fixtures';
import { renderWithProviders } from '../setup/test-utils';

/*
 * School Manager, phase 2: Parents of the ACTIVE school (Swagger tag "Parents").
 */

const AHMED = parent();
const SAMIA = parent({
  id: 'parent-2',
  userId: 'user-12',
  name: 'Samia Hassan Omar',
  phone: '+201009876543',
  address: { administrativeUnitId: 'unit-7', villageName: null, since: '2026-09-03T08:00:00.000Z' },
  schoolIds: ['school-1', 'school-2'],
  createdAt: '2026-09-03T08:00:00.000Z',
});

function renderApp(path: string) {
  initAuth();
  const router = createMemoryRouter(routeConfig, { initialEntries: [path] });
  renderWithProviders(<RouterProvider router={router} />);
  return router;
}

const listCalls = (calls: FakeRequest[]) =>
  calls.filter((call) => call.path === '/parents/schools/school-1');

/** Text of each row of the parents table. */
async function rows() {
  const table = await screen.findByRole('table', { name: 'Parents of the school' });
  return within(table)
    .getAllByRole('row')
    .slice(1)
    .map((row) => row.textContent);
}

describe('parents list', () => {
  it('lists the parents of the active school, a page at a time, sorted by the API', async () => {
    const user = userEvent.setup();
    storeSession();
    const api = mockApi({
      ...PEOPLE_BASE,
      'POST /auth/refresh': ok(schoolManagerTokens()),
      'GET /parents/schools/school-1': (request) => {
        const query = request.params as Record<string, string>;
        if (query.page === '2') return page([SAMIA], 21, 2);
        return page([AHMED], 21, 1);
      },
    });
    const router = renderApp('/school/parents');

    expect(await screen.findByRole('heading', { level: 1, name: 'Parents' })).toBeInTheDocument();
    expect(await rows()).toEqual(['Ahmed Mohamed Ali+201001234567NoneBarmashaSep 1, 2026']);
    expect(screen.getByText('21 parents')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Ahmed Mohamed Ali' })).toHaveAttribute(
      'href',
      '/school/parents/parent-1',
    );
    expect(listCalls(api.calls)[0]?.params).toEqual({
      page: '1',
      pageSize: '20',
      sort: '-createdAt',
    });

    await user.click(screen.getByRole('button', { name: 'Next' }));
    await waitFor(async () =>
      expect(await rows()).toEqual(['Samia Hassan Omar+201009876543NoneNot enteredSep 3, 2026']),
    );
    expect(router.state.location.search).toBe('?page=2');

    // The only sort the API allows on this list: registration date.
    await user.click(screen.getByLabelText('Sort by'));
    await user.click(await screen.findByRole('option', { name: 'Oldest first' }));
    await waitFor(() =>
      expect(listCalls(api.calls).at(-1)?.params).toEqual({
        page: '1',
        pageSize: '20',
        sort: 'createdAt',
      }),
    );
    expect(api.calls.some((call) => call.path.includes('school-2'))).toBe(false);
  });

  it('searches by name or phone on the server, and says when nothing matches', async () => {
    const user = userEvent.setup();
    storeSession();
    const api = mockApi({
      ...PEOPLE_BASE,
      'POST /auth/refresh': ok(schoolManagerTokens()),
      'GET /parents/schools/school-1': (request) => {
        const search = (request.params as Record<string, string>).search;
        if (search === undefined) return page([AHMED, SAMIA], 2);
        return search === '0100987' ? page([SAMIA], 1) : page([], 0);
      },
    });
    const router = renderApp('/school/parents');
    expect(await screen.findByText('2 parents')).toBeInTheDocument();

    await user.type(screen.getByRole('searchbox', { name: 'Search' }), '0100987');
    await waitFor(async () =>
      expect(await rows()).toEqual(['Samia Hassan Omar+201009876543NoneNot enteredSep 3, 2026']),
    );
    expect(screen.getByText('1 matching parent')).toBeInTheDocument();
    expect(listCalls(api.calls).at(-1)?.params).toEqual({
      page: '1',
      pageSize: '20',
      sort: '-createdAt',
      search: '0100987',
    });
    expect(router.state.location.search).toBe('?q=0100987');

    await user.clear(screen.getByRole('searchbox', { name: 'Search' }));
    await user.type(screen.getByRole('searchbox', { name: 'Search' }), 'Nobody');
    expect(await screen.findByText('No parents match')).toBeInTheDocument();
    expect(screen.getByText('No parent of this school matches «Nobody».')).toBeInTheDocument();

    await user.click(screen.getAllByRole('button', { name: 'Clear the search' })[0] as HTMLElement);
    expect(await screen.findByText('2 parents')).toBeInTheDocument();
    expect(router.state.location.search).toBe('');
  });

  it('offers registering a student, since a parent is added with their child', async () => {
    storeSession();
    mockApi({
      ...PEOPLE_BASE,
      'POST /auth/refresh': ok(schoolManagerTokens()),
      'GET /parents/schools/school-1': page([AHMED]),
    });
    renderApp('/school/parents');
    expect(await screen.findByRole('link', { name: 'Register a student' })).toHaveAttribute(
      'href',
      '/school/students/new',
    );
    expect(screen.queryByRole('link', { name: 'Register a parent' })).not.toBeInTheDocument();
  });

  it('says when the school has no parents, and shows a failure with a retry', async () => {
    const user = userEvent.setup();
    storeSession();
    const api = mockApi({
      ...PEOPLE_BASE,
      'POST /auth/refresh': ok(schoolManagerTokens()),
      'GET /parents/schools/school-1': [apiError(500, 'INTERNAL_ERROR'), page([])],
    });
    renderApp('/school/parents');

    expect(await screen.findByText('The parents could not be loaded.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('No parents yet')).toBeInTheDocument();
    expect(listCalls(api.calls)).toHaveLength(2);
  });
});

describe('parent details', () => {
  it('shows a parent of the active school, their address and their children in THIS school only', async () => {
    storeSession();
    const api = mockApi({
      ...PEOPLE_BASE,
      'POST /auth/refresh': ok(schoolManagerTokens([SCHOOL_1, SCHOOL_2])),
      'GET /parents/parent-2': ok(SAMIA),
      'GET /students/parents/parent-2': page([
        student({ id: 'student-1', parentId: 'parent-2', fullName: 'Omar Samia Hassan' }),
        student({
          id: 'student-9',
          parentId: 'parent-2',
          schoolId: 'school-2',
          fullName: 'Laila Samia Hassan',
        }),
      ]),
    });
    renderApp('/school/parents/parent-2');

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Samia Hassan Omar' }),
    ).toBeInTheDocument();
    // Only this school is shown: nothing about the other schools they are linked to.
    expect(screen.queryByText(/other school/i)).not.toBeInTheDocument();
    expect(await screen.findByText('Qalyubia › Qalyub')).toBeInTheDocument();
    expect(screen.getAllByText('Not entered').length).toBeGreaterThan(0);

    const children = screen.getByRole('region', { name: 'Children in this school' });
    expect(
      await within(children).findByRole('link', { name: 'Omar Samia Hassan' }),
    ).toHaveAttribute('href', '/school/students/student-1');
    expect(within(children).queryByText('Laila Samia Hassan')).not.toBeInTheDocument();
    expect(within(children).getByText('1 student in this school')).toBeInTheDocument();
    // Counted from the children in THIS school only.
    expect(
      screen.getByText('They have 1 student in this school, so the removal would be refused.'),
    ).toBeInTheDocument();
    expect(within(children).getByRole('link', { name: 'Register a child' })).toHaveAttribute(
      'href',
      '/school/students/new?parent=parent-2',
    );
    expect(api.callsTo('GET /students/parents/parent-2')[0]?.params).toMatchObject({
      pageSize: '100',
    });
  });

  it('edits the locality only, and clears it when emptied', async () => {
    const user = userEvent.setup();
    storeSession();
    const api = mockApi({
      ...PEOPLE_BASE,
      'POST /auth/refresh': ok(schoolManagerTokens()),
      'GET /parents/parent-1': ok(AHMED),
      'GET /students/parents/parent-1': page([]),
      'PATCH /parents/parent-1': (request) => {
        const { villageName } = request.body as { villageName: string | null };
        return ok({ ...AHMED, address: { ...AHMED.address, villageName } });
      },
    });
    renderApp('/school/parents/parent-1');
    await screen.findByRole('heading', { level: 1, name: 'Ahmed Mohamed Ali' });

    await user.click(screen.getByRole('button', { name: 'Edit locality' }));
    const dialog = await screen.findByRole('dialog', {
      name: /Village or locality of Ahmed Mohamed Ali/,
    });
    const input = within(dialog).getByLabelText(/Village or locality/);
    expect(input).toHaveValue('Barmasha');
    await user.clear(input);
    await user.type(input, 'Kafr Hamza');
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(await screen.findByText('Kafr Hamza')).toBeInTheDocument();
    expect(api.callsTo('PATCH /parents/parent-1')[0]?.body).toEqual({ villageName: 'Kafr Hamza' });

    await user.click(screen.getByRole('button', { name: 'Edit locality' }));
    const again = await screen.findByRole('dialog');
    await user.clear(within(again).getByLabelText(/Village or locality/));
    await user.click(within(again).getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(api.callsTo('PATCH /parents/parent-1')).toHaveLength(2));
    expect(api.callsTo('PATCH /parents/parent-1')[1]?.body).toEqual({ villageName: null });
  });

  it("corrects the account's name and phone, saying the children's names stay as they are", async () => {
    const user = userEvent.setup();
    storeSession();
    const api = mockApi({
      ...PEOPLE_BASE,
      'POST /auth/refresh': ok(schoolManagerTokens()),
      'GET /parents/parent-1': ok(AHMED),
      'GET /students/parents/parent-1': page([]),
      'PATCH /parents/parent-1': [
        apiError(409, 'USER_PHONE_ALREADY_EXISTS'),
        (request) => ok({ ...AHMED, ...(request.body as object) }),
      ],
    });
    renderApp('/school/parents/parent-1');
    await screen.findByRole('heading', { level: 1, name: 'Ahmed Mohamed Ali' });

    await user.click(screen.getByRole('button', { name: 'Edit' }));
    const dialog = await screen.findByRole('dialog', { name: "Edit the parent's name and phone" });
    expect(within(dialog).getByText(/children's names are not changed/)).toBeInTheDocument();
    const phone = within(dialog).getByLabelText('Phone number');
    await user.clear(phone);
    await user.type(phone, '01001234599');
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));
    await waitFor(() =>
      expect(within(dialog).getByLabelText('Phone number')).toHaveAttribute('aria-invalid', 'true'),
    );

    await user.clear(phone);
    await user.type(phone, '01001234598');
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(api.callsTo('PATCH /parents/parent-1')[1]?.body).toEqual({ phone: '01001234598' });
    expect(await screen.findByText(/They now sign in with the new number/)).toBeInTheDocument();
  });

  it('issues a temporary password for the parent and shows it once', async () => {
    const user = userEvent.setup();
    storeSession();
    const api = mockApi({
      ...PEOPLE_BASE,
      'POST /auth/refresh': ok(schoolManagerTokens()),
      'GET /parents/parent-1': ok(AHMED),
      'GET /students/parents/parent-1': page([]),
      'POST /parents/parent-1/reset-password': created({
        parent: AHMED,
        temporaryPassword: '70315528',
        mustChangePassword: true,
      }),
    });
    renderApp('/school/parents/parent-1');
    await screen.findByRole('heading', { level: 1, name: 'Ahmed Mohamed Ali' });

    await user.click(screen.getByRole('button', { name: 'Temporary password' }));
    const confirm = await screen.findByRole('dialog', {
      name: 'Issue a temporary password for Ahmed Mohamed Ali?',
    });
    await user.click(within(confirm).getByRole('button', { name: 'Issue temporary password' }));
    expect(await screen.findByText('70315528')).toBeInTheDocument();
    expect(api.callsTo('POST /parents/parent-1/reset-password')).toHaveLength(1);
  });

  it('removes the parent from this school after confirmation, and explains the refusal while they have students', async () => {
    const user = userEvent.setup();
    storeSession();
    const api = mockApi({
      ...PEOPLE_BASE,
      'POST /auth/refresh': ok(schoolManagerTokens()),
      'GET /parents/parent-1': ok(AHMED),
      'GET /students/parents/parent-1': page([]),
      'DELETE /parents/parent-1/schools/school-1': [
        apiError(422, 'PARENT_HAS_STUDENTS_IN_SCHOOL'),
        ok({ id: 'link-1', parentId: 'parent-1', schoolId: 'school-1', isActive: false }),
      ],
      'GET /parents/schools/school-1': page([]),
    });
    const router = renderApp('/school/parents/parent-1');
    await screen.findByRole('heading', { level: 1, name: 'Ahmed Mohamed Ali' });

    await user.click(screen.getByRole('button', { name: 'Remove from school' }));
    const dialog = await screen.findByRole('alertdialog', {
      name: 'Remove Ahmed Mohamed Ali from this school?',
    });
    await user.click(within(dialog).getByRole('button', { name: 'Remove from school' }));
    expect(
      await within(dialog).findByText(
        'This parent still has students in this school, so they cannot be removed from it.',
      ),
    ).toBeInTheDocument();

    await user.click(within(dialog).getByRole('button', { name: 'Remove from school' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/school/parents'));
    expect(api.callsTo('DELETE /parents/parent-1/schools/school-1')).toHaveLength(2);
  });

  it.each([
    ['a parent linked only to another school', ok(parent({ schoolIds: ['school-2'] }))],
    ['403 ACCESS_DENIED', apiError(403, 'ACCESS_DENIED')],
    ['404 PARENT_NOT_FOUND', apiError(404, 'PARENT_NOT_FOUND')],
  ])('shows nothing of %s', async (_case, answer) => {
    storeSession();
    mockApi({
      ...PEOPLE_BASE,
      'POST /auth/refresh': ok(schoolManagerTokens([SCHOOL_1, SCHOOL_2])),
      'GET /parents/parent-1': answer,
      'GET /students/parents/parent-1': page([]),
    });
    renderApp('/school/parents/parent-1');

    expect(
      await screen.findByRole('heading', { name: 'This parent is not available' }),
    ).toBeInTheDocument();
    expect(screen.queryByText('Ahmed Mohamed Ali')).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Back to parents' })).toHaveAttribute(
      'href',
      '/school/parents',
    );
  });

  it('reads in Arabic, right to left', async () => {
    await changeLanguage('ar');
    storeSession();
    mockApi({
      ...PEOPLE_BASE,
      'POST /auth/refresh': ok(schoolManagerTokens()),
      'GET /parents/schools/school-1': page([AHMED]),
    });
    renderApp('/school/parents');

    expect(
      await screen.findByRole('heading', { level: 1, name: 'أولياء الأمور' }),
    ).toBeInTheDocument();
    expect(document.documentElement).toHaveAttribute('dir', 'rtl');
    expect(await screen.findByRole('link', { name: 'Ahmed Mohamed Ali' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'أولياء الأمور' })).toHaveAttribute(
      'aria-current',
      'page',
    );
  });
});
