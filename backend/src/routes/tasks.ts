import { Router } from 'express';
import { Prisma, ProjectRole, TaskPriority, TaskStatus } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { ApiError, badRequest, conflict, notFound } from '../lib/errors';
import { enumValue, optionalString, pagination, parseDate, requiredString } from '../lib/validation';
import { requireProjectManager, requireProjectMember, requireProjectRole, requireTaskMember } from '../lib/project-access';
import { isAllowedTaskStatusTransition } from '../lib/task-status';
import { authenticate, requireAuth } from '../middleware/authenticate';

/**
 * @openapi
 * tags:
 *   - name: Tasks
 *     description: Project tasks, task status, and progress
 * /api/projects/{projectId}/tasks:
 *   parameters:
 *     - $ref: '#/components/parameters/ProjectId'
 *   get:
 *     tags: [Tasks]
 *     summary: List tasks in a project
 *     parameters:
 *       - name: status
 *         in: query
 *         schema: { type: string, enum: [TODO, IN_PROGRESS, DONE] }
 *       - name: priority
 *         in: query
 *         schema: { type: string, enum: [LOW, MEDIUM, HIGH] }
 *       - name: assigneeId
 *         in: query
 *         schema: { type: string }
 *       - name: search
 *         in: query
 *         schema: { type: string }
 *     responses:
 *       '200': { description: Project tasks returned }
 *       '404': { description: Project not found or inaccessible }
 *   post:
 *     tags: [Tasks]
 *     summary: Create a task in a project
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [title]
 *             properties:
 *               title: { type: string, maxLength: 200 }
 *               description: { type: string }
 *               priority: { type: string, enum: [LOW, MEDIUM, HIGH] }
 *               deadline: { type: string, format: date-time }
 *               assigneeId: { type: string, nullable: true }
 *     responses:
 *       '201': { description: Task created with TODO status }
 *       '400': { description: Invalid task data or assignee is not a project member }
 *       '403': { description: Project manager role required }
 *       '404': { description: Project not found or inaccessible }
 * /api/tasks/{taskId}:
 *   parameters:
 *     - $ref: '#/components/parameters/TaskId'
 *   get:
 *     tags: [Tasks]
 *     summary: Get a task in a project the user belongs to
 *     responses:
 *       '200': { description: Task details returned }
 *       '404': { description: Task not found or inaccessible }
 *   patch:
 *     tags: [Tasks]
 *     summary: Update task details or assignment
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               title: { type: string, maxLength: 200 }
 *               description: { type: string, nullable: true }
 *               priority: { type: string, enum: [LOW, MEDIUM, HIGH] }
 *               deadline: { type: string, format: date-time, nullable: true }
 *               assigneeId: { type: string, nullable: true }
 *     responses:
 *       '200': { description: Task updated }
 *       '400': { description: Invalid task data }
 *       '403': { description: Project manager role required }
 *       '404': { description: Task not found or inaccessible }
 *   delete:
 *     tags: [Tasks]
 *     summary: Archive a task
 *     responses:
 *       '204': { description: Task archived }
 *       '403': { description: Project manager role required }
 *       '404': { description: Task not found or inaccessible }
 * /api/tasks/{taskId}/status:
 *   parameters:
 *     - $ref: '#/components/parameters/TaskId'
 *   patch:
 *     tags: [Tasks]
 *     summary: Change a task status
 *     description: Project managers may update any task; an assignee may update their assigned task. Status change and history log are atomic.
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [status]
 *             properties:
 *               status: { type: string, enum: [TODO, IN_PROGRESS, DONE] }
 *     responses:
 *       '200': { description: Task status updated }
 *       '400': { description: Invalid status }
 *       '403': { description: User is not the project manager or assignee }
 *       '404': { description: Task not found or inaccessible }
 *       '409': { description: Status transition is not allowed or task changed concurrently }
 * /api/projects/{projectId}/task-status-history:
 *   get:
 *     tags: [Tasks]
 *     summary: List task status history for a project
 *     parameters:
 *       - $ref: '#/components/parameters/ProjectId'
 *       - name: taskId
 *         in: query
 *         schema: { type: string }
 *       - name: changedById
 *         in: query
 *         schema: { type: string }
 *       - name: from
 *         in: query
 *         schema: { type: string, format: date-time }
 *       - name: to
 *         in: query
 *         schema: { type: string, format: date-time }
 *     responses:
 *       '200': { description: Status history returned }
 *       '404': { description: Project not found or inaccessible }
 * /api/projects/{projectId}/progress:
 *   get:
 *     tags: [Tasks]
 *     summary: Get task progress for a project
 *     parameters:
 *       - $ref: '#/components/parameters/ProjectId'
 *       - name: from
 *         in: query
 *         schema: { type: string, format: date-time }
 *       - name: to
 *         in: query
 *         schema: { type: string, format: date-time }
 *     responses:
 *       '200': { description: Task counts, overdue tasks, and daily completions returned }
 *       '404': { description: Project not found or inaccessible }
 */
const router = Router();
router.use(authenticate);
const statuses = Object.values(TaskStatus);
const priorities = Object.values(TaskPriority);

function listFilters(query: Record<string, unknown>) {
  const where: Prisma.TaskWhereInput = { deletedAt: null };
  if (typeof query.search === 'string' && query.search.trim()) {
    where.OR = [
      { title: { contains: query.search.trim(), mode: 'insensitive' } },
      { description: { contains: query.search.trim(), mode: 'insensitive' } },
    ];
  }
  if (query.status !== undefined) where.status = enumValue(query.status, statuses, 'Status');
  if (query.priority !== undefined) where.priority = enumValue(query.priority, priorities, 'Prioritas');
  if (query.assigneeId !== undefined) where.assigneeId = requiredString(query.assigneeId, 'ID penanggung jawab', 100);
  const dueAfter = parseDate(query.dueAfter, 'dueAfter');
  const dueBefore = parseDate(query.dueBefore, 'dueBefore');
  if (dueAfter || dueBefore) {
    where.deadline = {
      ...(dueAfter ? { gte: dueAfter } : {}),
      ...(dueBefore ? { lte: dueBefore } : {}),
    };
  }
  return where;
}

async function ensureAssigneeIsMember(projectId: string, assigneeId: string | null | undefined) {
  if (!assigneeId) return;
  const member = await prisma.projectMember.findUnique({
    where: { projectId_userId: { projectId, userId: assigneeId } },
    select: { userId: true },
  });
  if (!member) throw badRequest('Penanggung jawab harus menjadi anggota proyek.');
}

router.get('/projects/:projectId/tasks', async (req, res, next) => {
  try {
    const auth = requireAuth(req);
    await requireProjectMember(req.params.projectId, auth.userId);
    const { page, limit, skip } = pagination(req.query as Record<string, unknown>);
    const where: Prisma.TaskWhereInput = {
      ...listFilters(req.query as Record<string, unknown>),
      projectId: req.params.projectId,
    };
    const [data, total] = await Promise.all([
      prisma.task.findMany({
        where,
        orderBy: [{ deadline: 'asc' }, { createdAt: 'desc' }],
        skip,
        take: limit,
        include: {
          assignee: { select: { id: true, name: true, email: true } },
          project: { select: { id: true, name: true } },
        },
      }),
      prisma.task.count({ where }),
    ]);
    res.json({ data, meta: { page, limit, total } });
  } catch (error) {
    next(error);
  }
});

router.post('/projects/:projectId/tasks', async (req, res, next) => {
  try {
    const auth = requireAuth(req);
    await requireProjectManager(req.params.projectId, auth.userId);
    const title = requiredString(req.body?.title, 'Judul tugas', 200);
    const description = optionalString(req.body?.description, 'Deskripsi tugas');
    const priority = req.body?.priority === undefined
      ? TaskPriority.MEDIUM
      : enumValue(req.body.priority, priorities, 'Prioritas');
    const deadline = parseDate(req.body?.deadline, 'deadline');
    const assigneeId = req.body?.assigneeId
      ? requiredString(req.body.assigneeId, 'ID penanggung jawab', 100)
      : null;
    await ensureAssigneeIsMember(req.params.projectId, assigneeId);
    const task = await prisma.task.create({
      data: {
        projectId: req.params.projectId,
        title,
        description,
        priority,
        deadline,
        assigneeId,
        createdById: auth.userId,
      },
      include: { assignee: { select: { id: true, name: true, email: true } } },
    });
    res.status(201).json({ data: task });
  } catch (error) {
    next(error);
  }
});

router.get('/tasks/:taskId', async (req, res, next) => {
  try {
    const auth = requireAuth(req);
    const task = await requireTaskMember(req.params.taskId, auth.userId);
    const data = await prisma.task.findUnique({
      where: { id: task.id },
      include: {
        assignee: { select: { id: true, name: true, email: true } },
        project: { select: { id: true, name: true } },
      },
    });
    if (!data) throw notFound('Tugas tidak ditemukan.');
    res.json({ data });
  } catch (error) {
    next(error);
  }
});

router.patch('/tasks/:taskId', async (req, res, next) => {
  try {
    const auth = requireAuth(req);
    const task = await requireTaskMember(req.params.taskId, auth.userId);
    await requireProjectManager(task.projectId, auth.userId);
    const body = req.body ?? {};
    const data: Prisma.TaskUpdateInput = {};
    if ('title' in body) data.title = requiredString(body.title, 'Judul tugas', 200);
    if ('description' in body) data.description = optionalString(body.description, 'Deskripsi tugas');
    if ('priority' in body) data.priority = enumValue(body.priority, priorities, 'Prioritas');
    if ('deadline' in body) data.deadline = parseDate(body.deadline, 'deadline');
    if ('assigneeId' in body) {
      const assigneeId = body.assigneeId === null
        ? null
        : requiredString(body.assigneeId, 'ID penanggung jawab', 100);
      await ensureAssigneeIsMember(task.projectId, assigneeId);
      data.assignee = assigneeId
        ? { connect: { id: assigneeId } }
        : { disconnect: true };
    }
    if (Object.keys(data).length === 0) throw badRequest('Tidak ada perubahan yang dikirim.');
    const updated = await prisma.task.update({
      where: { id: task.id },
      data,
      include: { assignee: { select: { id: true, name: true, email: true } } },
    });
    res.json({ data: updated });
  } catch (error) {
    next(error);
  }
});

router.patch('/tasks/:taskId/status', async (req, res, next) => {
  try {
    const auth = requireAuth(req);
    const task = await requireTaskMember(req.params.taskId, auth.userId);
    const nextStatus = enumValue(req.body?.status, statuses, 'Status');
    const projectRole = await requireProjectRole(task.projectId, auth.userId);
    const canManage = projectRole === ProjectRole.PROJECT_MANAGER;
    if (!canManage && task.assigneeId !== auth.userId) {
      throw new ApiError(403, 'FORBIDDEN', 'Anggota hanya dapat mengubah status tugas yang ditugaskan kepadanya.');
    }
    if (!isAllowedTaskStatusTransition(task.status, nextStatus)) {
      throw conflict(`Perubahan status dari ${task.status} ke ${nextStatus} tidak diizinkan.`);
    }
    const updated = await prisma.$transaction(async (transaction) => {
      const result = await transaction.task.updateMany({
        where: { id: task.id, status: task.status, deletedAt: null },
        data: { status: nextStatus },
      });
      if (result.count !== 1) {
        throw conflict('Status tugas berubah oleh permintaan lain. Muat ulang lalu coba lagi.');
      }
      await transaction.taskStatusLog.create({
        data: {
          taskId: task.id,
          changedById: auth.userId,
          oldStatus: task.status,
          newStatus: nextStatus,
        },
      });
      return transaction.task.findUniqueOrThrow({ where: { id: task.id } });
    });
    res.json({ data: updated });
  } catch (error) {
    next(error);
  }
});

router.delete('/tasks/:taskId', async (req, res, next) => {
  try {
    const auth = requireAuth(req);
    const task = await requireTaskMember(req.params.taskId, auth.userId);
    await requireProjectManager(task.projectId, auth.userId);
    await prisma.task.update({ where: { id: task.id }, data: { deletedAt: new Date() } });
    res.status(204).end();
  } catch (error) {
    next(error);
  }
});

router.get('/projects/:projectId/task-status-history', async (req, res, next) => {
  try {
    const auth = requireAuth(req);
    await requireProjectMember(req.params.projectId, auth.userId);
    const { page, limit, skip } = pagination(req.query as Record<string, unknown>);
    const taskId = typeof req.query.taskId === 'string' ? req.query.taskId : undefined;
    const changedById = typeof req.query.changedById === 'string' ? req.query.changedById : undefined;
    const from = parseDate(req.query.from, 'from');
    const to = parseDate(req.query.to, 'to');
    const where: Prisma.TaskStatusLogWhereInput = {
      task: { projectId: req.params.projectId, deletedAt: null },
      ...(taskId ? { taskId } : {}),
      ...(changedById ? { changedById } : {}),
      ...(from || to ? {
        changedAt: {
          ...(from ? { gte: from } : {}),
          ...(to ? { lte: to } : {}),
        },
      } : {}),
    };
    const [data, total] = await Promise.all([
      prisma.taskStatusLog.findMany({
        where,
        orderBy: { changedAt: 'desc' },
        skip,
        take: limit,
        include: {
          task: { select: { id: true, title: true } },
          changedBy: { select: { id: true, name: true } },
        },
      }),
      prisma.taskStatusLog.count({ where }),
    ]);
    res.json({ data, meta: { page, limit, total } });
  } catch (error) {
    next(error);
  }
});

router.get('/projects/:projectId/progress', async (req, res, next) => {
  try {
    const auth = requireAuth(req);
    await requireProjectMember(req.params.projectId, auth.userId);
    const from = parseDate(req.query.from, 'from');
    const to = parseDate(req.query.to, 'to');
    const baseWhere = { projectId: req.params.projectId, deletedAt: null };
    const [total, todo, inProgress, done, overdueTasks, completionLogs] = await Promise.all([
      prisma.task.count({ where: baseWhere }),
      prisma.task.count({ where: { ...baseWhere, status: TaskStatus.TODO } }),
      prisma.task.count({ where: { ...baseWhere, status: TaskStatus.IN_PROGRESS } }),
      prisma.task.count({ where: { ...baseWhere, status: TaskStatus.DONE } }),
      prisma.task.count({
        where: { ...baseWhere, deadline: { lt: new Date() }, status: { not: TaskStatus.DONE } },
      }),
      prisma.taskStatusLog.findMany({
        where: {
          newStatus: TaskStatus.DONE,
          task: baseWhere,
          ...(from || to ? {
            changedAt: {
              ...(from ? { gte: from } : {}),
              ...(to ? { lte: to } : {}),
            },
          } : {}),
        },
        select: { changedAt: true },
        orderBy: { changedAt: 'asc' },
      }),
    ]);
    const completedByDay = completionLogs.reduce<Record<string, number>>((accumulator, log) => {
      const date = log.changedAt.toISOString().slice(0, 10);
      accumulator[date] = (accumulator[date] ?? 0) + 1;
      return accumulator;
    }, {});
    res.json({
      data: {
        total,
        byStatus: { TODO: todo, IN_PROGRESS: inProgress, DONE: done },
        overdue: overdueTasks,
        completedByDay,
      },
    });
  } catch (error) {
    next(error);
  }
});

export default router;
