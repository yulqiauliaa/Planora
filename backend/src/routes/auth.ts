import { Router } from 'express';
import bcrypt from 'bcrypt';
import { UserRole } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { ApiError, conflict, badRequest } from '../lib/errors';
import { requiredString } from '../lib/validation';
import { authenticate, requireAuth, signAccessToken } from '../middleware/authenticate';

const router = Router();
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const publicUser = (user: { id: string; name: string; email: string; role: UserRole }) => user;

router.post('/register', async (req, res, next) => {
  try {
    const name = requiredString(req.body?.name, 'Nama', 100);
    const email = requiredString(req.body?.email, 'Email', 254).toLowerCase();
    const password = req.body?.password;

    if (!emailPattern.test(email)) throw badRequest('Format email tidak valid.');
    if (
      typeof password !== 'string'
      || password.length < 8
      || Buffer.byteLength(password, 'utf8') > 72
    ) {
      throw badRequest('Kata sandi harus memiliki 8 sampai 72 karakter.');
    }

    const existing = await prisma.user.findUnique({ where: { email }, select: { id: true } });
    if (existing) throw conflict('Email sudah terdaftar.');

    const passwordHash = await bcrypt.hash(password, 12);
    const user = await prisma.user.create({
      data: { name, email, passwordHash, role: UserRole.TEAM_MEMBER },
      select: { id: true, name: true, email: true, role: true },
    });

    res.status(201).json({
      data: {
        accessToken: signAccessToken(user.id),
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

router.post('/login', async (req, res, next) => {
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
        accessToken: signAccessToken(user.id),
        tokenType: 'Bearer',
        expiresIn: 3600,
        user: publicUser(user),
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
      select: { id: true, name: true, email: true, role: true },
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
