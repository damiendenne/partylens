const extensions = {
  'audio/webm': 'webm', 'video/webm': 'webm',
  'audio/mp4': 'm4a', 'video/mp4': 'm4a', 'audio/x-m4a': 'm4a',
  'audio/ogg': 'ogg', 'application/ogg': 'ogg',
  'audio/mpeg': 'mp3', 'audio/wav': 'wav', 'audio/x-wav': 'wav',
};

export async function fetchGuestbookAudio(url, signal) {
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error('Message vocal indisponible.');
  const blob = await response.blob();
  const type = blob.type.split(';')[0].trim();
  let extension = extensions[type];
  if (!type || type === 'application/octet-stream') {
    const header = new Uint8Array(await blob.slice(0, 12).arrayBuffer());
    if (String.fromCharCode(...header.slice(4, 8)) === 'ftyp') extension = 'm4a';
    if (String.fromCharCode(...header.slice(0, 4)) === 'OggS') extension = 'ogg';
    if (header[0] === 0x1a && header[1] === 0x45 && header[2] === 0xdf && header[3] === 0xa3) extension = 'webm';
  }
  if (!blob.size || !extension) throw new Error('Message vocal illisible.');
  return { blob, extension };
}
