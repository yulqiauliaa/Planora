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

interface StatusHistoryEntry {
  taskId: string;
  oldStatus: string;
  newStatus: string;
  changedAt: string;
  changedBy: { id: string };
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
    const outsider = await register('Outsider');
    const duplicateEmail = await request('/api/auth/register', {
      method: 'POST',
      body: { name: 'Duplicate', email: creator.user.email, password: 'integration-password-123' },
    });
    assert.equal(duplicateEmail.response.status, 409);
    const shortPassword = await request('/api/auth/register', {
      method: 'POST',
      body: { name: 'Short password', email: `short-${suffix}@example.test`, password: 'short' },
    });
    assert.equal(shortPassword.response.status, 400);
    const longPassword = await request('/api/auth/register', {
      method: 'POST',
      body: {
        name: 'Long password',
        email: `long-${suffix}@example.test`,
        password: 'a'.repeat(73),
      },
    });
    assert.equal(longPassword.response.status, 400);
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
    const outsiderProjectTasks = await request(`/api/projects/${projectId}/tasks`, { token: outsider.accessToken });
    assert.equal(outsiderProjectTasks.response.status, 404);
    const outsiderProjectComments = await request(`/api/projects/${projectId}/comments`, { token: outsider.accessToken });
    assert.equal(outsiderProjectComments.response.status, 404);
    const outsiderProjectHistory = await request(
      `/api/projects/${projectId}/task-status-history`,
      { token: outsider.accessToken },
    );
    assert.equal(outsiderProjectHistory.response.status, 404);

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

    const memberCannotUpdateProject = await request(`/api/projects/${projectId}`, {
      method: 'PATCH',
      token: secondUser.accessToken,
      body: { name: 'Forbidden update' },
    });
    assert.equal(memberCannotUpdateProject.response.status, 403);
    const memberCannotAddUser = await request(`/api/projects/${projectId}/members`, {
      method: 'POST',
      token: secondUser.accessToken,
      body: { userId: outsider.user.id },
    });
    assert.equal(memberCannotAddUser.response.status, 403);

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

    const invalidAssigneeTask = await request(`/api/projects/${projectId}/tasks`, {
      method: 'POST',
      token: creator.accessToken,
      body: { title: 'Invalid assignee task', assigneeId: outsider.user.id },
    });
    assert.equal(invalidAssigneeTask.response.status, 400);

    const createdTask = await request<DataResponse<{ id: string }>>(`/api/projects/${projectId}/tasks`, {
      method: 'POST',
      token: creator.accessToken,
      body: { title: 'Assigned task' },
    });
    assert.equal(createdTask.response.status, 201);
    const taskId = createdTask.body!.data.id;

    const outsiderTask = await request(`/api/tasks/${taskId}`, { token: outsider.accessToken });
    assert.equal(outsiderTask.response.status, 404);
    const outsiderTaskComments = await request(`/api/tasks/${taskId}/comments`, { token: outsider.accessToken });
    assert.equal(outsiderTaskComments.response.status, 404);

    const unassignedMemberStatus = await request(`/api/tasks/${taskId}/status`, {
      method: 'PATCH',
      token: secondUser.accessToken,
      body: { status: 'IN_PROGRESS' },
    });
    assert.equal(unassignedMemberStatus.response.status, 403);

    const assignTask = await request(`/api/tasks/${taskId}`, {
      method: 'PATCH',
      token: creator.accessToken,
      body: { assigneeId: secondUser.user.id },
    });
    assert.equal(assignTask.response.status, 200);

    const assignedUserStatus = await request(`/api/tasks/${taskId}/status`, {
      method: 'PATCH',
      token: secondUser.accessToken,
      body: { status: 'IN_PROGRESS' },
    });
    assert.equal(assignedUserStatus.response.status, 200);

    const statusHistory = await request<DataResponse<StatusHistoryEntry[]>>(
      `/api/projects/${projectId}/task-status-history`,
      { token: secondUser.accessToken },
    );
    assert.equal(statusHistory.response.status, 200);
    assert.equal(statusHistory.body?.data.length, 1);
    assert.equal(statusHistory.body?.data[0].taskId, taskId);
    assert.equal(statusHistory.body?.data[0].oldStatus, 'TODO');
    assert.equal(statusHistory.body?.data[0].newStatus, 'IN_PROGRESS');
    assert.equal(statusHistory.body?.data[0].changedBy.id, secondUser.user.id);
    assert.ok(Number.isFinite(Date.parse(statusHistory.body!.data[0].changedAt)));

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
    const forbiddenProjectCommentEdit = await request(
      `/api/projects/${projectId}/comments/${projectComment.body!.data.id}`,
      { method: 'PATCH', token: creator.accessToken, body: { content: 'Edited by another member' } },
    );
    assert.equal(forbiddenProjectCommentEdit.response.status, 403);
    const forbiddenProjectCommentDelete = await request(
      `/api/projects/${projectId}/comments/${projectComment.body!.data.id}`,
      { method: 'DELETE', token: creator.accessToken },
    );
    assert.equal(forbiddenProjectCommentDelete.response.status, 403);

    const taskComment = await request<DataResponse<{ id: string }>>(`/api/tasks/${taskId}/comments`, {
      method: 'POST',
      token: secondUser.accessToken,
      body: { content: 'Task comment by member' },
    });
    assert.equal(taskComment.response.status, 201);
    const forbiddenTaskCommentEdit = await request(
      `/api/tasks/${taskId}/comments/${taskComment.body!.data.id}`,
      { method: 'PATCH', token: creator.accessToken, body: { content: 'Edited by another member' } },
    );
    assert.equal(forbiddenTaskCommentEdit.response.status, 403);
    const forbiddenTaskCommentDelete = await request(
      `/api/tasks/${taskId}/comments/${taskComment.body!.data.id}`,
      { method: 'DELETE', token: creator.accessToken },
    );
    assert.equal(forbiddenTaskCommentDelete.response.status, 403);

    const progressTask = await request<DataResponse<{ id: string }>>(`/api/projects/${projectId}/tasks`, {
      method: 'POST',
      token: creator.accessToken,
      body: { title: 'Progress task', assigneeId: secondUser.user.id },
    });
    assert.equal(progressTask.response.status, 201);
    const progressTaskId = progressTask.body!.data.id;
    const directCompletion = await request(`/api/tasks/${progressTaskId}/status`, {
      method: 'PATCH',
      token: secondUser.accessToken,
      body: { status: 'DONE' },
    });
    assert.equal(directCompletion.response.status, 409);

    const concurrentUpdates = await Promise.all([
      request(`/api/tasks/${progressTaskId}/status`, {
        method: 'PATCH',
        token: secondUser.accessToken,
        body: { status: 'IN_PROGRESS' },
      }),
      request(`/api/tasks/${progressTaskId}/status`, {
        method: 'PATCH',
        token: secondUser.accessToken,
        body: { status: 'IN_PROGRESS' },
      }),
    ]);
    assert.deepEqual(
      concurrentUpdates.map(({ response }) => response.status).sort(),
      [200, 409],
    );

    const progressHistory = await request<DataResponse<StatusHistoryEntry[]>>(
      `/api/projects/${projectId}/task-status-history?taskId=${progressTaskId}`,
      { token: secondUser.accessToken },
    );
    assert.equal(progressHistory.body?.data.length, 1);

    const markProgressTaskDone = await request(`/api/tasks/${progressTaskId}/status`, {
      method: 'PATCH',
      token: secondUser.accessToken,
      body: { status: 'DONE' },
    });
    assert.equal(markProgressTaskDone.response.status, 200);

    const completedTaskHistory = await request<DataResponse<StatusHistoryEntry[]>>(
      `/api/projects/${projectId}/task-status-history?taskId=${progressTaskId}`,
      { token: secondUser.accessToken },
    );
    assert.deepEqual(
      completedTaskHistory.body?.data.map((entry) => [entry.oldStatus, entry.newStatus]),
      [['IN_PROGRESS', 'DONE'], ['TODO', 'IN_PROGRESS']],
    );
    assert.ok(completedTaskHistory.body?.data.every((entry) =>
      entry.changedBy.id === secondUser.user.id && Number.isFinite(Date.parse(entry.changedAt)),
    ));

    const progress = await request<DataResponse<{
      total: number;
      byStatus: { TODO: number; IN_PROGRESS: number; DONE: number };
    }>>(`/api/projects/${projectId}/progress`, { token: secondUser.accessToken });
    assert.equal(progress.response.status, 200);
    assert.equal(progress.body?.data.total, 2);
    assert.equal(progress.body?.data.byStatus.IN_PROGRESS, 1);
    assert.equal(progress.body?.data.byStatus.DONE, 1);

    const projectList = await request<DataResponse<Array<{ id: string; progress: number }>>>('/api/projects', {
      token: secondUser.accessToken,
    });
    assert.equal(projectList.body?.data.find((project) => project.id === projectId)?.progress, 50);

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

    const ordinaryMemberArchiveDenied = await request(`/api/projects/${projectId}`, {
      method: 'DELETE',
      token: creator.accessToken,
    });
    assert.equal(ordinaryMemberArchiveDenied.response.status, 403);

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

    const archivePolicyProject = await request<DataResponse<{ id: string }>>('/api/projects', {
      method: 'POST',
      token: creator.accessToken,
      body: { name: `Archive policy project ${suffix}` },
    });
    assert.equal(archivePolicyProject.response.status, 201);
    const archivePolicyProjectId = archivePolicyProject.body!.data.id;
    await request(`/api/projects/${archivePolicyProjectId}/members`, {
      method: 'POST',
      token: creator.accessToken,
      body: { userId: secondUser.user.id },
    });
    const promoteArchiveManager = await request(
      `/api/projects/${archivePolicyProjectId}/members/${secondUser.user.id}`,
      { method: 'PATCH', token: creator.accessToken, body: { role: 'PROJECT_MANAGER' } },
    );
    assert.equal(promoteArchiveManager.response.status, 200);

    const nonCreatorManagerArchives = await request(`/api/projects/${archivePolicyProjectId}`, {
      method: 'DELETE',
      token: secondUser.accessToken,
    });
    assert.equal(nonCreatorManagerArchives.response.status, 204);
  } finally {
    await new Promise<void>((resolve, reject) => {
      server.close((error: Error | undefined) => error ? reject(error) : resolve());
    });
    await prisma.$disconnect();
  }
});
