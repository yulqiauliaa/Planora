import { Router } from 'express';
import { UserRole } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { conflict, notFound } from '../lib/errors';
import { pagination, requiredString, optionalString } from '../lib/validation';
import { requireProjectMember, requireProjectManager } from '../lib/project-access';
import { authenticate, requireAuth } from '../middleware/authenticate';

const router = Router();
router.use(authenticate);

router.get('/', async (req, res, next) => {
  try {
    const auth = requireAuth(req);
    const { page, limit, skip } = pagination(req.query as Record<string, unknown>);
    const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
    const where = {
      deletedAt: null,
      members: { some: { userId: auth.userId } },
      ...(search ? { name: { contains: search, mode: 'insensitive' as const } } : {}),
    };
    const [projects, total] = await Promise.all([
      prisma.project.findMany({
        where,
        orderBy: { updatedAt: 'desc' },
        skip,
        take: limit,
        include: { _count: { select: { members: true, tasks: { where: { deletedAt: null } } } } },
      }),
      prisma.project.count({ where }),
    ]);
    const projectIds = projects.map((project) => project.id);
    const completedCounts = projectIds.length
      ? await prisma.task.groupBy({
        by: ['projectId'],
        where: { projectId: { in: projectIds }, deletedAt: null, status: 'DONE' },
        _count: { _all: true },
      })
      : [];
    const completedByProject = new Map(
      completedCounts.map((count) => [count.projectId, count._count._all]),
    );
    const data = projects.map((project) => {
      const tasks = project._count.tasks;
      const done = completedByProject.get(project.id) ?? 0;
      return {
        ...project,
        tasks,
        done,
        progress: tasks === 0 ? 0 : Math.round((done / tasks) * 100),
      };
    });
    res.json({ data, meta: { page, limit, total } });
  } catch (error) {
    next(error);
  }
});

router.post('/', async (req, res, next) => {
  try {
    const auth = requireAuth(req);
    if (auth.role !== UserRole.PROJECT_MANAGER) {
      res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Hanya Project Manager yang dapat membuat proyek.' } });
      return;
    }

    const name = requiredString(req.body?.name, 'Nama proyek', 150);
    const description = optionalString(req.body?.description, 'Deskripsi proyek');
    const project = await prisma.project.create({
      data: {
        name,
        description,
        createdById: auth.userId,
        members: { create: { userId: auth.userId } },
      },
      include: { _count: { select: { members: true, tasks: true } } },
    });
    res.status(201).json({ data: project });
  } catch (error) {
    next(error);
  }
});

router.get('/:projectId/member-candidates', async (req, res, next) => {
  try {
    const auth = requireAuth(req);
    await requireProjectManager(req.params.projectId, auth.userId, auth.role);
    const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
    if (search.length < 2) {
      res.json({ data: [] });
      return;
    }

    const members = await prisma.projectMember.findMany({
      where: { projectId: req.params.projectId },
      select: { userId: true },
    });
    const users = await prisma.user.findMany({
      where: {
        id: { notIn: members.map((member) => member.userId) },
        OR: [
          { name: { contains: search, mode: 'insensitive' } },
          { email: { contains: search, mode: 'insensitive' } },
        ],
      },
      select: { id: true, name: true, email: true, role: true },
      take: 20,
      orderBy: { name: 'asc' },
    });
    res.json({ data: users });
  } catch (error) {
    next(error);
  }
});

router.get('/:projectId/members', async (req, res, next) => {
  try {
    const auth = requireAuth(req);
    await requireProjectMember(req.params.projectId, auth.userId);
    const members = await prisma.projectMember.findMany({
      where: { projectId: req.params.projectId },
      orderBy: { joinedAt: 'asc' },
      select: {
        userId: true,
        joinedAt: true,
        user: { select: { id: true, name: true, email: true, role: true } },
      },
    });
    res.json({ data: members.map(({ user, joinedAt }) => ({ ...user, joinedAt })) });
  } catch (error) {
    next(error);
  }
});

router.post('/:projectId/members', async (req, res, next) => {
  try {
    const auth = requireAuth(req);
    await requireProjectManager(req.params.projectId, auth.userId, auth.role);
    const userId = requiredString(req.body?.userId, 'ID anggota', 100);
    const user = await prisma.user.findUnique({ where: { id: userId }, select: { id: true } });
    if (!user) throw notFound('Akun anggota tidak ditemukan.');
    const existing = await prisma.projectMember.findUnique({
      where: { projectId_userId: { projectId: req.params.projectId, userId } },
    });
    if (existing) throw conflict('Pengguna sudah menjadi anggota proyek.');
    const membership = await prisma.projectMember.create({
      data: { projectId: req.params.projectId, userId },
      select: {
        joinedAt: true,
        user: { select: { id: true, name: true, email: true, role: true } },
      },
    });
    res.status(201).json({ data: { ...membership.user, joinedAt: membership.joinedAt } });
  } catch (error) {
    next(error);
  }
});

router.delete('/:projectId/members/:userId', async (req, res, next) => {
  try {
    const auth = requireAuth(req);
    await requireProjectManager(req.params.projectId, auth.userId, auth.role);
    const { projectId, userId } = req.params;
    const membership = await prisma.projectMember.findUnique({
      where: { projectId_userId: { projectId, userId } },
    });
    if (!membership) throw notFound('Keanggotaan tidak ditemukan.');
    const assignedTasks = await prisma.task.count({
      where: {
        projectId,
        assigneeId: userId,
        deletedAt: null,
        status: { not: 'DONE' },
      },
    });
    if (assignedTasks > 0) throw conflict('Anggota masih memiliki tugas aktif. Tugaskan ulang terlebih dahulu.');
    await prisma.projectMember.delete({ where: { projectId_userId: { projectId, userId } } });
    res.status(204).end();
  } catch (error) {
    next(error);
  }
});

router.get('/:projectId', async (req, res, next) => {
  try {
    const auth = requireAuth(req);
    const project = await requireProjectMember(req.params.projectId, auth.userId);
    res.json({ data: project });
  } catch (error) {
    next(error);
  }
});

router.patch('/:projectId', async (req, res, next) => {
  try {
    const auth = requireAuth(req);
    await requireProjectManager(req.params.projectId, auth.userId, auth.role);
    const data: { name?: string; description?: string | null } = {};
    if ('name' in (req.body ?? {})) data.name = requiredString(req.body.name, 'Nama proyek', 150);
    if ('description' in (req.body ?? {})) data.description = optionalString(req.body.description, 'Deskripsi proyek');
    if (Object.keys(data).length === 0) {
      res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Tidak ada perubahan yang dikirim.' } });
      return;
    }
    const project = await prisma.project.update({
      where: { id: req.params.projectId },
      data,
    });
    res.json({ data: project });
  } catch (error) {
    next(error);
  }
});

router.delete('/:projectId', async (req, res, next) => {
  try {
    const auth = requireAuth(req);
    await requireProjectManager(req.params.projectId, auth.userId, auth.role);
    await prisma.project.update({
      where: { id: req.params.projectId },
      data: { deletedAt: new Date() },
    });
    res.status(204).end();
  } catch (error) {
    next(error);
  }
});

export default router;
