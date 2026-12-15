// Keep the original DB and key path so photos saved before an update can be retried.
const store = 'photos';

async function transaction(mode, action) {
  const db = await new Promise((resolve, reject) => {
    const request = indexedDB.open('partylens-photobooth-queue', 1);
    request.onupgradeneeded = () => request.result.createObjectStore(store, { keyPath: 'id' });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(store, mode);
      const request = action(tx.objectStore(store));
      tx.oncomplete = () => resolve(request.result);
      tx.onabort = () => reject(tx.error || new Error('Écriture locale interrompue'));
    });
  } finally {
    db.close();
  }
}

export const savePhotoLocally = photo => transaction('readwrite', photos => photos.put(photo));
export const removeQueuedPhoto = id => transaction('readwrite', photos => photos.delete(id));
export async function getQueuedPhotos(eventId) {
  const photos = await transaction('readonly', store => store.getAll());
  return photos.filter(photo => photo.eventId === eventId);
}

export async function getCaseVariantQueuedPhotos(eventId) {
  const normalizedId = eventId.toLowerCase();
  const photos = await transaction('readonly', store => store.getAll());
  return photos.filter(photo => photo.eventId !== eventId && photo.eventId?.toLowerCase() === normalizedId);
}

