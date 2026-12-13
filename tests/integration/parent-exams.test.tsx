import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { describe, expect, it } from 'vitest';

import { routeConfig } from '@/app/router/route-config';
import { initAuth } from '@/features/auth';
import type { StudentExamOutcome } from '@/features/exams';
import type { ExamSchedule } from '@/features/parent-portal/types/parent-portal.types';
import { changeLanguage } from '@/lib/i18n';

import { storeSession } from '../setup/auth-fixtures';
import { apiError, mockApi, ok } from '../setup/fake-api';
import { parentChildApi, parentTokens } from '../setup/parent-fixtures';
import { page } from '../setup/people-fixtures';
import { renderWithProviders } from '../setup/test-utils';

/*
 * Parent, phase 6: a child's exam results and absences
 * (`GET /exams/students/{id}`, the child's "Exams" tab) and the exam schedule
 * of the children's schools (`GET /exams/schedule`, `/parent/exams`).
 * 07:00Z is 9:00 in Cairo (UTC+2).
 */

const EXAMINED: StudentExamOutcome = {
  exam: {
    id: 'exam-1',
    schoolId: 'school-1',
    status: 'ENDED',
    wholeSchool: true,
    startAt: '2026-11-28T07:00:00.000Z',
    endAt: '2026-11-28T09:00:00.000Z',
    resultsApproved: true,
    questionCount: 3,
    maxScore: 10,
  },
  outcome: 'EXAMINED',
  resultApproved: true,
  // Recorded before 0.83.0: no counters.
  result: {
    scores: [9, 8.5, 7],
    total: 24.5,
    maxTotal: 30,
    recordedAt: '2026-11-28T08:30:00.000Z',
    questions: [
      { question: 1, score: 9, hiddenErrors: null, clearErrors: null, prompts: null },
      { question: 2, score: 8.5, hiddenErrors: null, clearErrors: null, prompts: null },
      { question: 3, score: 7, hiddenErrors: null, clearErrors: null, prompts: null },
    ],
    errorTotals: null,
  },
};
const ABSENT: StudentExamOutcome = {
  exam: { ...EXAMINED.exam, id: 'exam-0', startAt: '2026-11-14T07:00:00.000Z', endAt: null },
  outcome: 'ABSENT',
  resultApproved: true,
  result: null,
};

function scheduled(overrides: Partial<ExamSchedule> & Pick<ExamSchedule, 'id'>): ExamSchedule {
  return {
    schoolId: 'school-1',
    status: 'SCHEDULED',
    wholeSchool: true,
    startAt: '2026-12-12T07:00:00.000Z',
    endAt: '2026-12-12T09:00:00.000Z',
    resultsApproved: false,
    ...overrides,
  };
}
const SCHEDULE = [
  scheduled({ id: 'exam-2' }),
  scheduled({
    id: 'exam-3',
    schoolId: 'school-2',
    wholeSchool: false,
    status: 'CANCELLED',
    startAt: '2026-12-10T07:00:00.000Z',
    endAt: '2026-12-10T08:00:00.000Z',
  }),
];

function examsApi(overrides: Parameters<typeof parentChildApi>[0] = {}) {
  return {
    ...parentChildApi({
      'GET /exams/students/student-1': page([EXAMINED, ABSENT]),
      'GET /exams/schedule': page(SCHEDULE),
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

describe("a child's exams", () => {
  it('lists the results and absences as recorded, newest first', async () => {
    const user = userEvent.setup();
    storeSession();
    const api = mockApi(examsApi());
    renderApp('/parent/children/student-1?tab=exams');

    const list = await screen.findByRole('list', { name: 'Exams' });
    expect(screen.getByText('2 records')).toBeInTheDocument();
    const results = within(list)
      .getAllByRole('listitem')
      .filter((item) => item.parentElement === list);
    const [examined, absent] = results;
    expect(examined).toHaveTextContent('Exam of Nov 28, 2026');
    expect(examined).toHaveTextContent(/9:00\sAM – 11:00\sAM/);
    expect(examined).toHaveTextContent('24.5 / 30');
    expect(
      within(examined as HTMLElement).getByRole('list', { name: 'Score per question' }),
    ).toHaveTextContent('Q19/10Q28.5/10Q37/10');
    expect(absent).toHaveTextContent('Absent');
    expect(absent).toHaveTextContent('Not examined: no result and no score.');
    expect(within(list).queryByRole('link')).not.toBeInTheDocument();

    expect(api.callsTo('GET /exams/students/student-1')[0]?.params).toEqual({
      page: '1',
      pageSize: '20',
      sort: '-startAt',
    });

    // The page's order maps onto the exam's start.
    await user.click(screen.getByLabelText('Order'));
    await user.click(await screen.findByRole('option', { name: 'Oldest first' }));
    await waitFor(() =>
      expect(api.callsTo('GET /exams/students/student-1').at(-1)?.params).toMatchObject({
        sort: 'startAt',
      }),
    );
  });

  it('shows the counters of each question once approved, and only "examined" before', async () => {
    storeSession();
    const withCounters: StudentExamOutcome = {
      ...EXAMINED,
      result: {
        scores: [9, 8.5, 7],
        total: 24.5,
        maxTotal: 30,
        recordedAt: '2026-11-28T08:30:00.000Z',
        questions: [
          { question: 1, score: 9, hiddenErrors: 1, clearErrors: 0, prompts: 0 },
          { question: 2, score: 8.5, hiddenErrors: 2, clearErrors: 1, prompts: 1 },
          { question: 3, score: 7, hiddenErrors: 3, clearErrors: 0, prompts: 2 },
        ],
        errorTotals: { hiddenErrors: 6, clearErrors: 1, prompts: 3 },
      },
    };
    // Not approved yet: the API gives a Parent no score, only that the child was examined.
    const awaiting: StudentExamOutcome = {
      ...EXAMINED,
      exam: {
        ...EXAMINED.exam,
        id: 'exam-5',
        startAt: '2026-12-05T07:00:00.000Z',
        resultsApproved: false,
      },
      resultApproved: false,
      result: null,
    };
    mockApi(examsApi({ 'GET /exams/students/student-1': page([awaiting, withCounters]) }));
    renderApp('/parent/children/student-1?tab=exams');

    const list = await screen.findByRole('list', { name: 'Exams' });
    const [pending, approved] = within(list)
      .getAllByRole('listitem')
      .filter((item) => item.parentElement === list);
    expect(pending).toHaveTextContent('Examined');
    expect(pending).toHaveTextContent(/once the school approves/);
    expect(pending).not.toHaveTextContent('Absent');

    const table = within(approved as HTMLElement).getByRole('table', {
      name: 'Score per question',
    });
    expect(within(table).getAllByRole('row')[2]).toHaveTextContent('Q28.5/10211');
    expect(approved).toHaveTextContent('Hidden errors6');
    expect(approved).toHaveTextContent('Clear errors1');
    expect(approved).toHaveTextContent('Prompts3');
  });

  it('says in words when there is no result yet, and reports a failure with a retry', async () => {
    const user = userEvent.setup();
    storeSession();
    mockApi(
      examsApi({
        'GET /exams/students/student-1': [apiError(500, 'INTERNAL_ERROR'), page([])],
      }),
    );
    renderApp('/parent/children/student-1?tab=exams');

    expect(await screen.findByText('The exams could not be loaded.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('No exam results yet')).toBeInTheDocument();
  });
});

describe('the exam schedule', () => {
  it("lists the exams of the children's schools, latest start first, from the sidebar", async () => {
    const user = userEvent.setup();
    storeSession();
    const api = mockApi(examsApi());
    const router = renderApp('/parent');

    const nav = await screen.findByRole('navigation', { name: 'Main navigation' });
    await user.click(within(nav).getByRole('link', { name: 'Exams' }));
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Exam schedule' }),
    ).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/parent/exams');
    expect(within(nav).getByRole('link', { name: 'Exams' })).toHaveAttribute(
      'aria-current',
      'page',
    );

    expect(await screen.findByText('2 exams')).toBeInTheDocument();
    const list = screen.getByRole('list', { name: 'Exam schedule' });
    const [atOurSchool, elsewhere] = within(list).getAllByRole('listitem');
    expect(atOurSchool).toHaveTextContent('Exam of Dec 12, 2026');
    expect(atOurSchool).toHaveTextContent(/9:00\sAM – 11:00\sAM/);
    expect(atOurSchool).toHaveTextContent('Whole school');
    expect(atOurSchool).toHaveTextContent('Scheduled');
    // The school is named by the children at it (the Parent receives no school names); archived ones are left out.
    expect(atOurSchool).toHaveTextContent(
      'At the school of Omar Ahmed Mohamed, Yusuf Ahmed Mohamed',
    );
    expect(elsewhere).toHaveTextContent('Specific groups');
    expect(elsewhere).toHaveTextContent('Cancelled');
    expect(elsewhere).not.toHaveTextContent('At the school of');
    expect(
      screen.getByText(/An exam for specific groups may not include your child/),
    ).toBeInTheDocument();

    expect(api.callsTo('GET /exams/schedule')[0]?.params).toEqual({
      page: '1',
      pageSize: '20',
      sort: '-startAt',
    });

    await user.click(screen.getByLabelText('Order'));
    await user.click(await screen.findByRole('option', { name: 'Earliest start first' }));
    await waitFor(() =>
      expect(api.callsTo('GET /exams/schedule').at(-1)?.params).toMatchObject({ sort: 'startAt' }),
    );
    expect(router.state.location.search).toBe('?sort=startAt');
  });

  it('says in words when nothing is scheduled, and reports a failure with a retry', async () => {
    const user = userEvent.setup();
    storeSession();
    mockApi(examsApi({ 'GET /exams/schedule': [apiError(500, 'INTERNAL_ERROR'), page([])] }));
    renderApp('/parent/exams');

    expect(await screen.findByText('The exam schedule could not be loaded')).toBeInTheDocument();
    expect(screen.queryByText('No exams scheduled')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('No exams scheduled')).toBeInTheDocument();
  });

  it('reads in Arabic, right to left', async () => {
    await changeLanguage('ar');
    storeSession();
    mockApi(examsApi());
    renderApp('/parent/exams');

    expect(
      await screen.findByRole('heading', { level: 1, name: 'جدول الامتحانات' }),
    ).toBeInTheDocument();
    expect(document.documentElement).toHaveAttribute('dir', 'rtl');
    expect(await screen.findByText('المدرسة كلها')).toBeInTheDocument();
  });
});
