import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import jwt from 'jsonwebtoken';
import test from 'node:test';
import app from '../app';

test('protected API routers reject requests without a bearer token', async () => {
  const server = app.listen(0, '127.0.0.1');
  try {
    await new Promise<void>((resolve, reject) => {
      server.once('listening', resolve);
      server.once('error', reject);
    });
    const address = server.address();
    if (!address || typeof address === 'string') throw new Error('Test server did not bind a TCP port.');
    const baseUrl = `http://127.0.0.1:${(address as AddressInfo).port}`;
    const paths = [
      '/api/dashboard',
      '/api/projects',
      '/api/projects/example/tasks',
      '/api/tasks/example/comments',
      '/api/settings',
    ];

    const responses = await Promise.all(paths.map((path) => fetch(`${baseUrl}${path}`)));
    assert.deepEqual(responses.map((response) => response.status), paths.map(() => 401));

    const secret = process.env.JWT_SECRET ?? 'authentication-test-secret-with-at-least-32-characters';
    process.env.JWT_SECRET = secret;
    const expiredToken = jwt.sign({ sessionVersion: 0 }, secret, {
      subject: 'expired-test-user',
      expiresIn: -1,
    });
    const expiredResponse = await fetch(`${baseUrl}/api/projects`, {
      headers: { Authorization: `Bearer ${expiredToken}` },
    });
    assert.equal(expiredResponse.status, 401);
  } finally {
    await new Promise<void>((resolve, reject) => {
      server.close((error) => error ? reject(error) : resolve());
    });
  }
});

test('Swagger UI and the OpenAPI specification are publicly available', async () => {
  const server = app.listen(0, '127.0.0.1');
  try {
    await new Promise<void>((resolve, reject) => {
      server.once('listening', resolve);
      server.once('error', reject);
    });
    const address = server.address();
    if (!address || typeof address === 'string') throw new Error('Test server did not bind a TCP port.');
    const baseUrl = `http://127.0.0.1:${(address as AddressInfo).port}`;

    const specResponse = await fetch(`${baseUrl}/api-docs.json`);
    assert.equal(specResponse.status, 200);
    const spec = await specResponse.json() as {
      openapi?: string;
      paths?: Record<string, unknown>;
    };
    assert.equal(spec.openapi, '3.0.3');
    assert.ok(spec.paths?.['/api/auth/login']);
    assert.ok(spec.paths?.['/api/projects/{projectId}/members/{userId}']);
    assert.ok(spec.paths?.['/api/tasks/{taskId}/status']);

    const uiResponse = await fetch(`${baseUrl}/api-docs`);
    assert.equal(uiResponse.status, 200);
    assert.match(await uiResponse.text(), /swagger-ui/i);
  } finally {
    await new Promise<void>((resolve, reject) => {
      server.close((error) => error ? reject(error) : resolve());
    });
  }
});
