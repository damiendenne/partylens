import { createHmac } from 'node:crypto';
import { admin, adminDb } from '@/lib/firebaseAdmin';
import { requireUser, unauthorized } from '@/lib/apiAuth';
import { rateLimit } from '@/lib/rateLimit';

export const runtime = 'nodejs';

export async function POST(request) {
  const limited = rateLimit(request, 'buzzlive-trial-check', 6, 60_000);
  if (limited) return limited;
  const user = await requireUser(request);
  if (!user || user.firebase?.sign_in_provider !== 'anonymous') return unauthorized();
  const ip = (request.headers.get('x-forwarded-for') || request.headers.get('x-real-ip') || 'unknown').split(',')[0].trim();
  const day = new Date().toISOString().slice(0, 10);
  const id = createHmac('sha256', process.env.STRIPE_SECRET_KEY).update(`buzzlive-v1:${day}:${ip}`).digest('hex');
  const ref = adminDb.collection('buzzLiveTrials').doc(id);
  try {
    await adminDb.runTransaction(async tx => {
      const snap = await tx.get(ref);
      if (snap.exists) throw new Error('trial-used');
      tx.create(ref, { uid: user.uid, createdAt: admin.firestore.FieldValue.serverTimestamp(), expiresAt: Date.now() + 86_400_000 });
    });
    return Response.json({ allowed: true });
  } catch (error) {
    if (error.message === 'trial-used') return Response.json({ error: 'Un essai gratuit a déjà été utilisé depuis cette connexion aujourd’hui. Pour créer un salon, débloque BuzzLive pour 4,99 €.' }, { status: 429 });
    console.error('BuzzLive trial reservation:', error);
    return Response.json({ error: 'Impossible de démarrer l’essai. Réessaie.' }, { status: 500 });
  }
}
