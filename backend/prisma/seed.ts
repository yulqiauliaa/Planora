import 'dotenv/config';
import bcrypt from 'bcrypt';
import { UserRole } from '@prisma/client';
import { prisma } from '../src/lib/prisma';

async function seedManager() {
  const email = process.env.SEED_MANAGER_EMAIL?.trim().toLowerCase();
  const password = process.env.SEED_MANAGER_PASSWORD;
  const name = process.env.SEED_MANAGER_NAME?.trim() || 'Planora Manager';

  if (!email || !password || password.length < 12 || Buffer.byteLength(password, 'utf8') > 72) {
    throw new Error('Atur SEED_MANAGER_EMAIL dan SEED_MANAGER_PASSWORD (12-72 byte) sebelum menjalankan seed.');
  }

  const passwordHash = await bcrypt.hash(password, 12);
  const manager = await prisma.user.upsert({
    where: { email },
    update: { name, passwordHash, role: UserRole.PROJECT_MANAGER },
    create: { name, email, passwordHash, role: UserRole.PROJECT_MANAGER },
    select: { id: true, email: true, role: true },
  });
  console.log(`Seeded manager account: ${manager.email} (${manager.role})`);
}

seedManager()
  .catch((error: unknown) => {
    console.error('Failed to seed manager account:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
