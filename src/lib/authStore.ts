import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import {
  buildSecurityId,
  normalizeBdPhone,
  normalizeEmail,
  parseLoginIdentifier,
  validateRegistrationInput,
  type RegistrationInput,
} from '../utils/authValidation.ts';

export interface PublicRegisteredAccount {
  uid: string;
  securityId: string;
  displayName: string;
  email: string;
  phone: string;
  district: string;
  profession: string;
  primaryMfs: string;
  createdAtIso: string;
  lastLoginAtIso: string;
}

interface StoredAccountRecord extends PublicRegisteredAccount {
  passwordSalt: string;
  passwordHash: string;
}

interface PersistedAccountStoreFile {
  version: 1;
  accounts: StoredAccountRecord[];
}

export class AuthServiceError extends Error {
  statusCode: number;
  code: string;

  constructor(statusCode: number, code: string, messageBn: string) {
    super(messageBn);
    this.statusCode = statusCode;
    this.code = code;
  }
}

export class PersistentAuthStore {
  private readonly filePath: string;
  private readonly sessionSecret: Buffer;
  private readonly byUid = new Map<string, StoredAccountRecord>();
  private readonly byEmail = new Map<string, string>();
  private readonly byPhone = new Map<string, string>();
  private readonly revokedTokens = new Set<string>();

  constructor(options?: { dbFilePath?: string; sessionSecret?: string }) {
    const defaultDir = path.resolve(process.cwd(), '.scamcheck-data');
    this.filePath =
      options?.dbFilePath || path.join(defaultDir, 'registered-users.json');

    const envSecret = options?.sessionSecret || process.env.AUTH_SESSION_SECRET || '';
    this.sessionSecret =
      envSecret.trim().length >= 16
        ? crypto.createHash('sha256').update(envSecret.trim()).digest()
        : crypto.randomBytes(32);

    this.loadFromDisk();
  }

  private loadFromDisk(): void {
    try {
      if (!fs.existsSync(this.filePath)) {
        return;
      }
      const raw = fs.readFileSync(this.filePath, 'utf-8');
      const parsed = JSON.parse(raw) as Partial<PersistedAccountStoreFile>;
      if (!Array.isArray(parsed.accounts)) return;

      for (const rec of parsed.accounts) {
        if (
          !rec ||
          typeof rec.uid !== 'string' ||
          typeof rec.email !== 'string' ||
          typeof rec.phone !== 'string' ||
          typeof rec.passwordHash !== 'string' ||
          typeof rec.passwordSalt !== 'string'
        ) {
          continue;
        }
        const emailKey = normalizeEmail(rec.email);
        const phoneKey = normalizeBdPhone(rec.phone);
        this.byUid.set(rec.uid, rec);
        this.byEmail.set(emailKey, rec.uid);
        this.byPhone.set(phoneKey, rec.uid);
      }
    } catch (err) {
      console.warn('Could not load persisted user store, starting clean:', err);
    }
  }

  private persistToDisk(): void {
    const dir = path.dirname(this.filePath);
    fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
    const payload: PersistedAccountStoreFile = {
      version: 1,
      accounts: Array.from(this.byUid.values()),
    };
    const tmpPath = `${this.filePath}.${crypto.randomBytes(6).toString('hex')}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(payload, null, 2), {
      encoding: 'utf-8',
      mode: 0o600,
    });
    fs.renameSync(tmpPath, this.filePath);
  }

  private hashPassword(password: string, saltHex: string): string {
    return crypto.scryptSync(password, saltHex, 64).toString('hex');
  }

  private verifyPassword(password: string, saltHex: string, expectedHashHex: string): boolean {
    const derived = crypto.scryptSync(password, saltHex, 64);
    const expected = Buffer.from(expectedHashHex, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  }

  private toPublicAccount(record: StoredAccountRecord): PublicRegisteredAccount {
    return {
      uid: record.uid,
      securityId: record.securityId,
      displayName: record.displayName,
      email: record.email,
      phone: record.phone,
      district: record.district,
      profession: record.profession,
      primaryMfs: record.primaryMfs,
      createdAtIso: record.createdAtIso,
      lastLoginAtIso: record.lastLoginAtIso,
    };
  }

  private issueSessionToken(uid: string): string {
    const nowSec = Math.floor(Date.now() / 1000);
    const payload = {
      sub: uid,
      iat: nowSec,
      exp: nowSec + 60 * 60 * 24 * 7, // 7 days
      jti: crypto.randomBytes(12).toString('hex'),
    };
    const encodedHeader = Buffer.from(
      JSON.stringify({ alg: 'HS256', typ: 'JWT' })
    ).toString('base64url');
    const encodedPayload = Buffer.from(JSON.stringify(payload)).toString('base64url');
    const signingInput = `${encodedHeader}.${encodedPayload}`;
    const signature = crypto
      .createHmac('sha256', this.sessionSecret)
      .update(signingInput)
      .digest('base64url');
    return `${signingInput}.${signature}`;
  }

  public verifySessionToken(token: string): PublicRegisteredAccount | null {
    if (!token || this.revokedTokens.has(token)) return null;
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const [encodedHeader, encodedPayload, providedSig] = parts;
    const signingInput = `${encodedHeader}.${encodedPayload}`;
    const expectedSig = crypto
      .createHmac('sha256', this.sessionSecret)
      .update(signingInput)
      .digest('base64url');

    const a = Buffer.from(providedSig);
    const b = Buffer.from(expectedSig);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      return null;
    }

    try {
      const payload = JSON.parse(
        Buffer.from(encodedPayload, 'base64url').toString('utf-8')
      ) as { sub?: string; exp?: number };
      if (!payload.sub || !payload.exp) return null;
      if (Math.floor(Date.now() / 1000) > payload.exp) return null;
      const record = this.byUid.get(payload.sub);
      if (!record) return null;
      return this.toPublicAccount(record);
    } catch {
      return null;
    }
  }

  public revokeSessionToken(token: string): void {
    if (token) {
      this.revokedTokens.add(token);
      if (this.revokedTokens.size > 5000) {
        const first = this.revokedTokens.values().next().value;
        if (first) this.revokedTokens.delete(first);
      }
    }
  }

  public registerAccount(input: RegistrationInput): {
    user: PublicRegisteredAccount;
    token: string;
  } {
    const validation = validateRegistrationInput(input);
    if (!validation.valid || !validation.normalized) {
      throw new AuthServiceError(
        400,
        'validation_error',
        validation.errorBn || 'অনুগ্রহ করে রেজিস্ট্রেশনের সব তথ্য সঠিকভাবে পূরণ করুন।'
      );
    }

    const data = validation.normalized;

    if (this.byEmail.has(data.email)) {
      throw new AuthServiceError(
        409,
        'email_already_registered',
        'এই জিমেইল ঠিকানা দিয়ে আগেই অ্যাকাউন্ট নিবন্ধন করা হয়েছে। নতুন করে সাইন-আপ না করে অনুগ্রহ করে "সাইন ইন (Sign In)" ট্যাবে লগইন করুন।'
      );
    }

    if (this.byPhone.has(data.phone)) {
      throw new AuthServiceError(
        409,
        'phone_already_registered',
        'এই মোবাইল নম্বর দিয়ে আগেই অ্যাকাউন্ট নিবন্ধন করা হয়েছে। অনুগ্রহ করে আপনার নিবন্ধিত নম্বর/জিমেইল ও পাসওয়ার্ড দিয়ে লগইন করুন।'
      );
    }

    const nowIso = new Date().toISOString();
    const uid = `usr_${crypto.randomBytes(12).toString('hex')}`;
    const salt = crypto.randomBytes(16).toString('hex');
    const passwordHash = this.hashPassword(data.password, salt);

    const record: StoredAccountRecord = {
      uid,
      securityId: buildSecurityId(data.email, data.phone, data.displayName),
      displayName: data.displayName,
      email: data.email,
      phone: data.phone,
      district: data.district,
      profession: data.profession,
      primaryMfs: data.primaryMfs,
      passwordSalt: salt,
      passwordHash,
      createdAtIso: nowIso,
      lastLoginAtIso: nowIso,
    };

    this.byUid.set(uid, record);
    this.byEmail.set(data.email, uid);
    this.byPhone.set(data.phone, uid);
    this.persistToDisk();

    return {
      user: this.toPublicAccount(record),
      token: this.issueSessionToken(uid),
    };
  }

  public loginAccount(params: {
    identifier: string;
    password: string;
  }): {
    user: PublicRegisteredAccount;
    token: string;
  } {
    const parsed = parseLoginIdentifier(params.identifier || '');
    const password = String(params.password || '');

    if (parsed.kind === 'invalid') {
      throw new AuthServiceError(
        400,
        'invalid_identifier',
        'অনুগ্রহ করে আপনার নিবন্ধিত জিমেইল ঠিকানা অথবা ১১ ডিজিটের মোবাইল নম্বর লিখুন।'
      );
    }

    if (password.length < 6) {
      throw new AuthServiceError(
        400,
        'invalid_password',
        'অনুগ্রহ করে আপনার সঠিক পাসওয়ার্ড (কমপক্ষে ৬ অক্ষর) লিখুন।'
      );
    }

    const uid =
      parsed.kind === 'email'
        ? this.byEmail.get(parsed.normalized)
        : this.byPhone.get(parsed.normalized);

    if (!uid) {
      throw new AuthServiceError(
        401,
        'account_not_found',
        'এই জিমেইল বা মোবাইল নম্বর দিয়ে কোনো নিবন্ধিত অ্যাকাউন্ট পাওয়া যায়নি। যে জিমেইল বা ফোন নম্বর দিয়ে রেজিস্ট্রেশন করেছেন, সেটিই দিন অথবা নতুন রেজিস্ট্রেশন করুন।'
      );
    }

    const record = this.byUid.get(uid);
    if (!record || !this.verifyPassword(password, record.passwordSalt, record.passwordHash)) {
      throw new AuthServiceError(
        401,
        'invalid_credentials',
        'পাসওয়ার্ড সঠিক নয়। রেজিস্ট্রেশনের সময় দেওয়া একই জিমেইল/ফোন নম্বর এবং একই পাসওয়ার্ড ব্যবহার করে আবার চেষ্টা করুন।'
      );
    }

    record.lastLoginAtIso = new Date().toISOString();
    this.persistToDisk();

    return {
      user: this.toPublicAccount(record),
      token: this.issueSessionToken(record.uid),
    };
  }

  public updateProfile(
    uid: string,
    updates: {
      displayName?: string;
      district?: string;
      profession?: string;
      primaryMfs?: string;
    }
  ): PublicRegisteredAccount {
    const record = this.byUid.get(uid);
    if (!record) {
      throw new AuthServiceError(404, 'account_not_found', 'অ্যাকাউন্ট পাওয়া যায়নি।');
    }

    if (typeof updates.displayName === 'string') {
      const cleanName = updates.displayName.trim();
      if (cleanName.length < 2 || cleanName.length > 60) {
        throw new AuthServiceError(400, 'invalid_name', 'নাম ২ থেকে ৬০ অক্ষরের মধ্যে হতে হবে।');
      }
      record.displayName = cleanName;
    }

    if (typeof updates.district === 'string' && updates.district.trim()) {
      record.district = updates.district.trim().slice(0, 60);
    }

    if (typeof updates.profession === 'string' && updates.profession.trim()) {
      record.profession = updates.profession.trim().slice(0, 80);
    }

    if (typeof updates.primaryMfs === 'string' && updates.primaryMfs.trim()) {
      record.primaryMfs = updates.primaryMfs.trim().slice(0, 60);
    }

    this.persistToDisk();
    return this.toPublicAccount(record);
  }

  public getAccountCount(): number {
    return this.byUid.size;
  }
}
