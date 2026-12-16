import { Router } from 'express';
import { ProjectRole, TaskStatus } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { authenticate, requireAuth } from '../middleware/authenticate';

/**
 * @openapi
 * tags:
 *   - name: Dashboard
 *     description: User-specific project and task summary
 * /api/dashboard:
 *   get:
 *     tags: [Dashboard]
 *     summary: Get the authenticated user's dashboard
 *     responses:
 *       '200': { description: Project list, task counts, and assigned tasks returned }
 *       '401': { description: Authentication required }
 */
const router = Router();
router.use(authenticate);

router.get('/', async (req, res, next) => {
  try {
    const auth = requireAuth(req);
    const projectScope = {
      project: {
        deletedAt: null,
        members: { some: { userId: auth.userId } },
      },
    };
    const activeTaskScope = { deletedAt: null, ...projectScope };
    const [projects, totalTasks, completedTasks, inProgressTasks, myTasks, overdueTasks] = await Promise.all([
      prisma.project.findMany({
        where: {
          deletedAt: null,
          members: { some: { userId: auth.userId } },
        },
        orderBy: { updatedAt: 'desc' },
        take: 100,
        include: {
          _count: { select: { members: true, tasks: { where: { deletedAt: null } } } },
          members: {
            where: { userId: auth.userId },
            select: { role: true },
            take: 1,
          },
        },
      }),
      prisma.task.count({ where: activeTaskScope }),
      prisma.task.count({ where: { ...activeTaskScope, status: TaskStatus.DONE } }),
      prisma.task.count({ where: { ...activeTaskScope, status: TaskStatus.IN_PROGRESS } }),
      prisma.task.findMany({
        where: {
          ...activeTaskScope,
          assigneeId: auth.userId,
          status: { not: TaskStatus.DONE },
        },
        orderBy: [{ deadline: 'asc' }, { createdAt: 'desc' }],
        take: 10,
        include: {
          project: { select: { id: true, name: true } },
          assignee: { select: { id: true, name: true } },
        },
      }),
      prisma.task.count({
        where: {
          ...activeTaskScope,
          deadline: { lt: new Date() },
          status: { not: TaskStatus.DONE },
        },
      }),
    ]);
    const projectData = projects.map(({ members, ...project }) => {
      const membership = members[0];
      if (!membership) throw new Error('Dashboard returned a project without its membership.');
      return { ...project, projectRole: membership.role };
    });
    res.json({
      data: {
        projects: projectData,
        stats: {
          totalProjects: projects.length,
          totalTasks,
          completedTasks,
          inProgressTasks,
          overdueTasks,
        },
        myTasks,
      },
    });
  } catch (error) {
    next(error);
  }
});

export default router;
