import { test } from 'node:test';
import assert from 'node:assert/strict';
import jwt from 'jsonwebtoken';
import { issueEmailVerification, readVerificationEmail } from '../server/utils/emailVerification';

const secret = 'local-test-only';
const email = 'signup@example.com';

test('a fresh signup link passes the same preview and confirmation checks as a resend', () => {
  const { token, expiresAt } = issueEmailVerification(email, secret);
  assert.equal(readVerificationEmail(token, secret), email);
  assert.equal(readVerificationEmail(token, secret), email);
  assert.ok(Math.abs(expiresAt.getTime() - Date.now() - 86400000) < 2000);
});

test('verification still rejects expired links, unrelated purposes and untyped signup tokens', () => {
  for (const payload of [
    { email }, { email, purpose: 'password-reset' },
    { email, purpose: 'email-verification', exp: 1 },
  ]) {
    assert.throws(() => readVerificationEmail(jwt.sign(payload, secret), secret));
  }
  assert.throws(() => readVerificationEmail(issueEmailVerification(email, secret).token, 'wrong'));
});
