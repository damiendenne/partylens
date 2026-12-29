import { NextResponse } from 'next/server';
import { Resend } from 'resend';
import { adminDb } from '@/lib/firebaseAdmin';
import { rateLimit } from '@/lib/rateLimit';
import { requireUser, unauthorized } from '@/lib/apiAuth';

export async function POST(request) {
  try {
    const user = await requireUser(request);
    if (!user) return unauthorized();
    const limited = rateLimit(request, 'photobooth-email', 10);
    if (limited) return limited;
    const { email, photoUrl, eventId } = await request.json();

    if (!email || !photoUrl || !/^\S+@\S+\.\S+$/.test(email) || email.length > 254 || !/^[A-Za-z0-9_-]{1,150}$/.test(eventId || '')) {
      return NextResponse.json(
        { error: "Paramètres manquants (email ou photoUrl)" }, 
        { status: 400 }
      );
    }
    let parsedUrl;
    try { parsedUrl = new URL(photoUrl); } catch { return NextResponse.json({ error: "URL photo invalide" }, { status: 400 }); }
    const allowedHost = /(^|\.)firebasestorage\.app$|(^|\.)firebasestorage\.googleapis\.com$|(^|\.)storage\.googleapis\.com$|(^|\.)appspot\.com$/.test(parsedUrl.hostname);
    if (parsedUrl.protocol !== 'https:' || !allowedHost) {
      return NextResponse.json({ error: "Source photo non autorisée" }, { status: 400 });
    }
    let decodedPath;
    try { decodedPath = decodeURIComponent(parsedUrl.pathname); } catch { return NextResponse.json({ error: "URL photo invalide" }, { status: 400 }); }
    if (!decodedPath.includes(`/o/events/${eventId}/`)) {
      return NextResponse.json({ error: "Cette photo ne correspond pas à l’événement." }, { status: 403 });
    }

    const eventSnap = await adminDb.collection('events').doc(eventId).get();
    if (!eventSnap.exists) return NextResponse.json({ error: "Événement introuvable." }, { status: 404 });
    const event = eventSnap.data();
    if (event.userId !== user.uid && !event.collaborators?.includes(user.uid)) {
      return NextResponse.json({ error: "Tu n’es pas autorisé à envoyer les photos de cet événement." }, { status: 403 });
    }
    const safePhotoUrl = parsedUrl.toString().replace(/&/g, '&amp;').replace(/"/g, '&quot;');

    // 1. Télécharger l'image depuis la source (ex: Firebase Storage)
    const imageResponse = await fetch(photoUrl, { cache: 'no-store', signal: AbortSignal.timeout(15000) });
    if (!imageResponse.ok) {
      throw new Error("Impossible de récupérer l'image depuis l'URL fournie");
    }
    if (!/^image\/(jpeg|png|webp)$/i.test(imageResponse.headers.get('content-type') || '')) {
      return NextResponse.json({ error: "Le fichier fourni n’est pas une photo prise en charge." }, { status: 415 });
    }
    const contentLength = Number(imageResponse.headers.get('content-length') || 0);
    if (contentLength > 10 * 1024 * 1024) {
      return NextResponse.json({ error: "Photo trop volumineuse" }, { status: 413 });
    }
    const arrayBuffer = await imageResponse.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    if (buffer.length === 0 || buffer.length > 10 * 1024 * 1024) {
      return NextResponse.json({ error: "Photo vide ou trop volumineuse" }, { status: 413 });
    }

    await adminDb.collection('photoboothEmails').doc(email.toLowerCase()).set({ email: email.toLowerCase(), eventId, createdAt: new Date() }, { merge: true });

    // 2. Envoi de l'e-mail via Resend
    const result = await new Resend(process.env.RESEND_API_KEY).emails.send({
      from: 'PartyLens <contact@partylens.fr>',
      to: [email],
      subject: '📸 Merci d’avoir utilisé le photobooth PartyLens !',
      html: `
        <div style="margin:0;padding:24px 12px;background:#f7f1f8;font-family:Arial,Helvetica,sans-serif;color:#29152d">
          <div style="max-width:600px;margin:0 auto;overflow:hidden;border:1px solid #ead8e6;border-radius:22px;background:#ffffff">
            <div style="padding:28px 24px;text-align:center;background:#190d25;color:#ffffff">
              <img src="https://www.partylens.fr/logo-partylens.png" alt="Logo PartyLens" width="72" height="72" style="display:block;width:72px;height:72px;object-fit:contain;margin:0 auto 8px" />
              <p style="margin:0;color:#f2a0c1;font-size:18px;font-weight:bold;letter-spacing:2px;text-transform:uppercase">PartyLens</p>
              <p style="margin:5px 0 0;color:#d9cbd9;font-size:12px;letter-spacing:3px;text-transform:uppercase">Photobooth · souvenirs · fête</p>
              <h1 style="margin:18px 0 0;font-size:27px;line-height:1.2;color:#ffffff">Merci d’avoir partagé ce moment !</h1>
            </div>
            <div style="padding:26px 22px 10px;text-align:center">
              <p style="margin:0 auto 18px;max-width:480px;color:#554454;font-size:16px;line-height:1.6">Merci d’avoir utilisé le photobooth PartyLens. Ta photo souvenir est jointe à ce message en JPEG pour que tu puisses la garder et la partager. Tu trouveras aussi notre brochure PDF de 4 pages, avec les détails du site, de l’application, de la location photobooth et de BuzzLive.</p>
              <img src="${safePhotoUrl}" alt="Ta photo souvenir PartyLens" style="display:block;width:100%;max-width:520px;height:auto;margin:0 auto 18px;border:1px solid #ead8e6;border-radius:14px" />
              <p style="margin:0;color:#7a6678;font-size:13px;line-height:1.5">La photo est aussi disponible en pièce jointe.</p>
            </div>
            <div style="padding:20px 20px 24px;text-align:center">
              <h2 style="margin:0 0 8px;color:#9e376a;font-size:21px">Encore plus chez PartyLens</h2>
              <p style="margin:0 auto 16px;max-width:500px;color:#554454;font-size:14px;line-height:1.65">Prépare ta prochaine fête avec PartyLens : organise ton événement, loue notre photobooth livré et installé, puis retrouve tes amis sur BuzzLive pour un blind test YouTube en visio.</p>
              <a href="https://www.partylens.fr" style="display:block;text-decoration:none" aria-label="Découvrir PartyLens, son application et BuzzLive">
                <img src="cid:partylens-global-promo" alt="PartyLens : site web pour organiser ta soirée, application mobile pour scanner les invitations et partager les souvenirs, BuzzLive pour un blind test YouTube en visio jusqu’à 6 joueurs." style="display:block;width:100%;max-width:500px;height:auto;margin:0 auto;border:0;border-radius:14px" />
              </a>
              <p style="margin:14px 0 0;color:#655264;font-size:13px;line-height:1.7">🎉 <strong>Le site</strong> : invitations QR, régie DJ et galerie.<br />📱 <strong>L’application</strong> : scanner, photobooth, partage et livre d’or vocal.<br />📸 <strong>Location photobooth</strong> : livré et installé, dès 159 € les 24 h (livraison et options en supplément).<br />🎵 <strong>BuzzLive</strong> : blind test YouTube en visio jusqu’à 6 joueurs, essai gratuit puis 4,99 € par salon.</p>
              <div style="margin-top:20px;text-align:center">
                <a href="https://www.partylens.fr/location-photobooth" style="display:inline-block;margin:5px;padding:13px 18px;border-radius:12px;background:#d080a0;color:#ffffff;font-size:14px;font-weight:bold;text-decoration:none">Découvrir la location photobooth</a>
                <a href="https://www.partylens.fr/buzzlive" style="display:inline-block;margin:5px;padding:13px 18px;border:1px solid #d080a0;border-radius:12px;background:#ffffff;color:#8f315f;font-size:14px;font-weight:bold;text-decoration:none">Jouer à BuzzLive</a>
              </div>
            </div>
            <div style="padding:16px 20px;border-top:1px solid #f0e5ee;text-align:center;color:#8b7b89;font-size:11px;line-height:1.5">PartyLens · Des souvenirs et de l’ambiance, avant, pendant et après la fête.<br /><a href="https://www.partylens.fr" style="color:#9e376a">www.partylens.fr</a></div>
          </div>
        </div>
      `,
      attachments: [
        {
          filename: `souvenir-partylens-${Date.now()}.jpeg`,
          contentType: 'image/jpeg',
          content: buffer,
        },
        {
          filename: 'pub-globale-partylens.png',
          path: 'https://www.partylens.fr/partylens-global-promo.png',
          contentId: 'partylens-global-promo',
        },
        {
          filename: 'offres-partylens.pdf',
          path: 'https://www.partylens.fr/brochure-offres-partylens.pdf',
          contentType: 'application/pdf',
        },
      ],
    });

    if (result?.error || !result?.data?.id) {
      return NextResponse.json({ error: "L’e-mail n’a pas été accepté. Vérifie l’adresse et réessaie." }, { status: 502 });
    }
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Erreur Resend API :", error);
    return NextResponse.json(
      { error: "Impossible d’envoyer la photo pour le moment. Réessaie dans un instant." },
      { status: 500 }
    );
  }
}
