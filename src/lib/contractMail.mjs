import nodemailer from "nodemailer";
import { Resend } from "resend";

export async function sendContractMail(email, code, env = process.env, transport = nodemailer.createTransport, Provider = Resend) {
  const subject = "Code de validation du contrat photobooth PartyLens";
  const text = `Votre code de validation PartyLens est ${code}. Il est valable 15 minutes. Si vous n’avez pas demandé ce code, ignorez cet e-mail.`;
  const message = { to: [email], subject, text, replyTo: "contact@partylens.fr" };
  if (env.RESEND_API_KEY) {
    try {
      const result = await new Provider(env.RESEND_API_KEY).emails.send({
        ...message, from: "PartyLens <contact@partylens.fr>",
      });
      if (result.data?.id && !result.error) return "resend";
      console.warn("Contrat : envoi Resend refusé", result.error?.name, result.error?.statusCode);
    } catch (error) {
      console.warn("Contrat : service Resend indisponible", error.name);
    }
  }
  // MX Plan et Zimbra OVH utilisent le compte de messagerie pour SMTP et IMAP.
  const user = env.OVH_SMTP_USER || env.OVH_IMAP_USER;
  const pass = env.OVH_SMTP_USER ? env.OVH_SMTP_PASSWORD : env.OVH_IMAP_PASSWORD;
  if (!user || !pass || !/^[^\s@]+@partylens\.fr$/i.test(user)) return null;
  try {
    const client = transport({
      host: "smtp.mail.ovh.net", port: 465, secure: true,
      auth: { user, pass }, connectionTimeout: 8000, greetingTimeout: 8000, socketTimeout: 12000,
      disableFileAccess: true, disableUrlAccess: true,
    });
    const result = await client.sendMail({ ...message, from: { name: "PartyLens", address: user } });
    return result.accepted?.length ? "ovh" : null;
  } catch (error) {
    console.error("Contrat : échec SMTP OVH", error.code, error.responseCode);
    return null;
  }
}
