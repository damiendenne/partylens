import { requireUser, unauthorized } from '@/lib/apiAuth';
import { adminDb } from '@/lib/firebaseAdmin';
import { integrationRef } from '@/lib/oauthIntegrations';

export async function GET(request) {
  const user = await requireUser(request);
  if (!user) return unauthorized();
  const url = new URL(request.url);
  const eventId = url.searchParams.get('eventId');
  const provider = url.searchParams.get('provider') || 'youtube';
  if (!eventId || provider !== 'youtube') return Response.json({ error: 'Paramètres invalides.' }, { status: 400 });
  const eventSnap = await adminDb.collection('events').doc(eventId).get();
  if (!eventSnap.exists) return Response.json({ error: 'Événement introuvable.' }, { status: 404 });
  const event = eventSnap.data();
  const allowed = event.userId === user.uid || (Array.isArray(event.collaborators) && event.collaborators.includes(user.uid));
  if (!allowed) return Response.json({ error: 'Accès refusé.' }, { status: 403 });
  const integration = (await integrationRef(event.userId, provider).get()).data() || {};
  return Response.json({ playlistId: integration.playlistId || null, playlistName: integration.playlistName || null });
}
