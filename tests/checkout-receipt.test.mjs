import test from 'node:test';
import assert from 'node:assert/strict';
import { checkoutReceipt } from '../src/lib/checkoutReceipt.mjs';

const booking = {
  userId: 'owner', paymentSessionId: 'cs_test_a', stripeSessionId: 'cs_test_a',
  status: 'confirmed', paymentStatus: 'paid', date: '2027-01-12',
  deliveryTime: '15:30', pickupTime: '09:45', depositPaymentMethod: 'cheque',
  address: 'private', contractSignature: 'private',
};
const receipt = overrides => checkoutReceipt('rental', { ...booking, ...overrides }, 'owner', 'cs_test_a');

test('rental receipt uses saved times and deposit without exporting personal data', () => {
  assert.deepEqual(receipt({}), {
    state: 'confirmed', kind: 'rental', date: '2027-01-12', deliveryTime: '15:30',
    pickupTime: '09:45', depositPaymentMethod: 'cheque',
  });
  assert.deepEqual(receipt({ status: 'cancelled' }), { state: 'cancelled' });
});

test('redirect, pending payment, other account or other session cannot confirm a rental', () => {
  for (const change of [
    { status: 'awaiting_payment' }, { paymentStatus: 'pending' }, { date: '2027-02-29' },
    { userId: 'other' }, { stripeSessionId: 'other' }, { paymentSessionId: 'other' },
    { status: 'cancelled', userId: 'other' },
  ]) assert.equal(receipt(change), null);
  assert.equal(checkoutReceipt('rental', null, 'owner', 'cs_test_a'), null);
});

test('orders discriminate USB and plan purchases and require ownership and payment', () => {
  const order = changes => checkoutReceipt('order', {
    userId: 'owner', stripeSessionId: 'cs_test_a', status: 'paid', productType: 'extra_usb_event', ...changes,
  }, 'owner', 'cs_test_a');
  assert.deepEqual(order({}), { state: 'confirmed', kind: 'usb' });
  assert.deepEqual(order({ productType: 'subscription_upgrade' }), { state: 'confirmed', kind: 'plan' });
  for (const change of [{ productType: 'other' }, { userId: 'other' }, { stripeSessionId: 'other' }, { status: 'pending' }]) {
    assert.equal(order(change), null);
  }
});
