import { initializeApp } from 'firebase/app';
import { initializeAuth, browserLocalPersistence, signInAnonymously } from 'firebase/auth';
import { initializeAppCheck, ReCaptchaEnterpriseProvider } from 'firebase/app-check';
import { collection, doc, getDoc, getDocs, getFirestore, runTransaction, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { auth as siteAuth } from '@/lib/firebase';

export const LIMIT = 6;
export const EXPIRY = 90000;
const HOST_ROOM_KEY = 'buzzlive:host-room';
const RESUME_WINDOW_MS = 24 * 60 * 60 * 1000;

// One isolated Firebase client per browser profile. The site's signed-in
// account is never used for player IDs, signaling or host permissions.
let client;
let signingIn;
export async function gameClient() {
  if (!client) {
    const app = initializeApp(siteAuth.app.options, 'partylens-blind-test');
    const key = process.env.NEXT_PUBLIC_RECAPTCHA_ENTERPRISE_SITE_KEY;
    if (key) initializeAppCheck(app, {
      provider: new ReCaptchaEnterpriseProvider(key), isTokenAutoRefreshEnabled: true,
    });
    const auth = initializeAuth(app, { persistence: browserLocalPersistence });
    client = { auth, db: getFirestore(app) };
  }
  await client.auth.authStateReady();
  if (!client.auth.currentUser) {
    signingIn ??= signInAnonymously(client.auth).finally(() => { signingIn = null; });
    await signingIn;
  }
  return { db: client.db, uid: client.auth.currentUser.uid };
}

export function youtubeId(input) {
  const raw = input.trim();
  if (/^[\w-]{11}$/.test(raw)) return raw;
  try {
    const url = new URL(raw);
    const id = url.hostname === 'youtu.be' ? url.pathname.split('/')[1]
      : /(^|\.)youtube(-nocookie)?\.com$/.test(url.hostname)
        && (url.searchParams.get('v') || url.pathname.match(/^\/(?:embed|shorts|live)\/([\w-]+)/)?.[1]);
    return id && /^[\w-]{11}$/.test(id) ? id : '';
  } catch { return ''; }
}

export function invitation(value) {
  const raw = value.trim();
  if (!/^https?:\/\//i.test(raw)) return raw;
  const params = new URL(raw).searchParams;
  return params.get('code') || params.get('room') || '';
}

export function explain(error) {
  switch (error.code) {
    case 'permission-denied': return 'Accès refusé. Vérifie que le salon est toujours ouvert.';
    case 'unavailable': return 'Connexion interrompue. Vérifie ton réseau puis réessaie.';
    case 'auth/operation-not-allowed': return 'La connexion des invités est désactivée.';
    case 'auth/too-many-requests': return 'Trop de connexions. Réessaie dans quelques minutes.';
    default: return error.code ? 'Connexion impossible (' + error.code + '). Réessaie.' : error.message;
  }
}

function player(uid, name, sessionId, host) {
  return { uid, name, sessionId, host, score: 0, lastSeen: Date.now(), joinedAt: serverTimestamp() };
}

export async function openGame({ db, uid }, name, videoId) {
  let trialUsed = false;
  const token = await client.auth.currentUser.getIdToken();
  const trial = await fetch('/api/blind-test/trial', {
    method: 'POST', headers: { authorization: `Bearer ${token}` }
  });
  const trialResult = await trial.json().catch(() => ({}));
  if (!trial.ok && trialResult.code === 'TRIAL_ALREADY_USED') trialUsed = true;
  else if (!trial.ok) throw new Error(trialResult.error || 'Essai gratuit indisponible.');
  const ref = doc(collection(db, 'blindTestRooms'));
  const sessionId = ref.id;
  const me = player(uid, name, sessionId, true);
  for (let attempt = 0; attempt < 12; attempt++) {
    const inviteCode = String(crypto.getRandomValues(new Uint32Array(1))[0] % 1000000).padStart(6, '0');
    const codeRef = doc(db, 'blindTestRoomCodes', inviteCode);
    const room = { hostUid: uid, hostSession: sessionId, title: 'BuzzLive by PartyLens', inviteCode, videoQueue: [], answerTimeLimit: 15,
      videoId, playing: false, currentTime: 0, status: 'open', paid: false, trialUsed,
      createdAt: serverTimestamp(), updatedAt: serverTimestamp() };
    const reserved = await runTransaction(db, async tx => {
      if ((await tx.get(codeRef)).exists()) return false;
      tx.set(codeRef, { roomId: ref.id, hostUid: uid, createdAt: serverTimestamp() });
      tx.set(ref, room);
      return true;
    });
    if (!reserved) continue;
    // The participant rule checks that the parent already exists.
    try {
      await setDoc(doc(ref, 'participants', uid), me);
    } catch (error) {
      await runTransaction(db, async tx => { tx.delete(ref); tx.delete(codeRef); }).catch(() => {});
      throw error;
    }
    try { localStorage.setItem(HOST_ROOM_KEY, JSON.stringify({ roomId: ref.id, name, createdAtMs: Date.now() })); } catch {}
    return { ref, room, me, auth: client.auth };
  }
  throw new Error('Impossible de réserver un code, réessaie.');
}

export async function beginRoomCheckout(game) {
  const token = await game.auth?.currentUser?.getIdToken();
  if (!token) throw new Error('Session expirée. Recharge BuzzLive puis réessaie.');
  const response = await fetch('/api/blind-test/checkout', {
    method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
    body: JSON.stringify({ roomId: game.ref.id })
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.error || 'Paiement indisponible.');
  return result;
}

export function hasSavedHostRoom() {
  try {
    const saved = JSON.parse(localStorage.getItem(HOST_ROOM_KEY) || 'null');
    if (!saved?.roomId) return false;
    const anchor = saved.paidAtMs || saved.createdAtMs;
    if (anchor && Date.now() - anchor >= RESUME_WINDOW_MS) {
      localStorage.removeItem(HOST_ROOM_KEY);
      return false;
    }
    return true;
  }
  catch { return false; }
}

export function noteHostRoomPaid(roomId, paidAtMs) {
  try {
    const saved = JSON.parse(localStorage.getItem(HOST_ROOM_KEY) || 'null');
    if (saved?.roomId === roomId && Number.isFinite(paidAtMs)) {
      localStorage.setItem(HOST_ROOM_KEY, JSON.stringify({ ...saved, paidAtMs }));
    }
  } catch {}
}

export async function resumeHostGame() {
  let saved;
  try { saved = JSON.parse(localStorage.getItem(HOST_ROOM_KEY) || 'null'); } catch {}
  if (!saved?.roomId) throw new Error('Aucun salon à reprendre sur cet appareil.');
  const { db, uid } = await gameClient();
  const ref = doc(db, 'blindTestRooms', saved.roomId);
  const snapshot = await getDoc(ref);
  const room = snapshot.data();
  if (!room || room.hostUid !== uid || room.status !== 'open') {
    try { localStorage.removeItem(HOST_ROOM_KEY); } catch {}
    throw new Error('Ce salon est fermé ou introuvable.');
  }
  const createdAtMs = room.createdAt?.toMillis?.() || saved.createdAtMs;
  const paidAtMs = room.paidAt?.toMillis?.() || saved.paidAtMs;
  const resumeAnchor = paidAtMs || createdAtMs;
  if (resumeAnchor && Date.now() - resumeAnchor >= RESUME_WINDOW_MS) {
    try { localStorage.removeItem(HOST_ROOM_KEY); } catch {}
    throw new Error('Le délai de reprise de 24 h pour ce salon est dépassé.');
  }
  const memberRef = doc(ref, 'participants', uid);
  const memberSnapshot = await getDoc(memberRef);
  const existing = memberSnapshot.data();
  const name = existing?.name || saved.name || 'DJ';
  const me = existing ? { ...existing, lastSeen: Date.now() } : player(uid, name, room.hostSession, true);
  if (existing) await updateDoc(memberRef, { lastSeen: me.lastSeen });
  else await setDoc(memberRef, me);
  try { localStorage.setItem(HOST_ROOM_KEY, JSON.stringify({ roomId: ref.id, name, createdAtMs, ...(paidAtMs ? { paidAtMs } : {}) })); } catch {}
  return { ref, room, me: { ...me, host: true }, auth: client.auth };
}

export function forgetSavedHostRoom() {
  try { localStorage.removeItem(HOST_ROOM_KEY); } catch {}
}

export async function joinGame({ db, uid }, name, value) {
  const code = invitation(value).replace(/\s/g, '');
  let id;
  if (/^\d{6}$/.test(code)) {
    const snapshot = await getDoc(doc(db, 'blindTestRoomCodes', code));
    id = snapshot.data()?.roomId;
    if (!id) throw new Error('Salon introuvable. Vérifie les 6 chiffres.');
  } else if (/^[\w-]{12,40}$/.test(code)) id = code;
  else throw new Error('Saisis les 6 chiffres ou colle le lien reçu.');
  const ref = doc(db, 'blindTestRooms', id);
  const members = collection(ref, 'participants');
  const list = await getDocs(members);
  const memberRef = doc(members, uid);
  const sessionId = doc(members).id;
  return runTransaction(db, async tx => {
    const room = (await tx.get(ref)).data();
    if (room?.status !== 'open') throw new Error('Ce salon est fermé ou introuvable.');
    if (!room.paid) throw new Error('Le DJ doit débloquer le salon avant que les invités puissent le rejoindre.');
    if (room.hostUid === uid) throw new Error('Tu es déjà le DJ de ce salon dans cet onglet.');
    const previous = (await tx.get(memberRef)).data();
    const others = list.docs.filter(d => d.id !== uid && (d.id === room.hostUid || d.data().lastSeen >= Date.now() - EXPIRY));
    if (others.length >= LIMIT) throw new Error(`Salon complet. Les ${LIMIT} places sont prises.`);
    const me = player(uid, name, sessionId, false);
    if (previous) tx.update(memberRef, { name, sessionId, lastSeen: me.lastSeen });
    else tx.set(memberRef, me);
    return { ref, room, me, auth: client.auth };
  });
}
