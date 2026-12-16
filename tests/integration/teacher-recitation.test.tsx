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
  revisionAssignment,
  revisionRange,
  revisionRecord,
  SESSION_FAJR_NOW,
  SHARED_REVISION,
  SHARED_SCHEDULED,
  sessionMemorization,
  sessionRecitation,
  sessionRevision,
  studyAssignment,
  studyRecord,
  teacherRecitationApi,
  TEACHER_NOW,
  teacherTokens,
} from '../setup/teacher-fixtures';
import { renderWithProviders } from '../setup/test-utils';

/*
 * Teacher: memorization and revision of a session, on ONE tab (Swagger
 * 0.85.0, `/recitation/sessions/{id}`). Al Fajr is a GROUP-mode group: 78:1–5
 * (memorization) and 67:1–10 (revision) were scheduled for this session, and
 * the tab shows the group's part only (its students' recitation is recorded
 * with their evaluation, "as assigned", 0.90.0). In an INDIVIDUAL group each
 * student has both side by side; what the Teacher stages of both kinds is
 * saved together with ONE GPS reading (from the opening through the scheduled
 * end), and corrections stay per record until 30 minutes after the end. The
 * next session's assignments of both kinds are saved together, without GPS,
 * while the session is in progress.
 */

const PAGE = '/teacher/groups/group-fajr/sessions/session-fajr?tab=recitation';
const READING = { latitude: 30.0444, longitude: 31.2357, accuracyMeters: 8 };
const IN_PROGRESS = ok(mySession({ ...SESSION_FAJR_NOW, status: 'IN_PROGRESS' }));
const COMPLETED = ok(mySession({ ...SESSION_FAJR_NOW, status: 'COMPLETED' }));
const MEMORIZATION_AS_ASSIGNED = {
  start: { surah: 78, ayah: 1 },
  unit: 'AYAHS',
  amount: 5,
  direction: 'FORWARD',
};
const REVISION_AS_ASSIGNED = {
  unit: 'AYAHS',
  surah: 67,
  start: 1,
  amount: 10,
  direction: 'FORWARD',
};

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(TEACHER_NOW);
  // The device answers every watch at once with an 8 m reading.
  answerEveryWatch(installGeolocation(), () => coordsWithAccuracy(8));
});

afterEach(() => {
  vi.useRealTimers();
});

function renderPage(overrides: Parameters<typeof teacherRecitationApi>[0] = {}, path = PAGE) {
  storeSession();
  const api = mockApi({
    ...teacherRecitationApi(overrides),
    'POST /auth/refresh': ok(teacherTokens()),
  });
  initAuth();
  const router = createMemoryRouter(routeConfig, { initialEntries: [path] });
  renderWithProviders(<RouterProvider router={router} />);
  return { api, router };
}

async function recitationRegion() {
  const region = await screen.findByRole('region', { name: 'Memorization and revision' });
  await within(region).findByRole('region', { name: 'Set for the next session' });
  return region;
}

/** The tab of an INDIVIDUAL group, once its students' sheet is shown. */
async function sheetRegion() {
  const region = await recitationRegion();
  await within(region).findByRole('region', { name: 'Recorded in this session' });
  return region;
}

/*
 * An INDIVIDUAL group: Omar and Yusuf each have their own assignments
 * (78:1–5 and 67:1–10), and their own lanes on this tab.
 */
const ownAssignments = (studentId: string) => ({
  memorization: studyAssignment({ id: `m-${studentId}`, studentId }),
  revision: revisionAssignment({ id: `r-${studentId}`, studentId }),
});
const OMAR_OWN = ownAssignments('student-omar');
const YUSUF_OWN = ownAssignments('student-yusuf');

function individualRecitation(
  records: {
    memorization?: ReturnType<typeof studyRecord>[];
    revision?: ReturnType<typeof revisionRecord>[];
  } = {},
) {
  return ok(
    sessionRecitation({
      memorization: sessionMemorization({
        scheduled: [OMAR_OWN.memorization, YUSUF_OWN.memorization],
        records: records.memorization ?? [],
      }),
      revision: sessionRevision({
        scheduled: [OMAR_OWN.revision, YUSUF_OWN.revision],
        records: records.revision ?? [],
      }),
    }),
  );
}

function renderIndividual(overrides: Parameters<typeof teacherRecitationApi>[0] = {}, path = PAGE) {
  return renderPage(
    {
      'GET /groups/group-fajr': ok({ ...GROUP_FAJR, learningMode: 'INDIVIDUAL' }),
      [RECITATION]: individualRecitation(),
      ...overrides,
    },
    path,
  );
}

/** "Another range" opens on the student's assignment: adding it unchanged stages it as assigned. */
async function stageAssigned(
  user: ReturnType<typeof userEvent.setup>,
  region: HTMLElement,
  kind: 'Memorization' | 'Revision',
  name: string,
) {
  await user.click(
    within(region).getByRole('button', { name: `Another range (${kind}): ${name}` }),
  );
  const dialog = await screen.findByRole('dialog', {
    name: `Record ${kind.toLowerCase()} for ${name}`,
  });
  await user.click(within(dialog).getByRole('button', { name: 'Add' }));
  await waitFor(() =>
    expect(screen.queryByRole('dialog', { name: /^Record / })).not.toBeInTheDocument(),
  );
}

const lane = (region: HTMLElement, name: string) => within(region).getByRole('group', { name });

describe('a collective (GROUP-mode) group', () => {
  it('shows the group’s memorization and revision only, not each student', async () => {
    renderPage();
    const region = await recitationRegion();

    const scheduled = within(region).getByRole('region', { name: 'Scheduled for this session' });
    expect(await within(scheduled).findByText('النبأ 1 – 5')).toBeInTheDocument();
    expect(within(scheduled).getByText('الملك 1 – 10')).toBeInTheDocument();
    // No sheet per student: their recitation is recorded with their evaluation.
    expect(
      within(region).queryByRole('region', { name: 'Recorded in this session' }),
    ).not.toBeInTheDocument();
    expect(within(region).queryByRole('button', { name: /^Another range/ })).toBeNull();
    expect(within(region).queryByRole('checkbox')).not.toBeInTheDocument();
    expect(within(region).queryByText(/Records can be made until/)).not.toBeInTheDocument();
    expect(within(region).getByRole('link', { name: 'Open the evaluations' })).toHaveAttribute(
      'href',
      '/teacher/groups/group-fajr/sessions/session-fajr?tab=evaluations',
    );
    // The next session is set for the whole group.
    const next = within(region).getByRole('region', { name: 'Set for the next session' });
    expect(within(next).getByText('The whole group')).toBeInTheDocument();
  });
});

describe('recording memorization and revision', () => {
  it('saves both kinds of several students together, with ONE GPS reading', async () => {
    const user = userEvent.setup();
    const omarMemorization = studyRecord({
      id: 'm-omar',
      studentId: 'student-omar',
      assignmentId: OMAR_OWN.memorization.id,
      matchesAssignment: true,
    });
    const omarRevision = revisionRecord({
      id: 'r-omar',
      studentId: 'student-omar',
      assignmentId: OMAR_OWN.revision.id,
      matchesAssignment: true,
    });
    const { api } = renderIndividual({
      [RECITATION]: [
        individualRecitation(),
        individualRecitation({ memorization: [omarMemorization], revision: [omarRevision] }),
      ],
      [RECITATION_RECORDS]: ok({
        sessionId: 'session-fajr',
        memorization: recitationBatch('memorization', [omarMemorization]).memorization,
        revision: {
          sessionId: 'session-fajr',
          results: [
            { studentId: 'student-omar', outcome: 'RECORDED', record: omarRevision },
            {
              studentId: 'student-yusuf',
              outcome: 'RECORDED',
              record: revisionRecord({ id: 'r-yusuf', studentId: 'student-yusuf' }),
            },
          ],
        },
      }),
    });
    const region = await sheetRegion();

    expect(screen.getByRole('tab', { name: 'Memorization and revision' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    // "As assigned" is ticked with the evaluation now, not here.
    expect(within(region).queryByRole('checkbox')).not.toBeInTheDocument();

    // Omar: both as assigned (the form starts from his assignment). Yusuf: another revision range.
    await stageAssigned(user, region, 'Memorization', 'Omar Ahmed Mohamed');
    await stageAssigned(user, region, 'Revision', 'Omar Ahmed Mohamed');
    await user.click(
      within(region).getByRole('button', { name: 'Another range (Revision): Yusuf Karim Saleh' }),
    );
    const dialog = await screen.findByRole('dialog', {
      name: 'Record revision for Yusuf Karim Saleh',
    });
    await user.click(within(dialog).getByRole('radio', { name: /From surah to surah/ }));
    await choose(within(dialog).getByRole('combobox', { name: /From surah/ }), /الملك/);
    await choose(within(dialog).getByRole('combobox', { name: /To surah/ }), /النبأ/);
    await user.click(within(dialog).getByRole('button', { name: 'Add' }));
    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: /Record revision/ })).not.toBeInTheDocument(),
    );

    // Staged, not sent: shown in words, counted per kind.
    expect(
      within(lane(region, 'Revision: Yusuf Karim Saleh')).getByText(
        'From الملك to النبأ, complete surahs',
      ),
    ).toBeInTheDocument();
    expect(within(region).getByText('3 records not saved')).toBeInTheDocument();
    expect(within(region).getByText('Memorization: 1, revision: 2')).toBeInTheDocument();
    expect(api.callsTo(RECITATION_RECORDS)).toHaveLength(0);

    await user.click(
      within(region).getByRole('button', { name: 'Save memorization and revision' }),
    );

    expect(
      await screen.findByText('Saved: 1 memorization and 2 revision records.'),
    ).toBeInTheDocument();
    expect(api.callsTo(RECITATION_RECORDS)).toHaveLength(1);
    expect(api.callsTo(RECITATION_RECORDS)[0]?.body).toEqual({
      gps: READING,
      memorization: [{ studentId: 'student-omar', range: MEMORIZATION_AS_ASSIGNED }],
      revision: [
        { studentId: 'student-omar', range: REVISION_AS_ASSIGNED },
        { studentId: 'student-yusuf', range: { fromSurah: 67, toSurah: 78 } },
      ],
    });
    // The API says whether each matches.
    expect(
      await within(lane(region, 'Memorization: Omar Ahmed Mohamed')).findByText(
        'Matches the assignment',
      ),
    ).toBeInTheDocument();
    expect(within(region).queryByText(/not saved/)).not.toBeInTheDocument();
  });

  it('checks another memorization range in its form, and a staged entry can be removed', async () => {
    const user = userEvent.setup();
    const { api } = renderIndividual();
    const region = await sheetRegion();

    await user.click(
      within(region).getByRole('button', {
        name: 'Another range (Memorization): Yusuf Karim Saleh',
      }),
    );
    const dialog = await screen.findByRole('dialog', {
      name: 'Record memorization for Yusuf Karim Saleh',
    });
    // The form starts from the assignment and checks what it can.
    expect(within(dialog).getByRole('textbox', { name: /Starting ayah/ })).toHaveValue('1');
    const amount = within(dialog).getByRole('textbox', { name: /Amount/ });
    expect(amount).toHaveValue('5');
    await user.clear(amount);
    await user.click(within(dialog).getByRole('button', { name: 'Add' }));
    expect(await within(dialog).findByText('Required.')).toBeInTheDocument();
    await user.type(amount, '3');
    await user.click(within(dialog).getByRole('button', { name: 'Add' }));

    const yusuf = lane(region, 'Memorization: Yusuf Karim Saleh');
    expect(await within(yusuf).findByText('النبأ, from ayah 1: 3 ayahs')).toBeInTheDocument();
    expect(within(region).getByText('1 record not saved')).toBeInTheDocument();

    await user.click(
      within(yusuf).getByRole('button', {
        name: 'Remove the unsaved Memorization: Yusuf Karim Saleh',
      }),
    );
    expect(within(region).queryByText(/not saved/)).not.toBeInTheDocument();
    expect(api.callsTo(RECITATION_RECORDS)).toHaveLength(0);
  });

  it('keeps everything staged and says why when the API refuses the request', async () => {
    const user = userEvent.setup();
    renderIndividual({
      [RECITATION_RECORDS]: apiError(422, 'REVISION_RECORD_CONFLICTS_WITH_NEXT_ASSIGNMENT'),
    });
    const region = await sheetRegion();
    await stageAssigned(user, region, 'Memorization', 'Yusuf Karim Saleh');
    await stageAssigned(user, region, 'Revision', 'Yusuf Karim Saleh');
    await user.click(
      within(region).getByRole('button', { name: 'Save memorization and revision' }),
    );

    // All or nothing: one refusal keeps both kinds staged.
    expect(
      await within(region).findByText(
        'This would change the next revision of a student who did not revise theirs. Record the assigned range instead.',
      ),
    ).toBeInTheDocument();
    expect(within(region).getByText('2 records not saved')).toBeInTheDocument();
  });
});

describe('corrections', () => {
  it.each([
    ['CORRECTED', 'The record is corrected.'],
    ['UNCHANGED', 'Nothing changed: the same ayahs were sent.'],
  ] as const)('corrects a memorization record at once, with GPS (%s)', async (outcome, message) => {
    const user = userEvent.setup();
    const record = studyRecord({
      id: 'record-omar',
      studentId: 'student-omar',
      range: quranRange(78, 1, 3),
      assignmentId: OMAR_OWN.memorization.id,
      matchesAssignment: false,
    });
    const { api } = renderIndividual({
      [RECITATION]: individualRecitation({ memorization: [record] }),
      'PUT /memorization/records/record-omar': ok({ outcome, record }),
    });
    const region = await sheetRegion();
    const omar = lane(region, 'Memorization: Omar Ahmed Mohamed');
    expect(within(omar).getByText('Different from the assignment')).toBeInTheDocument();

    await user.click(
      within(omar).getByRole('button', { name: 'Correct (Memorization): Omar Ahmed Mohamed' }),
    );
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
    expect(api.callsTo(RECITATION_RECORDS)).toHaveLength(0);
  });

  it('corrects a revision record in pages, the quarter kept within 240', async () => {
    const user = userEvent.setup();
    const record = revisionRecord({
      id: 'record-omar',
      studentId: 'student-omar',
      range: revisionRange(67, 1, 5),
      assignmentId: OMAR_OWN.revision.id,
      matchesAssignment: false,
    });
    const { api } = renderIndividual({
      [RECITATION]: individualRecitation({ revision: [record] }),
      'PUT /revision/records/record-omar': ok({ outcome: 'CORRECTED', record }),
    });
    const region = await sheetRegion();

    await user.click(
      within(region).getByRole('button', { name: 'Correct (Revision): Omar Ahmed Mohamed' }),
    );
    const dialog = await screen.findByRole('dialog', {
      name: 'Correct the revision of Omar Ahmed Mohamed',
    });
    expect(within(dialog).getByRole('textbox', { name: /Amount/ })).toHaveValue('5');
    await choose(within(dialog).getByRole('combobox', { name: /Unit/ }), /^Quarters/);
    const quarter = within(dialog).getByRole('textbox', { name: /Starting quarter/ });
    expect(quarter).toHaveValue('');
    await user.type(quarter, '241');
    await user.click(within(dialog).getByRole('button', { name: 'Save correction' }));
    expect(await within(dialog).findByText('The Mushaf has 240 quarters.')).toBeInTheDocument();

    await choose(within(dialog).getByRole('combobox', { name: /Unit/ }), /^Pages/);
    await user.type(within(dialog).getByRole('textbox', { name: /Starting page/ }), '582');
    await user.type(within(dialog).getByRole('textbox', { name: /Reason/ }), 'Misheard');
    await user.click(within(dialog).getByRole('button', { name: 'Save correction' }));

    expect(await screen.findByText('The record is corrected.')).toBeInTheDocument();
    expect(api.callsTo('PUT /revision/records/record-omar')[0]?.body).toEqual({
      gps: READING,
      range: { unit: 'PAGES', start: 582, amount: 5, direction: 'FORWARD' },
      reason: 'Misheard',
    });
  });

  it('stay possible for 30 minutes after the scheduled end, when nothing new can be recorded', async () => {
    vi.setSystemTime(new Date('2026-12-02T17:20:00.000Z'));
    const record = studyRecord({ id: 'r', studentId: 'student-omar', matchesAssignment: true });
    renderIndividual({
      'GET /sessions/session-fajr': COMPLETED,
      [RECITATION]: individualRecitation({ memorization: [record] }),
    });
    const region = await sheetRegion();

    expect(
      within(region).getByText(/Its records can still be corrected until/),
    ).toBeInTheDocument();
    expect(
      within(region).getByRole('button', { name: 'Correct (Memorization): Omar Ahmed Mohamed' }),
    ).toBeInTheDocument();
    expect(within(region).queryByRole('checkbox')).not.toBeInTheDocument();
    expect(
      within(region).queryByRole('button', { name: /^Another range/ }),
    ).not.toBeInTheDocument();
  });
});

describe('the next session’s assignments', () => {
  it('sets memorization and revision for the whole group together, without GPS, while in progress', async () => {
    const user = userEvent.setup();
    const { api } = renderPage({
      'GET /sessions/session-fajr': IN_PROGRESS,
      [RECITATION_ASSIGNMENTS]: {
        status: 201,
        body: {
          success: true,
          data: {
            ...recitationAssignments('memorization', [
              studyAssignment({ id: 'next-m', definedInSessionId: 'session-fajr' }),
            ]),
            revision: [revisionAssignment({ id: 'next-r', definedInSessionId: 'session-fajr' })],
          },
        },
      },
    });
    const region = await recitationRegion();
    const next = within(region).getByRole('region', { name: 'Set for the next session' });
    expect(within(next).getAllByText('Not set yet')).toHaveLength(2);

    await user.click(
      within(next).getByRole('button', { name: 'Set the assignment: The whole group' }),
    );
    let dialog = await screen.findByRole('dialog', { name: "The next session's assignment" });
    await choose(within(dialog).getByRole('combobox', { name: /Surah/ }), /النبأ/);
    await user.type(within(dialog).getByRole('textbox', { name: /Starting ayah/ }), '6');
    await user.type(within(dialog).getByRole('textbox', { name: /Amount/ }), '10');
    await user.click(within(dialog).getByRole('button', { name: 'Add' }));

    await user.click(
      await within(next).findByRole('button', { name: 'Set the revision: The whole group' }),
    );
    dialog = await screen.findByRole('dialog', { name: "The next session's revision" });
    await user.click(within(dialog).getByRole('radio', { name: /From surah to surah/ }));
    await choose(within(dialog).getByRole('combobox', { name: /From surah/ }), /الملك/);
    await choose(within(dialog).getByRole('combobox', { name: /To surah/ }), /النبأ/);
    await user.click(within(dialog).getByRole('button', { name: 'Add' }));

    expect(await within(next).findByText('2 assignments not saved')).toBeInTheDocument();
    expect(api.callsTo(RECITATION_ASSIGNMENTS)).toHaveLength(0);
    await user.click(
      within(next).getByRole('button', { name: "Save the next session's assignments" }),
    );

    expect(
      await screen.findByText("The next session's assignments are saved."),
    ).toBeInTheDocument();
    expect(api.callsTo(RECITATION_ASSIGNMENTS)).toHaveLength(1);
    expect(api.callsTo(RECITATION_ASSIGNMENTS)[0]?.body).toEqual({
      memorization: [
        {
          range: { start: { surah: 78, ayah: 6 }, unit: 'AYAHS', amount: 10, direction: 'FORWARD' },
        },
      ],
      revision: [{ range: { fromSurah: 67, toSurah: 78 } }],
    });
  });

  it('changes or cancels an existing assignment on its own', async () => {
    const user = userEvent.setup();
    const active = studyAssignment({
      id: 'next',
      definedInSessionId: 'session-fajr',
      range: quranRange(78, 6, 10),
    });
    const { api } = renderPage({
      'GET /sessions/session-fajr': IN_PROGRESS,
      [RECITATION]: ok(
        sessionRecitation({
          memorization: sessionMemorization({ scheduled: [SHARED_SCHEDULED], defined: [active] }),
          revision: sessionRevision({ scheduled: [SHARED_REVISION] }),
        }),
      ),
      'PUT /memorization/assignments/next': ok(active),
      'POST /memorization/assignments/next/cancel': ok({ ...active, status: 'CANCELLED' }),
    });
    const next = within(await recitationRegion()).getByRole('region', {
      name: 'Set for the next session',
    });
    expect(await within(next).findByText('النبأ 6 – 15')).toBeInTheDocument();

    await user.click(within(next).getByRole('button', { name: 'Change: The whole group' }));
    const dialog = await screen.findByRole('dialog', { name: 'Change the assignment' });
    const amount = within(dialog).getByRole('textbox', { name: /Amount/ });
    await user.clear(amount);
    await user.type(amount, '8');
    await user.click(within(dialog).getByRole('button', { name: 'Change' }));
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
    expect(api.callsTo(RECITATION_ASSIGNMENTS)).toHaveLength(0);
  });

  it('in an INDIVIDUAL group, starts from the full assignment a student did not recite, and shows the refusal', async () => {
    const user = userEvent.setup();
    const own = studyAssignment({
      id: 'omar-scheduled',
      studentId: 'student-omar',
      range: quranRange(67, 1, 10),
    });
    const { api } = renderPage({
      'GET /groups/group-fajr': ok({ ...GROUP_FAJR, learningMode: 'INDIVIDUAL' }),
      'GET /sessions/session-fajr': IN_PROGRESS,
      [RECITATION]: ok(
        sessionRecitation({ memorization: sessionMemorization({ scheduled: [own] }) }),
      ),
      [RECITATION_ASSIGNMENTS]: apiError(422, 'MEMORIZATION_REPEAT_REQUIRED'),
    });
    const next = within(await recitationRegion()).getByRole('region', {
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
    const amount = within(dialog).getByRole('textbox', { name: /Amount/ });
    expect(amount).toHaveValue('10');
    await user.clear(amount);
    await user.type(amount, '4');
    await user.click(within(dialog).getByRole('button', { name: 'Add' }));
    await user.click(
      await within(next).findByRole('button', { name: "Save the next session's assignments" }),
    );

    expect(
      await within(next).findByText(
        'This student did not recite the assignment: the next assignment must repeat it in full.',
      ),
    ).toBeInTheDocument();
    expect(within(next).getByText('1 assignment not saved')).toBeInTheDocument();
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
    const region = await recitationRegion();
    expect(
      within(region).getByText(
        "The next session's memorization and revision can be set once this session is in progress.",
      ),
    ).toBeInTheDocument();
    expect(within(region).queryByRole('button', { name: /^Set the/ })).not.toBeInTheDocument();
    // Said again in the next session's part, with the time it opens.
    expect(
      within(region).getByText(
        /^You can set them once this session starts, at .+\. The page updates by itself\.$/,
      ),
    ).toBeInTheDocument();
  });
});

describe('outside the window and other sessions', () => {
  it('after the correction period, the session is read only', async () => {
    vi.setSystemTime(new Date('2026-12-02T17:31:00.000Z'));
    renderIndividual({
      'GET /sessions/session-fajr': COMPLETED,
      [RECITATION]: individualRecitation({
        memorization: [
          studyRecord({ id: 'r', studentId: 'student-omar', matchesAssignment: true }),
        ],
      }),
    });
    const region = await sheetRegion();

    expect(
      within(region).getByText('The session has ended: its memorization and revision are final.'),
    ).toBeInTheDocument();
    expect(within(region).getByText('Matches the assignment')).toBeInTheDocument();
    for (const name of [/^Correct/, /^Another range/, /^Set the/, /^Save/]) {
      expect(within(region).queryByRole('button', { name })).not.toBeInTheDocument();
    }
    expect(within(region).queryByRole('checkbox')).not.toBeInTheDocument();
  });

  it('shows nothing of another Teacher’s session and does not ask for it', async () => {
    const { api } = renderPage({
      'GET /sessions/session-fajr': ok(mySession({ ...SESSION_FAJR_NOW, teacherId: 'teacher-2' })),
    });
    const region = await screen.findByRole('region', { name: 'Memorization and revision' });
    expect(
      await within(region).findByText(
        'Only the teacher assigned to this session records its memorization and revision.',
      ),
    ).toBeInTheDocument();
    expect(api.callsTo(RECITATION)).toHaveLength(0);
  });

  it('is read once, only when its tab is chosen', async () => {
    const user = userEvent.setup();
    const { api, router } = renderPage({}, '/teacher/groups/group-fajr/sessions/session-fajr');

    expect(await screen.findByRole('region', { name: 'Attendance' })).toBeInTheDocument();
    expect(api.callsTo(RECITATION)).toHaveLength(0);
    await user.click(screen.getByRole('tab', { name: 'Memorization and revision' }));
    await recitationRegion();
    expect(router.state.location.search).toBe('?tab=recitation');
    expect(api.callsTo(RECITATION)).toHaveLength(1);
  });

  it.each(['memorization', 'revision'])(
    'opens a link to the former ?tab=%s on this tab',
    async (tab) => {
      renderPage({}, `/teacher/groups/group-fajr/sessions/session-fajr?tab=${tab}`);
      expect(await recitationRegion()).toBeInTheDocument();
      expect(screen.getByRole('tab', { name: 'Memorization and revision' })).toHaveAttribute(
        'aria-selected',
        'true',
      );
    },
  );
});

describe('in Arabic', () => {
  it('reads right to left', async () => {
    await changeLanguage('ar');
    renderIndividual();
    const region = await screen.findByRole('region', { name: 'الحفظ والمراجعة' });
    expect(document.documentElement).toHaveAttribute('dir', 'rtl');
    expect(
      await within(region).findByRole('button', {
        name: 'مقطع آخر (المراجعة): Omar Ahmed Mohamed',
      }),
    ).toBeInTheDocument();
  });
});

async function choose(combobox: HTMLElement, option: RegExp) {
  const user = userEvent.setup();
  await user.click(combobox);
  await user.click(await screen.findByRole('option', { name: option }));
}
