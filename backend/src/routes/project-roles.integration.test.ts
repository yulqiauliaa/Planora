import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import type { AddressInfo } from 'node:net';
import test from 'node:test';
import app from '../app';
import { prisma } from '../lib/prisma';

interface AuthResponse {
  data: {
    accessToken: string;
    user: { id: string; name: string; email: string; role?: string };
  };
}

interface DataResponse<T> {
  data: T;
}

test('project access and roles are scoped to each membership', async () => {
  const databaseUrl = process.env.TEST_DATABASE_URL;
  if (!databaseUrl) throw new Error('TEST_DATABASE_URL must point to a dedicated test database.');

  const databaseName = new URL(databaseUrl).pathname.slice(1).split('?')[0];
  if (!databaseName.toLowerCase().includes('test')) {
    throw new Error('TEST_DATABASE_URL database name must contain "test".');
  }
  if (process.env.DATABASE_URL !== databaseUrl) {
    throw new Error('DATABASE_URL must be set to TEST_DATABASE_URL before integration tests start.');
  }

  process.env.JWT_SECRET ??= 'project-roles-integration-test-secret-32-characters';

  const server = app.listen(0, '127.0.0.1');

  try {
    await new Promise<void>((resolve, reject) => {
      server.once('listening', resolve);
      server.once('error', reject);
    });
    const address = server.address();
    if (!address || typeof address === 'string') throw new Error('Test server did not bind a TCP port.');
    const baseUrl = `http://127.0.0.1:${(address as AddressInfo).port}`;
    const suffix = randomUUID();

    async function request<T>(
      path: string,
      options: { token?: string; method?: string; body?: unknown } = {},
    ) {
      const response = await fetch(`${baseUrl}${path}`, {
        method: options.method ?? 'GET',
        headers: {
          ...(options.body === undefined ? {} : { 'Content-Type': 'application/json' }),
          ...(options.token ? { Authorization: `Bearer ${options.token}` } : {}),
        },
        ...(options.body === undefined ? {} : { body: JSON.stringify(options.body) }),
      });
      const body = response.status === 204 ? undefined : await response.json() as T;
      return { response, body };
    }

    async function register(name: string) {
      const { response, body } = await request<AuthResponse>('/api/auth/register', {
        method: 'POST',
        body: {
          name,
          email: `${name.toLowerCase()}-${suffix}@example.test`,
          password: 'integration-password-123',
        },
      });
      assert.equal(response.status, 201);
      assert.equal('role' in body!.data.user, false);
      return body!.data;
    }

    const unauthenticated = await request('/api/projects');
    assert.equal(unauthenticated.response.status, 401);

    const creator = await register('Creator');
    const secondUser = await register('Second');
    const createdProject = await request<DataResponse<{ id: string; projectRole: string }>>('/api/projects', {
      method: 'POST',
      token: creator.accessToken,
      body: { name: `Creator project ${suffix}` },
    });
    assert.equal(createdProject.response.status, 201);
    assert.equal(createdProject.body?.data.projectRole, 'PROJECT_MANAGER');
    const projectId = createdProject.body!.data.id;

    const hiddenProject = await request(`/api/projects/${projectId}`, { token: secondUser.accessToken });
    assert.equal(hiddenProject.response.status, 404);

    const secondProjectResult = await request<DataResponse<{ id: string }>>('/api/projects', {
      method: 'POST',
      token: secondUser.accessToken,
      body: { name: `Second project ${suffix}` },
    });
    assert.equal(secondProjectResult.response.status, 201);
    const secondProjectId = secondProjectResult.body!.data.id;

    const addedSecondUser = await request<DataResponse<{ role: string }>>(
      `/api/projects/${projectId}/members`,
      { method: 'POST', token: creator.accessToken, body: { userId: secondUser.user.id } },
    );
    assert.equal(addedSecondUser.response.status, 201);
    assert.equal(addedSecondUser.body?.data.role, 'TEAM_MEMBER');

    const addedCreator = await request<DataResponse<{ role: string }>>(
      `/api/projects/${secondProjectId}/members`,
      { method: 'POST', token: secondUser.accessToken, body: { userId: creator.user.id } },
    );
    assert.equal(addedCreator.response.status, 201);
    assert.equal(addedCreator.body?.data.role, 'TEAM_MEMBER');

    const creatorProjects = await request<DataResponse<Array<{ id: string; projectRole: string }>>>(
      '/api/projects',
      { token: creator.accessToken },
    );
    assert.equal(
      creatorProjects.body?.data.find((project) => project.id === projectId)?.projectRole,
      'PROJECT_MANAGER',
    );
    assert.equal(
      creatorProjects.body?.data.find((project) => project.id === secondProjectId)?.projectRole,
      'TEAM_MEMBER',
    );

    const forbiddenTask = await request(`/api/projects/${projectId}/tasks`, {
      method: 'POST',
      token: secondUser.accessToken,
      body: { title: 'Forbidden task' },
    });
    assert.equal(forbiddenTask.response.status, 403);

    const wrongProjectTask = await request(`/api/projects/${secondProjectId}/tasks`, {
      method: 'POST',
      token: creator.accessToken,
      body: { title: 'Wrong project task' },
    });
    assert.equal(wrongProjectTask.response.status, 403);

    const createdTask = await request<DataResponse<{ id: string }>>(`/api/projects/${projectId}/tasks`, {
      method: 'POST',
      token: creator.accessToken,
      body: { title: 'Assigned task', assigneeId: secondUser.user.id },
    });
    assert.equal(createdTask.response.status, 201);
    const taskId = createdTask.body!.data.id;

    const assignedUserStatus = await request(`/api/tasks/${taskId}/status`, {
      method: 'PATCH',
      token: secondUser.accessToken,
      body: { status: 'IN_PROGRESS' },
    });
    assert.equal(assignedUserStatus.response.status, 200);

    const statusHistory = await request<DataResponse<Array<{ newStatus: string }>>>(
      `/api/projects/${projectId}/task-status-history`,
      { token: secondUser.accessToken },
    );
    assert.equal(statusHistory.response.status, 200);
    assert.equal(statusHistory.body?.data.length, 1);
    assert.equal(statusHistory.body?.data[0].newStatus, 'IN_PROGRESS');

    const activeTaskMemberRemoval = await request(`/api/projects/${projectId}/members/${secondUser.user.id}`, {
      method: 'DELETE',
      token: creator.accessToken,
    });
    assert.equal(activeTaskMemberRemoval.response.status, 409);

    const projectComment = await request<DataResponse<{ id: string }>>(`/api/projects/${projectId}/comments`, {
      method: 'POST',
      token: secondUser.accessToken,
      body: { content: 'Comment by member' },
    });
    assert.equal(projectComment.response.status, 201);
    const forbiddenCommentDelete = await request(
      `/api/projects/${projectId}/comments/${projectComment.body!.data.id}`,
      { method: 'DELETE', token: creator.accessToken },
    );
    assert.equal(forbiddenCommentDelete.response.status, 403);

    const promoteSecondUser = await request(
      `/api/projects/${projectId}/members/${secondUser.user.id}`,
      { method: 'PATCH', token: creator.accessToken, body: { role: 'PROJECT_MANAGER' } },
    );
    assert.equal(promoteSecondUser.response.status, 200);

    const demoteCreator = await request(
      `/api/projects/${projectId}/members/${creator.user.id}`,
      { method: 'PATCH', token: secondUser.accessToken, body: { role: 'TEAM_MEMBER' } },
    );
    assert.equal(demoteCreator.response.status, 200);

    const demoteLastManager = await request(
      `/api/projects/${projectId}/members/${secondUser.user.id}`,
      { method: 'PATCH', token: secondUser.accessToken, body: { role: 'TEAM_MEMBER' } },
    );
    assert.equal(demoteLastManager.response.status, 409);

    const formerManagerTask = await request(`/api/projects/${projectId}/tasks`, {
      method: 'POST',
      token: creator.accessToken,
      body: { title: 'No longer manager' },
    });
    assert.equal(formerManagerTask.response.status, 403);

    const creatorArchiveDenied = await request(`/api/projects/${projectId}`, {
      method: 'DELETE',
      token: secondUser.accessToken,
    });
    assert.equal(creatorArchiveDenied.response.status, 403);

    const creatorLeaves = await request(`/api/projects/${projectId}/members/${creator.user.id}`, {
      method: 'DELETE',
      token: creator.accessToken,
    });
    assert.equal(creatorLeaves.response.status, 204);

    const remainingManagerArchives = await request(`/api/projects/${projectId}`, {
      method: 'DELETE',
      token: secondUser.accessToken,
    });
    assert.equal(remainingManagerArchives.response.status, 204);

    const creatorCannotArchiveSecondProject = await request(`/api/projects/${secondProjectId}`, {
      method: 'DELETE',
      token: creator.accessToken,
    });
    assert.equal(creatorCannotArchiveSecondProject.response.status, 403);

    const lastManagerCannotLeave = await request(
      `/api/projects/${secondProjectId}/members/${secondUser.user.id}`,
      { method: 'DELETE', token: secondUser.accessToken },
    );
    assert.equal(lastManagerCannotLeave.response.status, 409);

    const projectCreatorArchives = await request(`/api/projects/${secondProjectId}`, {
      method: 'DELETE',
      token: secondUser.accessToken,
    });
    assert.equal(projectCreatorArchives.response.status, 204);
  } finally {
    await new Promise<void>((resolve, reject) => {
      server.close((error: Error | undefined) => error ? reject(error) : resolve());
    });
    await prisma.$disconnect();
  }
});
