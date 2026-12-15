import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { routeConfig } from '@/app/router/route-config';
import { initAuth } from '@/features/auth';
import { changeLanguage } from '@/lib/i18n';

import { storeSession } from '../setup/auth-fixtures';
import { apiError, mockApi, ok } from '../setup/fake-api';
import {
  answerEveryWatch,
  coordsWithAccuracy,
  installGeolocation,
} from '../setup/fake-geolocation';
import {
  EXAM_NOW,
  EXAM_OTHER_SCHOOL,
  pageOf,
  pendingStudent,
  teacherExamsApi,
  TEACHER_NOW,
  teacherTokens,
} from '../setup/teacher-fixtures';
import { renderWithProviders } from '../setup/test-utils';

/*
 * Teacher, phase 7: the exams the Teacher is an examiner of (`/teacher/exams`)
 * and recording one student's result while an exam is in progress (Smart Guard,
 * ONE GPS reading). The open exam has 3 questions out of 10; Al Fajr has 2
 * students still to examine, Al Noor none.
 */

const READING = { latitude: 30.0444, longitude: 31.2357, accuracyMeters: 8 };
const RESULTS = 'POST /exams/exam-now/results';
const FAJR_STUDENTS = 'GET /exams/exam-now/groups/group-fajr/students';

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(TEACHER_NOW);
  // The device answers every watch at once with an 8 m reading.
  answerEveryWatch(installGeolocation(), () => coordsWithAccuracy(8));
});

afterEach(() => {
  vi.useRealTimers();
});

function renderAt(path: string, overrides: Parameters<typeof teacherExamsApi>[0] = {}) {
  storeSession();
  const api = mockApi({
    ...teacherExamsApi(overrides),
    'POST /auth/refresh': ok(teacherTokens()),
  });
  initAuth();
  const router = createMemoryRouter(routeConfig, { initialEntries: [path] });
  renderWithProviders(<RouterProvider router={router} />);
  return { api, router };
}

const FAJR_PAGE = '/teacher/exams/exam-now/groups/group-fajr';

async function pendingList(name = 'Not examined yet') {
  const section = await screen.findByRole('region', { name });
  await within(section).findAllByRole('listitem');
  return section;
}

describe('the assigned exams', () => {
  it('lists the exams of the active school, the one in progress first, from the navigation', async () => {
    const user = userEvent.setup();
    const { router } = renderAt('/teacher');
    const nav = await screen.findByRole('navigation', { name: 'Main navigation' });
    await user.click(within(nav).getByRole('link', { name: 'Exams' }));

    expect(await screen.findByRole('heading', { level: 1, name: 'Exams' })).toBeInTheDocument();
    const cards = await screen.findAllByRole('link', { name: /^Exam of/ });
    expect(cards).toHaveLength(2);
    expect(cards[0]).toHaveAttribute('href', '/teacher/exams/exam-now');
    expect(cards[1]).toHaveAttribute('href', '/teacher/exams/exam-next');
    expect(screen.getByText('In progress')).toBeInTheDocument();
    expect(screen.getByText('Scheduled')).toBeInTheDocument();
    expect(screen.getByText('Whole school')).toBeInTheDocument();
    expect(screen.getByText('2 groups')).toBeInTheDocument();

    await user.click(cards[0] as HTMLElement);
    await waitFor(() => expect(router.state.location.pathname).toBe('/teacher/exams/exam-now'));
  });

  it('says so when the Teacher examines nothing at this school', async () => {
    renderAt('/teacher/exams', { 'GET /exams/assigned': pageOf([EXAM_OTHER_SCHOOL]) });
    expect(await screen.findByText('No exams to examine')).toBeInTheDocument();
  });
});

/** The score of the open question. */
const score = (dialog: HTMLElement) => within(dialog).getByRole('textbox', { name: /^Score/ });

describe('recording a result', () => {
  it('records a student of the chosen group with one GPS reading, then reads the list again', async () => {
    const user = userEvent.setup();
    const { api } = renderAt(FAJR_PAGE, {
      [FAJR_STUDENTS]: [
        pageOf([
          pendingStudent('student-omar', 'Omar Ahmed Mohamed'),
          pendingStudent('student-yusuf', 'Yusuf Karim Saleh'),
        ]),
        pageOf([pendingStudent('student-yusuf', 'Yusuf Karim Saleh')]),
      ],
      [RESULTS]: {
        status: 201,
        body: {
          success: true,
          data: { examId: 'exam-now', studentId: 'student-omar', groupId: 'group-fajr' },
        },
      },
    });

    expect(
      await screen.findByText(
        /The exam is in progress: record each student's result until it ends/,
      ),
    ).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: 'Al Fajr' })).toBeInTheDocument();
    expect(screen.getByRole('progressbar', { name: 'Students examined' })).toHaveAttribute(
      'aria-valuetext',
      '1 of 3 examined',
    );
    expect(screen.getByText('2 left')).toBeInTheDocument();
    const list = await pendingList();

    await user.click(
      within(list).getByRole('button', { name: 'Record the result of Omar Ahmed Mohamed' }),
    );
    const dialog = await screen.findByRole('dialog', { name: 'Result of Omar Ahmed Mohamed' });
    // One question at a time: its score, then its own counters.
    expect(within(dialog).getByRole('heading', { name: 'Question 1 of 3' })).toBeInTheDocument();
    expect(
      within(dialog).getByRole('button', { name: 'Question 2, not reached yet' }),
    ).toBeDisabled();
    await user.type(score(dialog), '8');
    // Each question's counters start at 0 and are counted with − / + or typed.
    const addHidden = within(dialog).getByRole('button', {
      name: 'Add one: Hidden errors, Question 1',
    });
    await user.click(addHidden);
    await user.click(addHidden);
    expect(within(dialog).getByRole('textbox', { name: 'Hidden errors, Question 1' })).toHaveValue(
      '2',
    );
    await user.click(within(dialog).getByRole('button', { name: 'Next question' }));

    expect(
      await within(dialog).findByRole('heading', { name: 'Question 2 of 3' }),
    ).toBeInTheDocument();
    expect(within(dialog).queryByRole('textbox', { name: /Question 1$/ })).toBeNull();
    await user.type(score(dialog), '9,5');
    await user.click(within(dialog).getByRole('button', { name: 'Next question' }));

    await within(dialog).findByRole('heading', { name: 'Question 3 of 3' });
    await user.type(score(dialog), '10');
    const prompts = within(dialog).getByRole('textbox', { name: 'Prompts, Question 3' });
    await user.clear(prompts);
    await user.type(prompts, '١');
    expect(within(dialog).getByText('Total: 27.5 / 30')).toBeInTheDocument();

    // Back without checking: what was typed is kept.
    await user.click(within(dialog).getByRole('button', { name: 'Previous' }));
    expect(score(dialog)).toHaveValue('9,5');
    await user.click(within(dialog).getByRole('button', { name: 'Next question' }));
    await user.click(within(dialog).getByRole('button', { name: 'Review the result' }));

    // The review: every question, a way back to each, and the final warning.
    expect(
      await within(dialog).findByRole('heading', { name: 'Review before saving' }),
    ).toBeInTheDocument();
    expect(within(dialog).getByText(/A saved result is final/)).toBeInTheDocument();
    expect(within(dialog).getByText('Total score').nextElementSibling).toHaveTextContent(
      '27.5 / 30',
    );
    await user.click(within(dialog).getByRole('button', { name: 'Change question 1' }));
    expect(score(dialog)).toHaveValue('8');
    await user.click(within(dialog).getByRole('button', { name: 'Review' }));
    expect(api.callsTo(RESULTS)).toHaveLength(0);
    await user.click(within(dialog).getByRole('button', { name: 'Save the result' }));

    expect(
      await screen.findByText('The result of Omar Ahmed Mohamed is saved.'),
    ).toBeInTheDocument();
    expect(api.callsTo(RESULTS)[0]?.body).toEqual({
      studentId: 'student-omar',
      scores: [8, 9.5, 10],
      errors: [
        { hiddenErrors: 2, clearErrors: 0, prompts: 0 },
        { hiddenErrors: 0, clearErrors: 0, prompts: 0 },
        { hiddenErrors: 0, clearErrors: 0, prompts: 1 },
      ],
      gps: READING,
    });
    await waitFor(() =>
      expect(within(list).queryByText('Omar Ahmed Mohamed')).not.toBeInTheDocument(),
    );
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('checks each question before going on to the next', async () => {
    const user = userEvent.setup();
    const { api } = renderAt(FAJR_PAGE);
    const list = await pendingList();
    await user.click(
      within(list).getByRole('button', { name: 'Record the result of Yusuf Karim Saleh' }),
    );
    const dialog = await screen.findByRole('dialog', { name: 'Result of Yusuf Karim Saleh' });
    const next = () => within(dialog).getByRole('button', { name: 'Next question' });

    await user.click(next());
    expect(
      within(dialog).getByText('Complete or correct this question to go on.'),
    ).toBeInTheDocument();
    expect(within(dialog).getByText('Required.')).toBeInTheDocument();
    expect(within(dialog).getByRole('heading', { name: 'Question 1 of 3' })).toBeInTheDocument();

    await user.type(score(dialog), '11');
    await user.click(next());
    expect(within(dialog).getByText('From 0 to 10.')).toBeInTheDocument();
    expect(within(dialog).getByRole('heading', { name: 'Question 1 of 3' })).toBeInTheDocument();

    const hidden = within(dialog).getByRole('textbox', { name: 'Hidden errors, Question 1' });
    await user.clear(score(dialog));
    await user.type(score(dialog), '10');
    await user.clear(hidden);
    await user.click(next());
    expect(hidden).toHaveAttribute('aria-invalid', 'true');

    await user.type(hidden, '0');
    await user.click(next());
    expect(
      await within(dialog).findByRole('heading', { name: 'Question 2 of 3' }),
    ).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'Question 1, done' })).toBeEnabled();
    expect(api.callsTo(RESULTS)).toHaveLength(0);
  });

  it('says why the API refused and reads the students again', async () => {
    const user = userEvent.setup();
    const { api } = renderAt(FAJR_PAGE, {
      [RESULTS]: apiError(409, 'EXAM_RESULT_ALREADY_RECORDED'),
    });
    const list = await pendingList();
    await user.click(
      within(list).getByRole('button', { name: 'Record the result of Omar Ahmed Mohamed' }),
    );
    const dialog = await screen.findByRole('dialog', { name: 'Result of Omar Ahmed Mohamed' });
    for (const question of ['Next question', 'Next question', 'Review the result']) {
      await user.type(score(dialog), '5');
      await user.click(within(dialog).getByRole('button', { name: question }));
    }
    const readsBefore = api.callsTo(FAJR_STUDENTS).length;
    await user.click(within(dialog).getByRole('button', { name: 'Save the result' }));

    expect(
      await within(dialog).findByText(
        "This student's result was already recorded and cannot be changed.",
      ),
    ).toBeInTheDocument();
    await waitFor(() => expect(api.callsTo(FAJR_STUDENTS).length).toBeGreaterThan(readsBefore));
  });
});

describe('the groups of an exam', () => {
  it('lists the groups with their progress, each opening on its own page', async () => {
    const user = userEvent.setup();
    const { router } = renderAt('/teacher/exams/exam-now');
    const fajr = await screen.findByRole('link', { name: /Al Fajr/ });
    expect(fajr).toHaveAttribute('href', FAJR_PAGE);
    expect(within(fajr).getByText('2 left')).toBeInTheDocument();
    expect(within(fajr).getByText('1 of 3 examined')).toBeInTheDocument();
    const noor = screen.getByRole('link', { name: /Al Noor/ });
    expect(within(noor).getByText('All examined')).toBeInTheDocument();
    // The students are on the group's page, not here.
    expect(screen.queryByText('Omar Ahmed Mohamed')).toBeNull();

    await user.click(fajr);
    await waitFor(() => expect(router.state.location.pathname).toBe(FAJR_PAGE));
    const list = await pendingList();
    expect(within(list).getByText('Omar Ahmed Mohamed')).toBeInTheDocument();

    await user.click(screen.getByRole('link', { name: /^Exam of/ }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/teacher/exams/exam-now'));
  });

  it('says when every student of a group is examined', async () => {
    renderAt('/teacher/exams/exam-now/groups/group-noor');
    expect(
      await screen.findByText('Every student of this group has been examined.'),
    ).toBeInTheDocument();
    expect(screen.getAllByText('All examined').length).toBeGreaterThan(0);
  });

  it('opens the former address of a group on its page', async () => {
    const { router } = renderAt('/teacher/exams/exam-now?group=group-noor');
    await waitFor(() =>
      expect(router.state.location.pathname).toBe('/teacher/exams/exam-now/groups/group-noor'),
    );
  });

  it('does not show a group that is not a target of the exam', async () => {
    const { api } = renderAt('/teacher/exams/exam-now/groups/group-other');
    expect(await screen.findByText('This group is not in this exam')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Back to the exam' })).toHaveAttribute(
      'href',
      '/teacher/exams/exam-now',
    );
    expect(api.callsTo('GET /exams/exam-now/groups/group-other/students')).toHaveLength(0);
  });
});

describe('when results cannot be recorded', () => {
  it('a scheduled exam shows its students without recording', async () => {
    renderAt(FAJR_PAGE, {
      'GET /exams/exam-now': ok({ ...EXAM_NOW, status: 'SCHEDULED' }),
    });
    expect(
      await screen.findByText('Results can be recorded once the exam starts.'),
    ).toBeInTheDocument();
    const list = await pendingList();
    expect(within(list).getByText('Omar Ahmed Mohamed')).toBeInTheDocument();
    expect(within(list).queryByRole('button', { name: /^Record the result/ })).toBeNull();
  });

  it('a completed exam is closed', async () => {
    renderAt(FAJR_PAGE, {
      'GET /exams/exam-now': ok({ ...EXAM_NOW, status: 'COMPLETED' }),
    });
    expect(
      await screen.findByText('The exam is complete: results can no longer be recorded.'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Record the result/ })).toBeNull();
  });

  it.each([
    ['refused (no longer an examiner)', { 'GET /exams/exam-now': apiError(403, 'ACCESS_DENIED') }],
    ['of another school', { 'GET /exams/exam-now': ok({ ...EXAM_NOW, schoolId: 'school-2' }) }],
  ])('an exam %s is not shown', async (_, overrides) => {
    const { api } = renderAt('/teacher/exams/exam-now', overrides);
    expect(await screen.findByText('This exam is not available')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Back to exams' })).toHaveAttribute(
      'href',
      '/teacher/exams',
    );
    expect(api.callsTo('GET /exams/exam-now/groups')).toHaveLength(0);
  });
});

describe('exams in Arabic', () => {
  it('reads right to left', async () => {
    await changeLanguage('ar');
    renderAt(FAJR_PAGE);
    expect(await screen.findByRole('region', { name: 'لم يُمتحَنوا بعد' })).toBeInTheDocument();
    expect(document.documentElement).toHaveAttribute('dir', 'rtl');
    expect(
      await screen.findByRole('button', { name: 'تسجيل نتيجة Omar Ahmed Mohamed' }),
    ).toBeInTheDocument();
  });
});
