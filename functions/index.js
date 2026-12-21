const { onSchedule } = require("firebase-functions/v2/scheduler");
const { onDocumentCreated } = require("firebase-functions/v2/firestore");
const { initializeApp } = require("firebase-admin/app");
const { getFirestore } = require("firebase-admin/firestore");
const { getStorage } = require("firebase-admin/storage");
const { getMessaging } = require("firebase-admin/messaging");

initializeApp();
const db = getFirestore();
const bucket = getStorage().bucket();
const messaging = getMessaging();

async function notifyOwner(eventId, category, title, body) {
  const eventSnap = await db.collection("events").doc(eventId).get();
  const ownerId = eventSnap.get("userId");
  if (!ownerId) return;
  const userRef = db.collection("users").doc(ownerId);
  const userSnap = await userRef.get();
  const user = userSnap.data();
  if (user?.pushPreferences?.[category] !== true) return;
  const tokens = Array.isArray(user.pushTokens) ? user.pushTokens.filter(Boolean) : [];
  if (!tokens.length) return;
  const response = await messaging.sendEachForMulticast({
    tokens,
    notification: { title, body: [eventSnap.get("eventName"), body].filter(Boolean).join(" · ") },
    data: { category, eventId },
    android: { priority: "high", notification: { channelId: "partylens", sound: "default" } },
  });
  const stale = response.responses.flatMap((result, index) => {
    const code = result.error?.code;
    return ["messaging/registration-token-not-registered", "messaging/invalid-registration-token"].includes(code) ? [tokens[index]] : [];
  });
  if (stale.length) await userRef.update({ pushTokens: require("firebase-admin/firestore").FieldValue.arrayRemove(...stale) });
}

exports.notifierNouvellePhoto = onDocumentCreated({
  document: "events/{eventId}/photos/{photoId}",
  region: "europe-west1",
}, async (event) => {
  await notifyOwner(event.params.eventId, "photos", "Nouvelle photo", "Une photo vient d’être ajoutée à la galerie.");
});

exports.notifierDemandeMusicale = onDocumentCreated({
  document: "events/{eventId}/musicRequests/{requestId}",
  region: "europe-west1",
}, async (event) => {
  const request = event.data?.data() || {};
  const song = request.song || [request.artist, request.title].filter(Boolean).join(" — ") || "Une chanson a été demandée.";
  await notifyOwner(event.params.eventId, "music", "Nouvelle demande musicale", song);
});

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
