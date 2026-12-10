import { requireUser, unauthorized } from '@/lib/apiAuth';
import { integrationRef } from '@/lib/oauthIntegrations';

export async function GET(request, { params }) {
  const user = await requireUser(request);
  if (!user) return unauthorized();
  const { provider } = await params;
  const snap = await integrationRef(user.uid, provider).get();
  const data = snap.exists ? snap.data() : null;
  return Response.json({ connected: Boolean(data?.refreshToken || data?.accessToken), provider, playlistId: data?.playlistId || null, playlistName: data?.playlistName || null, connectedAt: data?.connectedAt || null });
}
