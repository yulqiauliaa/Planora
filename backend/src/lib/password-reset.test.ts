import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createPasswordResetToken,
  hashPasswordResetToken,
  PASSWORD_RESET_TOKEN_TTL_MS,
} from './password-reset';

test('password reset tokens are random, hashed for storage, and expire after one hour', () => {
  const now = Date.UTC(2026, 11, 11);
  const first = createPasswordResetToken(now);
  const second = createPasswordResetToken(now);

  assert.match(first.token, /^[a-f0-9]{64}$/);
  assert.notEqual(first.token, second.token);
  assert.equal(first.tokenHash, hashPasswordResetToken(first.token));
  assert.notEqual(first.tokenHash, first.token);
  assert.equal(first.expiresAt.getTime(), now + PASSWORD_RESET_TOKEN_TTL_MS);
});
