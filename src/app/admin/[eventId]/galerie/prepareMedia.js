const extensions = {
  'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif',
  'video/mp4': 'mp4', 'video/webm': 'webm', 'video/quicktime': 'mov',
};

const WIDTH = 1920;
const HEIGHT = 1080;

export async function prepareMedia(item, signal) {
  const response = await fetch(item.url, { signal });
  if (!response.ok) throw new Error('Média inaccessible');
  const blob = await response.blob();
  let type = blob.type.split(';')[0];
  if (!blob.size || type.startsWith('text/')) throw new Error('Média invalide');
  if (!item.isVideo && (!type || type === 'application/octet-stream')) {
    const bytes = new Uint8Array(await blob.slice(0, 4).arrayBuffer());
    if (bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255) type = 'image/jpeg';
    if (bytes[0] === 137 && bytes[1] === 80 && bytes[2] === 78 && bytes[3] === 71) type = 'image/png';
  }
  const original = { blob, extension: extensions[type] || (item.isVideo ? 'mp4' : 'jpg') };
  if (item.isVideo || type.startsWith('video/') || type === 'image/gif') return original;
  if (type === 'image/webp') {
    // The animation flag lives in the extended WebP header (VP8X).
    const header = new Uint8Array(await blob.slice(12, 21).arrayBuffer());
    if (String.fromCharCode(...header.slice(0, 4)) === 'VP8X' && (header[8] & 2)) return original;
  }

  const image = new Image();
  const url = URL.createObjectURL(blob);
  const canvas = document.createElement('canvas');
  try {
    image.src = url;
    await image.decode();
    const { naturalWidth: width, naturalHeight: height } = image;
    if (!width || !height) throw new Error('Dimensions de photo invalides');
    if (width === WIDTH && height === HEIGHT) return original;
    const scale = Math.min(WIDTH / width, HEIGHT / height);
    const drawWidth = Math.max(1, Math.round(width * scale));
    const drawHeight = Math.max(1, Math.round(height * scale));
    canvas.width = WIDTH;
    canvas.height = HEIGHT;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Conversion Full HD indisponible');
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    // Fit the whole photo, including faces and frames at the edges.
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    ctx.drawImage(image, Math.floor((WIDTH - drawWidth) / 2), Math.floor((HEIGHT - drawHeight) / 2), drawWidth, drawHeight);
    const format = type === 'image/png' ? type : 'image/jpeg';
    const photo = await new Promise(resolve => canvas.toBlob(resolve, format, 0.95));
    if (!photo) throw new Error('Échec de la conversion Full HD');
    return { blob: photo, extension: extensions[format] };
  } finally {
    URL.revokeObjectURL(url);
    canvas.width = canvas.height = 0;
  }
}
