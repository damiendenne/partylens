export async function searchAddresses(query, limit = 5, signal) {
  const params = new URLSearchParams({ q: query.trim(), index: 'address', limit: String(limit) });
  const response = await fetch('https://data.geopf.fr/geocodage/search?' + params, {
    signal: signal || AbortSignal.timeout(8000),
    cache: 'no-store',
  });
  if (!response.ok) throw new Error('Le service d’adresse est indisponible.');
  const result = await response.json();
  return result.features?.filter(item => item.properties?.label) || [];
}

