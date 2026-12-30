import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { beforeEach, expect, it, vi } from 'vitest';
import { DeliveryDetailsDrawer } from '@/features/deliveries/components/delivery-details-drawer';

const fixture = vi.hoisted(() => ({ submit: vi.fn(), close: vi.fn(), lines: [], canCollect: false }));
vi.mock('@/features/deliveries/hooks', () => ({
  useCorrectDelivery: () => ({ mutateAsync: fixture.submit, isPending: false }),
  useRecordDeliveryOutcome: () => ({}),
  useDelivery: () => ({ data: { delivery: { version: 3 }, items: fixture.lines } }),
}));
vi.mock('@/features/auth/auth-provider', () => ({ useAuth: () => ({ hasPermission: key => key === 'delivery.correct' || key === 'delivery.fulfill' || (key === 'collection.record' && fixture.canCollect) }) }));
vi.mock('@/components/ui/sheet', () => ({ SheetHeader: 'header', SheetTitle: 'h2' }));
vi.mock('@/features/deliveries/components/delivery-item-adder', () => ({ DeliveryItemAdder: () => null }));

beforeEach(() => {
  fixture.submit.mockReset();
  fixture.close.mockReset();
  fixture.lines = [];
  fixture.canCollect = false;
});

const setInput = (input, value) => {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, value);
  input.dispatchEvent(new Event('input', { bubbles: true }));
};

it('issues one versioned correction across two clicks before the first response', async () => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  let finish;
  fixture.submit.mockImplementation(() => new Promise(resolve => { finish = resolve; }));
  const button = label => [...host.querySelectorAll('button')].find(node => node.textContent.trim() === label);
  try {
    await act(async () => root.render(createElement(DeliveryDetailsDrawer, { date: '2026-01-01', onClose: fixture.close, entry: {
      id: 'delivery', deliveryId: 'delivery', userId: 'customer', customerName: 'Fixture', productName: 'Milk',
      deliveryStatus: 'delivered', deliverySlot: 'morning', type: 'subscription', actualQuantity: 2, scheduledQuantity: 2,
    } })));
    await act(async () => button('Correct delivery').click());
    await act(async () => button('Save correction').click());
    expect(host.querySelector('[role=alert]')?.textContent).toContain('Enter a reason');
    expect(fixture.submit).not.toHaveBeenCalled();
    const reason = host.querySelector('input[aria-label="Correction reason"]');
    await act(async () => setInput(reason, 'Fixture reason'));
    await act(async () => {
      const save = button('Save correction');
      save.click();
      save.click();
    });
    expect(fixture.submit).toHaveBeenCalledExactlyOnceWith({
      id: 'delivery', data: { actualQuantity: 2, expectedVersion: 3, reason: 'Fixture reason', status: 'delivered' },
    });
    expect(fixture.close).not.toHaveBeenCalled();
    await act(async () => finish());
    expect(fixture.close).toHaveBeenCalledTimes(1);
  } finally {
    await act(async () => root.unmount());
    host.remove();
  }
});

it('submits both corrected item lines without an aggregate quantity override', async () => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  fixture.lines = [
    { id: 'one', productId: 'milk', variantId: 'large', productName: 'Milk', quantity: '2', deliveredQuantity: '2' },
    { id: 'two', productId: 'paneer', variantId: null, productName: 'Paneer', quantity: '1', deliveredQuantity: '1' },
  ];
  fixture.submit.mockResolvedValue(undefined);
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  const button = label => [...host.querySelectorAll('button')].find(node => node.textContent.trim() === label);
  try {
    await act(async () => root.render(createElement(DeliveryDetailsDrawer, { date: '2026-01-01', onClose: fixture.close, entry: {
      id: 'delivery', deliveryId: 'delivery', userId: 'customer', customerName: 'Fixture', productName: 'Milk',
      deliveryStatus: 'partial', deliverySlot: 'morning', type: 'subscription', actualQuantity: 2, scheduledQuantity: 3,
    } })));
    await act(async () => button('Correct delivery').click());
    await act(async () => {
      setInput(host.querySelector('input[aria-label="Correction reason"]'), 'Fixture reason');
      setInput(host.querySelector('input[aria-label="Corrected quantity for item 1: Milk"]'), '1');
    });
    await act(async () => button('Save correction').click());
    expect(fixture.submit).toHaveBeenCalledExactlyOnceWith({ id: 'delivery', data: {
      status: 'partial', expectedVersion: 3, reason: 'Fixture reason', items: [
        { productId: 'milk', variantId: 'large', quantity: 2, deliveredQuantity: 1 },
        { productId: 'paneer', quantity: 1, deliveredQuantity: 1 },
      ],
    } });
  } finally {
    await act(async () => root.unmount());
    host.remove();
  }
});

it('requires collection permission independently of delivery fulfillment', async () => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  const entry = {
    id: 'pending', userId: 'customer', customerName: 'Fixture', productName: 'Milk',
    deliveryStatus: 'pending', deliverySlot: 'morning', type: 'subscription', scheduledQuantity: 2,
    canRecordOutcome: true,
    items: [{ productId: 'milk', productName: 'Milk', quantity: 2, unitPrice: 60, itemStatus: 'delivered' }],
  };
  const render = () => root.render(createElement(DeliveryDetailsDrawer, {
    date: '2026-01-01', onClose: fixture.close, entry,
  }));
  try {
    await act(async () => render());
    expect(host.querySelector('[aria-label="Collect payment on the spot"]')).toBeNull();
    fixture.canCollect = true;
    await act(async () => render());
    expect(host.querySelector('[aria-label="Collect payment on the spot"]')).not.toBeNull();
    fixture.canCollect = false;
    await act(async () => render());
    expect(host.querySelector('[aria-label="Collect payment on the spot"]')).toBeNull();
  } finally {
    await act(async () => root.unmount());
    host.remove();
  }
});
