import { collection, getDocs, query, where, limit } from 'firebase/firestore';
import { auth, db } from './firebase';
import { hashIdentifier } from './identifier';
import {
  analyzeEmailForensics,
  type EmailForensicsReport,
} from '../utils/scamEngine';

interface DnsAnswer {
  name: string;
  type: number;
  TTL: number;
  data: string;
}

interface DnsResolveResponse {
  Status: number;
  Answer?: DnsAnswer[];
}

async function fetchDnsRecords(name: string, type: 'MX' | 'TXT' | 'A'): Promise<string[]> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4500);
    const res = await fetch(
      `https://dns.google/resolve?name=${encodeURIComponent(name)}&type=${type}`,
      { signal: controller.signal }
    );
    clearTimeout(timer);
    if (!res.ok) return [];
    const json = (await res.json()) as DnsResolveResponse;
    if (!Array.isArray(json.Answer)) return [];
    return json.Answer.map((a) => String(a.data || '').replace(/^"|"$/g, '').trim()).filter(
      Boolean
    );
  } catch {
    return [];
  }
}

async function checkGravatarActive(cleanEmail: string): Promise<boolean> {
  try {
    const encoded = new TextEncoder().encode(cleanEmail.trim().toLowerCase());
    const digest = await crypto.subtle.digest('SHA-256', encoded);
    const sha256Hex = [...new Uint8Array(digest)]
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3800);
    const res = await fetch(
      `https://www.gravatar.com/avatar/${sha256Hex}?d=404&s=32`,
      { method: 'HEAD', signal: controller.signal }
    );
    clearTimeout(timer);
    return res.ok;
  } catch {
    return false;
  }
}

async function checkGithubPublicUser(cleanEmail: string): Promise<string | null> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4000);
    const res = await fetch(
      `https://api.github.com/search/users?q=${encodeURIComponent(cleanEmail)}+in:email`,
      {
        headers: { Accept: 'application/vnd.github+json' },
        signal: controller.signal,
      }
    );
    clearTimeout(timer);
    if (!res.ok) return null;
    const data = (await res.json()) as {
      total_count?: number;
      items?: Array<{ login?: string }>;
    };
    if (data.total_count && data.total_count > 0 && data.items?.[0]?.login) {
      return String(data.items[0].login);
    }
    return null;
  } catch {
    return null;
  }
}

async function checkFirestoreCommunityWarnings(cleanEmail: string): Promise<{
  totalCount: number;
  gamblingOrBlackmailCount: number;
}> {
  try {
    const emailHash = await hashIdentifier('other', cleanEmail);
    const categories = ['investment', 'crypto', 'ecommerce', 'other'] as const;
    const snaps = await Promise.all(
      categories.map((cat) =>
        getDocs(query(collection(db, 'publicReports'), where('category', '==', cat), limit(40)))
      )
    );
    let totalCount = 0;
    let gamblingOrBlackmailCount = 0;
    const seenIds = new Set<string>();
    const gamblingRegex =
      /(?:casino|gambl|betting|1xbet|melbet|ক্যাসিনো|জুয়া|জুয়া|বেটিং|পর্ন|ব্ল্যাকমেইল)/i;

    for (const snap of snaps) {
      for (const d of snap.docs) {
        if (seenIds.has(d.id)) continue;
        const data = d.data();
        const hashMatches = String(data.identifierHash || '') === emailHash;
        const haystack = `${String(data.identifierDisplay || '')} ${String(
          data.description || ''
        )}`.toLowerCase();
        const textMatches = haystack.includes(cleanEmail);
        if (hashMatches || textMatches) {
          seenIds.add(d.id);
          totalCount += 1;
          if (gamblingRegex.test(haystack)) gamblingOrBlackmailCount += 1;
        }
      }
    }
    return { totalCount, gamblingOrBlackmailCount };
  } catch {
    return { totalCount: 0, gamblingOrBlackmailCount: 0 };
  }
}

export interface LiveEmailCheckOptions {
  claimsRegisteredCompany?: boolean;
  oauthVerifiedMeta?: {
    email: string;
    creationTime?: string | null;
    lastSignInTime?: string | null;
    providerIds?: string[];
    phoneNumber?: string | null;
  } | null;
}

interface ServerEmailForensicsPayload {
  mxRecords: string[];
  hasSpf: boolean;
  spfRecord: string | null;
  hasDmarc: boolean;
  dmarcRecord: string | null;
  hasLiveWebsiteDns: boolean;
  gravatarActive: boolean;
  githubUsername: string | null;
  breachLookupStatus: 'found' | 'not_found' | 'unavailable';
  exposedSites: Array<{
    name: string;
    domain: string;
    industry: string;
    year: string;
    dataTypes: string;
  }>;
}

async function fetchServerEmailForensics(
  cleanEmail: string
): Promise<ServerEmailForensicsPayload | null> {
  try {
    const res = await fetch('/api/email-forensics', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: cleanEmail }),
    });
    if (!res.ok) return null;
    return (await res.json()) as ServerEmailForensicsPayload;
  } catch {
    return null;
  }
}

/**
 * Runs 100% real-time network & database checks on a Gmail or Business Email address:
 * 1. Server-side /api/email-forensics: Google Public DNS (MX, SPF, DMARC, A), XposedOrNot OSINT real breach footprint, Gravatar, GitHub
 * 2. Direct browser DNS/Gravatar/GitHub fallback if server endpoint unavailable
 * 3. Firestore `publicReports` community scam + gambling/blackmail cross-reference
 * 4. Firebase Auth / Google OAuth creation timestamp + verified phone verification (only with owner consent)
 */
export async function runRealtimeEmailVerification(
  rawEmail: string,
  options: LiveEmailCheckOptions = {}
): Promise<EmailForensicsReport> {
  const cleanEmail = rawEmail.trim().toLowerCase();
  const parts = cleanEmail.split('@');
  const domain = parts.length === 2 ? parts[1] : '';

  if (!domain || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    return analyzeEmailForensics({ email: cleanEmail });
  }

  const [serverData, communityInfo] = await Promise.all([
    fetchServerEmailForensics(cleanEmail),
    checkFirestoreCommunityWarnings(cleanEmail),
  ]);

  let mxRecords = serverData?.mxRecords ?? [];
  let hasSpf = serverData?.hasSpf ?? false;
  let spfRecord = serverData?.spfRecord ?? null;
  let hasDmarc = serverData?.hasDmarc ?? false;
  let dmarcRecord = serverData?.dmarcRecord ?? null;
  let hasLiveWebsiteDns = serverData?.hasLiveWebsiteDns ?? false;
  let gravatarActive = serverData?.gravatarActive ?? false;
  let githubUsername = serverData?.githubUsername ?? null;
  const breachLookupStatus = serverData?.breachLookupStatus ?? 'unavailable';
  const exposedSites = serverData?.exposedSites ?? [];

  if (!serverData) {
    const [mxRaw, txtRaw, dmarcRaw, aRaw, gravatarRes, githubRes] = await Promise.all([
      fetchDnsRecords(domain, 'MX'),
      fetchDnsRecords(domain, 'TXT'),
      fetchDnsRecords(`_dmarc.${domain}`, 'TXT'),
      fetchDnsRecords(domain, 'A'),
      checkGravatarActive(cleanEmail),
      checkGithubPublicUser(cleanEmail),
    ]);
    mxRecords = mxRaw;
    spfRecord = txtRaw.find((r) => r.toLowerCase().includes('v=spf1')) || null;
    dmarcRecord = dmarcRaw.find((r) => r.toLowerCase().includes('v=dmarc1')) || null;
    hasSpf = Boolean(spfRecord);
    hasDmarc = Boolean(dmarcRecord);
    hasLiveWebsiteDns = aRaw.length > 0;
    gravatarActive = gravatarRes;
    githubUsername = githubRes;
  }

  let verifiedCreationIso: string | null = null;
  let verifiedLastSignInIso: string | null = null;
  let verifiedProviderIds: string[] = [];
  let verifiedPhoneNumber: string | null = null;

  if (
    options.oauthVerifiedMeta &&
    options.oauthVerifiedMeta.email.trim().toLowerCase() === cleanEmail
  ) {
    verifiedCreationIso = options.oauthVerifiedMeta.creationTime || null;
    verifiedLastSignInIso = options.oauthVerifiedMeta.lastSignInTime || null;
    verifiedProviderIds = options.oauthVerifiedMeta.providerIds || ['google.com'];
    verifiedPhoneNumber = options.oauthVerifiedMeta.phoneNumber || null;
  } else if (
    auth.currentUser &&
    auth.currentUser.email &&
    auth.currentUser.email.trim().toLowerCase() === cleanEmail
  ) {
    verifiedCreationIso = auth.currentUser.metadata?.creationTime || null;
    verifiedLastSignInIso = auth.currentUser.metadata?.lastSignInTime || null;
    verifiedProviderIds =
      auth.currentUser.providerData?.map((p) => p.providerId).filter(Boolean) || [
        'firebase.auth',
      ];
    verifiedPhoneNumber = auth.currentUser.phoneNumber || null;
  }

  return analyzeEmailForensics({
    email: cleanEmail,
    claimsRegisteredCompany: options.claimsRegisteredCompany,
    mxRecords,
    hasSpf,
    spfRecord,
    hasDmarc,
    dmarcRecord,
    hasLiveWebsiteDns,
    gravatarActive,
    githubUsername,
    communityReportCount: communityInfo.totalCount,
    communityGamblingOrBlackmailMatchCount: communityInfo.gamblingOrBlackmailCount,
    verifiedCreationIso,
    verifiedLastSignInIso,
    verifiedProviderIds,
    verifiedPhoneNumber,
    breachLookupStatus,
    exposedSites,
  });
}
