import { NextResponse } from "next/server";
import crypto from "node:crypto";
import { Resend } from "resend";
import { adminDb, admin } from "@/lib/firebaseAdmin";
import { rateLimit } from "@/lib/rateLimit";

const resend = new Resend(process.env.RESEND_API_KEY);
const hash = (value) => crypto.createHash("sha256").update(value).digest("hex");

export async function POST(request) {
  const limited = rateLimit(request, "photobooth-contract-code", 8);
  if (limited) return limited;
  try {
    const body = await request.json();
    const email = String(body.email || "").trim().toLowerCase();
    const action = body.action === "verify" ? "verify" : "send";
    if (!/^\S+@\S+\.\S+$/.test(email)) return NextResponse.json({ error: "Adresse e-mail invalide." }, { status: 400 });

    if (action === "send") {
      const code = String(crypto.randomInt(100000, 1000000));
      const id = crypto.randomUUID();
      await adminDb.collection("photoboothContractCodes").doc(id).set({ email, codeHash: hash(code), verified: false, expiresAt: new Date(Date.now() + 15 * 60 * 1000), createdAt: admin.firestore.FieldValue.serverTimestamp() });
      if (!process.env.RESEND_API_KEY) return NextResponse.json({ error: "L’envoi des e-mails n’est pas configuré." }, { status: 503 });
      const emailResult = await resend.emails.send({ from: "PartyLens <contact@partylens.fr>", replyTo: "contact@partylens.fr", to: [email], subject: "Votre code de validation du contrat PartyLens", html: `<div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;padding:28px;color:#241421"><h2 style="color:#B85B83">Validation de votre contrat photobooth</h2><p>Votre code de validation est :</p><p style="font-size:32px;font-weight:bold;letter-spacing:8px;color:#D080A0">${code}</p><p>Ce code est valable 15 minutes. Si vous n’êtes pas à l’origine de cette demande, ignorez cet e-mail.</p></div>` });
      if (emailResult?.error) { console.error("Resend contrat :", emailResult.error); return NextResponse.json({ error: "Le code n’a pas pu être envoyé. Vérifie l’adresse e-mail et le dossier indésirables, puis réessaie." }, { status: 502 }); }
      return NextResponse.json({ success: true, challengeId: id });
    }

    const challengeId = String(body.challengeId || "");
    const code = String(body.code || "");
    if (!challengeId || !/^\d{6}$/.test(code)) return NextResponse.json({ error: "Code invalide." }, { status: 400 });
    const ref = adminDb.collection("photoboothContractCodes").doc(challengeId);
    const snap = await ref.get();
    const data = snap.data();
    if (!snap.exists || !data || data.email !== email || data.verified || data.expiresAt?.toDate?.() < new Date() || data.codeHash !== hash(code)) return NextResponse.json({ error: "Code incorrect ou expiré." }, { status: 400 });
    const token = crypto.randomUUID();
    await ref.update({ verified: true, verifiedAt: admin.firestore.FieldValue.serverTimestamp(), contractToken: token, ipAddress: request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || request.headers.get("x-real-ip") || "inconnu" });
    return NextResponse.json({ success: true, contractToken: token, ipAddress: request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || request.headers.get("x-real-ip") || "inconnu" });
  } catch (error) {
    console.error("Validation contrat photobooth :", error);
    return NextResponse.json({ error: "Impossible de valider le contrat." }, { status: 500 });
  }
}
