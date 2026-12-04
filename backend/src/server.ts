<<<<<<< Updated upstream
import Fastify from 'fastify';
import cors from '@fastify/cors';
import dotenv from 'dotenv';

dotenv.config();

const app = Fastify({ logger: true });

app.register(cors, { origin: true });

app.get('/api/health', async () => {
  return { status: 'ok', message: 'Backend Planora berjalan lancar' };
});

const start = async () => {
  try {
    const port = Number(process.env.PORT) || 4000;
    await app.listen({ port, host: '0.0.0.0' });
  } catch (err) {
    app.log.error(err);
    process.exit(1);
  }
};

start();
=======
import 'dotenv/config';
import app from './app';
import { prisma } from './lib/prisma';

const port = Number(process.env.PORT) || 4000;
if (!process.env.DATABASE_URL) {
  throw new Error('DATABASE_URL wajib diatur sebelum menjalankan Planora API.');
}
if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
  throw new Error('JWT_SECRET wajib diatur dengan minimal 32 karakter.');
}

const server = app.listen(port, '0.0.0.0', () => {
  console.log(`Planora API listening on port ${port}`);
});

server.on('error', (error) => {
  console.error('Failed to start Planora API:', error);
  process.exitCode = 1;
});

function shutdown() {
  server.close(() => {
    void prisma.$disconnect().then(() => process.exit(0)).catch((error: unknown) => {
      console.error('Failed to disconnect from database:', error);
      process.exit(1);
    });
  });
}

process.once('SIGINT', shutdown);
process.once('SIGTERM', shutdown);
>>>>>>> Stashed changes
