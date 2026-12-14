export function isActiveReservation(item) {
  return ['pending', 'confirmed', 'awaiting_payment'].includes(item?.status);
}

export function validDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + 'T12:00:00Z');
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function validTransition(from, to) {
  return (from === 'pending' && ['confirmed', 'cancelled'].includes(to))
    || (from === 'confirmed' && to === 'cancelled');
}

// A late Stripe expiration must never free a replacement booking or a paid date.
export function matchesPendingPayment(booking, sessionId, date) {
  return Boolean(sessionId && booking?.paymentSessionId === sessionId &&
    booking.date === date && booking.status === 'awaiting_payment' && booking.paymentStatus === 'pending');
}

export function matchesHold(slot, sessionId, id) {
  return Boolean(sessionId && id && slot && slot.status === 'pending' && slot.paymentSessionId === sessionId && slot.reservationId === id);
}

