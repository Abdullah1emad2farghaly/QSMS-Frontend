import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { describe, expect, it } from 'vitest';

import { routeConfig } from '@/app/router/route-config';
import { initAuth } from '@/features/auth';
import { changeLanguage } from '@/lib/i18n';
import { useThemeStore } from '@/stores/theme.store';

import { entity, storeSession, tokens, USER } from '../setup/auth-fixtures';
import {
  collector,
  CURRENT,
  groupStudent,
  groupSummary,
  monthLabel,
  payment,
  PREVIOUS,
  registration,
  subscription,
} from '../setup/billing-fixtures';
import { apiError, created, mockApi, ok } from '../setup/fake-api';
import {
  page,
  PEOPLE_BASE,
  SCHOOL_1,
  SCHOOL_2,
  schoolManagerTokens,
  student,
} from '../setup/people-fixtures';
import { renderWithProviders } from '../setup/test-utils';

/*
 * School Manager, phase 6: subscriptions, payments and Collectors of the
 * ACTIVE school (Modules 33 and 34). There are no amounts in the API, so none
 * is ever shown; every change is read back from the API (no optimistic update).
 */

type User = ReturnType<typeof userEvent.setup>;

const OMAR = student();
const HODA = student({ id: 'student-2', fullName: 'Hoda Samia Hassan' });
const HASSAN = collector();

const GROUPS = 'GET /subscriptions/schools/school-1/groups';
const GROUP_STUDENTS = 'GET /subscriptions/schools/school-1/groups/group-1/students';
const SUBSCRIPTIONS = 'GET /subscriptions/schools/school-1';
const PAYMENTS = 'GET /payments/schools/school-1';
const COLLECTORS = 'GET /subscriptions/schools/school-1/collectors';

const BASE = {
  ...PEOPLE_BASE,
  'POST /auth/refresh': ok(schoolManagerTokens()),
  [COLLECTORS]: page([HASSAN], 1, 1, 100),
  'GET /students/schools/school-1': page([OMAR, HODA], 2, 1, 100),
  'GET /students/student-1': ok(OMAR),
  'GET /students/student-2': ok(HODA),
};

function renderApp(path: string) {
  initAuth();
  const router = createMemoryRouter(routeConfig, { initialEntries: [path] });
  renderWithProviders(<RouterProvider router={router} />);
  return router;
}

async function confirmIn(user: User, open: string, confirm: string) {
  await user.click(await screen.findByRole('button', { name: open }));
  const dialog = await screen.findByRole('alertdialog');
  await user.click(within(dialog).getByRole('button', { name: confirm }));
  return dialog;
}

const groupCard = async (name: string) =>
  (await screen.findByRole('link', { name })).closest('li') as HTMLElement;

const params = (call: { params: unknown } | undefined) => call?.params as Record<string, string>;

describe('billing overview: group statistics', () => {
  it('shows every group statistic exactly as returned, for the current month, with no amount', async () => {
    storeSession();
    const api = mockApi({
      ...BASE,
      [GROUPS]: page([
        groupSummary(),
        groupSummary({
          groupId: 'group-2',
          groupName: 'Al Noor Circle',
          paidStudents: 0,
          unpaidStudents: 0,
          waivedStudents: 0,
          withoutSubscription: 0,
          totalStudents: 0,
        }),
      ]),
    });
    renderApp('/school/billing');

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Subscriptions & payments' }),
    ).toBeInTheDocument();
    const card = await groupCard('Al Fajr Circle');
    expect(card).toHaveTextContent('7 active students');
    expect(card).toHaveTextContent(/Paid\s*3/);
    expect(card).toHaveTextContent(/Unpaid\s*2/);
    expect(card).toHaveTextContent(/Waived\s*1/);
    expect(card).toHaveTextContent(/No subscription\s*1/);
    expect(await groupCard('Al Noor Circle')).toHaveTextContent('0 active students');

    const call = api.callsTo(GROUPS)[0];
    expect(params(call)).toMatchObject({ 'filter[month]': CURRENT, sort: 'name', page: '1' });
    expect(screen.getByText(monthLabel(CURRENT))).toBeInTheDocument();
    // Nothing in the API is an amount, and nothing on the page is one.
    expect(document.body.textContent).not.toMatch(/EGP|\$|£|amount|balance/i);
  });

  it('moves to an earlier month through the API, never after the current month', async () => {
    const user = userEvent.setup();
    storeSession();
    const api = mockApi({
      ...BASE,
      [GROUPS]: [
        page([groupSummary()]),
        page([
          groupSummary({
            month: PREVIOUS,
            paidStudents: 7,
            unpaidStudents: 0,
            waivedStudents: 0,
            withoutSubscription: 0,
          }),
        ]),
      ],
    });
    const router = renderApp('/school/billing');

    expect(await groupCard('Al Fajr Circle')).toHaveTextContent(/Paid\s*3/);
    expect(screen.getByRole('button', { name: 'Next month' })).toBeDisabled();

    await user.click(screen.getByRole('button', { name: 'Previous month' }));
    await waitFor(() => expect(router.state.location.search).toBe(`?month=${PREVIOUS}`));
    await waitFor(() =>
      expect(api.callsTo(GROUPS).at(-1)?.params).toMatchObject({ 'filter[month]': PREVIOUS }),
    );
    expect(await screen.findByText(monthLabel(PREVIOUS))).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.getByRole('link', { name: 'Al Fajr Circle' }).closest('li')).toHaveTextContent(
        /Paid\s*7/,
      ),
    );
    // Bulk creation is for the current month only.
    expect(screen.queryByRole('button', { name: "Create this month's subscriptions" })).toBeNull();
  });

  it('ignores a month after the current one in the URL', async () => {
    storeSession();
    const api = mockApi({ ...BASE, [GROUPS]: page([groupSummary()]) });
    renderApp('/school/billing?month=2999-01');

    await groupCard('Al Fajr Circle');
    expect(params(api.callsTo(GROUPS)[0])).toMatchObject({ 'filter[month]': CURRENT });
  });

  it("lists a group's students with their month status; a student without a subscription is never called unpaid", async () => {
    const user = userEvent.setup();
    storeSession();
    const api = mockApi({
      ...BASE,
      [GROUPS]: page([groupSummary()]),
      [GROUP_STUDENTS]: page([
        groupStudent(),
        groupStudent({
          studentId: 'student-2',
          studentName: 'Hoda Samia Hassan',
          subscriptionId: null,
          status: null,
          hasSubscription: false,
        }),
      ]),
    });
    renderApp('/school/billing');

    const card = await groupCard('Al Fajr Circle');
    await user.click(within(card).getByRole('button', { name: 'Show students' }));
    const omar = (await within(card).findByRole('link', { name: 'Omar Ahmed Mohamed' })).closest(
      'li',
    ) as HTMLElement;
    expect(omar).toHaveTextContent('Unpaid');
    expect(
      within(omar).getByRole('button', { name: 'Record a payment for Omar Ahmed Mohamed' }),
    ).toBeInTheDocument();
    const hoda = within(card)
      .getByRole('link', { name: 'Hoda Samia Hassan' })
      .closest('li') as HTMLElement;
    expect(hoda).toHaveTextContent('No subscription');
    expect(hoda).not.toHaveTextContent('Unpaid');
    expect(
      within(hoda).getByRole('button', { name: 'Add a subscription for Hoda Samia Hassan' }),
    ).toBeInTheDocument();
    expect(params(api.callsTo(GROUP_STUDENTS)[0])).toMatchObject({ 'filter[month]': CURRENT });
  });
});

describe('billing overview: monthly creation', () => {
  it('creates the current month once after confirmation, then reads the statistics again', async () => {
    const user = userEvent.setup();
    storeSession();
    const api = mockApi({
      ...BASE,
      [GROUPS]: [
        page([
          groupSummary({
            subscriptionsCreated: false,
            unpaidStudents: 0,
            paidStudents: 0,
            waivedStudents: 0,
            withoutSubscription: 7,
          }),
        ]),
        page([
          groupSummary({
            subscriptionsCreated: true,
            unpaidStudents: 7,
            paidStudents: 0,
            waivedStudents: 0,
            withoutSubscription: 0,
          }),
        ]),
      ],
      'POST /subscriptions/schools/school-1/monthly': created({
        batchId: 'batch-1',
        schoolId: 'school-1',
        month: CURRENT,
        count: 7,
        createdAt: '2026-12-01T06:00:00.000Z',
      }),
    });
    renderApp('/school/billing');

    expect(
      await screen.findByRole('heading', {
        name: `Subscriptions for ${monthLabel(CURRENT)} are not created yet`,
      }),
    ).toBeInTheDocument();
    const dialog = await confirmIn(
      user,
      "Create this month's subscriptions",
      'Create subscriptions',
    );
    expect(dialog).toHaveTextContent('only once per month');

    expect(
      (
        await screen.findAllByText(`7 subscriptions were created for ${monthLabel(CURRENT)}.`, {
          exact: true,
        })
      ).length,
    ).toBeGreaterThan(0);
    const posted = api.callsTo('POST /subscriptions/schools/school-1/monthly');
    expect(posted).toHaveLength(1);
    expect(posted[0]?.body).toBeUndefined();
    await waitFor(() => expect(api.callsTo(GROUPS).length).toBeGreaterThanOrEqual(2));
    expect(
      await screen.findByText(`Subscriptions for ${monthLabel(CURRENT)} are created`),
    ).toBeInTheDocument();
  });

  it('explains a month that was already created and refreshes', async () => {
    const user = userEvent.setup();
    storeSession();
    const api = mockApi({
      ...BASE,
      [GROUPS]: page([groupSummary({ subscriptionsCreated: false })]),
      'POST /subscriptions/schools/school-1/monthly': apiError(
        409,
        'SUBSCRIPTIONS_ALREADY_CREATED_FOR_MONTH',
      ),
    });
    renderApp('/school/billing');

    const dialog = await confirmIn(
      user,
      "Create this month's subscriptions",
      'Create subscriptions',
    );
    expect(
      await within(dialog).findByText("This month's subscriptions were already created."),
    ).toBeInTheDocument();
    await waitFor(() => expect(api.callsTo(GROUPS).length).toBeGreaterThanOrEqual(2));
  });

  it("adds one student's subscription after the bulk creation", async () => {
    const user = userEvent.setup();
    storeSession();
    const api = mockApi({
      ...BASE,
      [GROUPS]: page([groupSummary()]),
      'POST /subscriptions/schools/school-1/students/student-2': created(
        subscription({ id: 'sub-2', studentId: 'student-2', studentName: 'Hoda Samia Hassan' }),
      ),
    });
    renderApp('/school/billing');

    await user.click(await screen.findByRole('button', { name: 'Add subscription' }));
    const dialog = await screen.findByRole('dialog', {
      name: `Add a student's subscription for ${monthLabel(CURRENT)}`,
    });
    await user.click(within(dialog).getByRole('combobox', { name: /Student/ }));
    await user.click(await screen.findByRole('option', { name: /Hoda Samia Hassan/ }));
    await user.click(within(dialog).getByRole('button', { name: 'Add subscription' }));

    expect(
      (
        await screen.findAllByText(
          `Hoda Samia Hassan's subscription for ${monthLabel(CURRENT)} was added.`,
          { exact: true },
        )
      ).length,
    ).toBeGreaterThan(0);
    expect(api.callsTo('POST /subscriptions/schools/school-1/students/student-2')).toHaveLength(1);
  });

  it('says why a single subscription is refused', async () => {
    const user = userEvent.setup();
    storeSession();
    mockApi({
      ...BASE,
      [GROUPS]: page([groupSummary()]),
      'POST /subscriptions/schools/school-1/students/student-2': apiError(
        409,
        'SUBSCRIPTION_ALREADY_EXISTS',
      ),
    });
    renderApp('/school/billing');

    await user.click(await screen.findByRole('button', { name: 'Add subscription' }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('combobox', { name: /Student/ }));
    await user.click(await screen.findByRole('option', { name: /Hoda Samia Hassan/ }));
    await user.click(within(dialog).getByRole('button', { name: 'Add subscription' }));
    expect(
      await within(dialog).findByText('This student already has a subscription for this month.'),
    ).toBeInTheDocument();
  });
});

describe('subscriptions list', () => {
  it('lists, filters and sorts through the API, with the URL keeping the filters', async () => {
    const user = userEvent.setup();
    storeSession();
    const api = mockApi({
      ...BASE,
      [SUBSCRIPTIONS]: page(
        [
          subscription(),
          subscription({
            id: 'sub-2',
            month: PREVIOUS,
            status: 'PAID',
            paidAt: '2026-11-03T09:00:00.000Z',
          }),
          subscription({
            id: 'sub-3',
            status: 'WAIVED',
            studentName: null,
            studentId: 'student-2',
          }),
        ],
        41,
      ),
    });
    const router = renderApp('/school/billing/subscriptions');

    const table = await screen.findByRole('table', { name: 'Subscriptions' });
    const rows = within(table).getAllByRole('row').slice(1);
    expect(rows).toHaveLength(3);
    expect(rows[0]).toHaveTextContent('Omar Ahmed Mohamed');
    expect(rows[0]).toHaveTextContent(monthLabel(CURRENT));
    expect(rows[0]).toHaveTextContent('Unpaid');
    expect(
      within(rows[0] as HTMLElement).getByRole('button', { name: /Record a payment/ }),
    ).toBeInTheDocument();
    expect(
      within(rows[0] as HTMLElement).getByRole('button', { name: /Waive/ }),
    ).toBeInTheDocument();
    expect(rows[1]).toHaveTextContent('Paid');
    expect(within(rows[1] as HTMLElement).queryByRole('button')).toBeNull();
    // No `studentName`: the name is read from the student.
    expect(
      await within(rows[2] as HTMLElement).findByText('Hoda Samia Hassan'),
    ).toBeInTheDocument();
    expect(screen.getByText('41 subscriptions')).toBeInTheDocument();
    expect(params(api.callsTo(SUBSCRIPTIONS)[0])).toEqual({
      page: '1',
      pageSize: '20',
      sort: '-month',
    });

    await user.click(screen.getByRole('button', { name: 'Any month' }));
    await waitFor(() =>
      expect(params(api.callsTo(SUBSCRIPTIONS).at(-1))).toMatchObject({ 'filter[month]': CURRENT }),
    );
    await user.click(screen.getByRole('combobox', { name: 'Status' }));
    await user.click(await screen.findByRole('option', { name: 'Unpaid' }));
    await waitFor(() =>
      expect(params(api.callsTo(SUBSCRIPTIONS).at(-1))).toMatchObject({
        'filter[month]': CURRENT,
        'filter[status]': 'UNPAID',
      }),
    );
    expect(router.state.location.search).toContain('status=UNPAID');
    expect(router.state.location.search).toContain(`month=${CURRENT}`);
  });

  it('pages through the API', async () => {
    const user = userEvent.setup();
    storeSession();
    const api = mockApi({ ...BASE, [SUBSCRIPTIONS]: page([subscription()], 41) });
    renderApp('/school/billing/subscriptions');

    await screen.findByRole('table', { name: 'Subscriptions' });
    await user.click(screen.getByRole('button', { name: 'Next' }));
    await waitFor(() =>
      expect(params(api.callsTo(SUBSCRIPTIONS).at(-1))).toMatchObject({ page: '2' }),
    );
  });
});

describe('waive and record payment', () => {
  it('waives an UNPAID subscription after a confirmation that states the consequence, then refreshes', async () => {
    const user = userEvent.setup();
    storeSession();
    const api = mockApi({
      ...BASE,
      [SUBSCRIPTIONS]: [page([subscription()]), page([subscription({ status: 'WAIVED' })])],
      'POST /subscriptions/sub-1/waive': ok(
        subscription({ status: 'WAIVED', waivedAt: '2026-12-03T08:00:00.000Z' }),
      ),
    });
    renderApp('/school/billing/subscriptions');

    const table = await screen.findByRole('table', { name: 'Subscriptions' });
    await user.click(
      within(table).getByRole('button', { name: "Waive Omar Ahmed Mohamed's subscription" }),
    );
    const dialog = await screen.findByRole('alertdialog');
    expect(dialog).toHaveTextContent(
      `Waive Omar Ahmed Mohamed's subscription for ${monthLabel(CURRENT)}?`,
    );
    expect(dialog).toHaveTextContent('no longer stops newer months');
    await user.click(within(dialog).getByRole('button', { name: 'Waive subscription' }));

    await waitFor(() => expect(api.callsTo('POST /subscriptions/sub-1/waive')).toHaveLength(1));
    await waitFor(() => expect(api.callsTo(SUBSCRIPTIONS).length).toBeGreaterThanOrEqual(2));
    await waitFor(() => expect(within(table).getAllByRole('row')[1]).toHaveTextContent('Waived'));
  });

  it('records a CASH payment with no amount, and shows only what the server answered afterwards', async () => {
    const user = userEvent.setup();
    storeSession();
    let release: () => void = () => undefined;
    const api = mockApi({
      ...BASE,
      [SUBSCRIPTIONS]: [
        page([subscription()]),
        () =>
          new Promise((resolve) => {
            release = () => resolve(page([subscription({ status: 'PAID' })]));
          }),
      ],
      'POST /payments/subscriptions/sub-1': created(payment()),
    });
    renderApp('/school/billing/subscriptions');

    const table = await screen.findByRole('table', { name: 'Subscriptions' });
    const dialog = await confirmIn(
      user,
      'Record a payment for Omar Ahmed Mohamed',
      'Record cash payment',
    );
    expect(dialog).toHaveTextContent('Months are paid in order');

    await waitFor(() => expect(api.callsTo('POST /payments/subscriptions/sub-1')).toHaveLength(1));
    expect(api.callsTo('POST /payments/subscriptions/sub-1')[0]?.body).toEqual({ method: 'CASH' });
    // No optimistic update: still the last server answer until the refresh lands.
    expect(within(table).getAllByRole('row')[1]).toHaveTextContent('Unpaid');
    release();
    await waitFor(() => expect(within(table).getAllByRole('row')[1]).toHaveTextContent('Paid'));
  });

  it('explains the Oldest-Unpaid Rule when the API refuses', async () => {
    const user = userEvent.setup();
    storeSession();
    mockApi({
      ...BASE,
      [SUBSCRIPTIONS]: page([subscription()]),
      'POST /payments/subscriptions/sub-1': apiError(422, 'OLDER_UNPAID_SUBSCRIPTIONS_EXIST'),
    });
    renderApp('/school/billing/subscriptions');

    const dialog = await confirmIn(
      user,
      'Record a payment for Omar Ahmed Mohamed',
      'Record cash payment',
    );
    expect(
      await within(dialog).findByText(
        'An older month of this student is still unpaid. Pay or waive the oldest unpaid month first.',
      ),
    ).toBeInTheDocument();
  });

  it('refreshes when the subscription changed meanwhile', async () => {
    const user = userEvent.setup();
    storeSession();
    const api = mockApi({
      ...BASE,
      [SUBSCRIPTIONS]: page([subscription()]),
      'POST /payments/subscriptions/sub-1': apiError(409, 'SUBSCRIPTION_ALREADY_PAID'),
    });
    renderApp('/school/billing/subscriptions');

    const dialog = await confirmIn(
      user,
      'Record a payment for Omar Ahmed Mohamed',
      'Record cash payment',
    );
    expect(
      await within(dialog).findByText('This subscription is already paid. The list was refreshed.'),
    ).toBeInTheDocument();
    await waitFor(() => expect(api.callsTo(SUBSCRIPTIONS).length).toBeGreaterThanOrEqual(2));
  });
});

describe('subscription and payment details', () => {
  it('shows a subscription with its payments, reversed ones kept as history', async () => {
    storeSession();
    const api = mockApi({
      ...BASE,
      'GET /subscriptions/sub-1': ok(
        subscription({ status: 'PAID', paidAt: '2026-12-04T10:00:00.000Z' }),
      ),
      [PAYMENTS]: page([
        payment({ id: 'pay-2', recordedBy: USER.id, recordedAt: '2026-12-04T10:00:00.000Z' }),
        payment({
          status: 'REVERSED',
          reversedBy: USER.id,
          reversedAt: '2026-12-03T10:00:00.000Z',
          reversalReason: 'Recorded for the wrong student',
        }),
      ]),
    });
    renderApp('/school/billing/subscriptions/sub-1');

    expect(
      await screen.findByRole('heading', { level: 1, name: "Omar Ahmed Mohamed's subscription" }),
    ).toBeInTheDocument();
    const history = screen.getByRole('region', { name: 'Payments' });
    const entries = within(history).getAllByRole('listitem');
    expect(entries).toHaveLength(2);
    expect(entries[0]).toHaveTextContent('Successful');
    expect(entries[0]).toHaveTextContent('You');
    expect(
      within(entries[0] as HTMLElement).getByRole('button', { name: 'Reverse payment' }),
    ).toBeInTheDocument();
    expect(entries[1]).toHaveTextContent('Reversed');
    expect(entries[1]).toHaveTextContent('Recorded for the wrong student');
    expect(
      await within(entries[1] as HTMLElement).findByText(/Hassan Ali Mahmoud \(collector\)/),
    ).toBeInTheDocument();
    expect(within(entries[1] as HTMLElement).queryByRole('button')).toBeNull();
    // A PAID subscription is neither paid again nor waived.
    expect(screen.queryByRole('button', { name: /Record a payment/ })).toBeNull();
    expect(screen.queryByRole('button', { name: /^Waive/ })).toBeNull();
    expect(params(api.callsTo(PAYMENTS)[0])).toMatchObject({ 'filter[subscriptionId]': 'sub-1' });
  });

  it('requires a trimmed reason of 1–500 characters to reverse, then reads everything again', async () => {
    const user = userEvent.setup();
    storeSession();
    const api = mockApi({
      ...BASE,
      'GET /payments/pay-1': [
        ok(payment()),
        ok(
          payment({
            status: 'REVERSED',
            reversedBy: USER.id,
            reversedAt: '2026-12-05T10:00:00.000Z',
            reversalReason: 'Duplicate entry',
          }),
        ),
      ],
      'POST /payments/pay-1/reverse': ok(payment({ status: 'REVERSED' })),
    });
    renderApp('/school/billing/payments/pay-1');

    expect(
      await screen.findByRole('heading', { level: 1, name: "Omar Ahmed Mohamed's payment" }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Reverse payment' }));
    const dialog = await screen.findByRole('dialog', {
      name: `Reverse Omar Ahmed Mohamed's payment for ${monthLabel(CURRENT)}?`,
    });
    expect(dialog).toHaveTextContent('stays in the history as reversed');
    const reason = within(dialog).getByRole('textbox', { name: /Reason/ });
    expect(reason).toHaveAttribute('maxLength', '500');

    await user.type(reason, '   ');
    await user.click(within(dialog).getByRole('button', { name: 'Reverse payment' }));
    expect(
      await within(dialog).findByText('Enter the reason for the reversal.'),
    ).toBeInTheDocument();
    expect(api.callsTo('POST /payments/pay-1/reverse')).toHaveLength(0);

    await user.type(reason, ' Duplicate entry  ');
    await user.click(within(dialog).getByRole('button', { name: 'Reverse payment' }));
    await waitFor(() => expect(api.callsTo('POST /payments/pay-1/reverse')).toHaveLength(1));
    expect(api.callsTo('POST /payments/pay-1/reverse')[0]?.body).toEqual({
      reason: 'Duplicate entry',
    });
    expect(await screen.findByText('Duplicate entry')).toBeInTheDocument();
    expect(api.callsTo('GET /payments/pay-1').length).toBeGreaterThanOrEqual(2);
  });

  it('explains a reversal refused by a newer paid month', async () => {
    const user = userEvent.setup();
    storeSession();
    mockApi({
      ...BASE,
      'GET /payments/pay-1': ok(payment()),
      'POST /payments/pay-1/reverse': apiError(422, 'NEWER_PAID_SUBSCRIPTIONS_EXIST'),
    });
    renderApp('/school/billing/payments/pay-1');

    await user.click(await screen.findByRole('button', { name: 'Reverse payment' }));
    const dialog = await screen.findByRole('dialog');
    await user.type(within(dialog).getByRole('textbox', { name: /Reason/ }), 'Wrong month');
    await user.click(within(dialog).getByRole('button', { name: 'Reverse payment' }));
    expect(
      await within(dialog).findByText(
        'A newer month of this student is paid. Reverse the newest paid month first.',
      ),
    ).toBeInTheDocument();
  });

  it.each([
    ['a payment of another school', ok(payment({ schoolId: 'school-2' }))],
    ['403 ACCESS_DENIED', apiError(403, 'ACCESS_DENIED')],
  ])('shows nothing of %s', async (_case, answer) => {
    storeSession();
    mockApi({ ...BASE, 'GET /payments/pay-1': answer });
    renderApp('/school/billing/payments/pay-1');
    expect(
      await screen.findByRole('heading', { name: 'This payment is not available' }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Reverse payment' })).toBeNull();
  });

  it.each([
    ['a subscription of another school', ok(subscription({ schoolId: 'school-2' }))],
    ['404 SUBSCRIPTION_NOT_FOUND', apiError(404, 'SUBSCRIPTION_NOT_FOUND')],
  ])('shows nothing of %s', async (_case, answer) => {
    storeSession();
    const api = mockApi({ ...BASE, 'GET /subscriptions/sub-1': answer });
    renderApp('/school/billing/subscriptions/sub-1');
    expect(
      await screen.findByRole('heading', { name: 'This subscription is not available' }),
    ).toBeInTheDocument();
    expect(api.callsTo(PAYMENTS)).toHaveLength(0);
  });
});

describe('payments list', () => {
  it('lists payments, reversed ones included, and filters them through the API', async () => {
    const user = userEvent.setup();
    storeSession();
    const api = mockApi({
      ...BASE,
      [PAYMENTS]: page([
        payment(),
        payment({ id: 'pay-2', status: 'REVERSED', recordedBy: 'user-99' }),
      ]),
    });
    const router = renderApp('/school/billing/payments');

    const table = await screen.findByRole('table', { name: 'Payments' });
    const rows = within(table).getAllByRole('row').slice(1);
    expect(rows).toHaveLength(2);
    expect(
      await within(rows[0] as HTMLElement).findByText('Omar Ahmed Mohamed'),
    ).toBeInTheDocument();
    expect(rows[0]).toHaveTextContent('Successful');
    expect(rows[0]).toHaveTextContent('Cash');
    expect(
      await within(rows[0] as HTMLElement).findByText('Hassan Ali Mahmoud (collector)'),
    ).toBeInTheDocument();
    expect(rows[1]).toHaveTextContent('Reversed');
    expect(rows[1]).toHaveTextContent('Another account');
    expect(params(api.callsTo(PAYMENTS)[0])).toEqual({
      page: '1',
      pageSize: '20',
      sort: '-recordedAt',
    });

    await user.click(screen.getByRole('combobox', { name: 'Status' }));
    await user.click(await screen.findByRole('option', { name: 'Reversed' }));
    await waitFor(() =>
      expect(params(api.callsTo(PAYMENTS).at(-1))).toMatchObject({ 'filter[status]': 'REVERSED' }),
    );
    await user.click(screen.getByRole('combobox', { name: 'Order' }));
    await user.click(await screen.findByRole('option', { name: 'Oldest first' }));
    await waitFor(() =>
      expect(params(api.callsTo(PAYMENTS).at(-1))).toMatchObject({ sort: 'recordedAt' }),
    );
    expect(router.state.location.search).toContain('sort=recordedAt');
  });

  it("keeps one subscription's payments from the URL", async () => {
    storeSession();
    const api = mockApi({ ...BASE, [PAYMENTS]: page([payment()]) });
    renderApp('/school/billing/payments?subscription=sub-1');

    expect(
      await screen.findByText('Showing the payments of one subscription.'),
    ).toBeInTheDocument();
    expect(params(api.callsTo(PAYMENTS)[0])).toMatchObject({ 'filter[subscriptionId]': 'sub-1' });
  });
});

describe('collectors', () => {
  async function register(user: User, name: string, phone: string) {
    // The header button (the empty list offers the same action).
    await user.click(
      (await screen.findAllByRole('button', { name: 'Register collector' }))[0] as HTMLElement,
    );
    const dialog = await screen.findByRole('dialog', { name: 'Register a collector' });
    await user.type(within(dialog).getByRole('textbox', { name: /Name/ }), name);
    await user.type(within(dialog).getByRole('textbox', { name: /Phone number/ }), phone);
    await user.click(within(dialog).getByRole('button', { name: 'Register collector' }));
    return dialog;
  }

  it('lists the linked collectors', async () => {
    storeSession();
    mockApi({ ...BASE, [COLLECTORS]: page([HASSAN]) });
    renderApp('/school/billing/collectors');

    const table = await screen.findByRole('table', { name: 'Collectors' });
    expect(within(table).getByText('Hassan Ali Mahmoud')).toBeInTheDocument();
    expect(within(table).getByRole('link', { name: '+201007778889' })).toHaveAttribute(
      'href',
      'tel:+201007778889',
    );
  });

  it.each([
    [true, 'A new account was created for Hassan Ali Mahmoud', 'last four digits'],
    [
      false,
      "Hassan Ali Mahmoud's existing account was linked",
      'its name and password were not changed',
    ],
  ])(
    'registers a collector (accountCreated: %s) and never shows a password',
    async (accountCreated, title, body) => {
      const user = userEvent.setup();
      storeSession();
      const api = mockApi({
        ...BASE,
        [COLLECTORS]: page([]),
        'POST /subscriptions/schools/school-1/collectors': created(registration(accountCreated)),
      });
      renderApp('/school/billing/collectors');

      await register(user, 'Hassan Ali Mahmoud', '01007778889');
      expect(await screen.findByText(title)).toBeInTheDocument();
      expect(screen.getByText(new RegExp(body))).toBeInTheDocument();
      expect(api.callsTo('POST /subscriptions/schools/school-1/collectors')[0]?.body).toEqual({
        name: 'Hassan Ali Mahmoud',
        phone: '01007778889',
      });
      // The API returns no password and none is shown (only the rule is explained).
      expect(screen.queryByText('8889')).toBeNull();
      await waitFor(() => expect(api.callsTo(COLLECTORS).length).toBeGreaterThanOrEqual(2));
    },
  );

  it('requires three names before calling the API and shows API conflicts on the phone', async () => {
    const user = userEvent.setup();
    storeSession();
    const api = mockApi({
      ...BASE,
      'POST /subscriptions/schools/school-1/collectors': apiError(
        409,
        'COLLECTOR_IDENTITY_CONFLICT',
      ),
    });
    renderApp('/school/billing/collectors');

    const dialog = await register(user, 'Hassan Ali', '01007778889');
    expect(api.callsTo('POST /subscriptions/schools/school-1/collectors')).toHaveLength(0);
    const name = within(dialog).getByRole('textbox', { name: /Name/ });
    expect(name).toHaveAttribute('aria-invalid', 'true');

    await user.type(name, ' Mahmoud');
    await user.click(within(dialog).getByRole('button', { name: 'Register collector' }));
    expect(
      await within(dialog).findByText(
        'This phone number belongs to an account with a different or missing name. Check the name and the number.',
      ),
    ).toBeInTheDocument();
  });

  it('ends a link to this school only, after saying the account and other schools are untouched', async () => {
    const user = userEvent.setup();
    storeSession();
    const api = mockApi({
      ...BASE,
      [COLLECTORS]: [page([HASSAN]), page([])],
      'DELETE /subscriptions/schools/school-1/collectors/user-77': ok({
        ...registration(false).link,
        isActive: false,
        unlinkedAt: '2026-12-06T10:00:00.000Z',
        unlinkedBy: USER.id,
      }),
    });
    renderApp('/school/billing/collectors');

    const dialog = await confirmIn(
      user,
      "End Hassan Ali Mahmoud's link to your school",
      'End link',
    );
    expect(dialog).toHaveTextContent('Their account is not deleted');
    expect(dialog).toHaveTextContent('links to other schools are not changed');
    expect(dialog).not.toHaveTextContent(/delete the collector|remove the account/i);
    await waitFor(() =>
      expect(api.callsTo('DELETE /subscriptions/schools/school-1/collectors/user-77')).toHaveLength(
        1,
      ),
    );
    expect(await screen.findByText('No collectors yet')).toBeInTheDocument();
  });
});

describe('billing: access, isolation, language and theme', () => {
  it('switching school reloads billing for the new school and never shows the previous one', async () => {
    const user = userEvent.setup();
    storeSession();
    const api = mockApi({
      ...BASE,
      'POST /auth/refresh': ok(schoolManagerTokens([SCHOOL_1, SCHOOL_2])),
      [GROUPS]: page([groupSummary()]),
      'GET /subscriptions/schools/school-2/groups': page([
        groupSummary({ groupId: 'group-9', groupName: 'Al Huda Circle' }),
      ]),
      'GET /subscriptions/schools/school-2/collectors': page([]),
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
    const router = renderApp('/school/billing');
    await groupCard('Al Fajr Circle');

    await user.click(screen.getByRole('button', { name: /Change role or workspace/ }));
    const switcher = await screen.findByRole('dialog', { name: 'Role and workspace' });
    await user.click(within(switcher).getByRole('button', { name: /Al Huda School/ }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/school'));

    await router.navigate('/school/billing');
    expect(await screen.findByRole('link', { name: 'Al Huda Circle' })).toBeInTheDocument();
    expect(screen.queryByText('Al Fajr Circle')).not.toBeInTheDocument();
    expect(api.callsTo('GET /subscriptions/schools/school-2/groups').length).toBeGreaterThan(0);
  });

  it.each([
    '/school/billing',
    '/school/billing/subscriptions',
    '/school/billing/payments',
    '/school/billing/collectors',
  ])('keeps another active role out of %s', async (path) => {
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
    expect(
      api.calls.some(
        (call) => call.path.startsWith('/subscriptions') || call.path.startsWith('/payments'),
      ),
    ).toBe(false);
  });

  it('reads in Arabic, right to left, in the dark theme', async () => {
    await changeLanguage('ar');
    useThemeStore.getState().setPreference('dark');
    try {
      storeSession();
      mockApi({ ...BASE, [GROUPS]: page([groupSummary()]) });
      renderApp('/school/billing');

      expect(
        await screen.findByRole('heading', { level: 1, name: 'الاشتراكات والمدفوعات' }),
      ).toBeInTheDocument();
      expect(document.documentElement).toHaveAttribute('dir', 'rtl');
      expect(document.documentElement).toHaveClass('dark');
      expect(await screen.findByText(monthLabel(CURRENT, 'ar'))).toBeInTheDocument();
      expect(screen.getByRole('link', { name: 'نظرة عامة' })).toHaveAttribute(
        'aria-current',
        'page',
      );
      expect(
        screen
          .getAllByRole('link', { name: 'الاشتراكات والمدفوعات' })
          .some((link) => link.getAttribute('aria-current') === 'page'),
      ).toBe(true);
    } finally {
      useThemeStore.getState().setPreference('system');
    }
  });
});
