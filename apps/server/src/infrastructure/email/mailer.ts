import nodemailer, { type Transporter } from 'nodemailer';
import type { Logger } from 'pino';
import type { AppConfig } from '../../config/env.js';

export interface MailMessage {
  to: string;
  subject: string;
  text: string;
  html: string;
}

export interface Mailer {
  send(message: MailMessage): Promise<void>;
}

export function createSmtpMailer(config: AppConfig, logger?: Logger): Mailer {
  const transporter: Transporter = nodemailer.createTransport({
    host: config.smtp.host,
    port: config.smtp.port,
    secure: config.smtp.port === 465,
    auth: config.smtp.user ? { user: config.smtp.user, pass: config.smtp.password } : undefined,
  });
  return {
    async send(message) {
      try {
        await transporter.sendMail({ from: config.smtp.from, ...message });
      } catch (error) {
        // Jangan log isi pesan: berisi link bertoken.
        logger?.error({ to: message.to, subject: message.subject }, 'gagal mengirim email');
        throw error;
      }
    },
  };
}

export function verificationEmail(appBaseUrl: string, token: string): MailMessage {
  const link = `${appBaseUrl}/verifikasi-email?token=${encodeURIComponent(token)}`;
  return {
    to: '',
    subject: 'Verifikasi email Perpustakaan Kampus',
    text: `Verifikasi akun Anda: ${link}\nLink hanya dapat digunakan sekali.`,
    html: `<p>Verifikasi akun Anda: <a href="${link}">${link}</a></p>`,
  };
}

export function passwordResetEmail(appBaseUrl: string, token: string): MailMessage {
  const link = `${appBaseUrl}/reset-password?token=${encodeURIComponent(token)}`;
  return {
    to: '',
    subject: 'Reset password Perpustakaan Kampus',
    text: `Reset password Anda: ${link}\nJika Anda tidak meminta reset, abaikan email ini.`,
    html: `<p>Reset password Anda: <a href="${link}">${link}</a></p>`,
  };
}
