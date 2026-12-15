import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { describe, expect, it } from 'vitest';

import { routeConfig } from '@/app/router/route-config';
import { initAuth } from '@/features/auth';
import type { StudentStatus } from '@/features/students/types/student.types';
import { changeLanguage } from '@/lib/i18n';
import { useThemeStore } from '@/stores/theme.store';

import { entity, storeSession, tokens } from '../setup/auth-fixtures';
import { apiError, created, mockApi, ok, type FakeRequest } from '../setup/fake-api';
import {
  historyEntry,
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
 * School Manager, phase 2: students of the ACTIVE school (Swagger tag
 * "Students"), registered under ONE Parent of that school.
 */

type User = ReturnType<typeof userEvent.setup>;

const AHMED = parent();
const SAMIA = parent({
  id: 'parent-2',
  userId: 'user-12',
  name: 'Samia Hassan Omar',
  phone: '+201009876543',
});
const OMAR = student();
const LAILA = student({
  id: 'student-2',
  fullName: 'Laila Ahmed Mohamed',
  nationalId: '30202020123456',
  joinDate: '2026-11-02',
  status: 'INACTIVE',
  address: { ...OMAR.address, villageName: null },
});

function renderApp(path: string) {
  initAuth();
  const router = createMemoryRouter(routeConfig, { initialEntries: [path] });
  renderWithProviders(<RouterProvider router={router} />);
  return router;
}

const listCalls = (calls: FakeRequest[]) =>
  calls.filter((call) => call.path === '/students/schools/school-1');

async function choose(user: User, label: string | RegExp, option: string | RegExp) {
  await user.click(await screen.findByLabelText(label));
  await user.click(await screen.findByRole('option', { name: option }));
}

/** The answers a student's page needs: the student, its history and its Parent. */
function studentPage(status: StudentStatus = 'ACTIVE') {
  return {
    ...PEOPLE_BASE,
    'POST /auth/refresh': ok(schoolManagerTokens()),
    'GET /students/student-1': ok(student({ status })),
    'GET /students/student-1/history': ok([historyEntry()]),
    'GET /parents/parent-1': ok(AHMED),
  };
}

describe('students list', () => {
  it('lists the students of the active school in every status, filtered and sorted by the API', async () => {
    const user = userEvent.setup();
    storeSession();
    const api = mockApi({
      ...PEOPLE_BASE,
      'POST /auth/refresh': ok(schoolManagerTokens()),
      'GET /students/schools/school-1': (request) => {
        const query = request.params as Record<string, string>;
        return query['filter[status]'] === 'INACTIVE' ? page([LAILA]) : page([OMAR, LAILA]);
      },
    });
    const router = renderApp('/school/students');

    const table = await screen.findByRole('table', { name: 'Students of the school' });
    expect(
      within(table)
        .getAllByRole('row')
        .slice(1)
        .map((row) => row.textContent),
    ).toEqual([
      'Omar Ahmed Mohamed30001010123456ActiveNo groupOct 18, 2026Barmasha',
      'Laila Ahmed Mohamed30202020123456InactiveNo groupNov 2, 2026Not entered',
    ]);
    expect(screen.getByText('2 students')).toBeInTheDocument();
    expect(listCalls(api.calls)[0]?.params).toEqual({
      page: '1',
      pageSize: '20',
      sort: '-createdAt',
    });

    await choose(user, 'Status', 'Inactive');
    await user.keyboard('{Escape}');
    await waitFor(() =>
      expect(listCalls(api.calls).at(-1)?.params).toEqual({
        page: '1',
        pageSize: '20',
        sort: '-createdAt',
        'filter[status]': 'INACTIVE',
      }),
    );
    expect(await screen.findByText('1 matching student')).toBeInTheDocument();
    expect(router.state.location.search).toBe('?status=INACTIVE');

    await choose(user, 'Sort by', 'Name (A to Z)');
    await waitFor(() =>
      expect(listCalls(api.calls).at(-1)?.params).toMatchObject({ sort: 'fullName' }),
    );

    // Search by name, on the server, together with the status filter (0.86.0).
    await user.type(screen.getByRole('searchbox', { name: 'Search by name' }), 'Laila');
    await waitFor(() =>
      expect(listCalls(api.calls).at(-1)?.params).toEqual({
        page: '1',
        pageSize: '20',
        sort: 'fullName',
        'filter[status]': 'INACTIVE',
        search: 'Laila',
      }),
    );
    expect(router.state.location.search).toContain('q=Laila');
  });

  it('says which search found nothing, and clears it with the filters', async () => {
    const user = userEvent.setup();
    storeSession();
    mockApi({
      ...PEOPLE_BASE,
      'POST /auth/refresh': ok(schoolManagerTokens()),
      'GET /students/schools/school-1': (request) =>
        (request.params as Record<string, string>).search ? page([]) : page([OMAR]),
    });
    renderApp('/school/students?q=Nobody');

    expect(await screen.findByText('No students match')).toBeInTheDocument();
    expect(screen.getByText('No student matches «Nobody» with these filters.')).toBeInTheDocument();
    expect(screen.getByRole('searchbox', { name: 'Search by name' })).toHaveValue('Nobody');
    await user.click(screen.getAllByRole('button', { name: 'Clear filters' })[0] as HTMLElement);
    expect(await screen.findByText('1 student')).toBeInTheDocument();
    expect(screen.getByRole('searchbox', { name: 'Search by name' })).toHaveValue('');
  });

  it('tells "no students yet" from "no match"', async () => {
    const user = userEvent.setup();
    storeSession();
    mockApi({
      ...PEOPLE_BASE,
      'POST /auth/refresh': ok(schoolManagerTokens()),
      'GET /students/schools/school-1': page([]),
    });
    renderApp('/school/students?status=ARCHIVED');

    expect(await screen.findByText('No students match')).toBeInTheDocument();
    await user.click(screen.getAllByRole('button', { name: 'Clear filters' })[0] as HTMLElement);
    expect(await screen.findByText('No students yet')).toBeInTheDocument();
  });
});

describe('student registration (0.88.0: with the parent’s phone)', () => {
  /**
   * `GET /parents/schools/school-1?search=<digits>`: the school's Parents whose
   * phone contains the digits (the API's own search; here, a plain match).
   */
  const parentsByPhone =
    (...parents: ReturnType<typeof parent>[]) =>
    (request: FakeRequest) => {
      const search = String((request.params as Record<string, string>).search ?? '');
      return page(parents.filter((candidate) => candidate.phone.includes(search)));
    };
  const registration = (overrides: Record<string, unknown> = {}) =>
    created({
      ...student({ id: 'student-9' }),
      parentAccountCreated: false,
      parentLinkedToSchool: false,
      ...overrides,
    });
  const AFTER = {
    'GET /students/student-9': ok(student({ id: 'student-9' })),
    'GET /students/student-9/history': ok([]),
    'GET /parents/parent-1': ok(AHMED),
  };

  it('finds a parent of this school by the phone and registers the student under their name', async () => {
    const user = userEvent.setup();
    storeSession();
    const api = mockApi({
      ...PEOPLE_BASE,
      ...AFTER,
      'POST /auth/refresh': ok(schoolManagerTokens()),
      'GET /parents/schools/school-1': parentsByPhone(AHMED, SAMIA),
      'POST /students': (request) =>
        registration({ fullName: (request.body as { fullName: string }).fullName }),
    });
    const router = renderApp('/school/students/new');

    await user.type(await screen.findByLabelText("Parent's phone number"), '01001234567');
    // Looked up among this school's Parents by the digits typed (0.86.0 search).
    expect(await screen.findByText('A parent of this school')).toBeInTheDocument();
    expect(screen.getByText('Ahmed Mohamed Ali')).toBeInTheDocument();
    expect(screen.getByText('Qalyubia › Qalyub')).toBeInTheDocument();
    expect(api.callsTo('GET /parents/schools/school-1').at(-1)?.params).toMatchObject({
      search: '1001234567',
    });
    // Nothing more to ask about a Parent of the school.
    expect(screen.queryByLabelText("Parent's first name")).not.toBeInTheDocument();

    await user.type(screen.getByLabelText("Student's name"), 'Omar');
    expect(screen.getByText('Omar Ahmed Mohamed Ali')).toBeInTheDocument();
    await user.type(screen.getByLabelText('National ID'), '٣٠٠٠١٠١٠١٢٣٤٥٦');
    await user.click(screen.getByRole('radio', { name: 'Male' }));
    await user.click(screen.getByRole('button', { name: 'Register student' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/school/students/student-9'));
    expect(api.callsTo('POST /students')[0]?.body).toEqual({
      schoolId: 'school-1',
      fullName: 'Omar Ahmed Mohamed Ali',
      nationalId: '30001010123456',
      gender: 'MALE',
      joinDate: null,
      parentPhone: '01001234567',
    });
    // An existing Parent of the school: nothing to announce.
    expect(screen.queryByText(/account was created/)).not.toBeInTheDocument();
  });

  it('asks for a new parent’s three names and village, keeps a compound name whole, and says how they sign in', async () => {
    const user = userEvent.setup();
    storeSession();
    const api = mockApi({
      ...PEOPLE_BASE,
      ...AFTER,
      'POST /auth/refresh': ok(schoolManagerTokens()),
      'GET /parents/schools/school-1': parentsByPhone(AHMED),
      'POST /students': registration({ parentAccountCreated: true, parentLinkedToSchool: true }),
    });
    const router = renderApp('/school/students/new');

    await user.type(await screen.findByLabelText("Parent's phone number"), '01112223334');
    expect(
      await screen.findByText(
        "No parent of this school has this number. Enter the parent's three names exactly as on their ID.",
      ),
    ).toBeInTheDocument();
    await user.type(screen.getByLabelText("Parent's first name"), 'عبد الله');
    await user.type(screen.getByLabelText("Parent's father's name"), 'صلاح  الدين');
    await user.type(screen.getByLabelText("Parent's grandfather's name"), 'محمد');
    await user.type(screen.getByLabelText(/Village or locality/), 'Barmasha');
    await user.type(screen.getByLabelText("Student's name"), 'عمر');
    // The API counts a compound name as one part: the form does not split it.
    expect(screen.getByText('عمر عبد الله صلاح الدين محمد')).toBeInTheDocument();
    await user.type(screen.getByLabelText('National ID'), '30001010123456');
    await user.click(screen.getByRole('radio', { name: 'Male' }));
    await user.type(screen.getByLabelText(/Join date/), '2026-10-20');
    await user.click(screen.getByRole('button', { name: 'Register student' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/school/students/student-9'));
    expect(api.callsTo('POST /students')[0]?.body).toEqual({
      schoolId: 'school-1',
      fullName: 'عمر عبد الله صلاح الدين محمد',
      nationalId: '30001010123456',
      gender: 'MALE',
      joinDate: '2026-10-20',
      parentPhone: '01112223334',
      villageName: 'Barmasha',
    });
    expect(await screen.findByText('A new account was created for the parent')).toBeInTheDocument();
    expect(screen.getByText(/first password is the last four digits/)).toBeInTheDocument();
  });

  it('says when the parent was linked from another school of the organization', async () => {
    const user = userEvent.setup();
    storeSession();
    mockApi({
      ...PEOPLE_BASE,
      ...AFTER,
      'POST /auth/refresh': ok(schoolManagerTokens()),
      'GET /parents/schools/school-1': page([]),
      'POST /students': registration({ parentLinkedToSchool: true }),
    });
    renderApp('/school/students/new');

    await user.type(await screen.findByLabelText("Parent's phone number"), '01001234567');
    await user.type(await screen.findByLabelText("Parent's first name"), 'Ahmed');
    await user.type(screen.getByLabelText("Parent's father's name"), 'Mohamed');
    await user.type(screen.getByLabelText("Parent's grandfather's name"), 'Ali');
    await user.type(screen.getByLabelText("Student's name"), 'Omar');
    await user.type(screen.getByLabelText('National ID'), '30001010123456');
    await user.click(screen.getByRole('radio', { name: 'Male' }));
    await user.click(screen.getByRole('button', { name: 'Register student' }));

    expect(await screen.findByText('The parent was linked to this school')).toBeInTheDocument();
  });

  it('fills in the phone of the parent whose page it was opened from', async () => {
    storeSession();
    mockApi({
      ...PEOPLE_BASE,
      'POST /auth/refresh': ok(schoolManagerTokens()),
      'GET /parents/parent-2': ok(SAMIA),
      'GET /parents/schools/school-1': parentsByPhone(AHMED, SAMIA),
    });
    renderApp('/school/students/new?parent=parent-2');

    expect(await screen.findByLabelText("Parent's phone number")).toHaveValue('+201009876543');
    expect(await screen.findByText('Samia Hassan Omar')).toBeInTheDocument();
  });

  it('checks the phone, the names and the National ID before calling the API', async () => {
    const user = userEvent.setup();
    storeSession();
    const api = mockApi({
      ...PEOPLE_BASE,
      'POST /auth/refresh': ok(schoolManagerTokens()),
      'GET /parents/schools/school-1': page([]),
    });
    renderApp('/school/students/new');

    await user.click(await screen.findByRole('button', { name: 'Register student' }));
    // The phone, the student's name and the National ID.
    expect(await screen.findAllByText('This field is required.')).toHaveLength(3);
    // The gender is required and never preselected.
    expect(screen.getByText('Choose male or female.')).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Male' })).not.toBeChecked();

    // A phone, but too few digits to find the Parent by it.
    await user.type(screen.getByLabelText("Parent's phone number"), '0100123');
    await user.type(screen.getByLabelText("Student's name"), 'Omar');
    await user.type(screen.getByLabelText('National ID'), '3000101012345');
    await user.click(screen.getByRole('radio', { name: 'Male' }));
    await user.click(screen.getByRole('button', { name: 'Register student' }));
    expect(await screen.findByText('Enter exactly 14 digits.')).toBeInTheDocument();

    await user.clear(screen.getByLabelText('National ID'));
    await user.type(screen.getByLabelText('National ID'), '30001010123456');
    await user.click(screen.getByRole('button', { name: 'Register student' }));
    expect(await screen.findByText("Enter the parent's full phone number.")).toBeInTheDocument();

    // A new Parent: their three names are required.
    await user.type(screen.getByLabelText("Parent's phone number"), '4567');
    await screen.findByLabelText("Parent's first name");
    await user.click(screen.getByRole('button', { name: 'Register student' }));
    expect(await screen.findAllByText('This field is required.')).toHaveLength(3);
    expect(api.callsTo('POST /students')).toHaveLength(0);
  });

  it.each([
    [
      409,
      'STUDENT_NATIONAL_ID_CONFLICT',
      'National ID',
      'This National ID is already registered in QSMS.',
    ],
    [
      409,
      'STUDENT_DUPLICATE_CHILD_NAME',
      "Student's name",
      'This parent already has a child with this name.',
    ],
    [
      400,
      'STUDENT_NAME_NOT_FOUR_PARTS',
      "Student's name",
      'The full name must be exactly four names',
    ],
    [
      409,
      'PARENT_IDENTITY_CONFLICT',
      "Parent's phone number",
      'This phone number belongs to an account with a different name.',
    ],
  ])('puts %s %s on its field', async (status, code, label, message) => {
    const user = userEvent.setup();
    storeSession();
    const api = mockApi({
      ...PEOPLE_BASE,
      'POST /auth/refresh': ok(schoolManagerTokens()),
      'GET /parents/schools/school-1': parentsByPhone(AHMED),
      'POST /students': apiError(status, code),
    });
    renderApp('/school/students/new');

    await user.type(await screen.findByLabelText("Parent's phone number"), '01001234567');
    await screen.findByText('A parent of this school');
    await user.type(screen.getByLabelText("Student's name"), 'Omar');
    await user.type(screen.getByLabelText('National ID'), '30001010123456');
    await user.click(screen.getByRole('radio', { name: 'Male' }));
    await user.click(screen.getByRole('button', { name: 'Register student' }));

    await waitFor(() =>
      expect(screen.getByLabelText(label)).toHaveAccessibleDescription(
        expect.stringContaining(message),
      ),
    );
    expect(api.callsTo('POST /students')).toHaveLength(1);
  });

  it('opens student registration from the former parent registration address', async () => {
    storeSession();
    mockApi({
      ...PEOPLE_BASE,
      'POST /auth/refresh': ok(schoolManagerTokens()),
      'GET /parents/schools/school-1': page([]),
    });
    const router = renderApp('/school/parents/new');
    await waitFor(() => expect(router.state.location.pathname).toBe('/school/students/new'));
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Register a student' }),
    ).toBeInTheDocument();
  });
});

describe('student details', () => {
  it("shows the student, the parent's address, the parent and the history, with the actions of an ACTIVE student", async () => {
    storeSession();
    mockApi({
      ...studentPage(),
      'GET /students/student-1/history': ok([
        historyEntry(),
        historyEntry({
          id: 'history-2',
          action: 'DETAILS_UPDATED',
          occurredAt: '2026-10-20T08:00:00.000Z',
          previousStatus: null,
          newStatus: null,
          previousFullName: 'Omer Ahmed Mohamed',
          newFullName: 'Omar Ahmed Mohamed',
          previousJoinDate: null,
          newJoinDate: null,
          reason: null,
        }),
      ]),
    });
    renderApp('/school/students/student-1');

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Omar Ahmed Mohamed' }),
    ).toBeInTheDocument();
    expect(screen.getAllByText('30001010123456').length).toBeGreaterThan(0);
    expect(
      screen.getByText(
        new Intl.DateTimeFormat('en', { dateStyle: 'full', timeZone: 'UTC' }).format(
          new Date(Date.UTC(2026, 9, 18)),
        ),
      ),
    ).toBeInTheDocument();
    expect(await screen.findByText('Qalyubia › Qalyub')).toBeInTheDocument();

    const parentSection = screen.getByRole('region', { name: 'Parent' });
    expect(
      await within(parentSection).findByRole('link', { name: /Ahmed Mohamed Ali/ }),
    ).toHaveAttribute('href', '/school/parents/parent-1');

    const history = screen.getByRole('region', { name: 'History' });
    const entries = await within(history).findAllByRole('listitem');
    expect(entries[0]).toHaveTextContent('Details corrected');
    expect(entries[0]).toHaveTextContent('Omer Ahmed Mohamed');
    expect(entries[1]).toHaveTextContent('Registered');

    for (const name of ['Correct details', 'Deactivate', 'Archive']) {
      expect(screen.getByRole('button', { name })).toBeInTheDocument();
    }
    expect(screen.queryByRole('button', { name: 'Reactivate' })).not.toBeInTheDocument();
  });

  it('offers reactivation and archiving for an INACTIVE student, and nothing for an ARCHIVED one', async () => {
    storeSession();
    mockApi(studentPage('INACTIVE'));
    renderApp('/school/students/student-1');

    expect(await screen.findByText('This student is inactive.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Reactivate' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Archive' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Deactivate' })).not.toBeInTheDocument();
  });

  it('is read-only once ARCHIVED', async () => {
    storeSession();
    mockApi(studentPage('ARCHIVED'));
    renderApp('/school/students/student-1');

    expect(
      await screen.findByText(/This student is archived. Archiving is final/),
    ).toBeInTheDocument();
    for (const name of ['Correct details', 'Deactivate', 'Reactivate', 'Archive']) {
      expect(screen.queryByRole('button', { name })).not.toBeInTheDocument();
    }
  });

  it('corrects the name and join date, sending only what changed', async () => {
    const user = userEvent.setup();
    storeSession();
    const api = mockApi({
      ...studentPage(),
      'PATCH /students/student-1': (request) => ok(student(request.body as object)),
    });
    renderApp('/school/students/student-1');
    await screen.findByRole('heading', { level: 1, name: 'Omar Ahmed Mohamed' });

    await user.click(screen.getByRole('button', { name: 'Correct details' }));
    const dialog = await screen.findByRole('dialog', { name: "Correct the student's details" });
    const own = within(dialog).getByLabelText("Student's first name");
    expect(own).toHaveValue('Omar');
    expect(within(dialog).getByText('Ahmed Mohamed')).toBeInTheDocument();
    await user.clear(own);
    await user.type(own, 'Amr');
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Amr Ahmed Mohamed' }),
    ).toBeInTheDocument();
    expect(api.callsTo('PATCH /students/student-1')[0]?.body).toEqual({
      fullName: 'Amr Ahmed Mohamed',
    });

    await user.click(screen.getByRole('button', { name: 'Correct details' }));
    const again = await screen.findByRole('dialog');
    const date = within(again).getByLabelText(/Join date/);
    await user.clear(date);
    await user.type(date, '2026-10-20');
    await user.click(within(again).getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(api.callsTo('PATCH /students/student-1')).toHaveLength(2));
    expect(api.callsTo('PATCH /students/student-1')[1]?.body).toEqual({ joinDate: '2026-10-20' });
  });

  it('corrects the National ID only with a reason', async () => {
    const user = userEvent.setup();
    storeSession();
    const api = mockApi({
      ...studentPage(),
      'PATCH /students/student-1': (request) => ok(student(request.body as object)),
    });
    renderApp('/school/students/student-1');
    await screen.findByRole('heading', { level: 1, name: 'Omar Ahmed Mohamed' });

    await user.click(screen.getByRole('button', { name: 'Correct details' }));
    const dialog = await screen.findByRole('dialog', { name: "Correct the student's details" });
    // No reason is asked while the National ID is unchanged.
    expect(within(dialog).queryByLabelText(/Reason for the correction/)).not.toBeInTheDocument();
    const nationalId = within(dialog).getByLabelText('National ID');
    await user.clear(nationalId);
    await user.type(nationalId, '٣٠٠٠١٠١٠١٢٣٤٥٧');
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));

    expect(
      await within(dialog).findByText('Write why the National ID is being corrected.'),
    ).toBeInTheDocument();
    expect(api.callsTo('PATCH /students/student-1')).toHaveLength(0);

    await user.type(
      within(dialog).getByLabelText(/Reason for the correction/),
      'A digit was typed wrong',
    );
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(api.callsTo('PATCH /students/student-1')).toHaveLength(1));
    expect(api.callsTo('PATCH /students/student-1')[0]?.body).toEqual({
      nationalId: '30001010123457',
      reason: 'A digit was typed wrong',
    });
  });

  it('puts a National ID that belongs to another student on its field', async () => {
    const user = userEvent.setup();
    storeSession();
    mockApi({
      ...studentPage(),
      'PATCH /students/student-1': apiError(409, 'STUDENT_NATIONAL_ID_CONFLICT'),
    });
    renderApp('/school/students/student-1');
    await screen.findByRole('heading', { level: 1, name: 'Omar Ahmed Mohamed' });

    await user.click(screen.getByRole('button', { name: 'Correct details' }));
    const dialog = await screen.findByRole('dialog');
    const nationalId = within(dialog).getByLabelText('National ID');
    await user.clear(nationalId);
    await user.type(nationalId, '30001010123457');
    await user.type(within(dialog).getByLabelText(/Reason for the correction/), 'Typo');
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));

    await waitFor(() =>
      expect(within(dialog).getByLabelText('National ID')).toHaveAccessibleDescription(
        expect.stringContaining('This National ID is already registered in QSMS.'),
      ),
    );
  });

  it('asks to set the gender of a student registered before it was recorded', async () => {
    const user = userEvent.setup();
    storeSession();
    const api = mockApi({
      ...studentPage(),
      'GET /students/student-1': ok(student({ gender: null })),
      'GET /students/student-1/history': ok([
        historyEntry({ newGender: null }),
        historyEntry({
          id: 'history-2',
          action: 'DETAILS_UPDATED',
          newStatus: null,
          newFullName: null,
          newJoinDate: null,
          newGender: null,
          previousNationalId: '30001010123450',
          newNationalId: '30001010123456',
          reason: 'Typo at registration',
        }),
      ]),
      'PATCH /students/student-1': (request) => ok(student(request.body as object)),
    });
    renderApp('/school/students/student-1');

    expect(await screen.findByText(/registered before gender was recorded/)).toBeInTheDocument();
    const history = screen.getByRole('region', { name: 'History' });
    const [latest] = await within(history).findAllByRole('listitem');
    expect(latest).toHaveTextContent('30001010123450');
    expect(latest).toHaveTextContent('Typo at registration');

    await user.click(screen.getByRole('button', { name: 'Set gender' }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('radio', { name: 'Female' }));
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(api.callsTo('PATCH /students/student-1')).toHaveLength(1));
    expect(api.callsTo('PATCH /students/student-1')[0]?.body).toEqual({ gender: 'FEMALE' });
    expect(await screen.findByText('Female', { selector: 'dd, dd *' })).toBeInTheDocument();
  });

  it('deactivates with a reason, then shows the new status and its actions', async () => {
    const user = userEvent.setup();
    storeSession();
    const api = mockApi({
      ...studentPage(),
      'POST /students/student-1/deactivate': ok(student({ status: 'INACTIVE' })),
    });
    renderApp('/school/students/student-1');
    await screen.findByRole('heading', { level: 1, name: 'Omar Ahmed Mohamed' });

    await user.click(screen.getByRole('button', { name: 'Deactivate' }));
    const dialog = await screen.findByRole('dialog', { name: 'Deactivate Omar Ahmed Mohamed?' });
    await user.type(within(dialog).getByLabelText(/Reason/), 'Moved away for the summer');
    await user.click(within(dialog).getByRole('button', { name: 'Deactivate' }));

    expect(await screen.findByText('This student is inactive.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Reactivate' })).toBeInTheDocument();
    expect(api.callsTo('POST /students/student-1/deactivate')[0]?.body).toEqual({
      reason: 'Moved away for the summer',
    });
  });

  it('archives only after saying it is final; an empty reason is sent as none', async () => {
    const user = userEvent.setup();
    storeSession();
    const api = mockApi({
      ...studentPage(),
      'POST /students/student-1/archive': ok(student({ status: 'ARCHIVED' })),
    });
    renderApp('/school/students/student-1');
    await screen.findByRole('heading', { level: 1, name: 'Omar Ahmed Mohamed' });

    await user.click(screen.getByRole('button', { name: 'Archive' }));
    const dialog = await screen.findByRole('dialog', { name: 'Archive Omar Ahmed Mohamed?' });
    expect(within(dialog).getByText(/Archiving is final/)).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Archive' }));

    expect(await screen.findByText(/This student is archived/)).toBeInTheDocument();
    expect(api.callsTo('POST /students/student-1/archive')[0]?.body).toEqual({ reason: null });
  });

  it('explains a refused transition and reloads the student', async () => {
    const user = userEvent.setup();
    storeSession();
    const api = mockApi({
      ...studentPage(),
      'POST /students/student-1/deactivate': apiError(422, 'STUDENT_INVALID_STATUS_TRANSITION'),
    });
    renderApp('/school/students/student-1');
    await screen.findByRole('heading', { level: 1, name: 'Omar Ahmed Mohamed' });

    await user.click(screen.getByRole('button', { name: 'Deactivate' }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: 'Deactivate' }));

    expect(
      await within(dialog).findByText(
        "This is not possible in the student's current status. The page now shows it.",
      ),
    ).toBeInTheDocument();
    await waitFor(() => expect(api.callsTo('GET /students/student-1')).toHaveLength(2));
  });

  it.each([
    ['a student of another school', ok(student({ schoolId: 'school-2' }))],
    ['403 ACCESS_DENIED', apiError(403, 'ACCESS_DENIED')],
    ['404 STUDENT_NOT_FOUND', apiError(404, 'STUDENT_NOT_FOUND')],
  ])('shows nothing of %s', async (_case, answer) => {
    storeSession();
    mockApi({
      ...PEOPLE_BASE,
      'POST /auth/refresh': ok(schoolManagerTokens([SCHOOL_1, SCHOOL_2])),
      'GET /students/student-1': answer,
    });
    renderApp('/school/students/student-1');

    expect(
      await screen.findByRole('heading', { name: 'This student is not available' }),
    ).toBeInTheDocument();
    expect(screen.queryByText('Omar Ahmed Mohamed')).not.toBeInTheDocument();
  });
});

describe('people of the school: access, isolation, language and theme', () => {
  it.each(['/school/students', '/school/students/new', '/school/teachers'])(
    'keeps another active role out of %s',
    async (path) => {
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
      renderApp(path);

      expect(
        await screen.findByRole('heading', { name: 'This area belongs to another role' }),
      ).toBeInTheDocument();
      expect(api.calls.some((call) => /^\/(students|parents|teachers)/.test(call.path))).toBe(
        false,
      );
    },
  );

  it('switching school reloads the lists for the new school and never shows the previous one', async () => {
    const user = userEvent.setup();
    storeSession();
    const api = mockApi({
      ...PEOPLE_BASE,
      'POST /auth/refresh': ok(schoolManagerTokens([SCHOOL_1, SCHOOL_2])),
      'GET /students/schools/school-1': page([OMAR]),
      'GET /students/schools/school-2': page([
        student({ id: 'student-7', schoolId: 'school-2', fullName: 'Hoda Samia Hassan' }),
      ]),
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
    const router = renderApp('/school/students');
    expect(await screen.findByRole('link', { name: 'Omar Ahmed Mohamed' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Change role or workspace/ }));
    const switcher = await screen.findByRole('dialog', { name: 'Role and workspace' });
    await user.click(within(switcher).getByRole('button', { name: /Al Huda School/ }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/school'));

    await router.navigate('/school/students');
    expect(await screen.findByRole('link', { name: 'Hoda Samia Hassan' })).toBeInTheDocument();
    expect(screen.queryByText('Omar Ahmed Mohamed')).not.toBeInTheDocument();
    expect(api.callsTo('GET /students/schools/school-2').length).toBeGreaterThan(0);
  });

  it('reads in Arabic, right to left, in the dark theme', async () => {
    await changeLanguage('ar');
    useThemeStore.getState().setPreference('dark');
    try {
      storeSession();
      mockApi({
        ...PEOPLE_BASE,
        'POST /auth/refresh': ok(schoolManagerTokens()),
        'GET /students/schools/school-1': page([OMAR]),
      });
      renderApp('/school/students');

      expect(await screen.findByRole('heading', { level: 1, name: 'الطلاب' })).toBeInTheDocument();
      expect(document.documentElement).toHaveAttribute('dir', 'rtl');
      expect(document.documentElement).toHaveClass('dark');
      expect(await screen.findByText('نشط')).toBeInTheDocument();
      expect(screen.getByRole('link', { name: 'الطلاب' })).toHaveAttribute('aria-current', 'page');
    } finally {
      useThemeStore.getState().setPreference('system');
    }
  });
});
