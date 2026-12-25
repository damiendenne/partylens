import { rateLimit } from '@/lib/rateLimit';

export const runtime = 'nodejs';

export async function POST(request) {
  const limited = rateLimit(request, 'buzzlive-video-check', 12, 60_000);
  if (limited) return limited;

  try {
    const body = await request.json();
    const videoId = typeof body.videoId === 'string' ? body.videoId : '';
    if (!/^[\w-]{11}$/.test(videoId)) {
      return Response.json({ error: 'Le lien YouTube ne semble pas valide. Vérifie-le puis réessaie.' }, { status: 400 });
    }

    const response = await fetch(`https://www.youtube.com/oembed?url=${encodeURIComponent(`https://www.youtube.com/watch?v=${videoId}`)}&format=json`, {
      signal: AbortSignal.timeout(6000),
      headers: { 'user-agent': 'PartyLens BuzzLive video availability check' },
      next: { revalidate: 300 },
    });
    if (!response.ok) {
      return Response.json({ error: 'YouTube ne trouve pas cette vidéo ou elle est privée. Essaie un lien public.' }, { status: 422 });
    }
    return Response.json({ available: true });
  } catch {
    return Response.json({ error: 'Vérification YouTube temporairement indisponible. Réessaie dans un instant.' }, { status: 503 });
  }
}
