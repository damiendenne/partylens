const buckets = new Map();

export function rateLimit(request, name, max = 20, windowMs = 60_000) {
  const forwarded = request.headers.get('x-forwarded-for') || '';
  const ip = forwarded.split(',')[0].trim() || request.headers.get('x-real-ip') || 'unknown';
  const key = `${name}:${ip}`;
  const now = Date.now();
  const current = buckets.get(key);
  if (!current || now - current.startedAt >= windowMs) {
    buckets.set(key, { startedAt: now, count: 1 });
    return null;
  }
  current.count += 1;
  if (current.count > max) {
    return Response.json({ error: 'Trop de demandes. Réessayez dans quelques instants.' }, {
      status: 429,
      headers: { 'Retry-After': String(Math.ceil((windowMs - (now - current.startedAt)) / 1000)) }
    });
  }
  return null;
}
