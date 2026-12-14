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
  GROUP_FAJR,
  mySession,
  quranRange,
  RECITATION,
  RECITATION_ASSIGNMENTS,
  RECITATION_RECORDS,
  recitationAssignments,
  recitationBatch,
  SESSION_FAJR_NOW,
  SHARED_SCHEDULED,
  sessionMemorization,
  sessionRecitation,
  studyAssignment,
  studyRecord,
  teacherMemorizationApi,
  TEACHER_NOW,
  teacherTokens,
} from '../setup/teacher-fixtures';
import { renderWithProviders } from '../setup/test-utils';

/*
 * Teacher, phase 4: memorization on the session page (`?tab=memorization`).
 * Records and corrections through Smart Guard with ONE GPS reading while the
 * session is OPEN or IN_PROGRESS; the next session's assignment while it is
 * IN_PROGRESS, without GPS. Al Fajr is a GROUP-mode group: its students share
 * one assignment (78:1–5 was scheduled for this session).
 */

const PAGE = '/teacher/groups/group-fajr/sessions/session-fajr?tab=memorization';
const READING = { latitude: 30.0444, longitude: 31.2357, accuracyMeters: 8 };
const IN_PROGRESS = ok(mySession({ ...SESSION_FAJR_NOW, status: 'IN_PROGRESS' }));

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(TEACHER_NOW);
  // The device answers every watch at once with an 8 m reading.
  answerEveryWatch(installGeolocation(), () => coordsWithAccuracy(8));
});

afterEach(() => {
  vi.useRealTimers();
});

function renderPage(overrides: Parameters<typeof teacherMemorizationApi>[0] = {}) {
  storeSession();
  const api = mockApi({
    ...teacherMemorizationApi(overrides),
    'POST /auth/refresh': ok(teacherTokens()),
  });
  initAuth();
  const router = createMemoryRouter(routeConfig, { initialEntries: [PAGE] });
  renderWithProviders(<RouterProvider router={router} />);
  return api;
}

async function memorizationRegion() {
  const region = await screen.findByRole('region', { name: 'Memorization' });
  await within(region).findByRole('region', { name: 'Recorded in this session' });
  return region;
}

/** Memorization is recorded through the session's recitation (its memorization part only). */
const RECORDS = RECITATION_RECORDS;

describe('memorization records', () => {
  it('saves the students who recited the assignment together, with one GPS reading', async () => {
    const user = userEvent.setup();
    const omarRecord = studyRecord({
      id: 'record-omar',
      studentId: 'student-omar',
      assignmentId: SHARED_SCHEDULED.id,
      matchesAssignment: true,
    });
    const api = renderPage({
      [RECITATION]: [
        ok(
          sessionRecitation({
            memorization: sessionMemorization({ scheduled: [SHARED_SCHEDULED] }),
          }),
        ),
        ok(
          sessionRecitation({
            memorization: sessionMemorization({
              scheduled: [SHARED_SCHEDULED],
              records: [omarRecord],
            }),
          }),
        ),
      ],
      [RECORDS]: ok(recitationBatch('memorization', [omarRecord])),
    });
    const region = await memorizationRegion();

    expect(screen.getByRole('tab', { name: 'Memorization' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    const scheduled = within(region).getByRole('region', { name: 'Scheduled for this session' });
    expect(await within(scheduled).findByText('النبأ 1 – 5')).toBeInTheDocument();

    await user.click(
      within(region).getByRole('checkbox', {
        name: 'Omar Ahmed Mohamed recited the assignment as assigned',
      }),
    );
    expect(within(region).getByText('1 record not saved')).toBeInTheDocument();
    expect(api.callsTo(RECORDS)).toHaveLength(0);

    await user.click(within(region).getByRole('button', { name: 'Save records' }));

    expect(await screen.findByText('Memorization saved: 1 record.')).toBeInTheDocument();
    expect(api.callsTo(RECORDS)[0]?.body).toEqual({
      gps: READING,
      memorization: [
        {
          studentId: 'student-omar',
          range: { start: { surah: 78, ayah: 1 }, unit: 'AYAHS', amount: 5, direction: 'FORWARD' },
        },
      ],
    });
    // The API says whether it matches; the tick is no longer offered once fulfilled.
    expect(await within(region).findByText('Matches the assignment')).toBeInTheDocument();
    expect(
      within(region).queryByRole('checkbox', {
        name: 'Omar Ahmed Mohamed recited the assignment as assigned',
      }),
    ).not.toBeInTheDocument();
  });

  it('records another range from a form that starts from the assignment', async () => {
    const user = userEvent.setup();
    const api = renderPage({
      [RECORDS]: ok(
        recitationBatch('memorization', [
          studyRecord({ id: 'r', studentId: 'student-yusuf', range: quranRange(78, 1, 3) }),
        ]),
      ),
    });
    const region = await memorizationRegion();

    await user.click(
      within(region).getByRole('button', { name: 'Another range: Yusuf Karim Saleh' }),
    );
    const dialog = await screen.findByRole('dialog', {
      name: 'Record memorization for Yusuf Karim Saleh',
    });
    const amount = within(dialog).getByRole('textbox', { name: /Amount/ });
    expect(within(dialog).getByRole('textbox', { name: /Starting ayah/ })).toHaveValue('1');
    expect(amount).toHaveValue('5');

    // The form checks what it can before sending.
    await user.clear(amount);
    await user.click(within(dialog).getByRole('button', { name: 'Save record' }));
    expect(await within(dialog).findByText('Required.')).toBeInTheDocument();
    expect(api.callsTo(RECORDS)).toHaveLength(0);

    await user.type(amount, '3');
    await user.click(within(dialog).getByRole('button', { name: 'Save record' }));

    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: /Record memorization/ })).not.toBeInTheDocument(),
    );
    expect(api.callsTo(RECORDS)[0]?.body).toEqual({
      gps: READING,
      memorization: [
        {
          studentId: 'student-yusuf',
          range: { start: { surah: 78, ayah: 1 }, unit: 'AYAHS', amount: 3, direction: 'FORWARD' },
        },
      ],
    });
    expect(await screen.findByText('Memorization saved: 1 record.')).toBeInTheDocument();
  });

  it.each([
    ['CORRECTED', 'The record is corrected.'],
    ['UNCHANGED', 'Nothing changed: the same ayahs were sent.'],
  ] as const)('corrects a record during the session (%s)', async (outcome, message) => {
    const user = userEvent.setup();
    const record = studyRecord({
      id: 'record-omar',
      studentId: 'student-omar',
      range: quranRange(78, 1, 3),
      assignmentId: SHARED_SCHEDULED.id,
      matchesAssignment: false,
    });
    const api = renderPage({
      [RECITATION]: ok(
        sessionRecitation({
          memorization: sessionMemorization({ scheduled: [SHARED_SCHEDULED], records: [record] }),
        }),
      ),
      'PUT /memorization/records/record-omar': ok({ outcome, record }),
    });
    const region = await memorizationRegion();
    expect(within(region).getByText('Different from the assignment')).toBeInTheDocument();

    await user.click(within(region).getByRole('button', { name: 'Correct: Omar Ahmed Mohamed' }));
    const dialog = await screen.findByRole('dialog', {
      name: 'Correct the record of Omar Ahmed Mohamed',
    });
    const amount = within(dialog).getByRole('textbox', { name: /Amount/ });
    expect(amount).toHaveValue('3');
    await user.clear(amount);
    await user.type(amount, '5');
    await user.type(within(dialog).getByRole('textbox', { name: /Reason/ }), 'Misheard');
    await user.click(within(dialog).getByRole('button', { name: 'Save correction' }));

    expect(await screen.findByText(message)).toBeInTheDocument();
    expect(api.callsTo('PUT /memorization/records/record-omar')[0]?.body).toEqual({
      gps: READING,
      range: { start: { surah: 78, ayah: 1 }, unit: 'AYAHS', amount: 5, direction: 'FORWARD' },
      reason: 'Misheard',
    });
  });

  it('keeps the ticks and says why when the API refuses the batch', async () => {
    const user = userEvent.setup();
    renderPage({ [RECORDS]: apiError(422, 'MEMORIZATION_RECORD_CONFLICTS_WITH_NEXT_ASSIGNMENT') });
    const region = await memorizationRegion();
    await user.click(
      within(region).getByRole('checkbox', {
        name: 'Yusuf Karim Saleh recited the assignment as assigned',
      }),
    );
    await user.click(within(region).getByRole('button', { name: 'Save records' }));

    expect(
      await within(region).findByText(
        'This would change the next assignment of a student who did not recite theirs. Record the assigned range instead.',
      ),
    ).toBeInTheDocument();
    expect(within(region).getByText('1 record not saved')).toBeInTheDocument();
  });
});

describe('the next session’s assignment', () => {
  it('is set for the whole group of a GROUP-mode group, without GPS, while the session is in progress', async () => {
    const user = userEvent.setup();
    const api = renderPage({
      'GET /sessions/session-fajr': IN_PROGRESS,
      [RECITATION_ASSIGNMENTS]: {
        status: 201,
        body: {
          success: true,
          data: recitationAssignments('memorization', [
            studyAssignment({ id: 'next', definedInSessionId: 'session-fajr' }),
          ]),
        },
      },
    });
    const region = await memorizationRegion();
    const next = within(region).getByRole('region', { name: 'Set for the next session' });
    expect(within(next).getByText('Not set yet')).toBeInTheDocument();

    await user.click(
      within(next).getByRole('button', { name: 'Set the assignment: The whole group' }),
    );
    const dialog = await screen.findByRole('dialog', { name: "The next session's assignment" });
    await user.click(within(dialog).getByRole('combobox', { name: /Surah/ }));
    await user.click(await screen.findByRole('option', { name: /النبأ/ }));
    await user.type(within(dialog).getByRole('textbox', { name: /Starting ayah/ }), '6');
    await user.type(within(dialog).getByRole('textbox', { name: /Amount/ }), '10');
    await user.click(within(dialog).getByRole('button', { name: 'Set the assignment' }));

    expect(await screen.findByText('The assignment is saved.')).toBeInTheDocument();
    const call = api.callsTo(RECITATION_ASSIGNMENTS)[0];
    expect(call?.body).toEqual({
      memorization: [
        {
          range: { start: { surah: 78, ayah: 6 }, unit: 'AYAHS', amount: 10, direction: 'FORWARD' },
        },
      ],
    });
  });

  it('is changed or cancelled while the session is in progress', async () => {
    const user = userEvent.setup();
    const active = studyAssignment({
      id: 'next',
      definedInSessionId: 'session-fajr',
      range: quranRange(78, 6, 10),
    });
    const api = renderPage({
      'GET /sessions/session-fajr': IN_PROGRESS,
      [RECITATION]: ok(
        sessionRecitation({
          memorization: sessionMemorization({ scheduled: [SHARED_SCHEDULED], defined: [active] }),
        }),
      ),
      'PUT /memorization/assignments/next': ok(active),
      'POST /memorization/assignments/next/cancel': ok({ ...active, status: 'CANCELLED' }),
    });
    const next = within(await memorizationRegion()).getByRole('region', {
      name: 'Set for the next session',
    });
    expect(await within(next).findByText('النبأ 6 – 15')).toBeInTheDocument();

    await user.click(within(next).getByRole('button', { name: 'Change: The whole group' }));
    const dialog = await screen.findByRole('dialog', { name: 'Change the assignment' });
    const amount = within(dialog).getByRole('textbox', { name: /Amount/ });
    await user.clear(amount);
    await user.type(amount, '8');
    await user.click(within(dialog).getByRole('button', { name: 'Set the assignment' }));
    await waitFor(() =>
      expect(api.callsTo('PUT /memorization/assignments/next')[0]?.body).toEqual({
        range: { start: { surah: 78, ayah: 6 }, unit: 'AYAHS', amount: 8, direction: 'FORWARD' },
      }),
    );

    await user.click(await within(next).findByRole('button', { name: 'Cancel: The whole group' }));
    const confirm = await screen.findByRole('dialog', { name: 'Cancel this assignment?' });
    await user.click(within(confirm).getByRole('button', { name: 'Cancel the assignment' }));
    expect(await screen.findByText('The assignment is cancelled.')).toBeInTheDocument();
    expect(api.callsTo('POST /memorization/assignments/next/cancel')).toHaveLength(1);
  });

  it('in an INDIVIDUAL group, starts a student who did not recite from the full assignment, and shows the API’s refusal', async () => {
    const user = userEvent.setup();
    const own = studyAssignment({
      id: 'omar-scheduled',
      studentId: 'student-omar',
      range: quranRange(67, 1, 10),
    });
    const api = renderPage({
      'GET /groups/group-fajr': ok({ ...GROUP_FAJR, learningMode: 'INDIVIDUAL' }),
      'GET /sessions/session-fajr': IN_PROGRESS,
      [RECITATION]: ok(
        sessionRecitation({ memorization: sessionMemorization({ scheduled: [own] }) }),
      ),
      [RECITATION_ASSIGNMENTS]: apiError(422, 'MEMORIZATION_REPEAT_REQUIRED'),
    });
    const next = within(await memorizationRegion()).getByRole('region', {
      name: 'Set for the next session',
    });
    expect(
      within(next).getAllByText(
        'Did not recite the assignment: the next one must repeat it in full.',
      ),
    ).toHaveLength(1);

    await user.click(
      within(next).getByRole('button', { name: 'Set the assignment: Omar Ahmed Mohamed' }),
    );
    const dialog = await screen.findByRole('dialog', {
      name: "The next session's assignment for Omar Ahmed Mohamed",
    });
    expect(within(dialog).getByRole('textbox', { name: /Amount/ })).toHaveValue('10');
    const amount = within(dialog).getByRole('textbox', { name: /Amount/ });
    await user.clear(amount);
    await user.type(amount, '4');
    await user.click(within(dialog).getByRole('button', { name: 'Set the assignment' }));

    expect(
      await within(dialog).findByText(
        'This student did not recite the assignment: the next assignment must repeat it in full.',
      ),
    ).toBeInTheDocument();
    expect(api.callsTo(RECITATION_ASSIGNMENTS)[0]?.body).toEqual({
      memorization: [
        {
          studentId: 'student-omar',
          range: { start: { surah: 67, ayah: 1 }, unit: 'AYAHS', amount: 4, direction: 'FORWARD' },
        },
      ],
    });
  });

  it('cannot be set before the session is in progress', async () => {
    renderPage();
    const region = await memorizationRegion();
    expect(
      within(region).getByText(
        "The next session's assignment can be set once this session is in progress.",
      ),
    ).toBeInTheDocument();
    expect(
      within(region).queryByRole('button', { name: /^Set the assignment/ }),
    ).not.toBeInTheDocument();
  });
});

describe('memorization outside the window', () => {
  it('a completed session shows its memorization read only', async () => {
    renderPage({
      'GET /sessions/session-fajr': ok(mySession({ ...SESSION_FAJR_NOW, status: 'COMPLETED' })),
      [RECITATION]: ok(
        sessionRecitation({
          memorization: sessionMemorization({
            scheduled: [SHARED_SCHEDULED],
            records: [studyRecord({ id: 'r', studentId: 'student-omar', matchesAssignment: true })],
          }),
        }),
      ),
    });
    const region = await memorizationRegion();

    expect(
      within(region).getByText('The session has ended: its memorization is final.'),
    ).toBeInTheDocument();
    expect(within(region).getByText('Matches the assignment')).toBeInTheDocument();
    for (const name of [/^Correct/, /^Another range/, /^Set the assignment/, 'Save records']) {
      expect(within(region).queryByRole('button', { name })).not.toBeInTheDocument();
    }
    expect(within(region).queryByRole('checkbox')).not.toBeInTheDocument();
  });

  it('shows nothing of another Teacher’s session and does not ask for it', async () => {
    const api = renderPage({
      'GET /sessions/session-fajr': ok(mySession({ ...SESSION_FAJR_NOW, teacherId: 'teacher-2' })),
    });
    const region = await screen.findByRole('region', { name: 'Memorization' });
    expect(
      await within(region).findByText(
        'Only the teacher assigned to this session records its memorization.',
      ),
    ).toBeInTheDocument();
    expect(api.callsTo(RECITATION)).toHaveLength(0);
  });

  it('opens on attendance by default and does not read the memorization until its tab is chosen', async () => {
    const user = userEvent.setup();
    storeSession();
    const api = mockApi({ ...teacherMemorizationApi(), 'POST /auth/refresh': ok(teacherTokens()) });
    initAuth();
    const router = createMemoryRouter(routeConfig, {
      initialEntries: ['/teacher/groups/group-fajr/sessions/session-fajr'],
    });
    renderWithProviders(<RouterProvider router={router} />);

    expect(await screen.findByRole('region', { name: 'Attendance' })).toBeInTheDocument();
    expect(api.callsTo(RECITATION)).toHaveLength(0);
    await user.click(screen.getByRole('tab', { name: 'Memorization' }));
    expect(await screen.findByRole('region', { name: 'Memorization' })).toBeInTheDocument();
    expect(router.state.location.search).toBe('?tab=memorization');
  });
});

describe('memorization in Arabic', () => {
  it('reads right to left', async () => {
    await changeLanguage('ar');
    renderPage();
    const region = await screen.findByRole('region', { name: 'الحفظ' });
    expect(document.documentElement).toHaveAttribute('dir', 'rtl');
    expect(
      await within(region).findByRole('button', { name: 'مقطع آخر: Omar Ahmed Mohamed' }),
    ).toBeInTheDocument();
  });
});
