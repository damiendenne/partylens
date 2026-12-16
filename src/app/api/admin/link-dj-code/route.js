import { admin, adminDb } from '@/lib/firebaseAdmin';
import { requireUser } from '@/lib/apiAuth';

const MAX_ATTEMPTS_PER_HOUR = 8;

async function reserveAttempt(uid) {
  const ref = adminDb.collection('djCodeLinkAttempts').doc(uid);
  const now = Date.now();
  await adminDb.runTransaction(async (transaction) => {
    const snapshot = await transaction.get(ref);
    const recent = (snapshot.data()?.attempts || []).filter((time) => Number(time) > now - 60 * 60 * 1000);
    if (recent.length >= MAX_ATTEMPTS_PER_HOUR) {
      const error = new Error('Trop de tentatives. Réessaie dans une heure.');
      error.status = 429;
      throw error;
    }
    transaction.set(ref, { attempts: [...recent, now], updatedAt: admin.firestore.FieldValue.serverTimestamp() });
  });
}

async function writeInChunks(documents, apply) {
  for (let index = 0; index < documents.length; index += 400) {
    const batch = adminDb.batch();
    documents.slice(index, index + 400).forEach((document) => apply(batch, document));
    await batch.commit();
  }
}

export async function POST(request) {
  const user = await requireUser(request);
  if (!user || user.firebase?.sign_in_provider === 'anonymous') {
    return Response.json({ error: 'Connecte-toi à ton compte pour utiliser un code DJ.' }, { status: 401 });
  }

  try {
    const body = await request.json();
    const code = typeof body.code === 'string' ? body.code.trim().toUpperCase() : '';
    if (!/^DJ-\d{3}$/.test(code)) {
      return Response.json({ error: 'Le code doit être au format DJ-123.' }, { status: 400 });
    }

    await reserveAttempt(user.uid);

    const userRef = adminDb.collection('users').doc(user.uid);
    const userSnapshot = await userRef.get();
    if (!userSnapshot.exists) {
      return Response.json({ error: 'Ton profil PartyLens est introuvable. Reconnecte-toi puis réessaie.' }, { status: 404 });
    }
    if (!['dj', 'organisateur'].includes(userSnapshot.data().role)) {
      return Response.json({ error: 'Le profil connecté ne peut pas accéder à une régie DJ.' }, { status: 403 });
    }

    const currentCode = String(userSnapshot.data().linkedDjCode || '').trim().toUpperCase();
    const matchingEvents = await adminDb.collection('events').where('djCode', '==', code).get();
    if (matchingEvents.empty) {
      return Response.json({ error: 'Ce code DJ ne correspond à aucune régie. Vérifie le code auprès de l’organisateur.' }, { status: 404 });
    }

    const grants = matchingEvents.docs.filter((event) => event.data().userId !== user.uid);
    await writeInChunks(grants, (batch, event) => {
      batch.update(event.ref, { collaborators: admin.firestore.FieldValue.arrayUnion(user.uid) });
    });

    if (currentCode && currentCode !== code) {
      const previousEvents = await adminDb.collection('events').where('djCode', '==', currentCode).get();
      const removals = previousEvents.docs.filter((event) =>
        event.data().userId !== user.uid && Array.isArray(event.data().collaborators) && event.data().collaborators.includes(user.uid)
      );
      await writeInChunks(removals, (batch, event) => {
        batch.update(event.ref, { collaborators: admin.firestore.FieldValue.arrayRemove(user.uid) });
      });
    }

    await userRef.update({ linkedDjCode: code });
    return Response.json({ message: 'Code DJ ajouté : les événements correspondants sont maintenant accessibles dans ta régie.' });
  } catch (error) {
    if (error.status) return Response.json({ error: error.message }, { status: error.status });
    console.error('Erreur liaison code DJ:', error);
    return Response.json({ error: 'Impossible de rattacher ce code DJ pour le moment. Réessaie.' }, { status: 500 });
  }
}
