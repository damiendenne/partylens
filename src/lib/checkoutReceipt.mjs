import { validDate } from './reservations.mjs';

// Only report a completed purchase after the webhook has saved it.
// Never return the whole record, which may contain a signature or address.
export function checkoutReceipt(kind, record, uid, sessionId) {
  if (!uid || !sessionId || !record || record.userId !== uid) return null;
  if (kind === 'rental') {
    if (record.paymentSessionId !== sessionId) return null;
    if (record.status === 'cancelled') return { state: 'cancelled' };
    if (record.stripeSessionId !== sessionId || record.paymentStatus !== 'paid' ||
        record.status !== 'confirmed' || !validDate(record.date)) return null;
    const { date, deliveryTime, pickupTime, depositPaymentMethod } = record;
    return { state: 'confirmed', kind, date, deliveryTime, pickupTime, depositPaymentMethod };
  }
  if (kind !== 'order' || record.stripeSessionId !== sessionId || record.status !== 'paid') return null;
  if (record.productType === 'subscription_upgrade') return { state: 'confirmed', kind: 'plan' };
  if (record.productType === 'extra_usb_event') return { state: 'confirmed', kind: 'usb' };
  return null;
}
