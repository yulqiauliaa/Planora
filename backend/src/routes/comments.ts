import { Router } from 'express';
import { prisma } from '../lib/prisma';
import { ApiError, notFound } from '../lib/errors';
import { pagination, requiredString } from '../lib/validation';
import { requireProjectMember, requireTaskMember } from '../lib/project-access';
import { authenticate, requireAuth } from '../middleware/authenticate';

/**
 * @openapi
 * tags:
 *   - name: Comments
 *     description: Project and task comments
 * /api/projects/{projectId}/comments:
 *   parameters:
 *     - $ref: '#/components/parameters/ProjectId'
 *   get:
 *     tags: [Comments]
 *     summary: List comments in a project
 *     responses:
 *       '200': { description: Project comments returned }
 *       '404': { description: Project not found or inaccessible }
 *   post:
 *     tags: [Comments]
 *     summary: Add a comment to a project
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [content]
 *             properties:
 *               content: { type: string, maxLength: 4000 }
 *     responses:
 *       '201': { description: Comment created }
 *       '400': { description: Invalid comment content }
 *       '404': { description: Project not found or inaccessible }
 * /api/projects/{projectId}/comments/{commentId}:
 *   parameters:
 *     - $ref: '#/components/parameters/ProjectId'
 *     - $ref: '#/components/parameters/CommentId'
 *   patch:
 *     tags: [Comments]
 *     summary: Edit a comment created by the authenticated user
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [content]
 *             properties:
 *               content: { type: string, maxLength: 4000 }
 *     responses:
 *       '200': { description: Comment updated }
 *       '403': { description: Only the comment author may edit it }
 *       '404': { description: Comment or project not found }
 *   delete:
 *     tags: [Comments]
 *     summary: Delete a comment created by the authenticated user
 *     responses:
 *       '204': { description: Comment deleted }
 *       '403': { description: Only the comment author may delete it }
 *       '404': { description: Comment or project not found }
 * /api/tasks/{taskId}/comments:
 *   parameters:
 *     - $ref: '#/components/parameters/TaskId'
 *   get:
 *     tags: [Comments]
 *     summary: List comments on a task
 *     responses:
 *       '200': { description: Task comments returned }
 *       '404': { description: Task not found or inaccessible }
 *   post:
 *     tags: [Comments]
 *     summary: Add a comment to a task
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [content]
 *             properties:
 *               content: { type: string, maxLength: 4000 }
 *     responses:
 *       '201': { description: Comment created }
 *       '400': { description: Invalid comment content }
 *       '404': { description: Task not found or inaccessible }
 * /api/tasks/{taskId}/comments/{commentId}:
 *   parameters:
 *     - $ref: '#/components/parameters/TaskId'
 *     - $ref: '#/components/parameters/CommentId'
 *   patch:
 *     tags: [Comments]
 *     summary: Edit a comment created by the authenticated user
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [content]
 *             properties:
 *               content: { type: string, maxLength: 4000 }
 *     responses:
 *       '200': { description: Comment updated }
 *       '403': { description: Only the comment author may edit it }
 *       '404': { description: Comment or task not found }
 *   delete:
 *     tags: [Comments]
 *     summary: Delete a comment created by the authenticated user
 *     responses:
 *       '204': { description: Comment deleted }
 *       '403': { description: Only the comment author may delete it }
 *       '404': { description: Comment or task not found }
 */
const router = Router();
router.use(authenticate);

router.get('/projects/:projectId/comments', async (req, res, next) => {
  try {
    const auth = requireAuth(req);
    await requireProjectMember(req.params.projectId, auth.userId);
    const { page, limit, skip } = pagination(req.query as Record<string, unknown>);
    const where = { projectId: req.params.projectId };
    const [data, total] = await Promise.all([
      prisma.projectComment.findMany({
        where,
        orderBy: { createdAt: 'asc' },
        skip,
        take: limit,
        include: { user: { select: { id: true, name: true } } },
      }),
      prisma.projectComment.count({ where }),
    ]);
    res.json({ data, meta: { page, limit, total } });
  } catch (error) {
    next(error);
  }
});

router.post('/projects/:projectId/comments', async (req, res, next) => {
  try {
    const auth = requireAuth(req);
    await requireProjectMember(req.params.projectId, auth.userId);
    const content = requiredString(req.body?.content, 'Komentar', 4000);
    const comment = await prisma.projectComment.create({
      data: { projectId: req.params.projectId, userId: auth.userId, content },
      include: { user: { select: { id: true, name: true } } },
    });
    res.status(201).json({ data: comment });
  } catch (error) {
    next(error);
  }
});

router.patch('/projects/:projectId/comments/:commentId', async (req, res, next) => {
  try {
    const auth = requireAuth(req);
    await requireProjectMember(req.params.projectId, auth.userId);
    const comment = await prisma.projectComment.findFirst({
      where: { id: req.params.commentId, projectId: req.params.projectId },
    });
    if (!comment) throw notFound('Komentar tidak ditemukan.');
    if (comment.userId !== auth.userId) throw new ApiError(403, 'FORBIDDEN', 'Hanya pembuat komentar yang dapat mengubahnya.');
    const content = requiredString(req.body?.content, 'Komentar', 4000);
    const updated = await prisma.projectComment.update({
      where: { id: comment.id },
      data: { content },
      include: { user: { select: { id: true, name: true } } },
    });
    res.json({ data: updated });
  } catch (error) {
    next(error);
  }
});

router.delete('/projects/:projectId/comments/:commentId', async (req, res, next) => {
  try {
    const auth = requireAuth(req);
    await requireProjectMember(req.params.projectId, auth.userId);
    const comment = await prisma.projectComment.findFirst({
      where: { id: req.params.commentId, projectId: req.params.projectId },
      select: { id: true, userId: true },
    });
    if (!comment) throw notFound('Komentar tidak ditemukan.');
    if (comment.userId !== auth.userId) throw new ApiError(403, 'FORBIDDEN', 'Hanya pembuat komentar yang dapat menghapusnya.');
    await prisma.projectComment.delete({ where: { id: comment.id } });
    res.status(204).end();
  } catch (error) {
    next(error);
  }
});

router.get('/tasks/:taskId/comments', async (req, res, next) => {
  try {
    const auth = requireAuth(req);
    await requireTaskMember(req.params.taskId, auth.userId);
    const { page, limit, skip } = pagination(req.query as Record<string, unknown>);
    const where = { taskId: req.params.taskId };
    const [data, total] = await Promise.all([
      prisma.taskComment.findMany({
        where,
        orderBy: { createdAt: 'asc' },
        skip,
        take: limit,
        include: { user: { select: { id: true, name: true } } },
      }),
      prisma.taskComment.count({ where }),
    ]);
    res.json({ data, meta: { page, limit, total } });
  } catch (error) {
    next(error);
  }
});

router.post('/tasks/:taskId/comments', async (req, res, next) => {
  try {
    const auth = requireAuth(req);
    await requireTaskMember(req.params.taskId, auth.userId);
    const content = requiredString(req.body?.content, 'Komentar', 4000);
    const comment = await prisma.taskComment.create({
      data: { taskId: req.params.taskId, userId: auth.userId, content },
      include: { user: { select: { id: true, name: true } } },
    });
    res.status(201).json({ data: comment });
  } catch (error) {
    next(error);
  }
});

router.patch('/tasks/:taskId/comments/:commentId', async (req, res, next) => {
  try {
    const auth = requireAuth(req);
    await requireTaskMember(req.params.taskId, auth.userId);
    const comment = await prisma.taskComment.findFirst({
      where: { id: req.params.commentId, taskId: req.params.taskId },
    });
    if (!comment) throw notFound('Komentar tidak ditemukan.');
    if (comment.userId !== auth.userId) throw new ApiError(403, 'FORBIDDEN', 'Hanya pembuat komentar yang dapat mengubahnya.');
    const content = requiredString(req.body?.content, 'Komentar', 4000);
    const updated = await prisma.taskComment.update({
      where: { id: comment.id },
      data: { content },
      include: { user: { select: { id: true, name: true } } },
    });
    res.json({ data: updated });
  } catch (error) {
    next(error);
  }
});

router.delete('/tasks/:taskId/comments/:commentId', async (req, res, next) => {
  try {
    const auth = requireAuth(req);
    await requireTaskMember(req.params.taskId, auth.userId);
    const comment = await prisma.taskComment.findFirst({
      where: { id: req.params.commentId, taskId: req.params.taskId },
      select: { id: true, userId: true },
    });
    if (!comment) throw notFound('Komentar tidak ditemukan.');
    if (comment.userId !== auth.userId) throw new ApiError(403, 'FORBIDDEN', 'Hanya pembuat komentar yang dapat menghapusnya.');
    await prisma.taskComment.delete({ where: { id: comment.id } });
    res.status(204).end();
  } catch (error) {
    next(error);
  }
});

export default router;
