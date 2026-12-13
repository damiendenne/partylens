import nodemailer from "nodemailer";
import { Resend } from "resend";

const OVH_SMTP_CONFIGS = [
  { host: "smtp.mail.ovh.net", port: 465, secure: true },
  { host: "ssl0.ovh.net", port: 465, secure: true },
  { host: "smtp.mail.ovh.net", port: 587, secure: false, requireTLS: true },
];

function ovhAccount(env, transport, config = OVH_SMTP_CONFIGS[0]) {
  // The mailbox credentials are shared by IMAP and SMTP on OVH. Prefer the
  // values used by the already-working mailbox connection; only fall back to
  // the legacy SMTP pair when the IMAP pair is absent.
  const user = (env.OVH_IMAP_USER || env.OVH_SMTP_USER)?.trim();
  // Retirer les retours à la ligne du copier-coller sans modifier les espaces du mot de passe.
  const pass = (env.OVH_IMAP_PASSWORD || env.OVH_SMTP_PASSWORD)?.replace(/[\r\n]+$/, "");
  if (!user || !pass || !/^[^\s@]+@partylens\.fr$/i.test(user)) return null;
  const client = transport({
    ...config,
    auth: { user, pass }, connectionTimeout: 8000, greetingTimeout: 8000, socketTimeout: 12000,
    disableFileAccess: true, disableUrlAccess: true,
  });
  return { client, user };
}

export async function verifyContractSmtp(env = process.env, transport = nodemailer.createTransport) {
  let account = ovhAccount(env, transport);
  if (!account) return "missing";
  let authFailure = false;
  for (const config of OVH_SMTP_CONFIGS) {
    try {
      account = ovhAccount(env, transport, config);
      if (await account.client.verify()) return "ok";
    } catch (error) {
      if (error.code === "EAUTH" || error.responseCode === 535) authFailure = true;
    }
  }
  return authFailure ? "auth" : "unavailable";
}

export async function sendContractMail(email, code, env = process.env, transport = nodemailer.createTransport, Provider = Resend) {
  const subject = "Code de validation du contrat photobooth PartyLens";
  const text = `Votre code de validation PartyLens est ${code}. Il est valable 15 minutes. Si vous n’avez pas demandé ce code, ignorez cet e-mail.`;
  const message = { to: [email], subject, text, replyTo: "contact@partylens.fr" };
  const brevoKey = env.BREVO_API_KEY?.trim();
  if (brevoKey) {
    try {
      const response = await fetch("https://api.brevo.com/v3/smtp/email", {
        method: "POST",
        headers: { "api-key": brevoKey, "content-type": "application/json", accept: "application/json" },
        body: JSON.stringify({
          sender: { name: "PartyLens", email: "contact@partylens.fr" },
          to: [{ email }], subject, textContent: text, replyTo: { email: "contact@partylens.fr" },
        }),
      });
      if (response.ok) return "brevo";
      console.error("Contrat : Brevo a refusé l’envoi", response.status, await response.text());
    } catch (error) {
      console.error("Contrat : erreur Brevo", error.name, error.message);
    }
  }
  const key = env.RESEND_API_KEY?.trim();
  if (!key) return null;
  try {
    const result = await new Provider(key).emails.send({
      ...message, from: "PartyLens <contact@partylens.fr>",
    });
    if (result.data?.id && !result.error) return "resend";
    const detail = result.error?.message || result.error?.name || "réponse invalide";
    console.error("Contrat : Resend a refusé l’envoi", result.error?.name, result.error?.statusCode, detail);
    console.warn("Contrat : bascule vers SMTP OVH après refus Resend", detail);
  } catch (error) {
    console.error("Contrat : erreur Resend", error.name, error.statusCode, error.message);
    console.warn("Contrat : bascule vers SMTP OVH après erreur Resend");
  }
  const first = ovhAccount(env, transport);
  if (!first) return null;
  for (const config of OVH_SMTP_CONFIGS) {
    try {
      const account = ovhAccount(env, transport, config);
      const result = await account.client.sendMail({ ...message, from: { name: "PartyLens", address: account.user } });
      if (result.accepted?.length) return "ovh";
    } catch (error) {
      console.error("Contrat : échec SMTP OVH", config.host, config.port, error.code, error.responseCode);
    }
  }
  return null;
}

export async function sendTransactionalMail({ to, subject, html, attachments = [] }, env = process.env) {
  const resendKey = env.RESEND_API_KEY?.trim();
  if (resendKey) {
    try {
      const result = await new Resend(resendKey).emails.send({
        from: "PartyLens <contact@partylens.fr>",
        to: [to],
        subject,
        html,
        replyTo: "contact@partylens.fr",
        attachments: attachments.map(file => ({ filename: file.name, content: Buffer.from(file.content, "base64"), contentType: file.contentType || "application/pdf" })),
      });
      if (result.data?.id && !result.error) {
        console.info("Confirmation paiement Resend acceptée", { to, id: result.data.id });
        return "resend";
      }
      console.error("Confirmation paiement Resend refusée", result.error?.statusCode, result.error?.message);
    } catch (error) {
      console.error("Confirmation paiement Resend erreur", error.name, error.statusCode, error.message);
    }
  }
  const brevoKey = env.BREVO_API_KEY?.trim();
  if (brevoKey) {
    const response = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: { "api-key": brevoKey, "content-type": "application/json", accept: "application/json" },
      body: JSON.stringify({ sender: { name: "PartyLens", email: "contact@partylens.fr" }, to: [{ email: to }], subject, htmlContent: html, replyTo: { email: "contact@partylens.fr" }, attachment: attachments.map(file => ({ name: file.name, content: file.content })) }),
    });
    if (response.ok) return "brevo";
    console.error("Confirmation paiement Brevo", response.status, await response.text());
  }
  return null;
}
