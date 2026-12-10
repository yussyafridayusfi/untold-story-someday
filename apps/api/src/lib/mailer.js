import nodemailer from 'nodemailer';
import { env } from '../config.js';

// Sends through SMTP when SMTP_HOST is set. Without it, nothing leaves the machine: in development
// each email is printed to the terminal (so the verification link can be clicked from there), and in
// tests it's kept in `outbox` for the tests to read.
const transport = env.SMTP_HOST
  ? nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: env.SMTP_SECURE,
      auth: env.SMTP_USER ? { user: env.SMTP_USER, pass: env.SMTP_PASS } : undefined,
    })
  : null;

/** Emails "sent" while no SMTP server is configured, newest last. */
export const outbox = [];

export async function sendMail({ to, subject, text, html }) {
  if (transport) {
    await transport.sendMail({ from: env.MAIL_FROM, to, subject, text, html });
    return;
  }
  outbox.push({ to, subject, text });
  if (env.NODE_ENV !== 'test') {
    console.log(`\n[mail] (SMTP_HOST not set, not sent)\nTo: ${to}\nSubject: ${subject}\n\n${text}\n`);
  }
}
