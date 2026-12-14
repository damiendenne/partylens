import { NextResponse } from 'next/server';
import { Resend } from 'resend';
import { rateLimit } from '@/lib/rateLimit';
import { isAdminUser, requireUser, unauthorized } from '@/lib/apiAuth';

const resend = new Resend(process.env.RESEND_API_KEY);

export async function POST(req) {
  try {
    const user = await requireUser(req);
    if (!isAdminUser(user)) return unauthorized();
    const limited = rateLimit(req, 'tracking-email', 10);
    if (limited) return limited;
    const { email, eventName, trackingNumber } = await req.json();

    if (!email || !trackingNumber || !/^\S+@\S+\.\S+$/.test(email) || String(trackingNumber).length > 100 || String(eventName || '').length > 200) {
      return NextResponse.json(
        { error: "Paramètres manquants (email ou trackingNumber)" },
        { status: 400 }
      );
    }

    const escapeHtml = (value) => String(value || '').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
    const safeEventName = escapeHtml(eventName || 'Votre Événement');
    const safeTrackingNumber = escapeHtml(trackingNumber);
    const result = await resend.emails.send({
      from: 'PartyLens <contact@partylens.fr>',
      to: [email],
      subject: `🚚 Expédition Clé USB : ${String(eventName || 'Votre Événement').slice(0, 200)}`,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; background-color: #140427; color: #ffffff; padding: 40px; border-radius: 24px; border: 1px solid rgba(255,255,255,0.1);">
          <div style="text-align: center; margin-bottom: 24px;">
            <h1 style="color: #D080A0; font-style: italic; font-weight: 900; margin: 0; font-size: 28px; letter-spacing: -1px; text-transform: uppercase;">
              PARTYLENS
            </h1>
            <p style="color: #F0A0C0; font-size: 10px; font-weight: 800; text-transform: uppercase; letter-spacing: 3px; margin-top: 4px;">
              Expédition de vos souvenirs
            </p>
          </div>

            <p style="color: #cbd5e1; font-size: 14px; line-height: 1.6; margin-bottom: 24px;">
            Bonne nouvelle ! La clé USB de souvenirs pour l'événement <strong>${safeEventName}</strong> est prête et vient d'être expédiée.
          </p>

          <div style="background-color: rgba(255, 255, 255, 0.05); padding: 24px; border: 1px solid rgba(249, 115, 22, 0.3); border-radius: 16px; margin: 24px 0; text-align: center;">
            <p style="margin: 0 0 6px 0; color: #94a3b8; font-size: 10px; font-weight: 800; text-transform: uppercase; letter-spacing: 2px;">
              Numéro de suivi La Poste / Transporteur
            </p>
            <p style="margin: 0; font-size: 22px; font-weight: 900; color: #D080A0; letter-spacing: 2px;">
              ${safeTrackingNumber}
            </p>
          </div>

          <p style="font-size: 12px; color: #64748b; text-align: center; margin-top: 24px; line-height: 1.4;">
            Vous recevrez votre clé USB directement à domicile d'ici 3 à 5 jours ouvrés.
          </p>
        </div>
      `
    });
    if (result?.error) throw new Error("Le service d’envoi n’a pas accepté l’e-mail.");

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Erreur d'envoi d'e-mail d'expédition :", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
