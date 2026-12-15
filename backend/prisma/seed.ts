import 'dotenv/config';
import bcrypt from 'bcrypt';
import { ProjectRole } from '@prisma/client';
import { prisma } from '../src/lib/prisma';

async function seedDemo() {
  const email = process.env.SEED_DEMO_EMAIL?.trim().toLowerCase();
  const password = process.env.SEED_DEMO_PASSWORD;
  const name = process.env.SEED_DEMO_NAME?.trim() || 'Planora Demo';

  if (!email || !password || password.length < 12 || Buffer.byteLength(password, 'utf8') > 72) {
    throw new Error('Atur SEED_DEMO_EMAIL dan SEED_DEMO_PASSWORD (12-72 byte) sebelum menjalankan seed.');
  }

  const passwordHash = await bcrypt.hash(password, 12);
  const user = await prisma.user.upsert({
    where: { email },
    update: { name, passwordHash },
    create: { name, email, passwordHash },
    select: { id: true, email: true },
  });

  const projectName = 'Proyek Demo Planora';
  const existingProject = await prisma.project.findFirst({
    where: { name: projectName, createdById: user.id, deletedAt: null },
    select: { id: true },
  });
  const project = existingProject
    ? existingProject
    : await prisma.project.create({
      data: {
        name: projectName,
        description: 'Contoh proyek untuk mencoba Planora.',
        createdById: user.id,
        members: {
          create: { userId: user.id, role: ProjectRole.PROJECT_MANAGER },
        },
      },
      select: { id: true },
    });

  await prisma.projectMember.upsert({
    where: { projectId_userId: { projectId: project.id, userId: user.id } },
    update: { role: ProjectRole.PROJECT_MANAGER },
    create: {
      projectId: project.id,
      userId: user.id,
      role: ProjectRole.PROJECT_MANAGER,
    },
  });

  const taskTitle = 'Tinjau alur kerja Planora';
  const existingTask = await prisma.task.findFirst({
    where: { projectId: project.id, title: taskTitle, deletedAt: null },
    select: { id: true },
  });
  if (!existingTask) {
    await prisma.task.create({
      data: {
        projectId: project.id,
        title: taskTitle,
        createdById: user.id,
      },
    });
  }

  console.log(`Seeded demo account: ${user.email}`);
}

seedDemo()
  .catch((error: unknown) => {
    console.error('Failed to seed demo account:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
