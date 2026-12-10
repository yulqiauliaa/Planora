import nodemailer, { type Transporter } from 'nodemailer';
import { ApiError } from './errors';

export async function createVerifiedMailTransport(): Promise<Transporter> {
  const user = process.env.SMTP_USER?.trim();
  const password = process.env.SMTP_APP_PASSWORD?.replace(/\s/g, '');
  const port = Number(process.env.SMTP_PORT || 587);

  if (!user || !password) {
    throw new ApiError(503, 'EMAIL_NOT_CONFIGURED', 'Layanan email belum dikonfigurasi.');
  }
  if (!Number.isInteger(port) || ![465, 587].includes(port)) {
    throw new ApiError(503, 'EMAIL_NOT_CONFIGURED', 'SMTP_PORT harus 465 atau 587.');
  }

  const transport = nodemailer.createTransport({
    host: process.env.SMTP_HOST?.trim() || 'smtp.gmail.com',
    port,
    secure: port === 465,
    auth: { user, pass: password },
  });

  try {
    await transport.verify();
    return transport;
  } catch (error) {
    transport.close();
    console.error('Password recovery mail transport verification failed:', error);
    throw new ApiError(503, 'EMAIL_UNAVAILABLE', 'Layanan email tidak dapat dihubungi.');
  }
}

export async function sendPasswordResetEmail(
  transport: Transporter,
  email: string,
  resetUrl: string,
): Promise<void> {
  const user = process.env.SMTP_USER?.trim();
  const from = process.env.SMTP_FROM?.trim() || user;
  if (!user || !from) {
    throw new ApiError(503, 'EMAIL_NOT_CONFIGURED', 'Alamat pengirim email belum dikonfigurasi.');
  }

  await transport.sendMail({
    from,
    to: email,
    subject: 'Atur ulang kata sandi Planora',
    text: `Gunakan tautan berikut untuk mengatur ulang kata sandi Planora. Tautan berlaku selama 1 jam:\n\n${resetUrl}\n\nJika Anda tidak meminta perubahan ini, abaikan email ini.`,
    html: `<p>Gunakan tautan berikut untuk mengatur ulang kata sandi Planora. Tautan berlaku selama 1 jam:</p><p><a href="${resetUrl}">Atur ulang kata sandi</a></p><p>Jika Anda tidak meminta perubahan ini, abaikan email ini.</p>`,
  });
}
