import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { PersistentAuthStore, AuthServiceError } from './authStore';

function createTempDbPath(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'scamcheck-auth-test-'));
  return path.join(dir, 'users.json');
}

test('PersistentAuthStore registers user, blocks duplicate email/phone, and persists across restarts', () => {
  const dbPath = createTempDbPath();
  const secret = 'test-session-secret-0123456789abcdef';

  const store1 = new PersistentAuthStore({ dbFilePath: dbPath, sessionSecret: secret });
  const reg = store1.registerAccount({
    displayName: 'আনোয়ার হোসেন',
    phone: '+880 1712-345678',
    email: 'Anwar.Demo@Gmail.com',
    password: 'StrongPassword#2026',
    confirmPassword: 'StrongPassword#2026',
    district: 'ঢাকা',
    profession: 'ব্যবসায়ী / এফ-কমার্স উদ্যোক্তা',
    primaryMfs: 'বিকাশ (bKash)',
    acceptedTerms: true,
  });

  assert.equal(reg.user.email, 'anwar.demo@gmail.com');
  assert.equal(reg.user.phone, '01712345678');
  assert.equal(reg.user.district, 'ঢাকা');
  assert.ok(reg.token.split('.').length === 3);

  // Duplicate Gmail must be rejected
  assert.throws(
    () =>
      store1.registerAccount({
        displayName: 'অন্য নাম',
        phone: '01899887766',
        email: 'anwar.demo@gmail.com',
        password: 'AnotherPassword123',
        confirmPassword: 'AnotherPassword123',
        district: 'চট্টগ্রাম',
        profession: 'শিক্ষার্থী',
        acceptedTerms: true,
      }),
    (err: unknown) => err instanceof AuthServiceError && err.code === 'email_already_registered'
  );

  // Duplicate Phone must be rejected
  assert.throws(
    () =>
      store1.registerAccount({
        displayName: 'অন্য নাম',
        phone: '01712345678',
        email: 'different@gmail.com',
        password: 'AnotherPassword123',
        confirmPassword: 'AnotherPassword123',
        district: 'চট্টগ্রাম',
        profession: 'শিক্ষার্থী',
        acceptedTerms: true,
      }),
    (err: unknown) => err instanceof AuthServiceError && err.code === 'phone_already_registered'
  );

  // Simulate server restart by loading fresh PersistentAuthStore from same disk file
  const store2 = new PersistentAuthStore({ dbFilePath: dbPath, sessionSecret: secret });
  assert.equal(store2.getAccountCount(), 1);

  // Wrong / unregistered Gmail must NOT log in
  assert.throws(
    () =>
      store2.loginAccount({
        identifier: 'other.person@gmail.com',
        password: 'StrongPassword#2026',
      }),
    (err: unknown) => err instanceof AuthServiceError && err.code === 'account_not_found'
  );

  // Registered Gmail + wrong password must NOT log in
  assert.throws(
    () =>
      store2.loginAccount({
        identifier: 'anwar.demo@gmail.com',
        password: 'WrongPassword999',
      }),
    (err: unknown) => err instanceof AuthServiceError && err.code === 'invalid_credentials'
  );

  // Exact registered Gmail + exact password logs in cleanly
  const emailLogin = store2.loginAccount({
    identifier: 'ANWAR.DEMO@GMAIL.COM',
    password: 'StrongPassword#2026',
  });
  assert.equal(emailLogin.user.uid, reg.user.uid);
  assert.equal(emailLogin.user.phone, '01712345678');

  // Exact registered Phone + exact password logs in cleanly
  const phoneLogin = store2.loginAccount({
    identifier: '০১৭১২৩৪৫৬৭৮',
    password: 'StrongPassword#2026',
  });
  assert.equal(phoneLogin.user.uid, reg.user.uid);
  assert.equal(phoneLogin.user.email, 'anwar.demo@gmail.com');

  // Verify token & logout revocation
  const verified = store2.verifySessionToken(phoneLogin.token);
  assert.equal(verified?.uid, reg.user.uid);
  store2.revokeSessionToken(phoneLogin.token);
  assert.equal(store2.verifySessionToken(phoneLogin.token), null);

  fs.rmSync(path.dirname(dbPath), { recursive: true, force: true });
});
