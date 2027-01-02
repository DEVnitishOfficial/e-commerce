import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import nodemailer from "nodemailer";
import env from "./env.ts";

// Sends emails over SMTP, which every email service offers. So changing the service is only a change of settings.

type Mail = {
  /** Stays the same when it is sent again. */
  id: string;
  kind: string;
  to: string;
  subject: string;
  html: string;
  text: string;
};

// These ports are encrypted from the first byte. All others start in plain text and then switch.
const ENCRYPTED_PORTS = [465, 2465];
const isLocal = env.SMTP_HOST === "127.0.0.1" || env.SMTP_HOST === "localhost";

const transport = env.SMTP_HOST
  ? nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: ENCRYPTED_PORTS.includes(env.SMTP_PORT),
      // Never send a password or a secret link in plain text over the internet.
      requireTLS: !isLocal,
      ...(env.SMTP_USER && { auth: { user: env.SMTP_USER, pass: env.SMTP_PASSWORD } }),
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 20_000,
    })
  : null;

const FOLDER = env.EMAIL_FOLDER ?? fileURLToPath(new URL("../../emails/", import.meta.url));

// Without an email service, each email becomes two files: one for the browser, and one with only the text.
const saveAsFile = async ({ id, kind, to, subject, html, text }: Mail) => {
  await mkdir(FOLDER, { recursive: true });
  const time = new Date().toISOString().replace(/[:.]/g, "-");
  // The end of the id keeps two emails of the same moment apart.
  const name = path.join(FOLDER, `${time}-${id.slice(-6)}-${kind.toLowerCase()}`);
  await writeFile(`${name}.html`, html);
  await writeFile(`${name}.txt`, `To: ${to}\nSubject: ${subject}\n\n${text}\n`);
  if (env.NODE_ENV === "development") console.log(`An email was saved as ${name}.html`);
};

const sendMail = async (mail: Mail) => {
  // A live server does not start without these settings, see env.ts.
  if (!transport || !env.EMAIL_FROM) return saveAsFile(mail);
  const { id, to, subject, html, text } = mail;
  await transport.sendMail({
    from: { name: env.SHOP_NAME, address: env.EMAIL_FROM },
    to,
    replyTo: env.SHOP_EMAIL,
    subject,
    html,
    text,
    // If the server stops right after sending, it is sent again. With the same id, many services and mail
    // programs show it only once.
    messageId: `<${id}@${env.EMAIL_FROM.split("@")[1]}>`,
    headers: { "Resend-Idempotency-Key": id, "Auto-Submitted": "auto-generated" },
  });
};

export { sendMail };
