import { createHmac } from 'node:crypto';
import { admin, adminDb } from '@/lib/firebaseAdmin';
import { requireUser, unauthorized } from '@/lib/apiAuth';
import { rateLimit } from '@/lib/rateLimit';

export const runtime = 'nodejs';

function trialRef(request) {
  const ip = (request.headers.get('x-forwarded-for') || request.headers.get('x-real-ip') || 'unknown').split(',')[0].trim();
  const day = new Date().toISOString().slice(0, 10);
  const id = createHmac('sha256', process.env.STRIPE_SECRET_KEY).update(`buzzlive-v1:${day}:${ip}`).digest('hex');
  return adminDb.collection('buzzLiveTrials').doc(id);
}

export async function GET(request) {
  const limited = rateLimit(request, 'buzzlive-trial-status', 20, 60_000);
  if (limited) return limited;
  try {
    const snapshot = await trialRef(request).get();
    return Response.json({ available: !snapshot.exists });
  } catch (error) {
    console.error('BuzzLive trial status:', error);
    return Response.json({ error: 'Vérification de l’essai indisponible.' }, { status: 500 });
  }
}

export async function POST(request) {
  const limited = rateLimit(request, 'buzzlive-trial-check', 6, 60_000);
  if (limited) return limited;
  const user = await requireUser(request);
  if (!user || user.firebase?.sign_in_provider !== 'anonymous') return unauthorized();
  const ref = trialRef(request);
  try {
    await adminDb.runTransaction(async tx => {
      const snap = await tx.get(ref);
      if (snap.exists) throw new Error('trial-used');
      tx.create(ref, { uid: user.uid, createdAt: admin.firestore.FieldValue.serverTimestamp(), expiresAt: Date.now() + 86_400_000 });
    });
    return Response.json({ allowed: true });
  } catch (error) {
    if (error.message === 'trial-used') return Response.json({ code: 'TRIAL_ALREADY_USED', error: 'Ton essai gratuit a déjà été utilisé. Tu peux créer ton salon en le débloquant pour 4,99 €.' }, { status: 409 });
    console.error('BuzzLive trial reservation:', error);
    return Response.json({ error: 'Impossible de démarrer l’essai. Réessaie.' }, { status: 500 });
  }
}
