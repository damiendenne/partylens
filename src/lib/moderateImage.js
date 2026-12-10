export async function moderateImage(imageUrl) {
  const response = await fetch('/api/moderate-image', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ imageUrl })
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || 'Vérification automatique indisponible.');
  return data;
}
