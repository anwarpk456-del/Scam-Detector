import type { RegistrationInput } from '../utils/authValidation';

export interface RegisteredAccountProfile {
  uid: string;
  securityId: string;
  displayName: string;
  email: string;
  phone: string;
  district: string;
  profession: string;
  primaryMfs: string;
  createdAtIso: string;
  lastLoginAtIso?: string;
  authSource?: 'server_db' | 'google_firebase';
}

// Keep custom session Bearer token strictly in JS memory (never localStorage / sessionStorage)
let inMemorySessionToken: string | null = null;

export function getActiveSessionToken(): string | null {
  return inMemorySessionToken;
}

export function clearActiveSessionToken(): void {
  inMemorySessionToken = null;
}

interface AuthApiResponse {
  user?: RegisteredAccountProfile;
  token?: string;
  error?: string;
  messageBn?: string;
}

export async function registerAccountOnServer(
  payload: RegistrationInput
): Promise<RegisteredAccountProfile> {
  const res = await fetch('/api/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = (await res.json().catch(() => ({}))) as AuthApiResponse;
  if (!res.ok || !data.user || !data.token) {
    throw new Error(
      data.messageBn ||
        'রেজিস্ট্রেশন সম্পন্ন করা যায়নি। অনুগ্রহ করে সব তথ্য সঠিকভাবে দিয়ে আবার চেষ্টা করুন।'
    );
  }
  inMemorySessionToken = data.token;
  return { ...data.user, authSource: 'server_db' };
}

export async function loginAccountOnServer(params: {
  identifier: string;
  password: string;
}): Promise<RegisteredAccountProfile> {
  const res = await fetch('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  const data = (await res.json().catch(() => ({}))) as AuthApiResponse;
  if (!res.ok || !data.user || !data.token) {
    throw new Error(
      data.messageBn ||
        'লগইন সফল হয়নি। আপনার নিবন্ধিত জিমেইল/ফোন নম্বর এবং সঠিক পাসওয়ার্ড দিয়ে চেষ্টা করুন।'
    );
  }
  inMemorySessionToken = data.token;
  return { ...data.user, authSource: 'server_db' };
}

export async function updateServerAccountProfile(updates: {
  displayName?: string;
  district?: string;
  profession?: string;
  primaryMfs?: string;
}): Promise<RegisteredAccountProfile> {
  if (!inMemorySessionToken) {
    throw new Error('আপনার সেশন মেয়াদোত্তীর্ণ হয়েছে। অনুগ্রহ করে আবার লগইন করুন।');
  }
  const res = await fetch('/api/auth/profile', {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${inMemorySessionToken}`,
    },
    body: JSON.stringify(updates),
  });
  const data = (await res.json().catch(() => ({}))) as AuthApiResponse;
  if (!res.ok || !data.user) {
    throw new Error(data.messageBn || 'প্রোফাইল আপডেট করা যায়নি।');
  }
  return { ...data.user, authSource: 'server_db' };
}

export async function logoutAccountOnServer(): Promise<void> {
  const token = inMemorySessionToken;
  inMemorySessionToken = null;
  if (!token) return;
  try {
    await fetch('/api/auth/logout', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });
  } catch {
    // Non-blocking network cleanup
  }
}
