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
  RECITATION,
  RECITATION_ASSIGNMENTS,
  RECITATION_RECORDS,
  recitationAssignments,
  recitationBatch,
  revisionAssignment,
  revisionRange,
  revisionRecord,
  SESSION_FAJR_NOW,
  SHARED_REVISION,
  sessionRecitation,
  sessionRevision,
  surahsRevisionRange,
  teacherRevisionApi,
  TEACHER_NOW,
  teacherTokens,
} from '../setup/teacher-fixtures';
import { renderWithProviders } from '../setup/test-utils';

/*
 * Teacher, phase 5: revision on the session page (`?tab=revision`). The same
 * rules as memorization (Smart Guard with ONE GPS reading for records and
 * corrections while the session is OPEN or IN_PROGRESS; the next session's
 * assignment while IN_PROGRESS, without GPS), but a revision range is entered
 * in one of two forms: a start + unit + amount + direction (no lines; `surah`
 * only with ayahs), or from one surah to another. Al Fajr is a GROUP-mode
 * group: 67:1–10 was scheduled for this session as its shared revision.
 */

const PAGE = '/teacher/groups/group-fajr/sessions/session-fajr?tab=revision';
const READING = { latitude: 30.0444, longitude: 31.2357, accuracyMeters: 8 };
const IN_PROGRESS = ok(mySession({ ...SESSION_FAJR_NOW, status: 'IN_PROGRESS' }));
/** Revision is written through the session's recitation (its revision part only). */
const RECORDS = RECITATION_RECORDS;
const ASSIGNMENTS = RECITATION_ASSIGNMENTS;
const AS_SCHEDULED = { unit: 'AYAHS', surah: 67, start: 1, amount: 10, direction: 'FORWARD' };

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(TEACHER_NOW);
  // The device answers every watch at once with an 8 m reading.
  answerEveryWatch(installGeolocation(), () => coordsWithAccuracy(8));
});

afterEach(() => {
  vi.useRealTimers();
});

function renderPage(overrides: Parameters<typeof teacherRevisionApi>[0] = {}, path = PAGE) {
  storeSession();
  const api = mockApi({
    ...teacherRevisionApi(overrides),
    'POST /auth/refresh': ok(teacherTokens()),
  });
  initAuth();
  const router = createMemoryRouter(routeConfig, { initialEntries: [path] });
  renderWithProviders(<RouterProvider router={router} />);
  return { api, router };
}

async function revisionRegion() {
  const region = await screen.findByRole('region', { name: 'Revision' });
  await within(region).findByRole('region', { name: 'Recorded in this session' });
  return region;
}

async function choose(combobox: HTMLElement, option: RegExp) {
  const user = userEvent.setup();
  await user.click(combobox);
  await user.click(await screen.findByRole('option', { name: option }));
}

describe('revision records', () => {
  it('saves the students who revised the assignment together, resending it as it was entered', async () => {
    const user = userEvent.setup();
    const omarRecord = revisionRecord({
      id: 'record-omar',
      studentId: 'student-omar',
      assignmentId: SHARED_REVISION.id,
      matchesAssignment: true,
    });
    const { api } = renderPage({
      [RECITATION]: [
        ok(sessionRecitation({ revision: sessionRevision({ scheduled: [SHARED_REVISION] }) })),
        ok(
          sessionRecitation({
            revision: sessionRevision({ scheduled: [SHARED_REVISION], records: [omarRecord] }),
          }),
        ),
      ],
      [RECORDS]: ok(recitationBatch('revision', [omarRecord])),
    });
    const region = await revisionRegion();

    expect(screen.getByRole('tab', { name: 'Revision' })).toHaveAttribute('aria-selected', 'true');
    const scheduled = within(region).getByRole('region', { name: 'Scheduled for this session' });
    expect(await within(scheduled).findByText('الملك 1 – 10')).toBeInTheDocument();

    await user.click(
      within(region).getByRole('checkbox', {
        name: 'Omar Ahmed Mohamed revised the assignment as assigned',
      }),
    );
    expect(within(region).getByText('1 record not saved')).toBeInTheDocument();
    expect(api.callsTo(RECORDS)).toHaveLength(0);
    await user.click(within(region).getByRole('button', { name: 'Save records' }));

    expect(await screen.findByText('Revision saved: 1 record.')).toBeInTheDocument();
    expect(api.callsTo(RECORDS)[0]?.body).toEqual({
      gps: READING,
      revision: [{ studentId: 'student-omar', range: AS_SCHEDULED }],
    });
    expect(await within(region).findByText('Matches the assignment')).toBeInTheDocument();
    expect(
      within(region).queryByRole('checkbox', {
        name: 'Omar Ahmed Mohamed revised the assignment as assigned',
      }),
    ).not.toBeInTheDocument();
  });

  it('records another range from surah to surah, the form starting from the assignment', async () => {
    const user = userEvent.setup();
    const { api } = renderPage({
      [RECORDS]: ok(
        recitationBatch('revision', [
          revisionRecord({
            id: 'r',
            studentId: 'student-yusuf',
            range: surahsRevisionRange(78, 78),
          }),
        ]),
      ),
    });
    const region = await revisionRegion();

    await user.click(
      within(region).getByRole('button', { name: 'Another range: Yusuf Karim Saleh' }),
    );
    const dialog = await screen.findByRole('dialog', {
      name: 'Record revision for Yusuf Karim Saleh',
    });
    expect(within(dialog).getByRole('radio', { name: /A start and an amount/ })).toBeChecked();
    expect(within(dialog).getByRole('textbox', { name: /Starting ayah/ })).toHaveValue('1');
    expect(within(dialog).getByRole('textbox', { name: /Amount/ })).toHaveValue('10');

    await user.click(within(dialog).getByRole('radio', { name: /From surah to surah/ }));
    expect(within(dialog).queryByRole('textbox', { name: /Amount/ })).not.toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Save record' }));
    expect(await within(dialog).findAllByText('Required.')).toHaveLength(2);
    expect(api.callsTo(RECORDS)).toHaveLength(0);

    await choose(within(dialog).getByRole('combobox', { name: /From surah/ }), /النبأ/);
    await choose(within(dialog).getByRole('combobox', { name: /To surah/ }), /النبأ/);
    await user.click(within(dialog).getByRole('button', { name: 'Save record' }));

    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: /Record revision/ })).not.toBeInTheDocument(),
    );
    expect(api.callsTo(RECORDS)[0]?.body).toEqual({
      gps: READING,
      revision: [{ studentId: 'student-yusuf', range: { fromSurah: 78, toSurah: 78 } }],
    });
    expect(await screen.findByText('Revision saved: 1 record.')).toBeInTheDocument();
  });

  it('corrects a record in pages, with no surah and the quarter kept within 240', async () => {
    const user = userEvent.setup();
    const record = revisionRecord({
      id: 'record-omar',
      studentId: 'student-omar',
      range: revisionRange(67, 1, 5),
      assignmentId: SHARED_REVISION.id,
      matchesAssignment: false,
    });
    const { api } = renderPage({
      [RECITATION]: ok(
        sessionRecitation({
          revision: sessionRevision({ scheduled: [SHARED_REVISION], records: [record] }),
        }),
      ),
      'PUT /revision/records/record-omar': ok({ outcome: 'CORRECTED', record }),
    });
    const region = await revisionRegion();
    expect(within(region).getByText('Different from the assignment')).toBeInTheDocument();

    await user.click(within(region).getByRole('button', { name: 'Correct: Omar Ahmed Mohamed' }));
    const dialog = await screen.findByRole('dialog', {
      name: 'Correct the revision of Omar Ahmed Mohamed',
    });
    expect(within(dialog).getByRole('textbox', { name: /Amount/ })).toHaveValue('5');

    // Another unit: the typed start meant an ayah, so it is cleared.
    await choose(within(dialog).getByRole('combobox', { name: /Unit/ }), /^Quarters/);
    const quarter = within(dialog).getByRole('textbox', { name: /Starting quarter/ });
    expect(quarter).toHaveValue('');
    expect(within(dialog).queryByRole('combobox', { name: /^Surah/ })).not.toBeInTheDocument();
    await user.type(quarter, '241');
    await user.click(within(dialog).getByRole('button', { name: 'Save correction' }));
    expect(await within(dialog).findByText('The Mushaf has 240 quarters.')).toBeInTheDocument();

    await choose(within(dialog).getByRole('combobox', { name: /Unit/ }), /^Pages/);
    await user.type(within(dialog).getByRole('textbox', { name: /Starting page/ }), '582');
    await user.type(within(dialog).getByRole('textbox', { name: /Reason/ }), 'Misheard');
    await user.click(within(dialog).getByRole('button', { name: 'Save correction' }));

    expect(await screen.findByText('The record is corrected.')).toBeInTheDocument();
    expect(api.callsTo('PUT /revision/records/record-omar')).toHaveLength(1);
    expect(api.callsTo('PUT /revision/records/record-omar')[0]?.body).toEqual({
      gps: READING,
      range: { unit: 'PAGES', start: 582, amount: 5, direction: 'FORWARD' },
      reason: 'Misheard',
    });
  });

  it('keeps the ticks and says why when the API refuses the batch', async () => {
    const user = userEvent.setup();
    renderPage({ [RECORDS]: apiError(422, 'REVISION_RECORD_CONFLICTS_WITH_NEXT_ASSIGNMENT') });
    const region = await revisionRegion();
    await user.click(
      within(region).getByRole('checkbox', {
        name: 'Yusuf Karim Saleh revised the assignment as assigned',
      }),
    );
    await user.click(within(region).getByRole('button', { name: 'Save records' }));

    expect(
      await within(region).findByText(
        'This would change the next revision of a student who did not revise theirs. Record the assigned range instead.',
      ),
    ).toBeInTheDocument();
    expect(within(region).getByText('1 record not saved')).toBeInTheDocument();
  });
});

describe('the next session’s revision', () => {
  it('is set for the whole group from surah to surah, without GPS, while the session is in progress', async () => {
    const user = userEvent.setup();
    const { api } = renderPage({
      'GET /sessions/session-fajr': IN_PROGRESS,
      [ASSIGNMENTS]: {
        status: 201,
        body: {
          success: true,
          data: recitationAssignments('revision', [
            revisionAssignment({ id: 'next', definedInSessionId: 'session-fajr' }),
          ]),
        },
      },
    });
    const next = within(await revisionRegion()).getByRole('region', {
      name: 'Set for the next session',
    });
    expect(within(next).getByText('Not set yet')).toBeInTheDocument();

    await user.click(
      within(next).getByRole('button', { name: 'Set the revision: The whole group' }),
    );
    const dialog = await screen.findByRole('dialog', { name: "The next session's revision" });
    await user.click(within(dialog).getByRole('radio', { name: /From surah to surah/ }));
    await choose(within(dialog).getByRole('combobox', { name: /From surah/ }), /الملك/);
    await choose(within(dialog).getByRole('combobox', { name: /To surah/ }), /النبأ/);
    await user.click(within(dialog).getByRole('button', { name: 'Set the revision' }));

    expect(await screen.findByText('The revision is saved.')).toBeInTheDocument();
    expect(api.callsTo(ASSIGNMENTS)[0]?.body).toEqual({
      revision: [{ range: { fromSurah: 67, toSurah: 78 } }],
    });
  });

  it('is changed or cancelled while the session is in progress', async () => {
    const user = userEvent.setup();
    const active = revisionAssignment({
      id: 'next',
      definedInSessionId: 'session-fajr',
      range: revisionRange(78, 1, 20),
    });
    const { api } = renderPage({
      'GET /sessions/session-fajr': IN_PROGRESS,
      [RECITATION]: ok(
        sessionRecitation({
          revision: sessionRevision({ scheduled: [SHARED_REVISION], defined: [active] }),
        }),
      ),
      'PUT /revision/assignments/next': ok(active),
      'POST /revision/assignments/next/cancel': ok({ ...active, status: 'CANCELLED' }),
    });
    const next = within(await revisionRegion()).getByRole('region', {
      name: 'Set for the next session',
    });
    expect(await within(next).findByText('النبأ 1 – 20')).toBeInTheDocument();

    await user.click(within(next).getByRole('button', { name: 'Change: The whole group' }));
    const dialog = await screen.findByRole('dialog', { name: 'Change the revision' });
    const amount = within(dialog).getByRole('textbox', { name: /Amount/ });
    await user.clear(amount);
    await user.type(amount, '٣٠');
    await user.click(within(dialog).getByRole('button', { name: 'Set the revision' }));
    await waitFor(() =>
      expect(api.callsTo('PUT /revision/assignments/next')[0]?.body).toEqual({
        range: { unit: 'AYAHS', surah: 78, start: 1, amount: 30, direction: 'FORWARD' },
      }),
    );

    await user.click(await within(next).findByRole('button', { name: 'Cancel: The whole group' }));
    const confirm = await screen.findByRole('dialog', { name: 'Cancel this revision?' });
    await user.click(within(confirm).getByRole('button', { name: 'Cancel the revision' }));
    expect(await screen.findByText('The revision is cancelled.')).toBeInTheDocument();
    expect(api.callsTo('POST /revision/assignments/next/cancel')).toHaveLength(1);
  });

  it('in an INDIVIDUAL group, starts a student who did not revise from the full assignment, and shows the API’s refusal', async () => {
    const user = userEvent.setup();
    const own = revisionAssignment({ id: 'omar-scheduled', studentId: 'student-omar' });
    const { api } = renderPage({
      'GET /groups/group-fajr': ok({ ...GROUP_FAJR, learningMode: 'INDIVIDUAL' }),
      'GET /sessions/session-fajr': IN_PROGRESS,
      [RECITATION]: ok(sessionRecitation({ revision: sessionRevision({ scheduled: [own] }) })),
      [ASSIGNMENTS]: apiError(422, 'REVISION_REPEAT_REQUIRED'),
    });
    const next = within(await revisionRegion()).getByRole('region', {
      name: 'Set for the next session',
    });
    expect(
      within(next).getAllByText(
        'Did not revise the whole assignment: the next one must repeat it in full.',
      ),
    ).toHaveLength(1);

    await user.click(
      within(next).getByRole('button', { name: 'Set the revision: Omar Ahmed Mohamed' }),
    );
    const dialog = await screen.findByRole('dialog', {
      name: "The next session's revision for Omar Ahmed Mohamed",
    });
    const amount = within(dialog).getByRole('textbox', { name: /Amount/ });
    expect(amount).toHaveValue('10');
    await user.clear(amount);
    await user.type(amount, '4');
    await user.click(within(dialog).getByRole('button', { name: 'Set the revision' }));

    expect(
      await within(dialog).findByText(
        'This student did not revise the whole assignment: the next revision must repeat it in full.',
      ),
    ).toBeInTheDocument();
    expect(api.callsTo(ASSIGNMENTS)[0]?.body).toEqual({
      revision: [
        {
          studentId: 'student-omar',
          range: { unit: 'AYAHS', surah: 67, start: 1, amount: 4, direction: 'FORWARD' },
        },
      ],
    });
  });
});

describe('revision outside the window', () => {
  it('a completed session shows its revision read only', async () => {
    renderPage({
      'GET /sessions/session-fajr': ok(mySession({ ...SESSION_FAJR_NOW, status: 'COMPLETED' })),
      [RECITATION]: ok(
        sessionRecitation({
          revision: sessionRevision({
            scheduled: [SHARED_REVISION],
            records: [
              revisionRecord({ id: 'r', studentId: 'student-omar', matchesAssignment: true }),
            ],
          }),
        }),
      ),
    });
    const region = await revisionRegion();

    expect(
      within(region).getByText('The session has ended: its revision is final.'),
    ).toBeInTheDocument();
    expect(within(region).getByText('Matches the assignment')).toBeInTheDocument();
    for (const name of [/^Correct/, /^Another range/, /^Set the revision/, 'Save records']) {
      expect(within(region).queryByRole('button', { name })).not.toBeInTheDocument();
    }
    expect(within(region).queryByRole('checkbox')).not.toBeInTheDocument();
  });

  it('shows nothing of another Teacher’s session and does not ask for it', async () => {
    const { api } = renderPage({
      'GET /sessions/session-fajr': ok(mySession({ ...SESSION_FAJR_NOW, teacherId: 'teacher-2' })),
    });
    const region = await screen.findByRole('region', { name: 'Revision' });
    expect(
      await within(region).findByText(
        'Only the teacher assigned to this session records its revision.',
      ),
    ).toBeInTheDocument();
    expect(api.callsTo(RECITATION)).toHaveLength(0);
  });

  it('is not read until its tab is chosen, and one read serves memorization too', async () => {
    const user = userEvent.setup();
    const { api, router } = renderPage({}, '/teacher/groups/group-fajr/sessions/session-fajr');

    expect(await screen.findByRole('region', { name: 'Attendance' })).toBeInTheDocument();
    expect(api.callsTo(RECITATION)).toHaveLength(0);
    await user.click(screen.getByRole('tab', { name: 'Revision' }));
    await within(await screen.findByRole('region', { name: 'Revision' })).findByRole('region', {
      name: 'Recorded in this session',
    });
    expect(router.state.location.search).toBe('?tab=revision');
    expect(api.callsTo(RECITATION)).toHaveLength(1);

    // Memorization comes from the same answer: switching tabs asks for nothing more.
    await user.click(screen.getByRole('tab', { name: 'Memorization' }));
    await within(await screen.findByRole('region', { name: 'Memorization' })).findByRole('region', {
      name: 'Recorded in this session',
    });
    expect(api.callsTo(RECITATION)).toHaveLength(1);
  });
});

describe('revision in Arabic', () => {
  it('reads right to left', async () => {
    await changeLanguage('ar');
    renderPage();
    const region = await screen.findByRole('region', { name: 'المراجعة' });
    expect(document.documentElement).toHaveAttribute('dir', 'rtl');
    expect(
      await within(region).findByRole('checkbox', {
        name: 'راجع Omar Ahmed Mohamed الواجب كما هو',
      }),
    ).toBeInTheDocument();
  });
});
