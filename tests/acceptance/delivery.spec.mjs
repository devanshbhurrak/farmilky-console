import { expect, test } from '@playwright/test';

const base = 'http://127.0.0.1:4173';
const deliveryId = '00000000-0000-4000-8000-000000000001';

async function setup(page, { permissions, status = 200, boardStatus = 200, waitForCorrection }) {
  const state = { writes: [], boardReads: 0, permissionReads: 0, version: 3 };
  await page.route('**/api/**', async route => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    const respond = (data, http = 200) => route.fulfill({ status: http, json: { success: http < 400, data } });
    if (path === '/api/users/profile') return respond({ user: { id: 'agent', name: 'Fixture Agent', role: 'agent', tenantId: 'fixture' } });
    if (path === '/api/permissions/my') {
      state.permissionReads++;
      return respond({ permissions: status === 403 && state.writes.length ? ['delivery_board.view'] : permissions });
    }
    if (path === '/api/subscriptions/admin/delivery-board') {
      state.boardReads++;
      if (boardStatus !== 200) return route.fulfill({ status: boardStatus, json: { message: 'Fixture board unavailable' } });
      return respond({ entries: [{
        id: deliveryId, deliveryId, subscriptionId: 'subscription', userId: 'customer', customerName: 'Fixture customer',
        productName: 'Milk', type: 'subscription', deliveryStatus: 'delivered', deliverySlot: 'morning',
        scheduledQuantity: 2, actualQuantity: 2, quantity: 2, pricePerPacket: 60, unit: 'L',
      }] });
    }
    if (path === '/api/deliveries/admin/session-state') return respond({ isToday: false, eveningOpen: true });
    if (path === `/api/deliveries/admin/${deliveryId}`) return respond({ delivery: { version: state.version }, items: [] });
    if (path === `/api/deliveries/admin/${deliveryId}/correct` && request.method() === 'PATCH') {
      state.writes.push(request.postDataJSON());
      await waitForCorrection;
      state.version++;
      return status === 200 ? respond({ delivery: { version: state.version } })
        : route.fulfill({ status, json: { message: status === 409 ? 'Stale fixture version' : 'Fixture permission revoked' } });
    }
    return respond([]);
  });
  await page.goto(`${base}/deliveries?date=2026-01-01`);
  return state;
}

test('rapid correction clicks while a response is pending submit only once', async ({ page }) => {
  let release;
  const waitForCorrection = new Promise(resolve => { release = resolve; });
  const state = await setup(page, { permissions: ['delivery_board.view', 'delivery.correct'], waitForCorrection });
  await openCard(page);
  await page.getByRole('button', { name: 'Correct delivery' }).click();
  await page.getByLabel('Correction reason').fill('Fixture correction');
  const save = page.getByRole('button', { name: 'Save correction' });
  try {
    await expect(save).toBeEnabled();
    await save.evaluate(button => { button.click(); button.click(); });
    await expect.poll(() => state.writes.length).toBe(1);
    await expect(page.getByRole('button', { name: /saving/i })).toBeDisabled();
  } finally {
    release();
  }
  await expect(page.getByRole('dialog')).toBeHidden();
  expect(state.writes).toHaveLength(1);
});

async function openCard(page) {
  await page.getByRole('button', { name: /Delivery for Fixture customer/ }).click();
}

test('board route and correction button require independent permissions', async ({ page }) => {
  const denied = await setup(page, { permissions: [] });
  await expect(page.getByText('Access restricted')).toBeVisible();
  expect(denied.boardReads).toBe(0);
  await page.unroute('**/api/**');
  await setup(page, { permissions: ['delivery_board.view', 'delivery.fulfill'] });
  await openCard(page);
  await expect(page.getByRole('dialog')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Correct delivery' })).toHaveCount(0);
});

test('board failure is visible', async ({ page }) => {
  await setup(page, { permissions: ['delivery_board.view'], boardStatus: 500 });
  await expect(page.getByText('Fixture board unavailable')).toBeVisible();
});

for (const status of [200, 403, 409]) {
  test(`correction sends one versioned request and handles ${status}`, async ({ page }) => {
    const state = await setup(page, { permissions: ['delivery_board.view', 'delivery.correct'], status });
    await openCard(page);
    await page.getByRole('button', { name: 'Correct delivery' }).click();
    const save = page.getByRole('button', { name: 'Save correction' });
    await save.click();
    await expect(page.getByText('Enter a reason and a valid corrected quantity.')).toBeVisible();
    expect(state.writes).toHaveLength(0);
    await page.getByLabel('Corrected delivery status').selectOption('partial');
    await page.getByLabel('Corrected quantity').fill('1');
    await page.getByLabel('Correction reason').fill('Fixture correction');
    await save.click();
    await expect.poll(() => state.writes.length).toBe(1);
    expect(state.writes[0]).toEqual({ status: 'partial', actualQuantity: 1, reason: 'Fixture correction', expectedVersion: 3 });
    if (status === 200) {
      await expect(page.getByRole('dialog')).toBeHidden();
      await expect.poll(() => state.boardReads).toBeGreaterThan(1);
    } else if (status === 403) {
      await expect.poll(() => state.permissionReads).toBeGreaterThan(1);
      await expect(page.getByRole('button', { name: 'Correct delivery' })).toHaveCount(0);
    } else {
      await expect(page.getByRole('dialog')).toBeVisible();
      await expect(page.getByText(/Delivery changed/)).toBeVisible();
      await expect.poll(() => state.boardReads).toBeGreaterThan(1);
    }
    expect(state.writes).toHaveLength(1);
  });
}
