// Run: npm test. Personal logins: password hashing, and the signed session cookie.
import test from 'node:test';
import assert from 'node:assert/strict';

process.env.ADMIN_PASSWORD = 'main-admin-password';
process.env.FINANCE_KEY = 'test-key-for-unit-tests';
const { hashPassword, passwordOk } = await import('./logins.js');
const { sessionCookie, readSession } = await import('./auth.js');

test('passwords are stored as hashes and checked', () => {
  const login = { ...hashPassword('mango-river-lantern-seven') };
  assert.ok(!JSON.stringify(login).includes('mango'));
  assert.equal(passwordOk(login, 'mango-river-lantern-seven'), true);
  assert.equal(passwordOk(login, 'mango-river-lantern-eight'), false);
});

test('the session cookie names the person and cannot be forged', () => {
  const cookie = sessionCookie('u-abc123', 'deadbeefcafe').split(';')[0];
  assert.deepEqual(readSession(cookie), { user: 'u-abc123', ver: 'deadbeefcafe' });
  assert.equal(readSession(cookie.replace('u-abc123', 'admin')), null, 'changing the user breaks the signature');
  assert.deepEqual(readSession(sessionCookie().split(';')[0]), { user: 'admin', ver: '' });
  assert.equal(readSession('rck_admin=123.sig'), null, 'old two-part cookies are refused');
});
