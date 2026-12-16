import { Router } from 'express';
import { Prisma, ProjectRole } from '@prisma/client';
import { rateLimit } from 'express-rate-limit';
import { prisma } from '../lib/prisma';
import { conflict, forbidden, notFound } from '../lib/errors';
import { enumValue, pagination, requiredString, optionalString } from '../lib/validation';
import { requireProjectMember, requireProjectManager, requireProjectRole } from '../lib/project-access';
import { authenticate, requireAuth } from '../middleware/authenticate';

const router = Router();
router.use(authenticate);
const projectRoles = Object.values(ProjectRole);
const memberCandidateRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: { code: 'RATE_LIMITED', message: 'Terlalu banyak pencarian anggota. Coba lagi nanti.' } },
});

/**
 * @openapi
 * tags:
 *   - name: Projects
 *     description: Project access, membership, and project-level roles
 * /api/projects:
 *   get:
 *     tags: [Projects]
 *     summary: List projects for the authenticated user
 *     responses:
 *       '200': { description: Projects with the current user's role and progress }
 *       '401': { description: Authentication required }
 *   post:
 *     tags: [Projects]
 *     summary: Create a project
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [name]
 *             properties:
 *               name: { type: string, maxLength: 150 }
 *               description: { type: string }
 *     responses:
 *       '201': { description: Project created; creator is its first project manager }
 *       '400': { description: Invalid project data }
 *       '401': { description: Authentication required }
 * /api/projects/{projectId}:
 *   parameters:
 *     - $ref: '#/components/parameters/ProjectId'
 *   get:
 *     tags: [Projects]
 *     summary: Get a project the user belongs to
 *     responses:
 *       '200': { description: Project details and the user's project role }
 *       '401': { description: Authentication required }
 *       '404': { description: Project not found or inaccessible }
 *   patch:
 *     tags: [Projects]
 *     summary: Update project details
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               name: { type: string, maxLength: 150 }
 *               description: { type: string, nullable: true }
 *     responses:
 *       '200': { description: Project updated }
 *       '400': { description: Invalid project data }
 *       '403': { description: Project manager role required }
 *       '404': { description: Project not found or inaccessible }
 *   delete:
 *     tags: [Projects]
 *     summary: Archive a project
 *     description: Any project manager of the project may archive it.
 *     responses:
 *       '204': { description: Project archived }
 *       '403': { description: Project manager role required }
 *       '404': { description: Project not found or inaccessible }
 * /api/projects/{projectId}/member-candidates:
 *   get:
 *     tags: [Projects]
 *     summary: Search accounts that can be added to a project
 *     parameters:
 *       - $ref: '#/components/parameters/ProjectId'
 *       - name: search
 *         in: query
 *         required: true
 *         schema: { type: string, minLength: 2 }
 *     responses:
 *       '200': { description: Matching accounts without authentication data }
 *       '403': { description: Project manager role required }
 *       '404': { description: Project not found or inaccessible }
 *       '429': { description: Search rate limit reached }
 * /api/projects/{projectId}/members:
 *   parameters:
 *     - $ref: '#/components/parameters/ProjectId'
 *   get:
 *     tags: [Projects]
 *     summary: List project members and their project roles
 *     responses:
 *       '200': { description: Project members returned }
 *       '404': { description: Project not found or inaccessible }
 *   post:
 *     tags: [Projects]
 *     summary: Add a team member to a project
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [userId]
 *             properties:
 *               userId: { type: string }
 *     responses:
 *       '201': { description: User added as a team member }
 *       '403': { description: Project manager role required }
 *       '404': { description: Project or account not found }
 *       '409': { description: User is already a project member }
 * /api/projects/{projectId}/members/{userId}:
 *   parameters:
 *     - $ref: '#/components/parameters/ProjectId'
 *     - $ref: '#/components/parameters/UserId'
 *   patch:
 *     tags: [Projects]
 *     summary: Change a member's project role
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [role]
 *             properties:
 *               role: { type: string, enum: [PROJECT_MANAGER, TEAM_MEMBER] }
 *     responses:
 *       '200': { description: Project role updated }
 *       '403': { description: Project manager role required }
 *       '404': { description: Membership not found }
 *       '409': { description: Project must retain a project manager }
 *   delete:
 *     tags: [Projects]
 *     summary: Remove a member or leave a project
 *     responses:
 *       '204': { description: Membership removed }
 *       '403': { description: Project manager role required to remove another member }
 *       '404': { description: Membership not found }
 *       '409': { description: Last project manager or active assignments prevent removal }
 */
async function serializableProjectMutation<T>(
  operation: (transaction: Prisma.TransactionClient) => Promise<T>,
): Promise<T> {
  try {
    return await prisma.$transaction(operation, {
      isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2034') {
      throw conflict('Keanggotaan proyek berubah bersamaan. Muat ulang lalu coba lagi.');
    }
    throw error;
  }
}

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
        include: {
          _count: { select: { members: true, tasks: { where: { deletedAt: null } } } },
          members: {
            where: { userId: auth.userId },
            select: { role: true },
            take: 1,
          },
        },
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
    const data = projects.map(({ members, ...project }) => {
      const tasks = project._count.tasks;
      const done = completedByProject.get(project.id) ?? 0;
      const membership = members[0];
      if (!membership) throw new Error('Authenticated project listing returned a project without its membership.');
      return {
        ...project,
        projectRole: membership.role,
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
    const name = requiredString(req.body?.name, 'Nama proyek', 150);
    const description = optionalString(req.body?.description, 'Deskripsi proyek');
    const project = await prisma.project.create({
      data: {
        name,
        description,
        createdById: auth.userId,
        members: { create: { userId: auth.userId, role: ProjectRole.PROJECT_MANAGER } },
      },
      include: {
        _count: { select: { members: true, tasks: true } },
        members: { select: { role: true } },
      },
    });
    const { members, ...projectData } = project;
    const creatorMembership = members[0];
    if (!creatorMembership) throw new Error('Project creation did not create its manager membership.');
    res.status(201).json({
      data: { ...projectData, projectRole: creatorMembership.role },
    });
  } catch (error) {
    next(error);
  }
});

router.get('/:projectId/member-candidates', memberCandidateRateLimit, async (req, res, next) => {
  try {
    const auth = requireAuth(req);
    const projectId = requiredString(req.params.projectId, 'ID proyek', 100);
    await requireProjectManager(projectId, auth.userId);
    const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
    if (search.length < 2) {
      res.json({ data: [] });
      return;
    }

    const members = await prisma.projectMember.findMany({
      where: { projectId },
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
      select: { id: true, name: true, email: true },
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
        role: true,
        userId: true,
        joinedAt: true,
        user: { select: { id: true, name: true, email: true } },
      },
    });
    res.json({
      data: members.map(({ user, role, joinedAt }) => ({ ...user, role, joinedAt })),
    });
  } catch (error) {
    next(error);
  }
});

router.post('/:projectId/members', async (req, res, next) => {
  try {
    const auth = requireAuth(req);
    await requireProjectManager(req.params.projectId, auth.userId);
    const userId = requiredString(req.body?.userId, 'ID anggota', 100);
    const user = await prisma.user.findUnique({ where: { id: userId }, select: { id: true } });
    if (!user) throw notFound('Akun anggota tidak ditemukan.');
    const existing = await prisma.projectMember.findUnique({
      where: { projectId_userId: { projectId: req.params.projectId, userId } },
    });
    if (existing) throw conflict('Pengguna sudah menjadi anggota proyek.');
    const membership = await prisma.projectMember.create({
      data: { projectId: req.params.projectId, userId, role: ProjectRole.TEAM_MEMBER },
      select: {
        role: true,
        joinedAt: true,
        user: { select: { id: true, name: true, email: true } },
      },
    });
    res.status(201).json({
      data: { ...membership.user, role: membership.role, joinedAt: membership.joinedAt },
    });
  } catch (error) {
    next(error);
  }
});

router.patch('/:projectId/members/:userId', async (req, res, next) => {
  try {
    const auth = requireAuth(req);
    const { projectId, userId } = req.params;
    await requireProjectManager(projectId, auth.userId);
    const role = enumValue(req.body?.role, projectRoles, 'Peran proyek');

    const membership = await serializableProjectMutation(async (transaction) => {
      const current = await transaction.projectMember.findUnique({
        where: { projectId_userId: { projectId, userId } },
        select: { role: true },
      });
      if (!current) throw notFound('Keanggotaan tidak ditemukan.');

      if (current.role === ProjectRole.PROJECT_MANAGER && role !== current.role) {
        const managers = await transaction.projectMember.count({
          where: { projectId, role: ProjectRole.PROJECT_MANAGER },
        });
        if (managers <= 1) throw conflict('Proyek harus memiliki minimal satu Project Manager.');
      }

      return transaction.projectMember.update({
        where: { projectId_userId: { projectId, userId } },
        data: { role },
        select: {
          role: true,
          joinedAt: true,
          user: { select: { id: true, name: true, email: true } },
        },
      });
    });

    res.json({
      data: { ...membership.user, role: membership.role, joinedAt: membership.joinedAt },
    });
  } catch (error) {
    next(error);
  }
});

router.delete('/:projectId/members/:userId', async (req, res, next) => {
  try {
    const auth = requireAuth(req);
    const { projectId, userId } = req.params;
    const actorRole = await requireProjectRole(projectId, auth.userId);
    if (userId !== auth.userId && actorRole !== ProjectRole.PROJECT_MANAGER) {
      throw forbidden('Hanya Project Manager proyek yang dapat menghapus anggota lain.');
    }

    await serializableProjectMutation(async (transaction) => {
      const membership = await transaction.projectMember.findUnique({
        where: { projectId_userId: { projectId, userId } },
        select: { role: true },
      });
      if (!membership) throw notFound('Keanggotaan tidak ditemukan.');

      if (membership.role === ProjectRole.PROJECT_MANAGER) {
        const managers = await transaction.projectMember.count({
          where: { projectId, role: ProjectRole.PROJECT_MANAGER },
        });
        if (managers <= 1) throw conflict('Project Manager terakhir tidak dapat keluar atau dihapus.');
      }

      const assignedTasks = await transaction.task.count({
        where: {
          projectId,
          assigneeId: userId,
          deletedAt: null,
          status: { not: 'DONE' },
        },
      });
      if (assignedTasks > 0) {
        throw conflict('Anggota masih memiliki tugas aktif. Tugaskan ulang terlebih dahulu.');
      }
      await transaction.projectMember.delete({ where: { projectId_userId: { projectId, userId } } });
    });
    res.status(204).end();
  } catch (error) {
    next(error);
  }
});

router.get('/:projectId', async (req, res, next) => {
  try {
    const auth = requireAuth(req);
    const project = await requireProjectMember(req.params.projectId, auth.userId);
    const projectRole = await requireProjectRole(req.params.projectId, auth.userId);
    res.json({ data: { ...project, projectRole } });
  } catch (error) {
    next(error);
  }
});

router.patch('/:projectId', async (req, res, next) => {
  try {
    const auth = requireAuth(req);
    await requireProjectManager(req.params.projectId, auth.userId);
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
    await requireProjectManager(req.params.projectId, auth.userId);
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
