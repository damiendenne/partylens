import { NextResponse } from 'next/server';
import { admin, adminDb } from '@/lib/firebaseAdmin';
import { requireUser, unauthorized } from '@/lib/apiAuth';
import { rateLimit } from '@/lib/rateLimit';

export const runtime = 'nodejs';

const MAX_URL_LENGTH = 2000;

function fail(status, message) {
  const error = new Error(message);
  error.status = status;
  throw error;
}

function getStorageObjectPath(downloadUrl, eventId, bucketName) {
  let url;
  try {
    url = new URL(downloadUrl);
  } catch {
    fail(400, 'Lien de photo invalide.');
  }

  if (url.protocol !== 'https:' || url.hostname !== 'firebasestorage.googleapis.com') {
    fail(400, 'Le lien ne correspond pas au stockage PartyLens.');
  }
  const match = url.pathname.match(/^\/v0\/b\/([^/]+)\/o\/(.+)$/);
  if (!match || decodeURIComponent(match[1]) !== bucketName) {
    fail(400, 'Le lien ne correspond pas au stockage PartyLens.');
  }

  let objectPath;
  try {
    objectPath = decodeURIComponent(match[2]);
  } catch {
    fail(400, 'Chemin de photo invalide.');
  }
  if (!objectPath.startsWith(`events/${eventId}/`)) {
    fail(403, 'La photo ne correspond pas à cette soirée.');
  }
  return objectPath;
}

export async function POST(request) {
  const limited = rateLimit(request, 'photobooth-save-photo', 60);
  if (limited) return limited;

  const user = await requireUser(request);
  if (!user) return unauthorized();

  try {
    const body = await request.json();
    const { eventId, photoId, url, frameNumber, moderationStatus } = body || {};
    if (typeof eventId !== 'string' || !/^[A-Za-z0-9_-]{1,128}$/.test(eventId)) {
      fail(400, 'Identifiant de soirée invalide.');
    }
    if (typeof photoId !== 'string' || !photoId || photoId.length > 240 || photoId.includes('/')) {
      fail(400, 'Identifiant de photo invalide.');
    }
    if (typeof url !== 'string' || url.length > MAX_URL_LENGTH) fail(400, 'Lien de photo invalide.');
    if (frameNumber !== undefined && (!Number.isInteger(frameNumber) || frameNumber < 0)) {
      fail(400, 'Cadre photo invalide.');
    }
    if (!['approved', 'blocked'].includes(moderationStatus)) fail(400, 'Statut de modération invalide.');

    const bucketName = process.env.FIREBASE_STORAGE_BUCKET
      || `${process.env.FIREBASE_PROJECT_ID}.firebasestorage.app`;
    const bucket = admin.storage().bucket(bucketName);
    const objectPath = getStorageObjectPath(url, eventId, bucket.name);
    const [objectExists] = await bucket.file(objectPath).exists();
    if (!objectExists) fail(400, 'Le fichier photo n’a pas été reçu par le stockage.');

    const eventRef = adminDb.collection('events').doc(eventId);
    const photoRef = eventRef.collection('photos').doc(photoId);
    const result = await adminDb.runTransaction(async transaction => {
      const [eventSnapshot, photoSnapshot] = await Promise.all([
        transaction.get(eventRef),
        transaction.get(photoRef)
      ]);
      if (!eventSnapshot.exists) fail(404, 'Événement introuvable.');
      if (photoSnapshot.exists) return { duplicate: true };

      const event = eventSnapshot.data();
      if (event.guestOptions?.photobooth === false) fail(403, 'Le photobooth est désactivé pour cette soirée.');

      if (event.plan === 'DEMO') {
        const expiry = event.demoExpiresAt?.toDate?.()
          || (event.demoExpiresAt ? new Date(event.demoExpiresAt) : null);
        if (expiry && expiry.getTime() <= Date.now()) fail(410, 'La période d’essai est terminée.');
        const count = Number.isInteger(event.demoPhotoCount) ? event.demoPhotoCount : 0;
        if (count >= 5) fail(403, 'Limite de 5 photos de l’essai gratuit atteinte.');
        transaction.update(eventRef, { demoPhotoCount: count + 1 });
      }

      transaction.create(photoRef, {
        url,
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
        type: 'photo',
        moderationStatus,
        ...(frameNumber === undefined ? {} : { frameNumber })
      });
      return { duplicate: false };
    });

    return NextResponse.json({ saved: true, ...result });
  } catch (error) {
    const status = Number.isInteger(error?.status) ? error.status : 500;
    if (status === 500) console.error('Enregistrement photo photobooth:', error);
    return NextResponse.json({ error: error?.message || 'Impossible d’enregistrer la photo.' }, { status });
  }
}
