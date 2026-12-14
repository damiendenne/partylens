import { hasSignature } from "@/lib/contractSignature.mjs";
import crypto from "node:crypto";
import { adminDb, admin } from "@/lib/firebaseAdmin";
import { rateLimit } from "@/lib/rateLimit";
import { sendContractMail } from "@/lib/contractMail.mjs";
import { approved, signingData } from "../../location-photobooth/contract.mjs";

const hash = (value) => crypto.createHash("sha256").update(value).digest("hex");
const fail = (error, status = 400) => Response.json({ error }, { status });

export async function POST(request) {
  try {
    const limited = rateLimit(request, "photobooth-contract-code", 8);
    if (limited) return limited;
    const body = await request.json();
    const email = String(body.email || "").trim().toLowerCase();
    if (email.length > 254 || !/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(email)) return fail("Adresse e-mail invalide.");
    const codes = adminDb.collection("photoboothContractCodes");
    if (body.action === "send") {
      const code = String(crypto.randomInt(100000, 1000000));
      const ref = codes.doc(crypto.randomUUID());
      await ref.set({ email, codeHash: hash(code), verified: false, expiresAt: new Date(Date.now() + 900000), createdAt: admin.firestore.FieldValue.serverTimestamp() });
      const provider = await sendContractMail(email, code);
      if (!provider) {
        await ref.delete();
        return fail("Envoi du code impossible. Réessaie dans quelques instants ou contacte contact@partylens.fr.", 424);
      }
      return Response.json({ success: true, challengeId: ref.id });
    }
    const { challengeId, code, contractName, contractApproval, contractAccepted, contractSignature } = body;
    if (body.action !== "verify" || !/^[a-f0-9-]{36}$/.test(challengeId || "") || !/^\d{6}$/.test(code || "")) return fail("Code invalide.");
    if (!approved(contractApproval) || contractAccepted !== true || typeof contractName !== "string" ||
        !contractName.trim() || contractName.length > 120 || !hasSignature(contractSignature)) {
      return fail("Complète la signature, la mention « Lu et approuvé » et l’acceptation du contrat.");
    }
    const ref = codes.doc(challengeId);
    const ipAddress = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || request.headers.get("x-real-ip") || "inconnu";
    const contractToken = crypto.randomUUID();
    const verifiedAt = new Date();
    const verification = await adminDb.runTransaction(async tx => {
      const data = (await tx.get(ref)).data();
      if (!data || data.email !== email || data.verified || !(data.expiresAt?.toMillis() > Date.now())) return 'invalid';
      const attempts = Number(data.verificationAttempts || 0);
      if (attempts >= 5) return 'locked';
      if (data.codeHash !== hash(String(code))) {
        tx.update(ref, { verificationAttempts: attempts + 1 });
        return attempts + 1 >= 5 ? 'locked' : 'invalid';
      }
      tx.update(ref, { verified: true, verifiedAt, contractToken, ipAddress, fingerprint: hash(signingData(body)) });
      return 'verified';
    });
    if (verification === 'locked') return fail("Trop de tentatives. Demande un nouveau code de validation.", 429);
    if (verification !== 'verified') return fail("Code incorrect ou expiré. Utilise le dernier code reçu.");
    return Response.json({ success: true, contractToken, verifiedAt: verifiedAt.toISOString() });
  } catch (error) {
    console.error("Validation contrat photobooth", error.name, error.code);
    return fail("Le service de validation est indisponible. Réessaie dans quelques instants.", 500);
  }
}
