import { requireUser, unauthorized } from '@/lib/apiAuth';
import { getAccessToken, integrationRef } from '@/lib/oauthIntegrations';

export async function GET(request, { params }) {
  const user = await requireUser(request);
  if (!user) return unauthorized();
  const { provider } = await params;
  try {
    const token = await getAccessToken(user.uid, provider);
    let playlists = [];
    if (provider === 'youtube') {
      const response = await fetch('https://www.googleapis.com/youtube/v3/playlists?part=snippet,status&mine=true&maxResults=50', { headers: { Authorization: `Bearer ${token}` } });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error?.message || 'Impossible de charger les playlists YouTube.');
      playlists = (data.items || []).map((item) => ({ id: item.id, name: item.snippet.title }));
    } else if (provider === 'spotify') {
      const response = await fetch('https://api.spotify.com/v1/me/playlists?limit=50', { headers: { Authorization: `Bearer ${token}` } });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error?.message || 'Impossible de charger les playlists Spotify.');
      playlists = (data.items || []).map((item) => ({ id: item.id, name: item.name }));
    } else throw new Error('Fournisseur non pris en charge.');
    const integration = (await integrationRef(user.uid, provider).get()).data() || {};
    return Response.json({ playlists, selectedPlaylistId: integration.playlistId || null });
  } catch (error) { return Response.json({ error: error.message }, { status: 400 }); }
}
