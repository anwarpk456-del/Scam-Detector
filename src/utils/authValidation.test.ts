import test from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizeBdPhone,
  isValidBdPhone,
  normalizeEmail,
  isValidEmail,
  evaluatePasswordStrength,
  validateRegistrationInput,
  parseLoginIdentifier,
  buildSecurityId,
} from './authValidation';

test('normalizeBdPhone handles +880, 880, Bengali digits, and hyphens', () => {
  assert.equal(normalizeBdPhone('+880 1712-345678'), '01712345678');
  assert.equal(normalizeBdPhone('8801812345678'), '01812345678');
  assert.equal(normalizeBdPhone('০১৯১২-৩৪৫৬৭৮'), '01912345678');
  assert.equal(normalizeBdPhone('1712345678'), '01712345678');
  assert.equal(isValidBdPhone('01712345678'), true);
  assert.equal(isValidBdPhone('01212345678'), false);
  assert.equal(isValidBdPhone('0171234'), false);
});

test('email validation normalizes case and rejects malformed addresses', () => {
  assert.equal(normalizeEmail('  Anwar.Test@Gmail.COM '), 'anwar.test@gmail.com');
  assert.equal(isValidEmail('anwar.test@gmail.com'), true);
  assert.equal(isValidEmail('invalid-email'), false);
  assert.equal(isValidEmail('user@domain'), false);
});

test('password strength evaluator grades weak, fair, good, and strong passwords', () => {
  assert.equal(evaluatePasswordStrength('').level, 'empty');
  assert.equal(evaluatePasswordStrength('123456').level, 'weak');
  assert.equal(evaluatePasswordStrength('password1').level, 'fair');
  assert.equal(evaluatePasswordStrength('Password1').level, 'good');
  assert.equal(evaluatePasswordStrength('ScamCheck2026!').level, 'strong');
});

test('validateRegistrationInput rejects incomplete or mismatched registration payloads', () => {
  const res = validateRegistrationInput({
    displayName: 'A',
    phone: '01112345678',
    email: 'bad-email',
    password: '123',
    confirmPassword: '456',
    district: '',
    profession: '',
    acceptedTerms: false,
  });
  assert.equal(res.valid, false);
  assert.ok(res.fieldErrors.displayName);
  assert.ok(res.fieldErrors.phone);
  assert.ok(res.fieldErrors.email);
  assert.ok(res.fieldErrors.password);
  assert.ok(res.fieldErrors.confirmPassword);
  assert.ok(res.fieldErrors.district);
  assert.ok(res.fieldErrors.profession);
  assert.ok(res.fieldErrors.acceptedTerms);
});

test('validateRegistrationInput normalizes valid registration payload cleanly', () => {
  const res = validateRegistrationInput({
    displayName: '  আনোয়ার হোসেন ',
    phone: '+880 1712-345678',
    email: '  Anwar.BD@Gmail.com ',
    password: 'ScamCheck2026!',
    confirmPassword: 'ScamCheck2026!',
    district: 'ঢাকা',
    profession: 'ব্যবসায়ী / এফ-কমার্স উদ্যোক্তা',
    primaryMfs: 'বিকাশ (bKash)',
    acceptedTerms: true,
  });
  assert.equal(res.valid, true);
  assert.equal(res.normalized?.displayName, 'আনোয়ার হোসেন');
  assert.equal(res.normalized?.phone, '01712345678');
  assert.equal(res.normalized?.email, 'anwar.bd@gmail.com');
  assert.equal(res.normalized?.district, 'ঢাকা');
});

test('parseLoginIdentifier distinguishes valid email, valid BD phone, and invalid inputs', () => {
  assert.deepEqual(parseLoginIdentifier('User@Gmail.com'), {
    kind: 'email',
    normalized: 'user@gmail.com',
  });
  assert.deepEqual(parseLoginIdentifier('+8801712345678'), {
    kind: 'phone',
    normalized: '01712345678',
  });
  assert.equal(parseLoginIdentifier('hello').kind, 'invalid');
});

test('buildSecurityId produces deterministic non-empty BD-SC token', () => {
  const id1 = buildSecurityId('user@gmail.com', '01712345678', 'Rahim');
  const id2 = buildSecurityId('USER@gmail.com', '+8801712345678', 'Rahim');
  assert.equal(id1, id2);
  assert.match(id1, /^BD-SC-[0-9A-F]{8}$/);
});
