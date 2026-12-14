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
    const data = await new Resend(process.env.RESEND_API_KEY).emails.send({
      from: 'PartyLens <contact@partylens.fr>',
      to: [email],
      subject: '📸 Votre souvenir photo PartyLens !',
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; background-color: #140427; color: #ffffff; padding: 40px; border-radius: 24px; border: 1px solid rgba(255,255,255,0.1);">
          <h2 style="color: #D080A0; text-transform: uppercase; font-style: italic; text-align: center; margin-bottom: 10px; font-size: 24px;">
            Souvenir de l'événement !
          </h2>
          <p style="text-align: center; color: #cbd5e1; font-size: 14px; margin-bottom: 30px; line-height: 1.5;">
            Merci d'avoir immortalisé ce moment avec PartyLens. Votre photo est également jointe à cet e-mail pour que vous puissiez l'enregistrer facilement en haute qualité !
          </p>
          <div style="text-align: center; margin-bottom: 30px;">
            <img src="${photoUrl}" alt="Photo Souvenir PartyLens" style="max-width: 100%; height: auto; border-radius: 16px; border: 1px solid rgba(255,255,255,0.15);" />
          </div>
          <p style="text-align: center; color: #F0A0C0; font-size: 11px; text-transform: uppercase; letter-spacing: 2px; font-weight: bold;">
            Propulsé par PartyLens
          </p>
        </div>
      `,
      attachments: [
        {
          filename: `souvenir-partylens-${Date.now()}.jpg`,
          content: buffer,
        },
      ],
    });

    return NextResponse.json({ success: true, data });
  } catch (error) {
    console.error("Erreur Resend API :", error);
    return NextResponse.json(
      { error: error.message || "Erreur interne lors de l'envoi de l'e-mail" }, 
      { status: 500 }
    );
  }
}
