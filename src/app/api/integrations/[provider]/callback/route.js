import { admin } from '@/lib/firebaseAdmin';
import { decrypt, encrypt, getClientCredentials, getRedirectUri, integrationRef, oauthConfig, parseCookies, verifyState } from '@/lib/oauthIntegrations';

export async function GET(request, { params }) {
  const { provider } = await params;
  const query = new URL(request.url).searchParams;
  const state = query.get('state');
  const code = query.get('code');
  const uid = verifyState(state, provider);
  if (!uid || parseCookies(request).partylens_oauth_state !== state || !code) {
    return new Response('Autorisation OAuth invalide ou expirée.', { status: 400 });
  }
  try {
    const config = oauthConfig(provider);
    const { clientId, clientSecret } = getClientCredentials(provider);
    const body = new URLSearchParams({ client_id: clientId, client_secret: clientSecret, code, grant_type: 'authorization_code', redirect_uri: getRedirectUri(request, provider) });
    const tokenResponse = await fetch(config.tokenEndpoint, {
      method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body
    });
    const tokens = await tokenResponse.json();
    if (!tokenResponse.ok) throw new Error(tokens.error_description || 'Échange OAuth refusé.');
    const current = (await integrationRef(uid, provider).get()).data() || {};
    await integrationRef(uid, provider).set({
      provider,
      accessToken: encrypt(tokens.access_token),
      refreshToken: tokens.refresh_token ? encrypt(tokens.refresh_token) : current.refreshToken || null,
      expiresAt: Date.now() + Number(tokens.expires_in || 3600) * 1000,
      connectedAt: admin.firestore.FieldValue.serverTimestamp(),
      updatedAt: admin.firestore.FieldValue.serverTimestamp()
    }, { merge: true });
    const base = process.env.NEXT_PUBLIC_SITE_URL || new URL(request.url).origin;
    return Response.redirect(`${base}/admin/integrations?connected=${provider}`, 303);
  } catch (error) {
    return new Response(`Connexion impossible : ${error.message}`, { status: 500 });
  }
}
