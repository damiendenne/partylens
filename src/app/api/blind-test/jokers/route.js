import { randomInt, randomUUID } from 'node:crypto';
import { adminDb, admin } from '@/lib/firebaseAdmin';
import { requireUser, unauthorized } from '@/lib/apiAuth';
import { rateLimit } from '@/lib/rateLimit';
import { activeEffects, effectType, JOKERS } from '@/app/blind-test/jokers';

export const runtime = 'nodejs';

function deal() {
  const pool = Object.keys(JOKERS);
  return Array.from({ length: 3 }, () => pool.splice(randomInt(pool.length), 1)[0]);
}

function reject(error, status = 409) {
  return { error, status };
}

export async function POST(request) {
  const limited = rateLimit(request, 'buzzlive-jokers', 100, 60_000);
  if (limited) return limited;
  const user = await requireUser(request);
  if (user?.firebase?.sign_in_provider !== 'anonymous') return unauthorized();
  const { roomId, sessionId, action, generation, kind, target, syncId } = await request.json().catch(() => null) || {};
  if (typeof roomId !== 'string' || !/^[\w-]{12,40}$/.test(roomId) ||
      !['deal','play','reset'].includes(action)) return Response.json({ error: 'Demande invalide.' }, { status: 400 });
  const uid = user.uid;
  const ref = adminDb.collection('blindTestRooms').doc(roomId);
  const members = ref.collection('participants');
  // Only the server can access the hand. It survives deletion of a participant on exit.
  const handRef = ref.collection('jokerHands').doc(uid);
  try {
    const result = await adminDb.runTransaction(async tx => {
      const [roomDoc, selfDoc] = await tx.getAll(ref, members.doc(uid));
      const room = roomDoc.data();
      const self = selfDoc.data();
      if (!room?.paid || room.status !== 'open' || !self || self.sessionId !== sessionId)
        return reject('Rejoins le salon pour utiliser tes jokers.', 403);
      const state = room.jokers || { generation: 0, events: [], mirrors: [] };
      if (generation !== state.generation) return reject('Les jokers ont été redistribués.');
      if (action === 'deal') {
        const hand = (await tx.get(handRef)).data();
        if (hand?.generation === generation) return { cards: hand.cards };
        const cards = deal();
        tx.set(handRef, { generation, cards });
        return { cards };
      }
      if (room.lastBuzz) return reject('Une réponse est déjà en cours.');
      if (action === 'reset') {
        if (room.hostUid !== uid || room.hostSession !== sessionId) return reject('Action réservée au DJ.', 403);
        const roster = await tx.get(members);
        for (const participant of roster.docs) tx.update(participant.ref, { score: 0 });
        // A single commit clears attacks and scores. Each client draws once for the new generation.
        tx.update(ref, {
          jokers: { generation: generation + 1, events: [], mirrors: [] },
          round: admin.firestore.FieldValue.increment(1), lastBuzz: null,
          playing: false, syncId: '', updatedAt: admin.firestore.FieldValue.serverTimestamp(),
        });
        return { ok: true };
      }
      const hand = (await tx.get(handRef)).data();
      const used = state.events.filter(e => e.by === uid);
      if (hand?.generation !== generation || !hand.cards.includes(kind) || used.length >= 3 || used.some(e => e.kind === kind))
        return reject('Ce joker n’est plus disponible.');
      const roster = await tx.get(members);
      const now = Date.now();
      if (!room.playing || room.syncId !== syncId || room.updatedAt.toMillis() > now)
        return reject('Attends la lecture de la vidéo pour jouer.');
      const others = roster.docs.filter(d => d.id !== uid && (d.id === room.hostUid || d.data().lastSeen >= now - 90000));
      if (!others.length) return reject('Attends qu’un autre joueur rejoigne le salon.');
      const mirrors = new Set(state.mirrors);
      const targets = new Set();
      const reflected = [];
      if (kind === 'mirror') {
        mirrors.add(uid);
      } else {
        const selected = JOKERS[kind].group ? others : others.filter(d => d.id === target);
        if (!selected.length) return reject('Choisis un adversaire présent dans le salon.');
        for (const player of selected) {
          if (mirrors.delete(player.id)) {
            reflected.push(player.id);
            targets.add(uid);
          } else targets.add(player.id);
        }
        for (const id of targets) {
          if (activeEffects(room, id, now)[effectType(kind)])
            return reject('Un effet similaire est déjà en cours. Tu gardes ton joker.');
        }
      }
      const event = {
        id: randomUUID(), by: uid, kind, at: now, round: room.round ?? 0,
        targets: [...targets], reflected,
      };
      tx.update(ref, { jokers: { generation, events: [...state.events, event], mirrors: [...mirrors] } });
      return { ok: true };
    });
    return Response.json(result, { status: result.status || 200 });
  } catch (error) {
    console.error('BuzzLive jokers', error.code);
    return Response.json({ error: 'Jokers indisponibles pour le moment. Réessaie.' }, { status: 503 });
  }
}
