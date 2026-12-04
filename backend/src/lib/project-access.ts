import { UserRole } from '@prisma/client';
import { prisma } from './prisma';
import { ApiError, forbidden, notFound } from './errors';

export async function requireProjectMember(projectId: string, userId: string) {
  const project = await prisma.project.findFirst({
    where: {
      id: projectId,
      deletedAt: null,
      members: { some: { userId } },
    },
  });
  if (!project) throw notFound('Proyek tidak ditemukan.');
  return project;
}

export async function requireProjectManager(
  projectId: string,
  userId: string,
  role: UserRole,
) {
  const project = await requireProjectMember(projectId, userId);
  if (role !== UserRole.PROJECT_MANAGER) throw forbidden('Hanya Project Manager yang dapat melakukan aksi ini.');
  return project;
}

export async function requireTaskMember(taskId: string, userId: string) {
  const task = await prisma.task.findFirst({
    where: {
      id: taskId,
      deletedAt: null,
      project: {
        deletedAt: null,
        members: { some: { userId } },
      },
    },
  });
  if (!task) throw notFound('Tugas tidak ditemukan.');
  return task;
}

export function requireRequestAuth(auth: Express.Request['auth']) {
  if (!auth) throw new ApiError(401, 'UNAUTHORIZED', 'Autentikasi diperlukan.');
  return auth;
}
