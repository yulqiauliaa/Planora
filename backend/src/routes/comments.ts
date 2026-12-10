import { Router } from 'express';
import { prisma } from '../lib/prisma';
import { ApiError, notFound } from '../lib/errors';
import { pagination, requiredString } from '../lib/validation';
import { requireProjectMember, requireTaskMember } from '../lib/project-access';
import { authenticate, requireAuth } from '../middleware/authenticate';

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
        include: { user: { select: { id: true, name: true, role: true } } },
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
      include: { user: { select: { id: true, name: true, role: true } } },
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
      include: { user: { select: { id: true, name: true, role: true } } },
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
        include: { user: { select: { id: true, name: true, role: true } } },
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
      include: { user: { select: { id: true, name: true, role: true } } },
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
      include: { user: { select: { id: true, name: true, role: true } } },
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
