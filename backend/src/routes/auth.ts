import { Router } from 'express';
import bcrypt from 'bcrypt';
import { rateLimit } from 'express-rate-limit';
import type { Transporter } from 'nodemailer';
import { prisma } from '../lib/prisma';
import { ApiError, conflict, badRequest } from '../lib/errors';
import { requiredString } from '../lib/validation';
import { authenticate, requireAuth, signAccessToken } from '../middleware/authenticate';
import { createVerifiedMailTransport, sendPasswordResetEmail } from '../lib/mailer';
import { createPasswordResetToken, hashPasswordResetToken } from '../lib/password-reset';

const router = Router();
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const publicUser = ({ id, name, email }: { id: string; name: string; email: string }) => ({
  id,
  name,
  email,
});
const authRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: { code: 'RATE_LIMITED', message: 'Terlalu banyak percobaan. Coba lagi nanti.' } },
});
const resetRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: { code: 'RATE_LIMITED', message: 'Terlalu banyak permintaan. Coba lagi nanti.' } },
});

/**
 * @openapi
 * tags:
 *   - name: Authentication
 *     description: Registration, login, account profile, and password recovery
 * /api/auth/register:
 *   post:
 *     tags: [Authentication]
 *     summary: Register an account
 *     security: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [name, email, password]
 *             properties:
 *               name: { type: string, maxLength: 100 }
 *               email: { type: string, format: email }
 *               password: { type: string, minLength: 8, maxLength: 72 }
 *     responses:
 *       '201': { description: Account created and access token returned }
 *       '400': { description: Invalid registration data }
 *       '409': { description: Email is already registered }
 *       '429': { description: Registration rate limit reached }
 * /api/auth/login:
 *   post:
 *     tags: [Authentication]
 *     summary: Sign in and receive an access token
 *     security: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [email, password]
 *             properties:
 *               email: { type: string, format: email }
 *               password: { type: string }
 *     responses:
 *       '200': { description: Authenticated user and access token returned }
 *       '400': { description: Invalid request data }
 *       '401': { description: Email or password is incorrect }
 *       '429': { description: Login rate limit reached }
 * /api/auth/forgot-password:
 *   post:
 *     tags: [Authentication]
 *     summary: Request a password reset email
 *     security: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [email]
 *             properties:
 *               email: { type: string, format: email }
 *     responses:
 *       '202': { description: Recovery request accepted }
 *       '400': { description: Invalid email }
 *       '429': { description: Password recovery rate limit reached }
 *       '502': { description: Recovery email could not be delivered }
 *       '503': { description: Email service is not configured }
 * /api/auth/reset-password:
 *   post:
 *     tags: [Authentication]
 *     summary: Reset a password using a one-time token
 *     security: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [token, password]
 *             properties:
 *               token: { type: string }
 *               password: { type: string, minLength: 8, maxLength: 72 }
 *     responses:
 *       '200': { description: Password reset completed }
 *       '400': { description: Invalid or expired reset token }
 *       '429': { description: Password recovery rate limit reached }
 * /api/auth/me:
 *   get:
 *     tags: [Authentication]
 *     summary: Get the authenticated user's profile
 *     responses:
 *       '200': { description: User profile returned }
 *       '401': { description: Authentication required }
 *   patch:
 *     tags: [Authentication]
 *     summary: Update the authenticated user's name
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [name]
 *             properties:
 *               name: { type: string, maxLength: 100 }
 *     responses:
 *       '200': { description: Profile updated }
 *       '400': { description: Invalid name }
 *       '401': { description: Authentication required }
 * /api/auth/password:
 *   patch:
 *     tags: [Authentication]
 *     summary: Change the authenticated user's password
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [currentPassword, newPassword]
 *             properties:
 *               currentPassword: { type: string }
 *               newPassword: { type: string, minLength: 8, maxLength: 72 }
 *     responses:
 *       '200': { description: Password changed and a new access token returned }
 *       '400': { description: Current password or new password is invalid }
 *       '401': { description: Authentication required }
 * /api/auth/logout:
 *   post:
 *     tags: [Authentication]
 *     summary: End the current client session
 *     responses:
 *       '204': { description: Session ended }
 *       '401': { description: Authentication required }
 */
function passwordValue(value: unknown, label: string): string {
  if (
    typeof value !== 'string'
    || value.length < 8
    || Buffer.byteLength(value, 'utf8') > 72
  ) {
    throw badRequest(`${label} harus memiliki 8 sampai 72 karakter.`);
  }
  return value;
}

router.post('/register', authRateLimit, async (req, res, next) => {
  try {
    const name = requiredString(req.body?.name, 'Nama', 100);
    const email = requiredString(req.body?.email, 'Email', 254).toLowerCase();
    const password = passwordValue(req.body?.password, 'Kata sandi');

    if (!emailPattern.test(email)) throw badRequest('Format email tidak valid.');

    const existing = await prisma.user.findUnique({ where: { email }, select: { id: true } });
    if (existing) throw conflict('Email sudah terdaftar.');

    const passwordHash = await bcrypt.hash(password, 12);
    const user = await prisma.user.create({
      data: { name, email, passwordHash },
      select: { id: true, name: true, email: true, sessionVersion: true },
    });

    res.status(201).json({
      data: {
        accessToken: signAccessToken(user.id, user.sessionVersion),
        tokenType: 'Bearer',
        expiresIn: 3600,
        user: publicUser(user),
      },
    });
  } catch (error) {
    if (
      typeof error === 'object'
      && error !== null
      && 'code' in error
      && error.code === 'P2002'
    ) {
      next(conflict('Email sudah terdaftar.'));
      return;
    }
    next(error);
  }
});

router.post('/forgot-password', resetRateLimit, async (req, res, next) => {
  let transport: Transporter | undefined;
  try {
    const email = requiredString(req.body?.email, 'Email', 254).toLowerCase();
    if (!emailPattern.test(email)) throw badRequest('Format email tidak valid.');
    const frontendUrl = process.env.FRONTEND_URL?.trim();
    if (!frontendUrl) {
      throw new ApiError(503, 'EMAIL_NOT_CONFIGURED', 'FRONTEND_URL belum dikonfigurasi.');
    }

    let resetBaseUrl: URL;
    try {
      resetBaseUrl = new URL(frontendUrl);
      if (!['http:', 'https:'].includes(resetBaseUrl.protocol)) throw new Error('Unsupported protocol');
    } catch {
      throw new ApiError(503, 'EMAIL_NOT_CONFIGURED', 'FRONTEND_URL tidak valid.');
    }

    transport = await createVerifiedMailTransport();
    const user = await prisma.user.findUnique({
      where: { email },
      select: { id: true, email: true },
    });

    if (user) {
      const reset = createPasswordResetToken();
      await prisma.passwordResetToken.deleteMany({ where: { userId: user.id } });
      const record = await prisma.passwordResetToken.create({
        data: {
          userId: user.id,
          tokenHash: reset.tokenHash,
          expiresAt: reset.expiresAt,
        },
      });
      const resetUrl = new URL('/reset-password', resetBaseUrl);
      resetUrl.searchParams.set('token', reset.token);
      try {
        await sendPasswordResetEmail(transport, user.email, resetUrl.toString());
      } catch (error) {
        await prisma.passwordResetToken.deleteMany({ where: { id: record.id } });
        console.error('Password recovery email delivery failed:', error);
        throw new ApiError(502, 'EMAIL_DELIVERY_FAILED', 'Email pemulihan gagal dikirim. Coba lagi nanti.');
      }
    }

    res.status(202).json({
      message: 'Jika email terdaftar, tautan pemulihan akan dikirim.',
    });
  } catch (error) {
    next(error);
  } finally {
    transport?.close();
  }
});

router.post('/reset-password', resetRateLimit, async (req, res, next) => {
  try {
    const token = requiredString(req.body?.token, 'Token pemulihan', 128);
    const password = passwordValue(req.body?.password, 'Kata sandi baru');
    const tokenHash = hashPasswordResetToken(token);
    const now = new Date();
    const reset = await prisma.passwordResetToken.findUnique({
      where: { tokenHash },
      select: { id: true, userId: true, expiresAt: true },
    });

    if (!reset || reset.expiresAt <= now) {
      throw badRequest('Tautan pemulihan tidak valid atau sudah kedaluwarsa.');
    }

    const passwordHash = await bcrypt.hash(password, 12);
    await prisma.$transaction(async (transaction) => {
      const consumed = await transaction.passwordResetToken.deleteMany({
        where: { id: reset.id, expiresAt: { gt: now } },
      });
      if (consumed.count !== 1) {
        throw badRequest('Tautan pemulihan tidak valid atau sudah kedaluwarsa.');
      }
      await transaction.user.update({
        where: { id: reset.userId },
        data: { passwordHash, sessionVersion: { increment: 1 } },
      });
      await transaction.passwordResetToken.deleteMany({ where: { userId: reset.userId } });
    });

    res.json({ message: 'Kata sandi berhasil diubah. Silakan masuk kembali.' });
  } catch (error) {
    next(error);
  }
});

router.post('/login', authRateLimit, async (req, res, next) => {
  try {
    const email = requiredString(req.body?.email, 'Email', 254).toLowerCase();
    const password = req.body?.password;
    if (typeof password !== 'string' || password.length === 0) {
      throw badRequest('Kata sandi wajib diisi.');
    }

    const user = await prisma.user.findUnique({ where: { email } });
    const validPassword = user ? await bcrypt.compare(password, user.passwordHash) : false;
    if (!user || !validPassword) {
      throw new ApiError(401, 'UNAUTHORIZED', 'Email atau kata sandi tidak benar.');
    }

    res.json({
      data: {
        accessToken: signAccessToken(user.id, user.sessionVersion),
        tokenType: 'Bearer',
        expiresIn: 3600,
        user: publicUser(user),
      },
    });
  } catch (error) {
    next(error);
  }
});

router.patch('/me', authenticate, async (req, res, next) => {
  try {
    const { userId } = requireAuth(req);
    const name = requiredString(req.body?.name, 'Nama', 100);
    const user = await prisma.user.update({
      where: { id: userId },
      data: { name },
      select: { id: true, name: true, email: true },
    });
    res.json({ data: publicUser(user) });
  } catch (error) {
    next(error);
  }
});

router.patch('/password', authenticate, async (req, res, next) => {
  try {
    const { userId } = requireAuth(req);
    const currentPassword = req.body?.currentPassword;
    if (
      typeof currentPassword !== 'string'
      || currentPassword.length === 0
      || Buffer.byteLength(currentPassword, 'utf8') > 72
    ) {
      throw badRequest('Kata sandi saat ini wajib diisi.');
    }
    const newPassword = passwordValue(req.body?.newPassword, 'Kata sandi baru');
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user || !(await bcrypt.compare(currentPassword, user.passwordHash))) {
      throw new ApiError(400, 'INVALID_PASSWORD', 'Kata sandi saat ini tidak benar.');
    }
    if (await bcrypt.compare(newPassword, user.passwordHash)) {
      throw badRequest('Kata sandi baru harus berbeda dari kata sandi saat ini.');
    }

    const passwordHash = await bcrypt.hash(newPassword, 12);
    const updated = await prisma.user.update({
      where: { id: userId },
      data: { passwordHash, sessionVersion: { increment: 1 } },
      select: { id: true, name: true, email: true, sessionVersion: true },
    });
    res.json({
      data: {
        accessToken: signAccessToken(updated.id, updated.sessionVersion),
        tokenType: 'Bearer',
        expiresIn: 3600,
        user: publicUser(updated),
      },
    });
  } catch (error) {
    next(error);
  }
});

router.get('/me', authenticate, async (req, res, next) => {
  try {
    const { userId } = requireAuth(req);
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, name: true, email: true },
    });
    if (!user) throw new ApiError(401, 'UNAUTHORIZED', 'Akun tidak ditemukan.');
    res.json({ data: user });
  } catch (error) {
    next(error);
  }
});

router.post('/logout', authenticate, (_req, res) => {
  res.status(204).end();
});

export default router;
