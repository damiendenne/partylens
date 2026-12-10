import { requireUser, unauthorized } from '@/lib/apiAuth';
import { integrationRef } from '@/lib/oauthIntegrations';
import { admin } from '@/lib/firebaseAdmin';

export async function POST(request, { params }) {
  const user = await requireUser(request);
  if (!user) return unauthorized();
  const { provider } = await params;
  const { playlistId, playlistName } = await request.json();
  if (!playlistId) return Response.json({ error: 'Playlist manquante.' }, { status: 400 });
  await integrationRef(user.uid, provider).set({ playlistId, playlistName: playlistName || '', updatedAt: admin.firestore.FieldValue.serverTimestamp() }, { merge: true });
  return Response.json({ ok: true });
}
