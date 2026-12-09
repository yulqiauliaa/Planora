import assert from 'node:assert/strict';
import test from 'node:test';
import { TaskStatus } from '@prisma/client';
import { ApiError } from './errors';
import { isAllowedTaskStatusTransition } from './task-status';
import { enumValue, pagination, parseDate, requiredString } from './validation';

test('pagination applies defaults and rejects invalid bounds', () => {
  assert.deepEqual(pagination({}), { page: 1, limit: 20, skip: 0 });
  assert.deepEqual(pagination({ page: '3', limit: '10' }), { page: 3, limit: 10, skip: 20 });
  assert.throws(() => pagination({ page: '0' }), /page harus positif/);
  assert.throws(() => pagination({ limit: '101' }), /limit harus antara/);
});

test('task status transitions match the project workflow', () => {
  assert.equal(isAllowedTaskStatusTransition(TaskStatus.TODO, TaskStatus.IN_PROGRESS), true);
  assert.equal(isAllowedTaskStatusTransition(TaskStatus.IN_PROGRESS, TaskStatus.DONE), true);
  assert.equal(isAllowedTaskStatusTransition(TaskStatus.DONE, TaskStatus.IN_PROGRESS), true);
  assert.equal(isAllowedTaskStatusTransition(TaskStatus.TODO, TaskStatus.DONE), false);
  assert.equal(isAllowedTaskStatusTransition(TaskStatus.DONE, TaskStatus.TODO), false);
});

test('required strings are trimmed and validated', () => {
  assert.equal(requiredString('  Planora  ', 'Nama'), 'Planora');
  assert.throws(() => requiredString('  ', 'Nama'), /wajib diisi/);
  assert.throws(() => requiredString('too long', 'Nama', 3), /maksimal 3/);
});

test('date and enum values reject malformed input', () => {
  assert.equal(parseDate('2026-12-04T00:00:00.000Z', 'deadline')?.toISOString(), '2026-12-04T00:00:00.000Z');
  assert.throws(() => parseDate('yesterday', 'deadline'), /tanggal ISO 8601/);
  assert.throws(() => parseDate('12/04/2026', 'deadline'), /tanggal ISO 8601/);
  assert.equal(enumValue('TODO', ['TODO', 'DONE'] as const, 'status'), 'TODO');
  assert.throws(() => enumValue('UNKNOWN', ['TODO', 'DONE'] as const, 'status'), (error: unknown) => {
    assert.ok(error instanceof ApiError);
    assert.equal(error.status, 400);
    assert.equal(error.code, 'VALIDATION_ERROR');
    assert.equal(error.message, 'status tidak valid.');
    return true;
  });
});
