import { Router } from 'express';
import { prisma } from '../lib/prisma';
import { badRequest } from '../lib/errors';
import { authenticate, requireAuth } from '../middleware/authenticate';

const router = Router();
const defaultPreferences = {
  taskAssignments: true,
  deadlineReminders: true,
  weeklySummary: false,
};
const preferenceFields = [
  'taskAssignments',
  'deadlineReminders',
  'weeklySummary',
] as const;

router.use(authenticate);

router.get('/', async (req, res, next) => {
  try {
    const { userId } = requireAuth(req);
    const preferences = await prisma.userPreference.findUnique({ where: { userId } });
    res.json({ data: preferences ?? defaultPreferences });
  } catch (error) {
    next(error);
  }
});

router.patch('/', async (req, res, next) => {
  try {
    const { userId } = requireAuth(req);
    const body = req.body ?? {};
    const changes: Record<string, boolean | string> = {};

    for (const field of preferenceFields) {
      if (!(field in body)) continue;
      const value: unknown = body[field];
      if (typeof value !== 'boolean') throw badRequest(`${field} harus bernilai true atau false.`);
      changes[field] = value;
    }

    if (Object.keys(changes).length === 0) throw badRequest('Tidak ada preferensi yang dikirim.');
    const preferences = await prisma.userPreference.upsert({
      where: { userId },
      create: { userId, ...changes },
      update: changes,
    });
    res.json({ data: preferences });
  } catch (error) {
    next(error);
  }
});

export default router;
