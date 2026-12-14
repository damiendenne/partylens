import crypto from 'node:crypto';
import { admin, adminDb } from '@/lib/firebaseAdmin';

const CONFIG = {
  youtube: {
    authorizationEndpoint: 'https://accounts.google.com/o/oauth2/v2/auth',
    tokenEndpoint: 'https://oauth2.googleapis.com/token',
    scope: 'openid email https://www.googleapis.com/auth/youtube.force-ssl'
  },
  spotify: {
    authorizationEndpoint: 'https://accounts.spotify.com/authorize',
    tokenEndpoint: 'https://accounts.spotify.com/api/token',
    scope: 'playlist-read-private playlist-modify-private playlist-modify-public'
  }
};

function getConfig(provider) {
  const config = CONFIG[provider];
  if (!config) throw new Error('Fournisseur non pris en charge.');
  return config;
}

export function getRedirectUri(request, provider) {
  const base = process.env.NEXT_PUBLIC_SITE_URL || new URL(request.url).origin;
  return process.env[`${provider.toUpperCase()}_REDIRECT_URI`] || `${base}/api/integrations/${provider}/callback`;
}

export function getClientCredentials(provider) {
  const prefix = provider.toUpperCase();
  const clientId = process.env[`${prefix}_CLIENT_ID`];
  const clientSecret = process.env[`${prefix}_CLIENT_SECRET`];
  if (!clientId || !clientSecret) throw new Error(`Connexion ${provider} non configurée.`);
  return { clientId: clientId.trim(), clientSecret: clientSecret.trim() };
}

function signingKey() {
  const key = process.env.OAUTH_STATE_SECRET || process.env.INTEGRATION_ENCRYPTION_KEY;
  if (!key || key.length < 32) throw new Error('OAUTH_STATE_SECRET doit être configuré avec au moins 32 caractères.');
  return key;
}

export function createState(uid, provider) {
  const payload = `${uid}.${provider}.${Date.now()}.${crypto.randomBytes(16).toString('hex')}`;
  const signature = crypto.createHmac('sha256', signingKey()).update(payload).digest('hex');
  return `${payload}.${signature}`;
}

export function verifyState(state, provider) {
  if (!state) return null;
  const parts = state.split('.');
  if (parts.length !== 5 || parts[1] !== provider) return null;
  const [uid, expectedProvider, issuedAt, random, signature] = parts;
  if (!uid || !/^\d+$/.test(issuedAt) || !/^[a-f0-9]{32}$/i.test(random) || !/^[a-f0-9]{64}$/i.test(signature)) return null;
  const payload = `${uid}.${expectedProvider}.${issuedAt}.${random}`;
  const expected = crypto.createHmac('sha256', signingKey()).update(payload).digest('hex');
  if (!crypto.timingSafeEqual(Buffer.from(signature, 'hex'), Buffer.from(expected, 'hex'))) return null;
  const age = Date.now() - Number(issuedAt);
  if (age < 0 || age > 10 * 60 * 1000) return null;
  return uid;
}

function encryptionKey() {
  const raw = process.env.INTEGRATION_ENCRYPTION_KEY;
  if (!raw) throw new Error('INTEGRATION_ENCRYPTION_KEY manquante.');
  const key = /^[0-9a-f]{64}$/i.test(raw) ? Buffer.from(raw, 'hex') : Buffer.from(raw, 'base64');
  if (key.length !== 32) throw new Error('INTEGRATION_ENCRYPTION_KEY doit faire 32 octets.');
  return key;
}

export function encrypt(value) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', encryptionKey(), iv);
  const encrypted = Buffer.concat([cipher.update(value, 'utf8'), cipher.final()]);
  return `${iv.toString('base64')}.${cipher.getAuthTag().toString('base64')}.${encrypted.toString('base64')}`;
}

export function decrypt(value) {
  const [iv, tag, encrypted] = value.split('.').map((part) => Buffer.from(part, 'base64'));
  const decipher = crypto.createDecipheriv('aes-256-gcm', encryptionKey(), iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(encrypted), decipher.final()]).toString('utf8');
}

export function integrationRef(uid, provider) {
  return adminDb.collection('users').doc(uid).collection('integrations').doc(provider);
}

export function parseCookies(request) {
  return Object.fromEntries((request.headers.get('cookie') || '').split(';').filter(Boolean).map((part) => {
    const index = part.indexOf('=');
    return [part.slice(0, index).trim(), decodeURIComponent(part.slice(index + 1).trim())];
  }));
}

export function oauthConfig(provider) {
  return getConfig(provider);
}

export async function getAccessToken(uid, provider) {
  const ref = integrationRef(uid, provider);
  const snap = await ref.get();
  if (!snap.exists) throw new Error(`${provider} n'est pas connecté.`);
  const data = snap.data();
  if (data.expiresAt && data.expiresAt > Date.now() + 60_000) return decrypt(data.accessToken);
  if (!data.refreshToken) throw new Error(`La connexion ${provider} a expiré. Reconnecte le compte.`);
  const { clientId, clientSecret } = getClientCredentials(provider);
  const config = oauthConfig(provider);
  const body = new URLSearchParams({ client_id: clientId, client_secret: clientSecret, refresh_token: decrypt(data.refreshToken), grant_type: 'refresh_token' });
  const response = await fetch(config.tokenEndpoint, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body });
  const tokens = await response.json();
  if (!response.ok) throw new Error(tokens.error_description || `Impossible de renouveler ${provider}.`);
  await ref.set({ accessToken: encrypt(tokens.access_token), expiresAt: Date.now() + Number(tokens.expires_in || 3600) * 1000, updatedAt: admin.firestore.FieldValue.serverTimestamp() }, { merge: true });
  return tokens.access_token;
}
