import express from 'express';
import cors from 'cors';
import swaggerUi from 'swagger-ui-express';
import authRouter from './routes/auth';
import commentsRouter from './routes/comments';
import dashboardRouter from './routes/dashboard';
import projectsRouter from './routes/projects';
import settingsRouter from './routes/settings';
import tasksRouter from './routes/tasks';
import { ApiError, errorHandler } from './lib/errors';
import swaggerSpec from './lib/swagger';

const app = express();
const configuredOrigins = process.env.FRONTEND_ORIGINS
  ?.split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);
const allowedOrigins = configuredOrigins
  ?? (process.env.NODE_ENV === 'production'
    ? []
    : ['http://localhost:5173', 'http://127.0.0.1:5173']);

app.use(cors({
  origin(origin, callback) {
    if (!origin || allowedOrigins.includes(origin)) {
      callback(null, true);
      return;
    }
    callback(new ApiError(403, 'FORBIDDEN', 'Origin tidak diizinkan oleh kebijakan CORS.'));
  },
}));
app.use(express.json({ limit: '1mb' }));

/**
 * @openapi
 * /api/health:
 *   get:
 *     tags: [System]
 *     summary: Check API health
 *     security: []
 *     responses:
 *       '200':
 *         description: API is available
 */
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', message: 'Backend Planora berjalan lancar' });
});

app.get('/api-docs.json', (_req, res) => {
  res.json(swaggerSpec);
});
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));

app.use('/api/auth', authRouter);
app.use('/api/dashboard', dashboardRouter);
app.use('/api/projects', projectsRouter);
app.use('/api/settings', settingsRouter);
app.use('/api', tasksRouter);
app.use('/api', commentsRouter);

app.use((_req, res) => {
  res.status(404).json({
    error: { code: 'NOT_FOUND', message: 'Endpoint tidak ditemukan.' },
  });
});
app.use(errorHandler);

export default app;
