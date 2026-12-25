import { admin, adminDb } from '@/lib/firebaseAdmin';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const DAY_MS = 24 * 60 * 60 * 1000;
const PLAYER_ACTIVE_MS = 90 * 1000;
const PAGE_SIZE = 1000;

function roomCanStillBeResumed(room, now) {
  const anchor = (room.paid ? room.paidAt : room.createdAt)?.toMillis?.();
  return Number.isFinite(anchor) && now - anchor < DAY_MS;
}

async function hasActiveRoom(uid, now) {
  const hostedRooms = await adminDb.collection('blindTestRooms').where('hostUid', '==', uid).get();
  for (const roomDoc of hostedRooms.docs) {
    const room = roomDoc.data();
    if (room.status !== 'open') continue;
    if (roomCanStillBeResumed(room, now)) return true;
    const host = await roomDoc.ref.collection('participants').doc(uid).get();
    if (Number(host.data()?.lastSeen) >= now - PLAYER_ACTIVE_MS) return true;
  }

  const memberships = await adminDb.collectionGroup('participants').where('uid', '==', uid).get();
  for (const memberDoc of memberships.docs) {
    if (Number(memberDoc.data().lastSeen) < now - PLAYER_ACTIVE_MS) continue;
    const roomRef = memberDoc.ref.parent.parent;
    if (roomRef && (await roomRef.get()).data()?.status === 'open') return true;
  }
  return false;
}

export async function GET(request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get('authorization') !== `Bearer ${secret}`) {
    return new Response('Unauthorized', { status: 401 });
  }

  const now = Date.now();
  const expiredUids = [];
  let scanned = 0;
  let pageToken;

  do {
    const page = await admin.auth().listUsers(PAGE_SIZE, pageToken);
    for (const user of page.users) {
      scanned += 1;
      // Anonymous Firebase users have no linked identity providers.
      if (user.providerData.length !== 0) continue;
      const createdAt = new Date(user.metadata.creationTime).getTime();
      if (!Number.isFinite(createdAt) || now - createdAt < DAY_MS) continue;
      if (await hasActiveRoom(user.uid, now)) continue;
      expiredUids.push(user.uid);
    }
    pageToken = page.pageToken;
  } while (pageToken);

  let deleted = 0;
  for (let start = 0; start < expiredUids.length; start += PAGE_SIZE) {
    const result = await admin.auth().deleteUsers(expiredUids.slice(start, start + PAGE_SIZE));
    deleted += result.successCount;
    if (result.failureCount) console.error('BuzzLive anonymous cleanup failures:', result.errors.length);
  }

  return Response.json({ scanned, deleted, checkedAt: new Date(now).toISOString() });
}
