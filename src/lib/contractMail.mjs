import nodemailer from "nodemailer";
import { Resend } from "resend";

function ovhAccount(env, transport) {
  // The mailbox credentials are shared by IMAP and SMTP on OVH. Prefer the
  // values used by the already-working mailbox connection; only fall back to
  // the legacy SMTP pair when the IMAP pair is absent.
  const user = (env.OVH_IMAP_USER || env.OVH_SMTP_USER)?.trim();
  // Retirer les retours à la ligne du copier-coller sans modifier les espaces du mot de passe.
  const pass = (env.OVH_IMAP_PASSWORD || env.OVH_SMTP_PASSWORD)?.replace(/[\r\n]+$/, "");
  if (!user || !pass || !/^[^\s@]+@partylens\.fr$/i.test(user)) return null;
  const client = transport({
    host: "smtp.mail.ovh.net", port: 465, secure: true,
    auth: { user, pass }, connectionTimeout: 8000, greetingTimeout: 8000, socketTimeout: 12000,
    disableFileAccess: true, disableUrlAccess: true,
  });
  return { client, user };
}

export async function verifyContractSmtp(env = process.env, transport = nodemailer.createTransport) {
  try {
    const account = ovhAccount(env, transport);
    if (!account) return "missing";
    return await account.client.verify() ? "ok" : "unavailable";
  } catch (error) {
    return error.code === "EAUTH" || error.responseCode === 535 ? "auth" : "unavailable";
  }
}

export async function sendContractMail(email, code, env = process.env, transport = nodemailer.createTransport, Provider = Resend) {
  const subject = "Code de validation du contrat photobooth PartyLens";
  const text = `Votre code de validation PartyLens est ${code}. Il est valable 15 minutes. Si vous n’avez pas demandé ce code, ignorez cet e-mail.`;
  const message = { to: [email], subject, text, replyTo: "contact@partylens.fr" };
  const key = env.RESEND_API_KEY?.trim();
  if (key) {
    try {
      const result = await new Provider(key).emails.send({
        ...message, from: "PartyLens <contact@partylens.fr>",
      });
      if (result.data?.id && !result.error) return "resend";
      console.warn("Contrat : envoi Resend refusé", result.error?.name, result.error?.statusCode);
    } catch (error) {
      console.warn("Contrat : service Resend indisponible", error.name);
    }
  }
  try {
    const account = ovhAccount(env, transport);
    if (!account) return null;
    const { client, user } = account;
    const result = await client.sendMail({ ...message, from: { name: "PartyLens", address: user } });
    return result.accepted?.length ? "ovh" : null;
  } catch (error) {
    console.error("Contrat : échec SMTP OVH", error.code, error.responseCode);
    return null;
  }
}
