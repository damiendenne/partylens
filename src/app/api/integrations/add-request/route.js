import { requireUser, unauthorized } from '@/lib/apiAuth';
import { admin, adminDb } from '@/lib/firebaseAdmin';
import { getAccessToken, integrationRef } from '@/lib/oauthIntegrations';
import { rateLimit } from '@/lib/rateLimit';

export async function POST(request) {
  const limited = rateLimit(request, 'add-request', 30);
  if (limited) return limited;
  const user = await requireUser(request);
  if (!user) return unauthorized();
  const { eventId, requestId, provider } = await request.json();
  if (!eventId || !requestId || !['youtube', 'spotify'].includes(provider)) return Response.json({ error: 'Demande invalide.' }, { status: 400 });
  const eventSnap = await adminDb.collection('events').doc(eventId).get();
  if (!eventSnap.exists) return Response.json({ error: 'Événement introuvable.' }, { status: 404 });
  const event = eventSnap.data();
  if (event.plan === 'DEMO') return Response.json({ error: 'Cette action nécessite un forfait actif.' }, { status: 403 });
  const allowed = event.userId === user.uid || (Array.isArray(event.collaborators) && event.collaborators.includes(user.uid));
  if (!allowed) return Response.json({ error: 'Accès refusé.' }, { status: 403 });
  const ownerUid = event.userId;
  const integrationSnap = await integrationRef(ownerUid, provider).get();
  const integration = integrationSnap.data();
  if (!integration?.playlistId) return Response.json({ error: `Aucune playlist ${provider} sélectionnée.` }, { status: 400 });
  const requestRef = adminDb.collection('events').doc(eventId).collection('musicRequests').doc(requestId);
  const requestSnap = await requestRef.get();
  if (!requestSnap.exists) return Response.json({ error: 'Demande introuvable.' }, { status: 404 });
  const song = requestSnap.data().song || '';
  const token = await getAccessToken(ownerUid, provider);
  let externalId;
  if (provider === 'youtube') {
    const search = await fetch(`https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&maxResults=1&q=${encodeURIComponent(song)}`, { headers: { Authorization: `Bearer ${token}` } });
    const data = await search.json();
    if (!search.ok || !data.items?.[0]?.id?.videoId) throw new Error('Titre YouTube introuvable.');
    externalId = data.items[0].id.videoId;
    const add = await fetch('https://www.googleapis.com/youtube/v3/playlistItems?part=snippet', { method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ snippet: { playlistId: integration.playlistId, resourceId: { kind: 'youtube#video', videoId: externalId } } }) });
    if (!add.ok) throw new Error('YouTube n’a pas accepté l’ajout à la playlist.');
  } else {
    const search = await fetch(`https://api.spotify.com/v1/search?type=track&limit=1&q=${encodeURIComponent(song)}`, { headers: { Authorization: `Bearer ${token}` } });
    const data = await search.json();
    externalId = data.tracks?.items?.[0]?.uri;
    if (!search.ok || !externalId) throw new Error('Titre Spotify introuvable.');
    const add = await fetch(`https://api.spotify.com/v1/playlists/${encodeURIComponent(integration.playlistId)}/items`, { method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ uris: [externalId] }) });
    if (!add.ok) throw new Error('Spotify n’a pas accepté l’ajout à la playlist.');
  }
  await requestRef.update({ status: 'ajoutée', addedTo: provider, externalId, addedAt: admin.firestore.FieldValue.serverTimestamp() });
  return Response.json({ ok: true, provider, externalId });
}
