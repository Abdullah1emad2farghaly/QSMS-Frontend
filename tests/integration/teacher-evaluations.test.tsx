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
  attendanceRecord,
  evaluationOf,
  mySession,
  RECITATION,
  SESSION_FAJR_NOW,
  sessionAttendance,
  sessionRecitation,
  teacherEvaluationsApi,
  TEACHER_NOW,
  teacherTokens,
} from '../setup/teacher-fixtures';
import { renderWithProviders } from '../setup/test-utils';

/*
 * Teacher, phase 6: evaluations on the session page (`?tab=evaluations`).
 * The session (16:00–17:00Z) is open at TEACHER_NOW (15:50Z). Al Fajr shares
 * the memorization 78:1–5 scheduled for it, so its students are evaluated in
 * MEMORIZATION, PERFORMANCE and TAJWEED. One atomic batch, ONE GPS reading.
 */

const PAGE = '/teacher/groups/group-fajr/sessions/session-fajr?tab=evaluations';
const READING = { latitude: 30.0444, longitude: 31.2357, accuracyMeters: 8 };
const RECORDS = 'POST /evaluations/sessions/session-fajr/records';
const READ = 'GET /evaluations/sessions/session-fajr';
const OMAR = 'Scores of Omar Ahmed Mohamed';
const YUSUF = 'Scores of Yusuf Karim Saleh';

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(TEACHER_NOW);
  // The device answers every watch at once with an 8 m reading.
  answerEveryWatch(installGeolocation(), () => coordsWithAccuracy(8));
});

afterEach(() => {
  vi.useRealTimers();
});

function renderPage(overrides: Parameters<typeof teacherEvaluationsApi>[0] = {}, path = PAGE) {
  storeSession();
  const api = mockApi({
    ...teacherEvaluationsApi(overrides),
    'POST /auth/refresh': ok(teacherTokens()),
  });
  initAuth();
  const router = createMemoryRouter(routeConfig, { initialEntries: [path] });
  renderWithProviders(<RouterProvider router={router} />);
  return { api, router };
}

async function evaluationsRegion() {
  const region = await screen.findByRole('region', { name: 'Evaluations' });
  await within(region).findByRole('region', { name: 'Scores' });
  return region;
}

const field = (group: HTMLElement, name: RegExp) => within(group).getByRole('textbox', { name });

/** A student's row: it opens their fields. */
const studentRow = (region: HTMLElement, name: string) =>
  within(region).getByRole('button', { name: new RegExp(`^${name}`) });

/** Opens a student's fields (tapping their row) and returns them. */
async function openScores(
  user: ReturnType<typeof userEvent.setup>,
  region: HTMLElement,
  name: string,
) {
  await user.click(studentRow(region, name));
  return within(region).findByRole('group', { name: `Scores of ${name}` });
}

describe('recording evaluations', () => {
  it('records a new evaluation with every category and the note, with one GPS reading', async () => {
    const user = userEvent.setup();
    const created = evaluationOf(
      'student-omar',
      { MEMORIZATION: 8, PERFORMANCE: 9.5, TAJWEED: 7 },
      { note: 'Excellent' },
    );
    const { api } = renderPage({
      [READ]: [
        ok({ sessionId: 'session-fajr', evaluations: [] }),
        ok({ sessionId: 'session-fajr', evaluations: [created] }),
      ],
      [RECORDS]: ok({
        sessionId: 'session-fajr',
        results: [{ studentId: 'student-omar', outcome: 'RECORDED', evaluation: created }],
      }),
    });
    const region = await evaluationsRegion();
    expect(screen.getByRole('tab', { name: 'Evaluations' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    expect(within(region).getByText('0 of 2 students evaluated')).toBeInTheDocument();

    const omar = await openScores(user, region, 'Omar Ahmed Mohamed');
    expect(within(omar).queryByRole('textbox', { name: /^Revision/ })).not.toBeInTheDocument();
    await user.type(field(omar, /^Memorization/), '8');
    await user.type(field(omar, /^Performance/), '9,5');
    await user.type(field(omar, /^Tajweed/), '٧');
    await user.type(field(omar, /^Note/), ' Excellent ');
    expect(within(region).getByText('1 evaluation not saved')).toBeInTheDocument();
    expect(api.callsTo(RECORDS)).toHaveLength(0);

    await user.click(within(region).getByRole('button', { name: 'Save evaluations' }));

    expect(
      await screen.findByText('Evaluations saved: 1 recorded, 0 changed.'),
    ).toBeInTheDocument();
    expect(api.callsTo(RECORDS)[0]?.body).toEqual({
      gps: READING,
      records: [
        {
          studentId: 'student-omar',
          scores: [
            { category: 'MEMORIZATION', score: 8 },
            { category: 'PERFORMANCE', score: 9.5 },
            { category: 'TAJWEED', score: 7 },
          ],
          note: 'Excellent',
        },
      ],
    });
    expect(await within(region).findByText('1 of 2 students evaluated')).toBeInTheDocument();
    // Saved: the student's fields close; the saved note shows when they open again.
    expect(within(region).queryByRole('group', { name: OMAR })).not.toBeInTheDocument();
    await openScores(user, region, 'Omar Ahmed Mohamed');
    expect(within(region).getByText('Note: Excellent')).toBeInTheDocument();
  });

  it('asks for every score of a new evaluation before sending anything', async () => {
    const user = userEvent.setup();
    const { api } = renderPage();
    const region = await evaluationsRegion();
    const omar = await openScores(user, region, 'Omar Ahmed Mohamed');

    await user.type(field(omar, /^Memorization/), '11');
    await user.click(within(region).getByRole('button', { name: 'Save evaluations' }));

    expect(
      within(region).getByText(
        'Some scores are missing or not valid. Check the highlighted fields.',
      ),
    ).toBeInTheDocument();
    expect(within(omar).getByText('Enter a number from 0 to 10.')).toBeInTheDocument();
    expect(within(omar).getAllByText('Required.')).toHaveLength(2);
    expect(api.callsTo(RECORDS)).toHaveLength(0);
  });

  it('changes only the scores that differ while the session lasts, without the note', async () => {
    const user = userEvent.setup();
    const saved = evaluationOf(
      'student-omar',
      { MEMORIZATION: 8, PERFORMANCE: 9, TAJWEED: 7 },
      { note: 'Good start' },
    );
    const { api } = renderPage({
      [READ]: ok({ sessionId: 'session-fajr', evaluations: [saved] }),
      [RECORDS]: ok({
        sessionId: 'session-fajr',
        results: [{ studentId: 'student-omar', outcome: 'UPDATED', evaluation: saved }],
      }),
    });
    const region = await evaluationsRegion();
    const omar = await openScores(user, region, 'Omar Ahmed Mohamed');
    expect(field(omar, /^Memorization/)).toHaveValue('8');
    expect(within(omar).queryByRole('textbox', { name: /^Note/ })).not.toBeInTheDocument();
    expect(within(region).getByText('Note: Good start')).toBeInTheDocument();

    const tajweed = field(omar, /^Tajweed/);
    await user.clear(tajweed);
    await user.type(tajweed, '7.5');
    await user.click(within(region).getByRole('button', { name: 'Save evaluations' }));

    expect(
      await screen.findByText('Evaluations saved: 0 recorded, 1 changed.'),
    ).toBeInTheDocument();
    expect(api.callsTo(RECORDS)[0]?.body).toEqual({
      gps: READING,
      records: [{ studentId: 'student-omar', scores: [{ category: 'TAJWEED', score: 7.5 }] }],
    });
  });

  it('keeps the scores, says why and reloads what changed when the API refuses', async () => {
    const user = userEvent.setup();
    const { api } = renderPage({
      [RECORDS]: apiError(422, 'EVALUATION_CATEGORIES_MISMATCH'),
    });
    const region = await evaluationsRegion();
    const yusuf = await openScores(user, region, 'Yusuf Karim Saleh');
    await user.type(field(yusuf, /^Memorization/), '6');
    await user.type(field(yusuf, /^Performance/), '6');
    await user.type(field(yusuf, /^Tajweed/), '6');
    const readsBefore = api.callsTo(READ).length;
    await user.click(within(region).getByRole('button', { name: 'Save evaluations' }));

    expect(
      await within(region).findByText(
        'The categories do not match what this student can be evaluated in. The sheet has been refreshed; check and try again.',
      ),
    ).toBeInTheDocument();
    expect(within(region).getByText('1 evaluation not saved')).toBeInTheDocument();
    expect(field(yusuf, /^Tajweed/)).toHaveValue('6');
    await waitFor(() => expect(api.callsTo(READ).length).toBeGreaterThan(readsBefore));
  });
});

describe('the sheet, one student at a time', () => {
  it('shows the fields of the student tapped only, goes on to the next, and keeps what is typed', async () => {
    const user = userEvent.setup();
    renderPage();
    const region = await evaluationsRegion();
    expect(within(region).getByText('Tap a student to enter their scores.')).toBeInTheDocument();
    // Nothing to type until a student is opened.
    expect(within(region).queryByRole('textbox')).not.toBeInTheDocument();
    expect(studentRow(region, 'Omar Ahmed Mohamed')).toHaveAttribute('aria-expanded', 'false');

    const omar = await openScores(user, region, 'Omar Ahmed Mohamed');
    expect(studentRow(region, 'Omar Ahmed Mohamed')).toHaveAttribute('aria-expanded', 'true');
    await waitFor(() => expect(field(omar, /^Memorization/)).toHaveFocus());
    await user.type(field(omar, /^Memorization/), '8');

    // Next student: Omar's fields close (his score is kept), Yusuf's open.
    await user.click(within(region).getByRole('button', { name: 'Next student' }));
    expect(await within(region).findByRole('group', { name: YUSUF })).toBeInTheDocument();
    expect(within(region).queryByRole('group', { name: OMAR })).not.toBeInTheDocument();
    expect(
      within(studentRow(region, 'Omar Ahmed Mohamed')).getByText('Not saved'),
    ).toBeInTheDocument();

    // The last student: Done closes the fields.
    await user.click(within(region).getByRole('button', { name: 'Done' }));
    expect(within(region).queryByRole('textbox')).not.toBeInTheDocument();

    // Saving with something to correct opens that student.
    await user.click(within(region).getByRole('button', { name: 'Save evaluations' }));
    const reopened = await within(region).findByRole('group', { name: OMAR });
    expect(field(reopened, /^Memorization/)).toHaveValue('8');
    expect(within(reopened).getAllByText('Required.')).toHaveLength(2);
    expect(
      within(studentRow(region, 'Omar Ahmed Mohamed')).getByText('To correct'),
    ).toBeInTheDocument();
  });
});

describe('who can be evaluated', () => {
  it('a student marked absent, or with nothing assigned, gets no scores', async () => {
    renderPage({
      'GET /attendance/sessions/session-fajr': ok(
        sessionAttendance({
          students: [attendanceRecord({ subjectId: 'student-yusuf', status: 'ABSENT' })],
        }),
      ),
    });
    const region = await evaluationsRegion();
    expect(
      within(region).getByText('Marked absent in this session: cannot be evaluated.'),
    ).toBeInTheDocument();
    expect(within(region).getByText('Absent')).toBeInTheDocument();
    expect(within(region).queryByRole('button', { name: /^Yusuf Karim Saleh/ })).toBeNull();
    expect(studentRow(region, 'Omar Ahmed Mohamed')).toBeInTheDocument();
  });

  it('with no memorization or revision scheduled, nobody has anything to evaluate', async () => {
    renderPage({ [RECITATION]: ok(sessionRecitation()) });
    const region = await evaluationsRegion();
    expect(
      within(region).getAllByText(
        'No memorization or revision was assigned for this session: there is nothing to evaluate.',
      ),
    ).toHaveLength(2);
    expect(within(region).queryByRole('textbox')).not.toBeInTheDocument();
  });
});

describe('the evaluation window', () => {
  it('after the end, only missing evaluations can be recorded for 15 minutes', async () => {
    vi.setSystemTime(new Date('2026-12-02T17:05:00.000Z'));
    const saved = evaluationOf('student-omar', { MEMORIZATION: 8, PERFORMANCE: 9, TAJWEED: 7 });
    renderPage({ [READ]: ok({ sessionId: 'session-fajr', evaluations: [saved] }) });
    const region = await evaluationsRegion();

    expect(
      within(region).getByText(/only students without an evaluation can still be evaluated/),
    ).toBeInTheDocument();
    expect(within(region).queryByRole('button', { name: /^Omar Ahmed Mohamed/ })).toBeNull();
    expect(within(region).getByText('8 / 10')).toBeInTheDocument();
    expect(studentRow(region, 'Yusuf Karim Saleh')).toBeInTheDocument();
  });

  it('once the grace period is over, nothing can be written', async () => {
    vi.setSystemTime(new Date('2026-12-02T17:16:00.000Z'));
    renderPage();
    const region = await evaluationsRegion();
    expect(
      within(region).getByText(
        'The time for evaluating this session has ended: its evaluations are final.',
      ),
    ).toBeInTheDocument();
    expect(within(region).queryByRole('textbox')).not.toBeInTheDocument();
  });

  it('a cancelled session cannot be evaluated', async () => {
    renderPage({
      'GET /sessions/session-fajr': ok(mySession({ ...SESSION_FAJR_NOW, status: 'CANCELLED' })),
    });
    const region = await evaluationsRegion();
    expect(
      within(region).getByText('This session was cancelled: it cannot be evaluated.'),
    ).toBeInTheDocument();
    expect(within(region).queryByRole('textbox')).not.toBeInTheDocument();
  });
});

describe('evaluations of other sessions', () => {
  it('shows nothing of another Teacher’s session and does not ask for it', async () => {
    const { api } = renderPage({
      'GET /sessions/session-fajr': ok(mySession({ ...SESSION_FAJR_NOW, teacherId: 'teacher-2' })),
    });
    const region = await screen.findByRole('region', { name: 'Evaluations' });
    expect(
      await within(region).findByText(
        'Only the teacher assigned to this session evaluates its students.',
      ),
    ).toBeInTheDocument();
    expect(api.callsTo(READ)).toHaveLength(0);
  });

  it('is not read until its tab is chosen', async () => {
    const user = userEvent.setup();
    const { api, router } = renderPage({}, '/teacher/groups/group-fajr/sessions/session-fajr');
    expect(await screen.findByRole('region', { name: 'Attendance' })).toBeInTheDocument();
    expect(api.callsTo(READ)).toHaveLength(0);
    await user.click(screen.getByRole('tab', { name: 'Evaluations' }));
    expect(await screen.findByRole('region', { name: 'Evaluations' })).toBeInTheDocument();
    expect(router.state.location.search).toBe('?tab=evaluations');
  });
});

describe('evaluations in Arabic', () => {
  it('reads right to left', async () => {
    await changeLanguage('ar');
    renderPage();
    const region = await screen.findByRole('region', { name: 'التقييمات' });
    expect(document.documentElement).toHaveAttribute('dir', 'rtl');
    expect(
      await within(region).findByRole('group', { name: 'درجات Omar Ahmed Mohamed' }),
    ).toBeInTheDocument();
  });
});
