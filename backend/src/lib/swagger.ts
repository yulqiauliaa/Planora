import { resolve } from 'node:path';
import swaggerJsdoc from 'swagger-jsdoc';

const routeFiles = process.env.NODE_ENV === 'production'
  ? ['dist/app.js', 'dist/routes/*.js']
  : ['src/app.ts', 'src/routes/*.ts'];

const swaggerSpec = swaggerJsdoc({
  definition: {
    openapi: '3.0.3',
    info: {
      title: 'Planora API',
      version: '1.0.0',
      description: 'API untuk autentikasi, proyek, tugas, anggota, komentar, dan progres Planora.',
    },
    servers: [{ url: '/', description: 'Server Planora aktif' }],
    security: [{ bearerAuth: [] }],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
        },
      },
      parameters: {
        ProjectId: {
          name: 'projectId',
          in: 'path',
          required: true,
          schema: { type: 'string' },
        },
        TaskId: {
          name: 'taskId',
          in: 'path',
          required: true,
          schema: { type: 'string' },
        },
        UserId: {
          name: 'userId',
          in: 'path',
          required: true,
          schema: { type: 'string' },
        },
        CommentId: {
          name: 'commentId',
          in: 'path',
          required: true,
          schema: { type: 'string' },
        },
      },
      schemas: {
        ApiError: {
          type: 'object',
          properties: {
            error: {
              type: 'object',
              properties: {
                code: { type: 'string' },
                message: { type: 'string' },
              },
              required: ['code', 'message'],
            },
          },
          required: ['error'],
        },
      },
    },
  },
  apis: routeFiles.map((file) => resolve(process.cwd(), file).replace(/\\/g, '/')),
});

export default swaggerSpec;
