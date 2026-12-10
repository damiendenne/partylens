import { requireUser, unauthorized } from '@/lib/apiAuth';
import { createState, getClientCredentials, getRedirectUri, oauthConfig } from '@/lib/oauthIntegrations';

export async function POST(request, { params }) {
  const user = await requireUser(request);
  if (!user) return unauthorized();
  const { provider } = await params;
  try {
    const config = oauthConfig(provider);
    const { clientId } = getClientCredentials(provider);
    const state = createState(user.uid, provider);
    const url = new URL(config.authorizationEndpoint);
    url.searchParams.set('client_id', clientId);
    url.searchParams.set('redirect_uri', getRedirectUri(request, provider));
    url.searchParams.set('response_type', 'code');
    url.searchParams.set('scope', config.scope);
    url.searchParams.set('state', state);
    if (provider === 'youtube') url.searchParams.set('access_type', 'offline');
    if (provider === 'youtube') url.searchParams.set('prompt', 'consent');
    return new Response(JSON.stringify({ url: url.toString() }), {
      headers: {
        'content-type': 'application/json',
        'set-cookie': `partylens_oauth_state=${encodeURIComponent(state)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=600${process.env.NODE_ENV === 'production' ? '; Secure' : ''}`
      }
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}
