import { requireUser, unauthorized } from '@/lib/apiAuth';
import { adminDb } from '@/lib/firebaseAdmin';
import { checkoutReceipt } from '@/lib/checkoutReceipt.mjs';
import { rateLimit } from '@/lib/rateLimit';

export async function POST(request) {
  const limited = rateLimit(request, 'checkout-status', 40);
  if (limited) return limited;
  const user = await requireUser(request);
  if (!user || user.firebase?.sign_in_provider === 'anonymous') return unauthorized();
  const { sessionId, kind } = await request.json().catch(() => null) || {};
  if (typeof sessionId !== 'string' || !/^cs_(test|live)_[a-zA-Z0-9]{1,240}$/.test(sessionId) ||
      !['rental', 'order'].includes(kind)) {
    return Response.json({ error: 'Référence invalide.' }, { status: 400 });
  }
  try {
    const snapshot = kind === 'rental'
      ? (await adminDb.collection('photoboothReservations').where('paymentSessionId', '==', sessionId).limit(1).get()).docs[0]
      : await adminDb.collection('orders').doc(sessionId).get();
    const receipt = checkoutReceipt(kind, snapshot?.data(), user.uid, sessionId);
    return Response.json(receipt || { state: 'pending' }, {
      status: receipt ? 200 : 202, headers: { 'Cache-Control': 'private, no-store' },
    });
  } catch {
    return Response.json({ error: 'Vérification indisponible.' }, { status: 503 });
  }
}
