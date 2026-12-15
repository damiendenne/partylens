import { auth } from '@/lib/firebase';

export async function saveEventPhoto(_db, eventId, photoId, photoData) {
  await auth.authStateReady();
  const user = auth.currentUser;
  if (!user) throw new Error('Session invitée indisponible. Recharge la page et réessaie.');

  const idToken = await user.getIdToken();
  const response = await fetch('/api/photobooth/save-photo', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      authorization: `Bearer ${idToken}`
    },
    body: JSON.stringify({
      eventId,
      photoId,
      url: photoData.url,
      frameNumber: photoData.frameNumber,
      moderationStatus: photoData.moderationStatus || 'approved'
    })
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.error || `Enregistrement refusé (${response.status}).`);
  return result;
}
