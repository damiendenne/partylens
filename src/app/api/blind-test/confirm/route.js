import Stripe from 'stripe';
import { admin, adminDb } from '@/lib/firebaseAdmin';
import { rateLimit } from '@/lib/rateLimit';

export const runtime = 'nodejs';

export async function GET(request) {
  const limited = rateLimit(request, 'buzzlive-payment-confirm', 12, 60_000);
  if (limited) return limited;
  const sessionId = new URL(request.url).searchParams.get('session_id') || '';
  if (!/^cs_(test_|live_)[A-Za-z0-9]+$/.test(sessionId)) return Response.json({ error: 'Référence de paiement invalide.' }, { status: 400 });
  try {
    const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);
    const session = await stripe.checkout.sessions.retrieve(sessionId);
    const { purchaseType, roomId, hostUid } = session.metadata || {};
    if (purchaseType !== 'buzzlive_room' || !roomId || !hostUid || session.client_reference_id !== hostUid ||
        session.amount_subtotal !== 499 || session.amount_total > 499 || session.currency !== 'eur') {
      return Response.json({ error: 'Ce paiement ne correspond pas à un salon BuzzLive.' }, { status: 400 });
    }
    if (!['paid', 'no_payment_required'].includes(session.payment_status)) return Response.json({ paid: false }, { status: 202 });
    const roomRef = adminDb.collection('blindTestRooms').doc(roomId);
    const paidAtMs = await adminDb.runTransaction(async tx => {
      const room = (await tx.get(roomRef)).data();
      if (!room || room.hostUid !== hostUid) throw new Error('Salon BuzzLive introuvable.');
      if (room.paid) return room.paidAt?.toMillis?.() || Date.now();
      const paidAt = admin.firestore.Timestamp.now();
      tx.update(roomRef, { paid: true, paidAt, updatedAt: admin.firestore.FieldValue.serverTimestamp() });
      return paidAt.toMillis();
    });
    return Response.json({ paid: true, roomId, paidAtMs });
  } catch (error) {
    console.error('BuzzLive payment confirmation:', error);
    return Response.json({ error: 'Confirmation en attente. Réessaie dans un instant.' }, { status: 503 });
  }
}
