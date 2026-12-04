import type { ErrorRequestHandler, Response } from 'express';
import { Prisma } from '@prisma/client';

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

export function sendError(res: Response, error: unknown): void {
  if (error instanceof ApiError) {
    res.status(error.status).json({
      error: { code: error.code, message: error.message },
    });
    return;
  }

  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === 'P2002') {
      res.status(409).json({
        error: { code: 'CONFLICT', message: 'Data tersebut sudah terdaftar.' },
      });
      return;
    }

    if (error.code === 'P2025') {
      res.status(404).json({
        error: { code: 'NOT_FOUND', message: 'Data tidak ditemukan.' },
      });
      return;
    }
  }

  console.error(error);
  res.status(500).json({
    error: { code: 'INTERNAL_SERVER_ERROR', message: 'Terjadi kesalahan pada server.' },
  });
}

export const errorHandler: ErrorRequestHandler = (error, _req, res, _next) => {
  if (error instanceof SyntaxError && 'status' in error && error.status === 400) {
    res.status(400).json({
      error: { code: 'INVALID_JSON', message: 'Format JSON request tidak valid.' },
    });
    return;
  }

  if (
    typeof error === 'object'
    && error !== null
    && 'type' in error
    && error.type === 'entity.too.large'
  ) {
    res.status(413).json({
      error: { code: 'PAYLOAD_TOO_LARGE', message: 'Ukuran request melebihi batas.' },
    });
    return;
  }

  sendError(res, error);
};

export function badRequest(message: string): ApiError {
  return new ApiError(400, 'VALIDATION_ERROR', message);
}

export function forbidden(message = 'Aksi ini tidak diizinkan.'): ApiError {
  return new ApiError(403, 'FORBIDDEN', message);
}

export function notFound(message = 'Data tidak ditemukan.'): ApiError {
  return new ApiError(404, 'NOT_FOUND', message);
}

export function conflict(message: string): ApiError {
  return new ApiError(409, 'CONFLICT', message);
}
