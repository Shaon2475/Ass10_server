import nodemailer from 'nodemailer';
import { HttpError } from '../../utils/http.js';
export async function submit({ name, email, message } = {}) {
  if (!name || !/^\S+@\S+\.\S+$/.test(email || '') || !message || message.length < 10) throw new HttpError(400, 'Please fill all fields correctly');
  if (!process.env.SMTP_HOST) { console.log('Contact message (SMTP not configured)', { name, email, message }); return { ok: true }; }
  const t = nodemailer.createTransport({ host: process.env.SMTP_HOST, port: +process.env.SMTP_PORT || 587, auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } });
  await t.sendMail({ from: process.env.SMTP_USER, to: process.env.CONTACT_TO || process.env.SMTP_USER, replyTo: email, subject: `PixelMart contact from ${name}`, text: message });
  return { ok: true };
}
