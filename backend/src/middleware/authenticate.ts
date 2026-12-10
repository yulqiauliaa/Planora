import type { RequestHandler } from 'express';
import jwt, { type JwtPayload } from 'jsonwebtoken';
import { UserRole } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { ApiError } from '../lib/errors';

function jwtSecret(): string {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error('JWT_SECRET harus diatur dan memiliki minimal 32 karakter.');
  }
  return secret;
}

export function signAccessToken(userId: string, sessionVersion: number): string {
  return jwt.sign({ sessionVersion }, jwtSecret(), { subject: userId, expiresIn: '60m' });
}

export const authenticate: RequestHandler = async (req, _res, next) => {
  try {
    const authorization = req.header('authorization');
    const [scheme, token] = authorization?.split(' ') ?? [];
    if (scheme !== 'Bearer' || !token) {
      throw new ApiError(401, 'UNAUTHORIZED', 'Token autentikasi diperlukan.');
    }

    let payload: JwtPayload;
    try {
      const verified = jwt.verify(token, jwtSecret());
      if (typeof verified === 'string' || typeof verified.sub !== 'string') {
        throw new Error('Invalid JWT subject');
      }
      payload = verified;
    } catch {
      throw new ApiError(401, 'UNAUTHORIZED', 'Token tidak valid atau telah kedaluwarsa.');
    }

    const user = await prisma.user.findUnique({
      where: { id: payload.sub },
      select: { id: true, role: true, sessionVersion: true },
    });
    if (
      !user
      || !Object.values(UserRole).includes(user.role)
      || payload.sessionVersion !== user.sessionVersion
    ) {
      throw new ApiError(401, 'UNAUTHORIZED', 'Akun tidak ditemukan atau tidak aktif.');
    }

    req.auth = { userId: user.id, role: user.role };
    next();
  } catch (error) {
    next(error);
  }
};

export function requireAuth(req: Express.Request): NonNullable<Express.Request['auth']> {
  if (!req.auth) throw new ApiError(401, 'UNAUTHORIZED', 'Autentikasi diperlukan.');
  return req.auth;
}
