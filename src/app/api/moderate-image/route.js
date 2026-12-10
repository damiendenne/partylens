import { NextResponse } from 'next/server';
import { rateLimit } from '@/lib/rateLimit';

const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
const ALLOWED_HOSTS = /(^|\.)firebasestorage\.app$|(^|\.)firebasestorage\.googleapis\.com$|(^|\.)storage\.googleapis\.com$|(^|\.)appspot\.com$/i;

function isBlocked(likelihood) {
  return ['LIKELY', 'VERY_LIKELY'].includes(String(likelihood || '').toUpperCase());
}

export async function POST(request) {
  try {
    const limited = rateLimit(request, 'moderate-image', 30);
    if (limited) return limited;
    const apiKey = process.env.GOOGLE_VISION_API_KEY;
    if (!apiKey) {
      return NextResponse.json({ error: 'La modération automatique n’est pas configurée.' }, { status: 503 });
    }

    const { imageUrl } = await request.json();
    let parsedUrl;
    try { parsedUrl = new URL(imageUrl); } catch { return NextResponse.json({ error: 'URL image invalide.' }, { status: 400 }); }
    if (!['https:'].includes(parsedUrl.protocol) || !ALLOWED_HOSTS.test(parsedUrl.hostname)) {
      return NextResponse.json({ error: 'Source image non autorisée.' }, { status: 400 });
    }

    const imageResponse = await fetch(parsedUrl, { cache: 'no-store' });
    if (!imageResponse.ok) return NextResponse.json({ error: 'Image inaccessible.' }, { status: 400 });
    const contentLength = Number(imageResponse.headers.get('content-length') || 0);
    if (contentLength > MAX_IMAGE_BYTES) return NextResponse.json({ error: 'Image trop volumineuse.' }, { status: 413 });
    const bytes = Buffer.from(await imageResponse.arrayBuffer());
    if (bytes.length > MAX_IMAGE_BYTES) return NextResponse.json({ error: 'Image trop volumineuse.' }, { status: 413 });

    const visionResponse = await fetch(`https://vision.googleapis.com/v1/images:annotate?key=${encodeURIComponent(apiKey)}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ requests: [{ image: { content: bytes.toString('base64') }, features: [{ type: 'SAFE_SEARCH_DETECTION' }] }] })
    });
    const visionData = await visionResponse.json();
    if (!visionResponse.ok || visionData.error) {
      console.error('Google SafeSearch:', visionData.error || visionResponse.statusText);
      return NextResponse.json({ error: 'La vérification automatique a échoué.' }, { status: 502 });
    }

    const safeSearch = visionData.responses?.[0]?.safeSearchAnnotation || {};
    const blocked = isBlocked(safeSearch.adult) || isBlocked(safeSearch.racy);
    return NextResponse.json({ allowed: !blocked, blocked, safeSearch });
  } catch (error) {
    console.error('Modération image:', error);
    return NextResponse.json({ error: 'La vérification automatique a échoué.' }, { status: 500 });
  }
}
