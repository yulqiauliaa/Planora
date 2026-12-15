import { ProjectRole } from '@prisma/client';
import { prisma } from './prisma';
import { ApiError, forbidden, notFound } from './errors';

async function findProjectMembership(projectId: string, userId: string) {
  const membership = await prisma.projectMember.findFirst({
    where: {
      projectId,
      userId,
      project: { deletedAt: null },
    },
    include: { project: true },
  });
  if (!membership) throw notFound('Proyek tidak ditemukan.');
  return membership;
}

export async function requireProjectMember(projectId: string, userId: string) {
  const membership = await findProjectMembership(projectId, userId);
  return membership.project;
}

export async function requireProjectRole(projectId: string, userId: string) {
  const membership = await findProjectMembership(projectId, userId);
  return membership.role;
}

export async function requireProjectManager(projectId: string, userId: string) {
  const membership = await findProjectMembership(projectId, userId);
  if (membership.role !== ProjectRole.PROJECT_MANAGER) {
    throw forbidden('Hanya Project Manager proyek yang dapat melakukan aksi ini.');
  }
  return membership.project;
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
