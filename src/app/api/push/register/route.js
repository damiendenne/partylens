import { admin, adminDb } from '@/lib/firebaseAdmin';
import { requireUser, unauthorized } from '@/lib/apiAuth';
import { rateLimit } from '@/lib/rateLimit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request) {
  const limited = rateLimit(request, 'push-register', 20, 60_000);
  if (limited) return limited;
  const user = await requireUser(request);
  if (!user) return unauthorized();

  try {
    const body = await request.json();
    const token = String(body.token || '').trim();
    const preferences = {
      reminders: body.preferences?.reminders === true,
      photos: body.preferences?.photos === true,
      music: body.preferences?.music === true,
    };
    if (!token || token.length > 4096) return Response.json({ error: 'Jeton de notification invalide.' }, { status: 400 });

    const enabled = Object.values(preferences).some(Boolean);
    const update = {
      pushPreferences: preferences,
      pushTokens: enabled
        ? admin.firestore.FieldValue.arrayUnion(token)
        : admin.firestore.FieldValue.arrayRemove(token),
    };
    await adminDb.collection('users').doc(user.uid).set(update, { merge: true });
    return Response.json({ ok: true, enabled });
  } catch (error) {
    console.error('Erreur enregistrement notifications push:', error);
    return Response.json({ error: 'Impossible d’enregistrer les notifications.' }, { status: 500 });
  }
}
