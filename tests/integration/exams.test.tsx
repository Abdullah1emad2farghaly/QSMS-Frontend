import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { describe, expect, it } from 'vitest';

import { routeConfig } from '@/app/router/route-config';
import { initAuth } from '@/features/auth';
import { changeLanguage } from '@/lib/i18n';
import { useThemeStore } from '@/stores/theme.store';

import { entity, storeSession, tokens } from '../setup/auth-fixtures';
import { exam, examResults, studentOutcome } from '../setup/exam-fixtures';
import { apiError, created, mockApi, noContent, ok, type FakeResponse } from '../setup/fake-api';
import { group, SURAHS } from '../setup/group-fixtures';
import {
  page,
  PEOPLE_BASE,
  SCHOOL_1,
  SCHOOL_2,
  schoolManagerTokens,
  student,
  teacher,
} from '../setup/people-fixtures';
import { renderWithProviders } from '../setup/test-utils';

/*
 * School Manager, phase 5: exams of the ACTIVE school (Module 30). The
 * lifecycle actions follow the status the API returns; results are read-only.
 */

type User = ReturnType<typeof userEvent.setup>;

const FAJR = group();
const NOOR = group({ id: 'group-2', name: 'Al Noor Circle', teacher: null });
const KHALED = teacher({ groupsCount: 1 });
const MONA = teacher({
  id: 'teacher-2',
  userId: 'user-22',
  name: 'Mona Adel Fathy',
  phone: '+201005556667',
});
const EXAM_PATH = '/school/exams/exam-1';

const BASE = {
  ...PEOPLE_BASE,
  'POST /auth/refresh': ok(schoolManagerTokens()),
  'GET /quran/surahs': SURAHS,
  // Every group of the school (names of the targets) and the active ones (the form).
  'GET /groups/schools/school-1': page([FAJR, NOOR], 2, 1, 100),
  'GET /teachers/schools/school-1': page([KHALED, MONA], 2, 1, 100),
};

function examPage(current = exam(), answers: Record<string, FakeResponse | FakeResponse[]> = {}) {
  return {
    ...BASE,
    'GET /exams/exam-1': ok(current),
    'GET /exams/exam-1/groups': ok([
      { groupId: 'group-1', groupName: 'Al Fajr Circle', total: 2, pending: 1 },
    ]),
    ...answers,
  };
}

function renderApp(path: string) {
  initAuth();
  const router = createMemoryRouter(routeConfig, { initialEntries: [path] });
  renderWithProviders(<RouterProvider router={router} />);
  return router;
}

async function confirmAction(user: User, open: string, confirm: string) {
  await user.click(await screen.findByRole('button', { name: open }));
  const dialog = await screen.findByRole('alertdialog');
  await user.click(within(dialog).getByRole('button', { name: confirm }));
  return dialog;
}

const actionNames = () =>
  [
    'Edit',
    'Schedule',
    'Cancel exam',
    'Delete',
    'Set end time',
    'Change end time',
    'Complete exam',
    'End exam',
  ].filter((name) => screen.queryByRole('button', { name }) !== null);

describe('exams list', () => {
  it('lists the exams of the active school with their schedule, targets and questions, filtered by the API', async () => {
    const user = userEvent.setup();
    storeSession();
    const api = mockApi({
      ...BASE,
      'GET /exams/schools/school-1': page([
        exam({
          status: 'SCHEDULED',
          examiners: [{ teacherId: 'teacher-1', assignedAt: '2026-11-25T08:00:00.000Z' }],
        }),
        exam({ id: 'exam-2', status: 'DRAFT', wholeSchool: true, groupIds: [], endAt: null }),
      ]),
    });
    renderApp('/school/exams');

    const table = await screen.findByRole('table', { name: 'Exams of the school' });
    const rows = within(table).getAllByRole('row').slice(1);
    expect(rows).toHaveLength(2);
    expect(rows[0]).toHaveTextContent('Dec 7, 2026');
    expect(rows[0]).toHaveTextContent(/10:00.AM – 12:00.PM/);
    expect(rows[0]).toHaveTextContent('Scheduled');
    expect(await within(rows[0] as HTMLElement).findByText('Al Fajr Circle')).toBeInTheDocument();
    expect(rows[0]).toHaveTextContent('5 questions × 10');
    expect(rows[0]).toHaveTextContent('Out of 50');
    expect(rows[0]).toHaveTextContent('1 examiner');
    expect(rows[1]).toHaveTextContent('Whole school');
    expect(rows[1]).toHaveTextContent('no end time');
    expect(rows[1]).toHaveTextContent('Draft');
    expect(within(table).getAllByRole('link', { name: 'Dec 7, 2026' })[0]).toHaveAttribute(
      'href',
      '/school/exams/exam-1',
    );
    expect(api.callsTo('GET /exams/schools/school-1')[0]?.params).toEqual({
      page: '1',
      pageSize: '20',
      sort: '-startAt',
    });

    await user.click(screen.getByLabelText('Status'));
    await user.click(await screen.findByRole('option', { name: 'Scheduled' }));
    await waitFor(() =>
      expect(api.callsTo('GET /exams/schools/school-1').at(-1)?.params).toMatchObject({
        status: 'SCHEDULED',
      }),
    );
  });

  it('invites to create the first exam', async () => {
    storeSession();
    mockApi({ ...BASE, 'GET /exams/schools/school-1': page([]) });
    renderApp('/school/exams');

    expect(await screen.findByText('No exams yet')).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: 'Create an exam' })[0]).toHaveAttribute(
      'href',
      '/school/exams/new',
    );
  });
});

describe('exam creation', () => {
  it('checks the configuration, then creates a DRAFT with Cairo times sent in UTC', async () => {
    const user = userEvent.setup();
    storeSession();
    const api = mockApi({
      ...BASE,
      'POST /exams': created(exam({ id: 'exam-9' })),
      'GET /exams/exam-9': ok(exam({ id: 'exam-9' })),
      'GET /exams/exam-9/groups': ok([]),
    });
    const router = renderApp('/school/exams/new');

    await user.click(await screen.findByRole('button', { name: 'Create exam' }));
    expect(await screen.findByText('Enter the start date and time.')).toBeInTheDocument();
    expect(screen.getByText('Choose at least one group, or the whole school.')).toBeInTheDocument();
    expect(api.callsTo('POST /exams')).toHaveLength(0);

    await user.click(screen.getByLabelText('Groups'));
    await user.click(await screen.findByRole('option', { name: 'Al Fajr Circle' }));
    await user.keyboard('{Escape}');
    fireEvent.change(screen.getByLabelText(/Starts at/), { target: { value: '2026-12-07T10:00' } });
    fireEvent.change(screen.getByLabelText(/Ends at/), { target: { value: '2026-12-07T12:00' } });
    await user.type(screen.getByLabelText(/Questions/), '5');
    await user.type(screen.getByLabelText(/Maximum score per question/), '10');
    await user.click(screen.getByLabelText(/^Examiners/));
    await user.click(await screen.findByRole('option', { name: /Mona Adel Fathy/ }));
    await user.keyboard('{Escape}');
    await user.click(screen.getByRole('button', { name: 'Create exam' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/school/exams/exam-9'));
    expect(api.callsTo('POST /exams')[0]?.body).toEqual({
      schoolId: 'school-1',
      startAt: '2026-12-07T08:00:00.000Z',
      endAt: '2026-12-07T10:00:00.000Z',
      questionCount: 5,
      maxScore: 10,
      wholeSchool: false,
      groupIds: ['group-1'],
      examinerTeacherIds: ['teacher-2'],
    });
  });

  it('sends no groups for a whole-school exam without an end, and shows a refused target on the field', async () => {
    const user = userEvent.setup();
    storeSession();
    const api = mockApi({ ...BASE, 'POST /exams': apiError(422, 'EXAM_INVALID_TARGET') });
    renderApp('/school/exams/new');

    await user.click(await screen.findByRole('radio', { name: /Whole school/ }));
    fireEvent.change(screen.getByLabelText(/Starts at/), { target: { value: '2026-07-07T10:00' } });
    await user.type(screen.getByLabelText(/Questions/), '3');
    await user.type(screen.getByLabelText(/Maximum score per question/), '2.5');
    await user.click(screen.getByRole('button', { name: 'Create exam' }));

    await waitFor(() => expect(api.callsTo('POST /exams')).toHaveLength(1));
    expect(api.callsTo('POST /exams')[0]?.body).toMatchObject({
      // Summer time in Cairo is UTC+3.
      startAt: '2026-07-07T07:00:00.000Z',
      endAt: null,
      maxScore: 2.5,
      wholeSchool: true,
      groupIds: [],
    });
    expect(
      await screen.findByText('A chosen group is not an active group of your school.'),
    ).toBeInTheDocument();
  });
});

describe('the exam lifecycle', () => {
  it('a DRAFT can be edited, scheduled, cancelled or deleted, and has no results yet', async () => {
    storeSession();
    mockApi(examPage());
    renderApp(EXAM_PATH);

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Exam of Monday, December 7, 2026' }),
    ).toBeInTheDocument();
    expect(screen.getByText(/10:00.AM – 12:00.PM/)).toBeInTheDocument();
    expect(actionNames()).toEqual(['Edit', 'Schedule', 'Cancel exam', 'Delete']);
    expect(screen.getByText('50')).toBeInTheDocument();
    expect(screen.queryByRole('tab', { name: 'Results' })).not.toBeInTheDocument();
    expect(screen.getByRole('listitem', { current: 'step' })).toHaveTextContent('Draft');
  });

  it('schedules a draft, showing the status the API answers, and explains a refusal', async () => {
    const user = userEvent.setup();
    storeSession();
    const scheduled = exam({ status: 'SCHEDULED' });
    const api = mockApi(
      examPage(exam(), {
        'POST /exams/exam-1/schedule': [apiError(422, 'EXAM_START_NOT_IN_FUTURE'), ok(scheduled)],
      }),
    );
    renderApp(EXAM_PATH);

    const dialog = await confirmAction(user, 'Schedule', 'Schedule exam');
    expect(await within(dialog).findByText('The start must be in the future.')).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Schedule exam' }));

    expect(await screen.findByText('The exam is scheduled.')).toBeInTheDocument();
    expect(api.callsTo('POST /exams/exam-1/schedule')).toHaveLength(2);
    await waitFor(() => expect(actionNames()).toEqual(['Edit', 'Cancel exam', 'Delete']));
  });

  it('edits only what changed', async () => {
    const user = userEvent.setup();
    storeSession();
    const api = mockApi(
      examPage(exam(), { 'PATCH /exams/exam-1': ok(exam({ questionCount: 6, maxTotal: 60 })) }),
    );
    renderApp(EXAM_PATH);

    await user.click(await screen.findByRole('button', { name: 'Edit' }));
    const dialog = await screen.findByRole('dialog', { name: 'Edit the exam' });
    const count = within(dialog).getByLabelText(/Questions/);
    await user.clear(count);
    await user.type(count, '6');
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));

    await waitFor(() =>
      expect(api.callsTo('PATCH /exams/exam-1')[0]?.body).toEqual({ questionCount: 6 }),
    );
    expect(await screen.findByText('60')).toBeInTheDocument();
  });

  it('deletes an exam before it starts and returns to the list', async () => {
    const user = userEvent.setup();
    storeSession();
    const api = mockApi(
      examPage(exam(), {
        'DELETE /exams/exam-1': noContent(),
        'GET /exams/schools/school-1': page([]),
      }),
    );
    const router = renderApp(EXAM_PATH);

    await confirmAction(user, 'Delete', 'Delete exam');
    await waitFor(() => expect(router.state.location.pathname).toBe('/school/exams'));
    expect(api.callsTo('DELETE /exams/exam-1')).toHaveLength(1);
    expect(await screen.findByText('The exam is deleted.')).toBeInTheDocument();
  });

  it('cancels a scheduled exam', async () => {
    const user = userEvent.setup();
    storeSession();
    const api = mockApi(
      examPage(exam({ status: 'SCHEDULED' }), {
        'POST /exams/exam-1/cancel': ok(exam({ status: 'CANCELLED' })),
      }),
    );
    renderApp(EXAM_PATH);

    await confirmAction(user, 'Cancel exam', 'Cancel exam');
    expect(await screen.findByText('Cancelled before it started')).toBeInTheDocument();
    expect(api.callsTo('POST /exams/exam-1/cancel')).toHaveLength(1);
    expect(actionNames()).toEqual([]);
  });

  it('a STARTED exam without an end time is completed by hand, or given an end time', async () => {
    const user = userEvent.setup();
    storeSession();
    const started = exam({ status: 'STARTED', endAt: null });
    const api = mockApi(
      examPage(started, {
        'POST /exams/exam-1/complete': ok(exam({ status: 'COMPLETED', endAt: null })),
        'GET /exams/exam-1/results': ok(examResults()),
        'GET /students/student-1': ok(student()),
      }),
    );
    renderApp(EXAM_PATH);

    expect(await screen.findByText(/no end time: complete it/)).toBeInTheDocument();
    expect(actionNames()).toEqual(['Set end time', 'Complete exam']);
    const dialog = await confirmAction(user, 'Complete exam', 'Complete exam');
    expect(within(dialog).getByText(/marked absent, with no score/)).toBeInTheDocument();

    expect(
      await screen.findByText('The exam is completed. Students not examined are marked absent.'),
    ).toBeInTheDocument();
    expect(api.callsTo('POST /exams/exam-1/complete')).toHaveLength(1);
    await waitFor(() => expect(actionNames()).toEqual(['End exam']));
  });

  it('a STARTED exam with an end time can only have it changed (strictly in the future)', async () => {
    const user = userEvent.setup();
    storeSession();
    const api = mockApi(
      examPage(exam({ status: 'STARTED' }), {
        'GET /exams/exam-1/results': ok(examResults({ status: 'STARTED', absent: [] })),
        'GET /students/student-1': ok(student()),
        'PUT /exams/exam-1/end-time': [
          apiError(422, 'EXAM_END_NOT_IN_FUTURE'),
          ok(exam({ status: 'STARTED', endAt: '2026-12-07T11:00:00.000Z' })),
        ],
      }),
    );
    renderApp(EXAM_PATH);

    await screen.findByRole('heading', { level: 1 });
    expect(actionNames()).toEqual(['Change end time']);
    await user.click(screen.getByRole('button', { name: 'Change end time' }));
    const dialog = await screen.findByRole('dialog', { name: 'Change the end time' });
    const end = within(dialog).getByLabelText(/Ends at/);
    expect(end).toHaveValue('2026-12-07T12:00');
    fireEvent.change(end, { target: { value: '2026-12-07T13:00' } });
    await user.click(within(dialog).getByRole('button', { name: 'Save end time' }));
    expect(await within(dialog).findByText('The end must be in the future.')).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Save end time' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(api.callsTo('PUT /exams/exam-1/end-time').at(-1)?.body).toEqual({
      endAt: '2026-12-07T11:00:00.000Z',
    });
  });

  it('a COMPLETED exam can only be ended, which is final', async () => {
    const user = userEvent.setup();
    storeSession();
    const api = mockApi(
      examPage(exam({ status: 'COMPLETED' }), {
        'POST /exams/exam-1/end': ok(exam({ status: 'ENDED' })),
        'GET /exams/exam-1/results': ok(examResults()),
        'GET /students/student-1': ok(student()),
      }),
    );
    renderApp(EXAM_PATH);

    await screen.findByRole('heading', { level: 1 });
    expect(actionNames()).toEqual(['End exam']);
    const dialog = await confirmAction(user, 'End exam', 'End exam');
    expect(within(dialog).getByText(/final and one-way/)).toBeInTheDocument();

    expect(await screen.findByText(/This exam is ended/)).toBeInTheDocument();
    expect(api.callsTo('POST /exams/exam-1/end')).toHaveLength(1);
    expect(actionNames()).toEqual([]);
    expect(screen.queryByRole('button', { name: 'Add an examiner' })).not.toBeInTheDocument();
  });
});

describe('examiners', () => {
  it('adds a teacher of the school, refusing one who is not eligible, and removes one', async () => {
    const user = userEvent.setup();
    storeSession();
    const withKhaled = exam({
      examiners: [{ teacherId: 'teacher-1', assignedAt: '2026-11-25T08:00:00.000Z' }],
    });
    const api = mockApi(
      examPage(withKhaled, {
        'POST /exams/exam-1/examiners': [
          apiError(422, 'EXAM_EXAMINER_NOT_ELIGIBLE'),
          created(
            exam({
              examiners: [
                { teacherId: 'teacher-1', assignedAt: '2026-11-25T08:00:00.000Z' },
                { teacherId: 'teacher-2', assignedAt: '2026-12-01T08:00:00.000Z' },
              ],
            }),
          ),
        ],
        'DELETE /exams/exam-1/examiners/teacher-1': ok(exam()),
      }),
    );
    renderApp(`${EXAM_PATH}?tab=examiners`);

    const panel = await screen.findByRole('region', { name: 'Examiners' });
    expect(await within(panel).findByText('Khaled Ahmed Hassan')).toBeInTheDocument();

    await user.click(within(panel).getByRole('button', { name: 'Add an examiner' }));
    const dialog = await screen.findByRole('dialog', { name: 'Add an examiner' });
    await user.click(within(dialog).getByLabelText(/Teacher/));
    // Khaled is already an examiner.
    expect(await screen.findAllByRole('option')).toHaveLength(1);
    await user.click(screen.getByRole('option', { name: /Mona Adel Fathy/ }));
    await user.click(within(dialog).getByRole('button', { name: 'Add an examiner' }));
    expect(
      await within(dialog).findByText('Only teachers registered in your school can examine.'),
    ).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Add an examiner' }));

    expect(await screen.findByText('Mona Adel Fathy is now an examiner.')).toBeInTheDocument();
    expect(api.callsTo('POST /exams/exam-1/examiners').at(-1)?.body).toEqual({
      teacherId: 'teacher-2',
    });

    await user.click(within(panel).getByRole('button', { name: 'Remove Khaled Ahmed Hassan' }));
    const confirm = await screen.findByRole('alertdialog');
    await user.click(within(confirm).getByRole('button', { name: 'Remove' }));
    await waitFor(() =>
      expect(api.callsTo('DELETE /exams/exam-1/examiners/teacher-1')).toHaveLength(1),
    );
  });
});

describe('students and results', () => {
  it('shows each target group with its pending students, read per group', async () => {
    const user = userEvent.setup();
    storeSession();
    const api = mockApi(
      examPage(exam({ status: 'STARTED' }), {
        'GET /exams/exam-1/groups/group-1/students': page([
          {
            studentId: 'student-2',
            fullName: 'Laila Ahmed Mohamed',
            groupId: 'group-1',
            groupName: 'Al Fajr Circle',
            examinationStatus: 'PENDING',
          },
        ]),
      }),
    );
    renderApp(EXAM_PATH);

    const targets = await screen.findByRole('region', { name: 'Students to examine' });
    expect(
      await within(targets).findByText('1 of 2 students not examined yet'),
    ).toBeInTheDocument();
    expect(within(targets).getByText(/frozen when the exam started/)).toBeInTheDocument();
    await user.click(within(targets).getByRole('button', { name: 'Show students' }));
    expect(
      await within(targets).findByRole('link', { name: 'Laila Ahmed Mohamed' }),
    ).toBeInTheDocument();
    expect(api.callsTo('GET /exams/exam-1/groups/group-1/students')[0]?.params).toEqual({
      page: '1',
      pageSize: '20',
    });
  });

  it('shows the recorded results and the absent students, read-only', async () => {
    storeSession();
    mockApi(
      examPage(exam({ status: 'COMPLETED' }), {
        'GET /exams/exam-1/results': ok(examResults()),
        'GET /students/student-1': ok(student()),
      }),
    );
    renderApp(`${EXAM_PATH}?tab=results`);

    const results = await screen.findByRole('region', { name: 'Recorded results' });
    expect(await within(results).findByText('Omar Ahmed Mohamed')).toBeInTheDocument();
    expect(within(results).getByText('40.5')).toBeInTheDocument();
    // Each question with its score and counters (0.83.0), and the counters summed.
    const scores = within(results).getByRole('table', { name: 'Score per question' });
    const rows = within(scores).getAllByRole('row').slice(1);
    expect(rows).toHaveLength(5);
    expect(rows[0]).toHaveTextContent('Q18.5/10201');
    expect(
      within(results).getByText('Hidden errors', { selector: 'dt' }).nextSibling,
    ).toHaveTextContent('10');

    const absent = screen.getByRole('region', { name: 'Marked absent' });
    expect(within(absent).getByRole('link', { name: 'Laila Ahmed Mohamed' })).toBeInTheDocument();
    // No way to record, change or delete a result here.
    expect(within(results).queryByRole('button')).not.toBeInTheDocument();
    expect(within(results).queryByRole('textbox')).not.toBeInTheDocument();
  });

  it('approves the results once the exam completed, telling what it does', async () => {
    const user = userEvent.setup();
    storeSession();
    const completed = exam({ status: 'COMPLETED' });
    const api = mockApi(
      examPage(completed, {
        'GET /exams/exam-1/results': ok(examResults()),
        'GET /students/student-1': ok(student()),
        'POST /exams/exam-1/approve-results': ok({
          ...completed,
          resultsApprovedAt: '2026-12-07T11:00:00.000Z',
        }),
      }),
    );
    renderApp(`${EXAM_PATH}?tab=results`);

    expect(await screen.findByText('Awaiting approval')).toBeInTheDocument();
    const card = await screen.findByRole('region', {
      name: 'The results are waiting for your approval',
    });
    expect(within(card).getByText('1 recorded · 1 absent')).toBeInTheDocument();
    await user.click(within(card).getByRole('button', { name: 'Approve results' }));

    const dialog = await screen.findByRole('alertdialog', {
      name: 'Approve the results of this exam?',
    });
    expect(api.callsTo('POST /exams/exam-1/approve-results')).toHaveLength(0);
    await user.click(within(dialog).getByRole('button', { name: 'Approve and notify parents' }));

    expect(
      await screen.findByText('The results are approved and the parents are notified.'),
    ).toBeInTheDocument();
    expect(api.callsTo('POST /exams/exam-1/approve-results')).toHaveLength(1);
    expect(screen.getAllByText('Results approved').length).toBeGreaterThan(0);
    expect(screen.queryByRole('button', { name: 'Approve results' })).not.toBeInTheDocument();
  });

  it('offers no approval while examiners still record', async () => {
    storeSession();
    mockApi(
      examPage(exam({ status: 'STARTED' }), {
        'GET /exams/exam-1/results': ok(examResults({ status: 'STARTED', absent: [] })),
        'GET /students/student-1': ok(student()),
      }),
    );
    renderApp(`${EXAM_PATH}?tab=results`);

    expect(await screen.findByText('Examiners are still recording')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Approve results' })).not.toBeInTheDocument();
  });

  it("lists a student's exam results and absences on their record", async () => {
    const user = userEvent.setup();
    storeSession();
    const api = mockApi({
      ...BASE,
      'GET /students/student-1': ok(student({ groupId: 'group-1', groupName: 'Al Fajr Circle' })),
      'GET /groups/group-1': ok(FAJR),
      'GET /attendance/students/student-1': page([]),
      'GET /exams/students/student-1': page([
        studentOutcome(),
        studentOutcome({
          exam: {
            ...studentOutcome().exam,
            id: 'exam-0',
            startAt: '2026-11-02T08:00:00.000Z',
            endAt: null,
          },
          outcome: 'ABSENT',
          result: null,
        }),
      ]),
    });
    renderApp('/school/students/student-1/record');

    await user.click(await screen.findByRole('tab', { name: 'Exams' }));
    expect(await screen.findByText('40.5')).toBeInTheDocument();
    expect(screen.getByText('Absent')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Exam of Dec 7, 2026/ })).toHaveAttribute(
      'href',
      EXAM_PATH,
    );
    expect(api.callsTo('GET /exams/students/student-1')[0]?.params).toEqual({
      page: '1',
      pageSize: '20',
      sort: '-startAt',
    });
  });
});

describe('exams: access, isolation, language and theme', () => {
  it.each([
    ['an exam of another school', ok(exam({ schoolId: 'school-2' }))],
    ['403 ACCESS_DENIED', apiError(403, 'ACCESS_DENIED')],
    ['404 EXAM_NOT_FOUND', apiError(404, 'EXAM_NOT_FOUND')],
  ])('shows nothing of %s', async (_case, answer) => {
    storeSession();
    const api = mockApi({
      ...examPage(exam(), { 'GET /exams/exam-1': answer }),
      'POST /auth/refresh': ok(schoolManagerTokens([SCHOOL_1, SCHOOL_2])),
    });
    renderApp(EXAM_PATH);

    expect(
      await screen.findByRole('heading', { name: 'This exam is not available' }),
    ).toBeInTheDocument();
    expect(api.callsTo('GET /exams/exam-1/groups')).toHaveLength(0);
  });

  it.each(['/school/exams', '/school/exams/new', EXAM_PATH])(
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
      expect(api.calls.some((call) => call.path.startsWith('/exams'))).toBe(false);
    },
  );

  it('reads in Arabic, right to left, in the dark theme', async () => {
    await changeLanguage('ar');
    useThemeStore.getState().setPreference('dark');
    try {
      storeSession();
      mockApi(examPage(exam({ status: 'SCHEDULED' })));
      renderApp(EXAM_PATH);

      expect(await screen.findByRole('button', { name: 'إلغاء الامتحان' })).toBeInTheDocument();
      expect(document.documentElement).toHaveAttribute('dir', 'rtl');
      expect(document.documentElement).toHaveClass('dark');
      expect(screen.getAllByText('مجدول').length).toBeGreaterThan(0);
      expect(
        screen
          .getAllByRole('link', { name: 'الامتحانات' })
          .some((link) => link.getAttribute('aria-current') === 'page'),
      ).toBe(true);
    } finally {
      useThemeStore.getState().setPreference('system');
    }
  });
});
