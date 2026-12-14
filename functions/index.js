const { onSchedule } = require("firebase-functions/v2/scheduler");
const { onDocumentCreated } = require("firebase-functions/v2/firestore");
const { initializeApp } = require("firebase-admin/app");
const { getFirestore } = require("firebase-admin/firestore");
const { getStorage } = require("firebase-admin/storage");

initializeApp();
const db = getFirestore();
const bucket = getStorage().bucket();

// Démarre la période de conservation au premier dépôt de photo de la soirée.
exports.marquerPremierePhoto = onDocumentCreated({
  document: "events/{eventId}/photos/{photoId}",
  region: "europe-west1",
}, async (event) => {
  const eventRef = db.collection("events").doc(event.params.eventId);
  await db.runTransaction(async (transaction) => {
    const snapshot = await transaction.get(eventRef);
    if (!snapshot.exists || snapshot.get("firstPhotoAt")) return;
    transaction.update(eventRef, { firstPhotoAt: event.time });
  });
});

// Ce robot s'activera tous les jours à 03h00 du matin
exports.nettoyageAutomatique = onSchedule({
  schedule: "every day 03:00",
  timeZone: "Europe/Paris",
  region: "europe-west1",
  memory: "256MiB", // Petite mémoire suffit pour ce nettoyage
}, async (event) => {
  const cutoff = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
  const expiredEvents = await db.collection("events")
    .where("firstPhotoAt", "<=", cutoff)
    .get();

  for (const eventDoc of expiredEvents.docs) {
    const firstPhotoAt = eventDoc.get("firstPhotoAt");
    const firstPhotoDate = firstPhotoAt?.toDate?.() || new Date(firstPhotoAt);
    if (!Number.isFinite(firstPhotoDate.getTime()) || firstPhotoDate > cutoff) continue;

    await bucket.deleteFiles({ prefix: `events/${eventDoc.id}/` });
    await db.recursiveDelete(eventDoc.ref);
    console.log(`Événement ${eventDoc.id} supprimé 30 jours après le dépôt de sa première photo.`);
  }
  console.log(`${expiredEvents.size} événement(s) arrivé(s) au terme de conservation.`);
});
