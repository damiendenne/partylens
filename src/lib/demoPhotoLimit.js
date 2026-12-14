import { doc, runTransaction, serverTimestamp } from 'firebase/firestore';

export async function saveEventPhoto(db, eventId, photoId, photoData) {
  const eventRef = doc(db, 'events', eventId);
  const photoRef = doc(db, 'events', eventId, 'photos', photoId);
  return runTransaction(db, async (tx) => {
    const [eventSnap, photoSnap] = await Promise.all([tx.get(eventRef), tx.get(photoRef)]);
    if (!eventSnap.exists()) throw new Error('Événement introuvable.');
    if (photoSnap.exists()) return;
    const event = eventSnap.data();
    if (event.plan === 'DEMO') {
      const expiry = event.demoExpiresAt?.toDate?.() || (event.demoExpiresAt ? new Date(event.demoExpiresAt) : null);
      if (expiry && expiry.getTime() <= Date.now()) throw new Error('La période d’essai est terminée.');
      const count = Number.isInteger(event.demoPhotoCount) ? event.demoPhotoCount : 0;
      if (count >= 5) throw new Error('Limite de 5 photos de l’essai gratuit atteinte.');
      tx.update(eventRef, { demoPhotoCount: count + 1 });
    }
    tx.set(photoRef, { ...photoData, createdAt: photoData.createdAt || serverTimestamp() });
  });
}
