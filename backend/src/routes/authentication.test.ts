import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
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
  } finally {
    await new Promise<void>((resolve, reject) => {
      server.close((error) => error ? reject(error) : resolve());
    });
  }
});
