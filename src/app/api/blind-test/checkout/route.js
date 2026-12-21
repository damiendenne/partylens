import Stripe from 'stripe';
import { adminDb } from '@/lib/firebaseAdmin';
import { requireUser, unauthorized } from '@/lib/apiAuth';
import { rateLimit } from '@/lib/rateLimit';

export const runtime = 'nodejs';

export async function POST(request) {
  const limited = rateLimit(request, 'buzzlive-checkout', 5, 60_000);
  if (limited) return limited;
  const user = await requireUser(request);
  if (!user || user.firebase?.sign_in_provider !== 'anonymous') return unauthorized();
  try {
    const { roomId } = await request.json();
    if (typeof roomId !== 'string' || !/^[\w-]{12,40}$/.test(roomId)) return Response.json({ error: 'Salon invalide.' }, { status: 400 });
    const ref = adminDb.collection('blindTestRooms').doc(roomId);
    const snapshot = await ref.get();
    const room = snapshot.data();
    if (!room || room.hostUid !== user.uid || room.status !== 'open') return Response.json({ error: 'Ce salon ne peut pas être débloqué.' }, { status: 403 });
    if (room.paid) return Response.json({ paid: true });
    const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);
    const origin = new URL(request.url).origin;
    const session = await stripe.checkout.sessions.create({
      mode: 'payment',
      line_items: [{ price_data: { currency: 'eur', product_data: { name: 'BuzzLive — salon de blind test' }, unit_amount: 499 }, quantity: 1 }],
      payment_method_types: ['card'],
      allow_promotion_codes: true,
      success_url: `${origin}/buzzlive/paiement?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${origin}/buzzlive?paiement=annule`,
      metadata: { purchaseType: 'buzzlive_room', roomId, hostUid: user.uid },
      client_reference_id: user.uid,
    });
    return Response.json({ url: session.url });
  } catch (error) {
    console.error('BuzzLive checkout:', error);
    return Response.json({ error: 'Le paiement ne peut pas être ouvert pour le moment.' }, { status: 500 });
  }
}
