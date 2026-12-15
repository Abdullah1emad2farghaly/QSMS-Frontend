import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { describe, expect, it } from 'vitest';

import { routeConfig } from '@/app/router/route-config';
import { initAuth } from '@/features/auth';

import { storeSession } from '../setup/auth-fixtures';
import { apiError, created, mockApi, ok } from '../setup/fake-api';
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
 * School Manager, phase 2: Teachers of the ACTIVE school (Swagger tag "Teachers").
 */

type User = ReturnType<typeof userEvent.setup>;

const KHALED = teacher({ groupsCount: 3 });
const MONA = teacher({
  id: 'teacher-2',
  userId: 'user-22',
  name: 'Mona Adel Fathy',
  phone: '+201005556667',
  createdAt: '2026-09-05T08:00:00.000Z',
  groupsCount: 0,
});

function renderApp(path: string) {
  initAuth();
  const router = createMemoryRouter(routeConfig, { initialEntries: [path] });
  renderWithProviders(<RouterProvider router={router} />);
  return router;
}

async function register(user: User, name: string, phone: string) {
  await user.type(await screen.findByLabelText('Full name'), name);
  await user.type(screen.getByLabelText('Phone number'), phone);
  await user.click(screen.getByRole('button', { name: 'Register teacher' }));
}

describe('teachers list', () => {
  it('lists the teachers of the active school with the groups they teach here, as returned', async () => {
    const user = userEvent.setup();
    storeSession();
    const api = mockApi({
      ...PEOPLE_BASE,
      'POST /auth/refresh': ok(schoolManagerTokens()),
      'GET /teachers/schools/school-1': page([KHALED, MONA]),
    });
    renderApp('/school/teachers');

    const table = await screen.findByRole('table', { name: 'Teachers of the school' });
    const rows = within(table)
      .getAllByRole('row')
      .slice(1)
      .map((row) => row.textContent);
    expect(rows).toEqual([
      'Khaled Ahmed Hassan+2010012345683 groupsSep 2, 2026',
      'Mona Adel Fathy+201005556667No groupsSep 5, 2026',
    ]);
    expect(screen.getByText('2 teachers')).toBeInTheDocument();
    expect(api.callsTo('GET /teachers/schools/school-1')[0]?.params).toEqual({
      page: '1',
      pageSize: '20',
      sort: '-createdAt',
    });

    await user.click(screen.getByLabelText('Sort by'));
    await user.click(await screen.findByRole('option', { name: 'Oldest first' }));
    await waitFor(() =>
      expect(api.callsTo('GET /teachers/schools/school-1').at(-1)?.params).toMatchObject({
        sort: 'createdAt',
      }),
    );
    // No group action here: groups are managed from the group pages.
    expect(screen.queryByRole('button', { name: /group/i })).not.toBeInTheDocument();
  });

  it('searches by name or phone on the server', async () => {
    const user = userEvent.setup();
    storeSession();
    const api = mockApi({
      ...PEOPLE_BASE,
      'POST /auth/refresh': ok(schoolManagerTokens()),
      'GET /teachers/schools/school-1': (request) =>
        (request.params as Record<string, string>).search === 'Mona'
          ? page([MONA], 1)
          : page([KHALED, MONA]),
    });
    const router = renderApp('/school/teachers');
    expect(await screen.findByText('2 teachers')).toBeInTheDocument();

    await user.type(screen.getByRole('searchbox', { name: 'Search' }), 'Mona');
    expect(await screen.findByText('1 matching teacher')).toBeInTheDocument();
    expect(api.callsTo('GET /teachers/schools/school-1').at(-1)?.params).toEqual({
      page: '1',
      pageSize: '20',
      sort: '-createdAt',
      search: 'Mona',
    });
    expect(router.state.location.search).toBe('?q=Mona');
  });

  it('invites to register the first teacher', async () => {
    storeSession();
    mockApi({
      ...PEOPLE_BASE,
      'POST /auth/refresh': ok(schoolManagerTokens()),
      'GET /teachers/schools/school-1': page([]),
    });
    renderApp('/school/teachers');

    expect(await screen.findByText('No teachers yet')).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: 'Register a teacher' })[0]).toHaveAttribute(
      'href',
      '/school/teachers/new',
    );
  });
});

describe('teacher registration', () => {
  it('registers a teacher for the active school with a new account', async () => {
    const user = userEvent.setup();
    storeSession();
    const api = mockApi({
      ...PEOPLE_BASE,
      'POST /auth/refresh': ok(schoolManagerTokens()),
      'POST /teachers': created({ teacher: KHALED, link: {}, accountCreated: true }),
    });
    const router = renderApp('/school/teachers/new');

    await register(user, 'Khaled Ahmed Hassan', '٠١٠٠١٢٣٤٥٦٨');

    expect(await screen.findByText('A new account was created')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/school/teachers/teacher-1');
    expect(api.callsTo('POST /teachers')[0]?.body).toEqual({
      schoolId: 'school-1',
      name: 'Khaled Ahmed Hassan',
      phone: '01001234568',
    });
  });

  it('reuses an existing account by its name and says its password was not changed', async () => {
    const user = userEvent.setup();
    storeSession();
    mockApi({
      ...PEOPLE_BASE,
      'POST /auth/refresh': ok(schoolManagerTokens()),
      'POST /teachers': created({ teacher: KHALED, link: {}, accountCreated: false }),
    });
    renderApp('/school/teachers/new');

    await register(user, 'Khaled Ahmed Hassan', '01001234568');

    expect(await screen.findByText('An existing account was linked')).toBeInTheDocument();
    expect(screen.getByText(/its name and password were not changed/)).toBeInTheDocument();
  });

  it('validates the three-part name before calling the API', async () => {
    const user = userEvent.setup();
    storeSession();
    const api = mockApi({ ...PEOPLE_BASE, 'POST /auth/refresh': ok(schoolManagerTokens()) });
    renderApp('/school/teachers/new');

    await register(user, 'Khaled', '01001234568');

    expect(
      await screen.findByText(
        "Enter exactly three names: first name, father's name and grandfather's name.",
      ),
    ).toBeInTheDocument();
    expect(api.callsTo('POST /teachers')).toHaveLength(0);
  });

  it.each([
    [
      409,
      'TEACHER_IDENTITY_CONFLICT',
      'This phone number belongs to an account with a different or missing name.',
    ],
    [
      409,
      'TEACHER_ORGANIZATION_CONFLICT',
      'This phone number belongs to a teacher or parent of another organization.',
    ],
    [409, 'TEACHER_ALREADY_LINKED_TO_SCHOOL', 'This teacher is already linked to your school.'],
    [422, 'TEACHER_ACCOUNT_INACTIVE', 'The account of this phone number is deactivated.'],
  ])('puts %s %s on the phone field', async (status, code, message) => {
    const user = userEvent.setup();
    storeSession();
    mockApi({
      ...PEOPLE_BASE,
      'POST /auth/refresh': ok(schoolManagerTokens()),
      'POST /teachers': apiError(status, code),
    });
    renderApp('/school/teachers/new');

    await register(user, 'Khaled Ahmed Hassan', '01001234568');

    const phone = screen.getByLabelText('Phone number');
    await waitFor(() =>
      expect(phone).toHaveAccessibleDescription(expect.stringContaining(message)),
    );
  });

  it('shows a refusal that belongs to no field as a message', async () => {
    const user = userEvent.setup();
    storeSession();
    mockApi({
      ...PEOPLE_BASE,
      'POST /auth/refresh': ok(schoolManagerTokens()),
      'POST /teachers': apiError(422, 'TEACHER_SCHOOL_NOT_ACTIVE'),
    });
    renderApp('/school/teachers/new');

    await register(user, 'Khaled Ahmed Hassan', '01001234568');

    expect(
      await screen.findByText('Your school is not active, so teachers cannot be registered.'),
    ).toBeInTheDocument();
  });
});

describe('teacher details', () => {
  it('shows a teacher of the active school and removes them after confirmation, explaining a refusal', async () => {
    const user = userEvent.setup();
    storeSession();
    const api = mockApi({
      ...PEOPLE_BASE,
      'POST /auth/refresh': ok(schoolManagerTokens()),
      'GET /teachers/teacher-1': ok({ ...KHALED, schoolIds: ['school-1', 'school-2'] }),
      'DELETE /teachers/teacher-1/schools/school-1': [
        apiError(422, 'TEACHER_HAS_GROUPS_IN_SCHOOL'),
        ok({ id: 'link-1', teacherId: 'teacher-1', schoolId: 'school-1', isActive: false }),
      ],
      'GET /teachers/schools/school-1': page([]),
    });
    const router = renderApp('/school/teachers/teacher-1');

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Khaled Ahmed Hassan' }),
    ).toBeInTheDocument();
    // Only this school is shown: nothing about the other schools they are linked to.
    expect(screen.queryByText(/other school/i)).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Remove from school' }));
    const dialog = await screen.findByRole('alertdialog', {
      name: 'Remove Khaled Ahmed Hassan from this school?',
    });
    await user.click(within(dialog).getByRole('button', { name: 'Remove from school' }));
    expect(
      await within(dialog).findByText(
        'This teacher still has groups in this school, so they cannot be removed from it.',
      ),
    ).toBeInTheDocument();

    await user.click(within(dialog).getByRole('button', { name: 'Remove from school' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/school/teachers'));
    expect(api.callsTo('DELETE /teachers/teacher-1/schools/school-1')).toHaveLength(2);
  });

  it("corrects the account's name and phone, warning that the phone is how they sign in", async () => {
    const user = userEvent.setup();
    storeSession();
    const api = mockApi({
      ...PEOPLE_BASE,
      'POST /auth/refresh': ok(schoolManagerTokens()),
      'GET /teachers/teacher-1': ok(KHALED),
      'PATCH /teachers/teacher-1': (request) => ok({ ...KHALED, ...(request.body as object) }),
    });
    renderApp('/school/teachers/teacher-1');
    await screen.findByRole('heading', { level: 1, name: 'Khaled Ahmed Hassan' });

    await user.click(screen.getByRole('button', { name: 'Edit' }));
    const dialog = await screen.findByRole('dialog', {
      name: "Edit the teacher's name and phone",
    });
    const name = within(dialog).getByLabelText('Full name');
    await user.clear(name);
    await user.type(name, 'Khaled Ahmed');
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));
    expect(
      await within(dialog).findByText(
        "Enter exactly three names: first name, father's name and grandfather's name.",
      ),
    ).toBeInTheDocument();
    expect(api.callsTo('PATCH /teachers/teacher-1')).toHaveLength(0);

    await user.type(name, '  Hussein');
    expect(within(dialog).queryByText('The sign-in number will change')).not.toBeInTheDocument();
    const phone = within(dialog).getByLabelText('Phone number');
    await user.clear(phone);
    await user.type(phone, '01001234599');
    expect(within(dialog).getByText('The sign-in number will change')).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Khaled Ahmed Hussein' }),
    ).toBeInTheDocument();
    expect(api.callsTo('PATCH /teachers/teacher-1')[0]?.body).toEqual({
      name: 'Khaled Ahmed Hussein',
      phone: '01001234599',
    });
  });

  it('explains an account it may not change, and sends nothing when nothing changed', async () => {
    const user = userEvent.setup();
    storeSession();
    const api = mockApi({
      ...PEOPLE_BASE,
      'POST /auth/refresh': ok(schoolManagerTokens()),
      'GET /teachers/teacher-1': ok(KHALED),
      'PATCH /teachers/teacher-1': apiError(422, 'TEACHER_ACCOUNT_SHARED'),
    });
    renderApp('/school/teachers/teacher-1');
    await screen.findByRole('heading', { level: 1, name: 'Khaled Ahmed Hassan' });

    await user.click(screen.getByRole('button', { name: 'Edit' }));
    let dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Nothing was changed.')).toBeInTheDocument();
    expect(api.callsTo('PATCH /teachers/teacher-1')).toHaveLength(0);

    await user.click(screen.getByRole('button', { name: 'Edit' }));
    dialog = await screen.findByRole('dialog');
    const name = within(dialog).getByLabelText('Full name');
    await user.clear(name);
    await user.type(name, 'Khaled Ahmed Hussein');
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));
    expect(
      await within(dialog).findByText(/also used at schools you don't manage/),
    ).toBeInTheDocument();
  });

  it('issues a temporary password after saying what happens, and shows it only once', async () => {
    const user = userEvent.setup();
    storeSession();
    const api = mockApi({
      ...PEOPLE_BASE,
      'POST /auth/refresh': ok(schoolManagerTokens()),
      'GET /teachers/teacher-1': ok(KHALED),
      'POST /teachers/teacher-1/reset-password': created({
        teacher: KHALED,
        temporaryPassword: '48215937',
        mustChangePassword: true,
      }),
    });
    renderApp('/school/teachers/teacher-1');
    await screen.findByRole('heading', { level: 1, name: 'Khaled Ahmed Hassan' });

    await user.click(screen.getByRole('button', { name: 'Temporary password' }));
    let dialog = await screen.findByRole('dialog', {
      name: 'Issue a temporary password for Khaled Ahmed Hassan?',
    });
    expect(within(dialog).getByText('They are signed out of every device.')).toBeInTheDocument();
    expect(api.callsTo('POST /teachers/teacher-1/reset-password')).toHaveLength(0);
    await user.click(within(dialog).getByRole('button', { name: 'Issue temporary password' }));

    dialog = await screen.findByRole('dialog', {
      name: 'Temporary password for Khaled Ahmed Hassan',
    });
    expect(within(dialog).getByText('48215937')).toBeInTheDocument();
    expect(within(dialog).getByText(/This is the only time it is shown/)).toBeInTheDocument();
    expect(api.callsTo('POST /teachers/teacher-1/reset-password')).toHaveLength(1);

    await user.click(within(dialog).getByRole('button', { name: 'Done' }));
    await waitFor(() => expect(screen.queryByText('48215937')).not.toBeInTheDocument());
    // Opened again, it asks first: the earlier password is gone for good.
    await user.click(screen.getByRole('button', { name: 'Temporary password' }));
    expect(
      await screen.findByRole('dialog', {
        name: 'Issue a temporary password for Khaled Ahmed Hassan?',
      }),
    ).toBeInTheDocument();
    expect(screen.queryByText('48215937')).not.toBeInTheDocument();
  });

  it.each([
    ['a teacher linked only to another school', ok(teacher({ schoolIds: ['school-2'] }))],
    ['403 ACCESS_DENIED', apiError(403, 'ACCESS_DENIED')],
    ['404 TEACHER_NOT_FOUND', apiError(404, 'TEACHER_NOT_FOUND')],
  ])('shows nothing of %s', async (_case, answer) => {
    storeSession();
    mockApi({
      ...PEOPLE_BASE,
      'POST /auth/refresh': ok(schoolManagerTokens([SCHOOL_1, SCHOOL_2])),
      'GET /teachers/teacher-1': answer,
    });
    renderApp('/school/teachers/teacher-1');

    expect(
      await screen.findByRole('heading', { name: 'This teacher is not available' }),
    ).toBeInTheDocument();
    expect(screen.queryByText('Khaled Ahmed Hassan')).not.toBeInTheDocument();
  });
});
