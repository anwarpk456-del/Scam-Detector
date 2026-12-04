export const BD_DISTRICTS = [
  'ঢাকা',
  'চট্টগ্রাম',
  'রাজশাহী',
  'খুলনা',
  'সিলেট',
  'বরিশাল',
  'রংপুর',
  'ময়মনসিংহ',
  'গাজীপুর',
  'নারায়ণগঞ্জ',
  'কুমিল্লা',
  'বগুড়া',
  'যশোর',
  'কক্সবাজার',
  'নোয়াখালী',
  'ফরিদপুর',
  'অন্যান্য / প্রবাসী',
] as const;

export const ACCOUNT_PROFESSIONS = [
  'ব্যক্তিগত সুরক্ষা (সাধারণ নাগরিক)',
  'অনলাইন ক্রেতা / ই-কমার্স ব্যবহারকারী',
  'ব্যবসায়ী / এফ-কমার্স উদ্যোক্তা',
  'ফ্রিল্যান্সার / আইটি পেশাজীবী',
  'চাকরিজীবী',
  'শিক্ষার্থী',
  'প্রবাসী বাংলাদেশি',
] as const;

export const PRIMARY_MFS_OPTIONS = [
  'বিকাশ (bKash)',
  'নগদ (Nagad)',
  'রকেট (Rocket)',
  'উপায় (Upay)',
  'ব্যাংক অ্যাকাউন্ট / অন্যান্য',
] as const;

const BN_DIGIT_MAP: Record<string, string> = {
  '০': '0',
  '১': '1',
  '২': '2',
  '৩': '3',
  '৪': '4',
  '৫': '5',
  '৬': '6',
  '৭': '7',
  '৮': '8',
  '৯': '9',
};

export function toEnglishDigits(input: string): string {
  return String(input || '').replace(/[০-৯]/g, (ch) => BN_DIGIT_MAP[ch] ?? ch);
}

/**
 * Normalizes Bangladeshi mobile numbers into canonical 11-digit local format (01XXXXXXXXX).
 * Accepts +88017..., 88017..., 017..., spaces, hyphens, and Bengali digits.
 */
export function normalizeBdPhone(raw: string): string {
  const digits = toEnglishDigits(raw).replace(/\D/g, '');
  if (digits.startsWith('8801') && digits.length === 13) {
    return `0${digits.slice(3)}`;
  }
  if (digits.startsWith('1') && digits.length === 10) {
    return `0${digits}`;
  }
  return digits;
}

export function isValidBdPhone(raw: string): boolean {
  const normalized = normalizeBdPhone(raw);
  return /^01[3-9]\d{8}$/.test(normalized);
}

export function normalizeEmail(raw: string): string {
  return String(raw || '').trim().toLowerCase();
}

export function isValidEmail(raw: string): boolean {
  const email = normalizeEmail(raw);
  if (email.length < 5 || email.length > 120) return false;
  return /^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/.test(email);
}

export interface PasswordStrengthResult {
  score: 0 | 1 | 2 | 3 | 4;
  level: 'empty' | 'weak' | 'fair' | 'good' | 'strong';
  labelBn: string;
}

export function evaluatePasswordStrength(password: string): PasswordStrengthResult {
  if (!password) {
    return { score: 0, level: 'empty', labelBn: '' };
  }
  let score = 0;
  if (password.length >= 6) score += 1;
  if (password.length >= 8) score += 1;
  if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score += 1;
  if (/\d/.test(password) && /[^A-Za-z0-9]/.test(password)) score += 1;

  if (score <= 1) {
    return { score: 1, level: 'weak', labelBn: 'দুর্বল পাসওয়ার্ড' };
  }
  if (score === 2) {
    return { score: 2, level: 'fair', labelBn: 'মাঝারি পাসওয়ার্ড' };
  }
  if (score === 3) {
    return { score: 3, level: 'good', labelBn: 'ভালো পাসওয়ার্ড' };
  }
  return { score: 4, level: 'strong', labelBn: 'শক্তিশালী পাসওয়ার্ড' };
}

export interface RegistrationInput {
  displayName: string;
  phone: string;
  email: string;
  password: string;
  confirmPassword: string;
  district: string;
  profession: string;
  primaryMfs?: string;
  acceptedTerms: boolean;
}

export interface NormalizedRegistrationData {
  displayName: string;
  phone: string;
  email: string;
  password: string;
  district: string;
  profession: string;
  primaryMfs: string;
}

export interface RegistrationValidationResult {
  valid: boolean;
  errorBn?: string;
  fieldErrors: Partial<Record<keyof RegistrationInput, string>>;
  normalized?: NormalizedRegistrationData;
}

export function validateRegistrationInput(
  input: RegistrationInput
): RegistrationValidationResult {
  const fieldErrors: Partial<Record<keyof RegistrationInput, string>> = {};

  const displayName = String(input.displayName || '').trim();
  const phone = normalizeBdPhone(input.phone || '');
  const email = normalizeEmail(input.email || '');
  const password = String(input.password || '');
  const confirmPassword = String(input.confirmPassword || '');
  const district = String(input.district || '').trim();
  const profession = String(input.profession || '').trim();
  const primaryMfs = String(input.primaryMfs || PRIMARY_MFS_OPTIONS[0]).trim().slice(0, 60);

  if (displayName.length < 2 || displayName.length > 60) {
    fieldErrors.displayName = 'অনুগ্রহ করে আপনার পূর্ণ নাম লিখুন (২ থেকে ৬০ অক্ষর)।';
  }

  if (!isValidBdPhone(phone)) {
    fieldErrors.phone =
      'সঠিক ১১ ডিজিটের বাংলাদেশি মোবাইল নম্বর দিন (যেমন: 017XXXXXXXX)।';
  }

  if (!isValidEmail(email)) {
    fieldErrors.email =
      'অনুগ্রহ করে একটি সঠিক জিমেইল বা ইমেইল ঠিকানা লিখুন (যেমন: name@gmail.com)।';
  }

  if (password.length < 6 || password.length > 100) {
    fieldErrors.password = 'পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।';
  }

  if (confirmPassword !== password) {
    fieldErrors.confirmPassword = 'দুটি পাসওয়ার্ড মেলেনি। আবার সঠিকভাবে লিখুন।';
  }

  if (!district || district.length > 60) {
    fieldErrors.district = 'অনুগ্রহ করে আপনার জেলা বা বিভাগ নির্বাচন করুন।';
  }

  if (!profession || profession.length > 80) {
    fieldErrors.profession = 'অনুগ্রহ করে আপনার পেশা বা অ্যাকাউন্টের ধরন নির্বাচন করুন।';
  }

  if (!input.acceptedTerms) {
    fieldErrors.acceptedTerms =
      'রেজিস্ট্রেশন সম্পন্ন করতে শর্তাবলি ও গোপনীয়তা নীতিমালায় সম্মতি দিন।';
  }

  const firstError = Object.values(fieldErrors)[0];
  if (firstError) {
    return {
      valid: false,
      errorBn: firstError,
      fieldErrors,
    };
  }

  return {
    valid: true,
    fieldErrors: {},
    normalized: {
      displayName,
      phone,
      email,
      password,
      district,
      profession,
      primaryMfs: primaryMfs || PRIMARY_MFS_OPTIONS[0],
    },
  };
}

export interface ParsedLoginIdentifier {
  kind: 'email' | 'phone' | 'invalid';
  normalized: string;
}

export function parseLoginIdentifier(raw: string): ParsedLoginIdentifier {
  const trimmed = String(raw || '').trim();
  if (!trimmed) {
    return { kind: 'invalid', normalized: '' };
  }
  if (trimmed.includes('@')) {
    const email = normalizeEmail(trimmed);
    return isValidEmail(email)
      ? { kind: 'email', normalized: email }
      : { kind: 'invalid', normalized: email };
  }
  const phone = normalizeBdPhone(trimmed);
  if (isValidBdPhone(phone)) {
    return { kind: 'phone', normalized: phone };
  }
  return { kind: 'invalid', normalized: trimmed };
}

export function buildSecurityId(email: string, phone: string, name: string): string {
  const seed = `${normalizeEmail(email)}|${normalizeBdPhone(phone)}|${name.trim()}`;
  if (!seed || seed === '||') return 'SCAMCHECK-LIVE-READY';
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const hex = (hash >>> 0).toString(16).toUpperCase().padStart(8, '0');
  return `BD-SC-${hex}`;
}
