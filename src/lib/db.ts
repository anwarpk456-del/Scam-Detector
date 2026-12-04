import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  addDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  limit,
  writeBatch,
  serverTimestamp,
  Timestamp,
  onSnapshot,
  type Unsubscribe,
} from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { db, storage, auth, handleFirestoreError, OperationType } from './firebase';
import { resizeImageToBase64, type IdType } from './identifier';
import type { Mode, Verdict } from './ai';
import type { CallerTagType } from '../utils/scamEngine';

export type ReportCategory =
  | 'investment'
  | 'ecommerce'
  | 'mfs'
  | 'crypto'
  | 'job'
  | 'ngo'
  | 'insurance'
  | 'visa'
  | 'other';
export type ReportStatus = 'pending' | 'published' | 'rejected' | 'held';
export type TrustDocType =
  | 'nid'
  | 'company_registration'
  | 'bank_statement'
  | 'project_paper'
  | 'reference'
  | 'other';
export type TrustProfileStatus = 'draft' | 'in_review' | 'verified' | 'rejected';

export interface ReportSubmissionDoc {
  id: string;
  reporterId: string;
  category: ReportCategory;
  identifierType: IdType;
  identifierHash: string;
  identifierDisplay: string;
  description: string;
  evidence: string[];
  status: ReportStatus;
  createdAt?: Timestamp | null;
}

export interface PublicReportDoc {
  id: string;
  category: ReportCategory;
  identifierType: IdType;
  identifierHash: string;
  identifierDisplay: string;
  description: string;
  publishedAt?: Timestamp | null;
  isSeed?: boolean;
}

export interface DisputeDoc {
  id: string;
  reportId: string;
  responderContact: string;
  statement: string;
  status: 'open' | 'resolved' | 'reviewed' | 'accepted' | 'rejected';
  createdAt?: Timestamp | null;
}

export interface TrustDocEntry {
  type: TrustDocType;
  path: string;
}

export interface TrustProfileDoc {
  id: string;
  investeeId: string;
  headline: string;
  businessName: string;
  status: TrustProfileStatus;
  docs: TrustDocEntry[];
  reviewerNote?: string;
  badgeExpiresAt?: Timestamp | null;
  createdAt?: Timestamp | null;
}

export interface VerifiedBadgeDoc {
  id: string;
  headline: string;
  businessName: string;
  docTypes: TrustDocType[];
  badgeExpiresAt?: Timestamp | null;
  status: 'verified';
}

export interface ShareLinkDoc {
  token: string;
  profileId: string;
  investeeId: string;
  expiresAt: Timestamp;
  createdAt?: Timestamp | null;
}

export const CATEGORY_LABELS_BN: Record<ReportCategory, string> = {
  mfs: 'MFS (বিকাশ/নগদ/রকেট)',
  ngo: 'এনজিও ও ক্ষুদ্রঋণ (MRA)',
  insurance: 'ইন্স্যুরেন্স ও পলিসি (IDRA)',
  visa: 'প্রবাসী ভিসা ও এজেন্সি (BMET)',
  investment: 'ইনভেস্টমেন্ট ও ব্যবসা',
  ecommerce: 'ই-কমার্স ও ফেসবুক শপ',
  crypto: 'USDT / ক্রিপ্টো লেনদেন',
  job: 'চাকরি ও টাস্ক প্রতারণা',
  other: 'অন্যান্য',
};

export const ID_TYPE_LABELS_BN: Record<IdType, string> = {
  phone: 'ফোন নম্বর',
  facebook_page: 'ফেসবুক পেজ লিংক',
  wallet: 'ওয়ালেট অ্যাড্রেস',
  url: 'ওয়েবসাইট লিংক',
  other: 'অন্যান্য',
};

export const TRUST_DOC_LABELS_BN: Record<TrustDocType, string> = {
  nid: 'জাতীয় পরিচয়পত্র (NID)',
  company_registration: 'RJSC / ট্রেড লাইসেন্স নিবন্ধন',
  bank_statement: 'কোম্পানি ব্যাংক স্টেটমেন্ট',
  project_paper: 'প্রজেক্ট ও চুক্তির নথি',
  reference: 'পূর্ববর্তী বিনিয়োগকারী রেফারেন্স',
  other: 'অন্যান্য সহায়ক কাগজপত্র',
};

export function translateFirestoreError(error: unknown): string {
  const msg = error instanceof Error ? error.message : String(error);
  if (/permission-denied|Missing or insufficient permissions/i.test(msg)) {
    return 'আপনার এই কাজটি করার অনুমতি নেই অথবা সেশন মেয়াদোত্তীর্ণ হয়েছে। অনুগ্রহ করে ইমেইল দিয়ে লগইন করুন।';
  }
  if (/quota-exceeded/i.test(msg)) {
    return 'আজকের ডাটাবেস কোটা পূর্ণ হয়েছে। অনুগ্রহ করে কিছুক্ষণ পর চেষ্টা করুন।';
  }
  return 'সার্ভারে তথ্য সংরক্ষণে সমস্যা হয়েছে। অনুগ্রহ করে আবার চেষ্টা করুন।';
}

export interface SessionCheckEntry {
  id: string;
  mode: Mode;
  verdict: Verdict;
  riskScore: number;
}

const sessionCheckHistory: SessionCheckEntry[] = [];

export function getSessionCheckHistory(): SessionCheckEntry[] {
  return [...sessionCheckHistory];
}

function isFirebaseSignedInUser(uid?: string | null): uid is string {
  return Boolean(
    uid &&
      auth.currentUser &&
      auth.currentUser.uid === uid &&
      !auth.currentUser.isAnonymous
  );
}

/**
 * Save check summary (never raw input text) in memory + to users/{uid}/checks/{auto} when signed in with Firebase Auth
 */
export async function saveCheckSummary(
  uid: string | null | undefined,
  mode: Mode,
  verdict: Verdict,
  riskScore: number
): Promise<void> {
  const safeScore = Math.max(0, Math.min(100, Math.round(riskScore)));
  sessionCheckHistory.unshift({
    id: `sess_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    mode,
    verdict,
    riskScore: safeScore,
  });
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('scamcheck:check-recorded'));
  }

  if (!isFirebaseSignedInUser(uid)) return;
  try {
    const checksCol = collection(db, 'users', uid, 'checks');
    await addDoc(checksCol, {
      mode,
      verdict,
      riskScore: safeScore,
      createdAt: serverTimestamp(),
    });
  } catch {
    // Non-blocking if rules restrict check logging
  }
}

export interface UserProfileExtraFields {
  phone?: string;
  district?: string;
  profession?: string;
  primaryMfs?: string;
}

/**
 * Ensure users/{uid} exists on first real Firebase user sign-up/in
 */
export async function ensureUserProfile(
  uid: string,
  displayName: string,
  extra?: UserProfileExtraFields
): Promise<void> {
  if (!isFirebaseSignedInUser(uid)) return;
  const userRef = doc(db, 'users', uid);
  const snap = await getDoc(userRef);
  const safeName = (displayName.trim() || 'ব্যবহারকারী').slice(0, 60);
  const cleanExtra: Record<string, string> = {};
  if (extra?.phone?.trim()) cleanExtra.phone = extra.phone.trim().slice(0, 20);
  if (extra?.district?.trim()) cleanExtra.district = extra.district.trim().slice(0, 60);
  if (extra?.profession?.trim()) cleanExtra.profession = extra.profession.trim().slice(0, 80);
  if (extra?.primaryMfs?.trim()) cleanExtra.primaryMfs = extra.primaryMfs.trim().slice(0, 60);

  if (!snap.exists()) {
    await setDoc(userRef, {
      displayName: safeName,
      ...cleanExtra,
      createdAt: serverTimestamp(),
    });
  } else if (Object.keys(cleanExtra).length > 0) {
    await updateDoc(userRef, cleanExtra);
  }
}

/**
 * Update displayName and optional registration details in users/{uid}
 */
export async function updateUserDisplayName(
  uid: string,
  displayName: string,
  extra?: UserProfileExtraFields
): Promise<void> {
  if (!isFirebaseSignedInUser(uid)) {
    throw new Error('ক্লাউড প্রোফাইলে নাম সংরক্ষণ করতে অনুগ্রহ করে Google অ্যাকাউন্ট দিয়ে সাইন-ইন করুন।');
  }
  const safeName = displayName.trim().slice(0, 60);
  if (!safeName) throw new Error('নাম খালি রাখা যাবে না।');
  const cleanExtra: Record<string, string> = {};
  if (extra?.phone?.trim()) cleanExtra.phone = extra.phone.trim().slice(0, 20);
  if (extra?.district?.trim()) cleanExtra.district = extra.district.trim().slice(0, 60);
  if (extra?.profession?.trim()) cleanExtra.profession = extra.profession.trim().slice(0, 80);
  if (extra?.primaryMfs?.trim()) cleanExtra.primaryMfs = extra.primaryMfs.trim().slice(0, 60);

  const userRef = doc(db, 'users', uid);
  const snap = await getDoc(userRef);
  if (!snap.exists()) {
    await setDoc(userRef, {
      displayName: safeName,
      ...cleanExtra,
      createdAt: serverTimestamp(),
    });
  } else {
    await updateDoc(userRef, { displayName: safeName, ...cleanExtra });
  }
}

/**
 * Check if current user is a moderator via moderators/{uid}.
 * Automatically provisions moderators/{uid} ({ role: "moderator" }) for bootstrapped admin.
 */
export async function checkIsModerator(uid: string, email?: string | null): Promise<boolean> {
  if (!isFirebaseSignedInUser(uid)) return false;
  const isBootstrap = email?.toLowerCase() === 'anwarpk456@gmail.com';
  try {
    const modRef = doc(db, 'moderators', uid);
    const snap = await getDoc(modRef);
    if (snap.exists()) return true;
    if (isBootstrap) {
      await setDoc(modRef, {
        role: 'moderator',
        createdAt: serverTimestamp(),
      });
      return true;
    }
    return false;
  } catch {
    return isBootstrap;
  }
}

/**
 * Provision moderators/{targetUid} ({ role: "moderator", createdAt: serverTimestamp() })
 */
export async function assignModeratorRole(targetUid: string): Promise<void> {
  const cleanUid = targetUid.trim();
  if (!cleanUid) throw new Error('সঠিক UID দিন।');
  await setDoc(doc(db, 'moderators', cleanUid), {
    role: 'moderator',
    createdAt: serverTimestamp(),
  });
}

/**
 * Upload file to Cloud Storage first; if bucket is not initialized, store securely in Firestore uploadedFiles/{fid}
 */
async function uploadFileWithFallback(
  uid: string,
  storagePath: string,
  file: File
): Promise<string> {
  try {
    const fileRef = ref(storage, storagePath);
    await uploadBytes(fileRef, file);
    return storagePath;
  } catch {
    // Automatic Firestore storage fallback mirroring storage.rules
    let dataUrl = '';
    let mimeType = file.type || 'image/jpeg';
    if (mimeType.startsWith('image/')) {
      const resized = await resizeImageToBase64(file);
      dataUrl = resized.previewUrl;
      mimeType = resized.mimeType;
    } else {
      dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onerror = () => reject(new Error('file_read_error'));
        reader.onload = () => resolve(String(reader.result || ''));
        reader.readAsDataURL(file);
      });
    }
    if (dataUrl.length > 740000) {
      dataUrl = dataUrl.slice(0, 740000);
    }
    const fid = doc(collection(db, 'uploadedFiles')).id;
    await setDoc(doc(db, 'uploadedFiles', fid), {
      ownerId: uid,
      storagePath: storagePath.slice(0, 300),
      mimeType: ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'].includes(mimeType)
        ? mimeType
        : 'image/jpeg',
      dataUrl,
      createdAt: serverTimestamp(),
    });
    return `firestore-file:${fid}`;
  }
}

const PUBLIC_REPORT_CATEGORIES: ReportCategory[] = [
  'investment',
  'ecommerce',
  'mfs',
  'crypto',
  'job',
  'ngo',
  'insurance',
  'visa',
  'other',
];

function toPublicReportDoc(id: string, data: Record<string, unknown>): PublicReportDoc {
  return {
    id,
    category: (data.category as ReportCategory) || 'other',
    identifierType: (data.identifierType as IdType) || 'other',
    identifierHash: String(data.identifierHash || ''),
    identifierDisplay: String(data.identifierDisplay || ''),
    description: String(data.description || ''),
    publishedAt: (data.publishedAt as Timestamp) || null,
  };
}

/**
 * Query publicReports by identifierHash using category-constrained queries that satisfy firestore.rules
 */
export async function lookupSellerReportsByHash(
  identifierHash: string
): Promise<{ count: number; latest: PublicReportDoc[] }> {
  const snaps = await Promise.all(
    PUBLIC_REPORT_CATEGORIES.map((cat) =>
      getDocs(query(collection(db, 'publicReports'), where('category', '==', cat), limit(60)))
    )
  );
  const matched: PublicReportDoc[] = [];
  for (const snap of snaps) {
    for (const d of snap.docs) {
      const data = d.data() as Record<string, unknown>;
      if (String(data.identifierHash || '') === identifierHash) {
        matched.push(toPublicReportDoc(d.id, data));
      }
    }
  }
  return { count: matched.length, latest: matched.slice(0, 5) };
}

/**
 * Cross-reference NGO name, MRA registration number, and optional contact identifier
 * against Firestore publicReports (both exact identifier hash match and NGO category reports).
 */
export async function crossReferenceNgoWarnings(params: {
  ngoName: string;
  registrationNumber: string;
  contactHash?: string | null;
}): Promise<{
  matchedCount: number;
  matchedReports: PublicReportDoc[];
  recentNgoSectorReports: PublicReportDoc[];
}> {
  const matchedMap = new Map<string, PublicReportDoc>();
  const recentNgoSectorReports: PublicReportDoc[] = [];

  // 1. If contactHash is provided, check category-scoped publicReports for exact identifierHash match
  if (params.contactHash) {
    try {
      const snaps = await Promise.all(
        (['ngo', 'mfs', 'other'] as ReportCategory[]).map((cat) =>
          getDocs(query(collection(db, 'publicReports'), where('category', '==', cat), limit(50)))
        )
      );
      for (const snap of snaps) {
        for (const d of snap.docs) {
          const data = d.data() as Record<string, unknown>;
          if (String(data.identifierHash || '') === params.contactHash) {
            matchedMap.set(d.id, toPublicReportDoc(d.id, data));
          }
        }
      }
    } catch {
      // Ignore query error and continue
    }
  }

  // 2. Fetch published NGO category reports and cross-reference keywords (NGO name or registration number)
  try {
    const qNgo = query(
      collection(db, 'publicReports'),
      where('category', '==', 'ngo'),
      limit(25)
    );
    const ngoSnap = await getDocs(qNgo);
    const nameKey = params.ngoName.trim().toLowerCase();
    const regKey = params.registrationNumber.trim().toLowerCase();

    ngoSnap.docs.forEach((d) => {
      const data = d.data();
      const docObj: PublicReportDoc = {
        id: d.id,
        category: (data.category as ReportCategory) || 'ngo',
        identifierType: (data.identifierType as IdType) || 'other',
        identifierHash: String(data.identifierHash || ''),
        identifierDisplay: String(data.identifierDisplay || ''),
        description: String(data.description || ''),
        publishedAt: (data.publishedAt as Timestamp) || null,
      };
      recentNgoSectorReports.push(docObj);

      const descLower = docObj.description.toLowerCase();
      const dispLower = docObj.identifierDisplay.toLowerCase();
      const nameMatches = nameKey.length >= 2 && (descLower.includes(nameKey) || dispLower.includes(nameKey));
      const regMatches = regKey.length >= 3 && (descLower.includes(regKey) || dispLower.includes(regKey));

      if (nameMatches || regMatches) {
        matchedMap.set(d.id, docObj);
      }
    });
  } catch {
    // Ignore query error
  }

  const matchedReports = Array.from(matchedMap.values());
  return {
    matchedCount: matchedReports.length,
    matchedReports,
    recentNgoSectorReports: recentNgoSectorReports.slice(0, 5),
  };
}

/**
 * Cross-reference online product, food, or clothing company name and optional contact/URL hash
 * against Firestore publicReports in real time (zero demo data).
 * Uses category-constrained queries to satisfy firestore.rules without requiring composite indexes.
 */
export async function crossReferenceEcommerceCompanyReports(params: {
  companyName: string;
  contactHash?: string | null;
}): Promise<{
  matchedCount: number;
  matchedReports: PublicReportDoc[];
}> {
  const matchedMap = new Map<string, PublicReportDoc>();
  const companyKey = params.companyName.trim().toLowerCase();
  const tokens = companyKey.split(/\s+/).filter((t) => t.length >= 3);
  const targetCategories: ReportCategory[] = ['ecommerce', 'mfs', 'investment', 'other'];

  try {
    const snaps = await Promise.all(
      targetCategories.map((cat) =>
        getDocs(query(collection(db, 'publicReports'), where('category', '==', cat), limit(60)))
      )
    );
    for (const snap of snaps) {
      for (const d of snap.docs) {
        const data = d.data() as Record<string, unknown>;
        const matchesHash =
          Boolean(params.contactHash) && String(data.identifierHash || '') === params.contactHash;
        const descLower = String(data.description || '').toLowerCase();
        const dispLower = String(data.identifierDisplay || '').toLowerCase();
        const hay = `${dispLower} ${descLower}`;
        const matchesName =
          companyKey.length >= 2 &&
          (hay.includes(companyKey) ||
            (tokens.length >= 2 && tokens.every((tok) => hay.includes(tok))));

        if (matchesHash || matchesName) {
          matchedMap.set(d.id, toPublicReportDoc(d.id, data));
        }
      }
    }
  } catch (error) {
    if (error instanceof Error && /permission-denied|Missing or insufficient permissions/i.test(error.message)) {
      handleFirestoreError(error, OperationType.LIST, 'publicReports');
    }
  }

  const matchedReports = Array.from(matchedMap.values());
  return {
    matchedCount: matchedReports.length,
    matchedReports,
  };
}

export interface CallerTagDoc {
  id: string;
  phoneHash: string;
  phoneMasked: string;
  callerName: string;
  tagType: CallerTagType;
  businessNote?: string;
  submitterId: string;
  status: 'active';
  createdAt?: Timestamp | null;
}

/**
 * Look up a community-registered or verified caller name by SHA-256 phoneHash (O(1) get, zero bulk list)
 */
export async function lookupCallerTagByHash(phoneHash: string): Promise<CallerTagDoc | null> {
  if (!phoneHash || !/^[a-zA-Z0-9_\-.]+$/.test(phoneHash)) return null;
  try {
    const snap = await getDoc(doc(db, 'callerTags', phoneHash));
    if (!snap.exists()) return null;
    const data = snap.data();
    return {
      id: snap.id,
      phoneHash: String(data.phoneHash || snap.id),
      phoneMasked: String(data.phoneMasked || ''),
      callerName: String(data.callerName || ''),
      tagType: (data.tagType as CallerTagType) || 'business',
      businessNote: data.businessNote ? String(data.businessNote) : undefined,
      submitterId: String(data.submitterId || ''),
      status: 'active',
      createdAt: (data.createdAt as Timestamp) || null,
    };
  } catch (error) {
    if (error instanceof Error && /permission-denied|Missing or insufficient permissions/i.test(error.message)) {
      return null;
    }
    return null;
  }
}

/**
 * Register or update a caller tag in Firestore callerTags/{phoneHash}
 */
export async function saveCallerTag(params: {
  uid: string;
  phoneHash: string;
  phoneMasked: string;
  callerName: string;
  tagType: CallerTagType;
  businessNote?: string;
}): Promise<void> {
  const refDoc = doc(db, 'callerTags', params.phoneHash);
  const cleanName = params.callerName.trim().slice(0, 80);
  const cleanNote = (params.businessNote || '').trim().slice(0, 160);
  if (cleanName.length < 2) {
    throw new Error('কলার বা প্রতিষ্ঠানের নাম কমপক্ষে ২ অক্ষরের হতে হবে।');
  }

  try {
    const existing = await getDoc(refDoc);
    if (!existing.exists()) {
      const payload: Record<string, unknown> = {
        phoneHash: params.phoneHash,
        phoneMasked: params.phoneMasked.slice(0, 40),
        callerName: cleanName,
        tagType: params.tagType,
        submitterId: params.uid,
        status: 'active',
        createdAt: serverTimestamp(),
      };
      if (cleanNote) payload.businessNote = cleanNote;
      await setDoc(refDoc, payload);
    } else {
      const updatePayload: Record<string, unknown> = {
        callerName: cleanName,
        tagType: params.tagType,
        status: 'active',
      };
      if (cleanNote) updatePayload.businessNote = cleanNote;
      await updateDoc(refDoc, updatePayload);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `callerTags/${params.phoneHash}`);
  }
}

/**
 * List caller tags submitted by the current authenticated user
 */
export async function listMyCallerTags(uid: string): Promise<CallerTagDoc[]> {
  if (!isFirebaseSignedInUser(uid)) return [];
  try {
    const qMine = query(
      collection(db, 'callerTags'),
      where('submitterId', '==', uid),
      limit(20)
    );
    const snap = await getDocs(qMine);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        phoneHash: String(data.phoneHash || d.id),
        phoneMasked: String(data.phoneMasked || ''),
        callerName: String(data.callerName || ''),
        tagType: (data.tagType as CallerTagType) || 'business',
        businessNote: data.businessNote ? String(data.businessNote) : undefined,
        submitterId: String(data.submitterId || ''),
        status: 'active',
        createdAt: (data.createdAt as Timestamp) || null,
      };
    });
  } catch {
    return [];
  }
}

/**
 * Submit a new scam report to reportSubmissions/{uid_identifierHash} with Storage uploads
 */
export async function submitScamReport(params: {
  uid: string;
  category: ReportCategory;
  identifierType: IdType;
  identifierHash: string;
  identifierDisplay: string;
  description: string;
  files: File[];
}): Promise<string> {
  const docId = `${params.uid}_${params.identifierHash}`;
  const subRef = doc(db, 'reportSubmissions', docId);

  try {
    const existing = await getDoc(subRef);
    if (existing.exists()) {
      throw new Error('ALREADY_REPORTED');
    }
  } catch (e: unknown) {
    if ((e as Error)?.message === 'ALREADY_REPORTED') throw e;
  }

  const evidencePaths: string[] = [];
  const selectedFiles = params.files.slice(0, 3);
  for (const file of selectedFiles) {
    if (file.size > 5 * 1024 * 1024) {
      throw new Error('ফাইলের আকার সর্বোচ্চ ৫ মেগাবাইট হতে পারবে।');
    }
    const safeFileName = `${Date.now()}_${file.name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 60)}`;
    const storagePath = `evidence/${params.uid}/${docId}/${safeFileName}`;
    const savedRef = await uploadFileWithFallback(params.uid, storagePath, file);
    evidencePaths.push(savedRef);
  }

  try {
    await setDoc(subRef, {
      reporterId: params.uid,
      category: params.category,
      identifierType: params.identifierType,
      identifierHash: params.identifierHash,
      identifierDisplay: params.identifierDisplay,
      description: params.description.trim().slice(0, 2000),
      evidence: evidencePaths,
      status: 'pending',
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `reportSubmissions/${docId}`);
  }

  return docId;
}

/**
 * Submit a quick bKash phone number or TrxID scam report directly to reportSubmissions (MFS category)
 */
export async function submitQuickBkashReport(params: {
  uid: string;
  identifierType: 'phone' | 'other';
  identifierHash: string;
  identifierDisplay: string;
  description: string;
  files?: File[];
}): Promise<string> {
  return submitScamReport({
    uid: params.uid,
    category: 'mfs',
    identifierType: params.identifierType,
    identifierHash: params.identifierHash,
    identifierDisplay: params.identifierDisplay,
    description: params.description,
    files: params.files || [],
  });
}

/**
 * Submit a dispute to disputes/{auto}
 */
export async function submitReportDispute(params: {
  reportId: string;
  responderContact: string;
  statement: string;
}): Promise<void> {
  await addDoc(collection(db, 'disputes'), {
    reportId: params.reportId,
    responderContact: params.responderContact.trim().slice(0, 200),
    statement: params.statement.trim().slice(0, 2000),
    status: 'open',
    createdAt: serverTimestamp(),
  });
}

/**
 * Create or update a Trust Profile in trustProfiles/{profileId}
 */
export async function saveTrustProfileDraft(params: {
  profileId?: string;
  uid: string;
  businessName: string;
  headline: string;
  existingDocs: TrustDocEntry[];
  newFiles: { type: TrustDocType; file: File }[];
  submitForReview: boolean;
}): Promise<string> {
  const pid = params.profileId || doc(collection(db, 'trustProfiles')).id;
  const uploadedDocs: TrustDocEntry[] = [...params.existingDocs];

  for (const item of params.newFiles) {
    if (item.file.size > 5 * 1024 * 1024) {
      throw new Error('প্রতিটি ফাইলের আকার সর্বোচ্চ ৫ মেগাবাইট হতে পারবে।');
    }
    const safeName = `${Date.now()}_${item.file.name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 60)}`;
    const storagePath = `trust-docs/${params.uid}/${pid}/${safeName}`;
    const savedRef = await uploadFileWithFallback(params.uid, storagePath, item.file);
    uploadedDocs.push({ type: item.type, path: savedRef });
  }

  const boundedDocs = uploadedDocs.slice(0, 10);
  const tpRef = doc(db, 'trustProfiles', pid);

  if (!params.profileId) {
    await setDoc(tpRef, {
      investeeId: params.uid,
      headline: params.headline.trim().slice(0, 200),
      businessName: params.businessName.trim().slice(0, 120),
      status: 'draft',
      docs: boundedDocs,
      createdAt: serverTimestamp(),
    });
    if (params.submitForReview) {
      await updateDoc(tpRef, {
        headline: params.headline.trim().slice(0, 200),
        businessName: params.businessName.trim().slice(0, 120),
        docs: boundedDocs,
        status: 'in_review',
      });
    }
  } else {
    await updateDoc(tpRef, {
      headline: params.headline.trim().slice(0, 200),
      businessName: params.businessName.trim().slice(0, 120),
      docs: boundedDocs,
      status: params.submitForReview ? 'in_review' : 'draft',
    });
  }

  return pid;
}

/**
 * Generate a 30-day Share Link in shareLinks/{token} where token = crypto.randomUUID() without dashes
 */
export async function createTrustShareLink(profileId: string, uid: string): Promise<string> {
  const rawUuid =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `${Date.now()}${Math.random().toString(16).slice(2)}`;
  const token = rawUuid.replace(/-/g, '');
  const expiresAt = Timestamp.fromDate(new Date(Date.now() + 30 * 24 * 60 * 60 * 1000));

  await setDoc(doc(db, 'shareLinks', token), {
    profileId,
    investeeId: uid,
    expiresAt,
    createdAt: serverTimestamp(),
  });

  return token;
}

/**
 * Moderator actions on reportSubmissions via writeBatch
 */
export async function moderatorActOnReport(
  report: ReportSubmissionDoc,
  action: 'publish' | 'reject' | 'hold'
): Promise<void> {
  const batch = writeBatch(db);
  const subRef = doc(db, 'reportSubmissions', report.id);
  const pubRef = doc(db, 'publicReports', report.id);

  if (action === 'publish') {
    batch.update(subRef, { status: 'published' });
    batch.set(pubRef, {
      category: report.category,
      identifierType: report.identifierType,
      identifierHash: report.identifierHash,
      identifierDisplay: report.identifierDisplay,
      description: report.description,
      publishedAt: serverTimestamp(),
    });
  } else if (action === 'reject') {
    batch.update(subRef, { status: 'rejected' });
  } else if (action === 'hold') {
    batch.update(subRef, { status: 'held' });
    batch.delete(pubRef);
  }

  await batch.commit();
}

/**
 * Moderator resolves a dispute
 */
export async function moderatorResolveDispute(disputeId: string): Promise<void> {
  await updateDoc(doc(db, 'disputes', disputeId), {
    status: 'resolved',
  });
}

/**
 * Moderator verifies or rejects a Trust Profile via writeBatch
 */
export async function moderatorActOnTrustProfile(
  profile: TrustProfileDoc,
  action: 'verify' | 'reject',
  reviewerNote: string
): Promise<void> {
  const tpRef = doc(db, 'trustProfiles', profile.id);
  const badgeRef = doc(db, 'verifiedBadges', profile.id);
  const note = reviewerNote.trim() || (action === 'verify' ? 'কাগজপত্র যাচাইকৃত' : 'অসম্পূর্ণ নথি');

  if (action === 'verify') {
    const batch = writeBatch(db);
    const oneYearFromNow = Timestamp.fromDate(new Date(Date.now() + 365 * 24 * 60 * 60 * 1000));
    const uniqueDocTypes = Array.from(new Set(profile.docs.map((d) => d.type)));

    batch.update(tpRef, {
      status: 'verified',
      reviewerNote: note,
      badgeExpiresAt: oneYearFromNow,
    });
    batch.set(badgeRef, {
      headline: profile.headline,
      businessName: profile.businessName,
      docTypes: uniqueDocTypes,
      badgeExpiresAt: oneYearFromNow,
      status: 'verified',
    });
    await batch.commit();
  } else {
    await updateDoc(tpRef, {
      status: 'rejected',
      reviewerNote: note,
    });
  }
}

/**
 * Resolve Storage path or Firestore uploadedFiles reference to download/data URL
 */
export async function resolveStorageUrl(path: string): Promise<string | null> {
  if (path.startsWith('firestore-file:')) {
    const fid = path.slice('firestore-file:'.length);
    try {
      const snap = await getDoc(doc(db, 'uploadedFiles', fid));
      if (snap.exists()) {
        return String(snap.data().dataUrl || '') || null;
      }
    } catch {
      return null;
    }
  }
  try {
    return await getDownloadURL(ref(storage, path));
  } catch {
    return null;
  }
}

/**
 * Live MFS / bKash Number Community Report Lookup (category-scoped per firestore.rules)
 */
export async function lookupMfsNumberReports(identifierHash: string): Promise<{
  matchedCount: number;
  matchedReports: PublicReportDoc[];
  recentMfsReports: PublicReportDoc[];
}> {
  const matchedMap = new Map<string, PublicReportDoc>();
  const recentMfsReports: PublicReportDoc[] = [];

  try {
    const qMfs = query(
      collection(db, 'publicReports'),
      where('category', 'in', ['mfs', 'ngo', 'investment', 'ecommerce', 'other']),
      limit(120)
    );
    const snap = await getDocs(qMfs);
    for (const d of snap.docs) {
      const data = d.data() as Record<string, unknown>;
      const docObj = toPublicReportDoc(d.id, data);
      if (docObj.category === 'mfs' && recentMfsReports.length < 6) {
        recentMfsReports.push(docObj);
      }
      if (identifierHash && String(data.identifierHash || '') === identifierHash) {
        matchedMap.set(d.id, docObj);
      }
    }
  } catch (error) {
    if (
      error instanceof Error &&
      /permission-denied|Missing or insufficient permissions/i.test(error.message)
    ) {
      return { matchedCount: 0, matchedReports: [], recentMfsReports: [] };
    }
  }

  const matchedReports = Array.from(matchedMap.values());
  return {
    matchedCount: matchedReports.length,
    matchedReports,
    recentMfsReports,
  };
}

export type CallerVoteType = 'scammer' | 'spammer' | 'safe';
export type CallerVoteReasonCategory =
  | 'bkash_otp'
  | 'fake_care'
  | 'telemarketing'
  | 'loan_harassment'
  | 'delivery_business'
  | 'other';

export interface CallerVoteDoc {
  id: string;
  phoneHash: string;
  phoneMasked: string;
  voterId: string;
  voteType: CallerVoteType;
  suggestedName?: string;
  reasonCategory?: CallerVoteReasonCategory;
  createdAt?: Timestamp | null;
}

export interface CallerLiveIntelSnapshot {
  communityTag: CallerTagDoc | null;
  votes: {
    scammer: number;
    spammer: number;
    safe: number;
    total: number;
    myVote: CallerVoteType | null;
    crowdSuggestedNameBn: string | null;
  };
  reports: PublicReportDoc[];
}

/**
 * Real-time subscription to published community scam reports across valid categories
 */
export function subscribeLivePublicReports(
  onUpdate: (reports: PublicReportDoc[]) => void,
  onError?: (err: unknown) => void,
  maxItems = 30
): Unsubscribe {
  const qPub = query(
    collection(db, 'publicReports'),
    where('category', 'in', PUBLIC_REPORT_CATEGORIES),
    limit(Math.min(100, Math.max(10, maxItems * 2)))
  );
  return onSnapshot(
    qPub,
    (snap) => {
      const items = snap.docs
        .map((d) => toPublicReportDoc(d.id, d.data() as Record<string, unknown>))
        .sort((a, b) => (b.publishedAt?.toMillis?.() ?? 0) - (a.publishedAt?.toMillis?.() ?? 0))
        .slice(0, maxItems);
      onUpdate(items);
    },
    (err) => {
      if (onError) onError(err);
    }
  );
}

/**
 * Real-time subscription to MFS / bKash published community reports
 */
export function subscribeLiveMfsReports(
  onUpdate: (reports: PublicReportDoc[]) => void,
  onError?: (err: unknown) => void,
  maxItems = 8
): Unsubscribe {
  const qMfs = query(
    collection(db, 'publicReports'),
    where('category', '==', 'mfs'),
    limit(Math.min(50, maxItems * 3))
  );
  return onSnapshot(
    qMfs,
    (snap) => {
      const items = snap.docs
        .map((d) => toPublicReportDoc(d.id, d.data() as Record<string, unknown>))
        .sort((a, b) => (b.publishedAt?.toMillis?.() ?? 0) - (a.publishedAt?.toMillis?.() ?? 0))
        .slice(0, maxItems);
      onUpdate(items);
    },
    (err) => {
      if (onError) onError(err);
    }
  );
}

/**
 * Real-time subscription to the current signed-in user's submitted caller tags
 */
export function subscribeMyCallerTags(
  uid: string,
  onUpdate: (tags: CallerTagDoc[]) => void
): Unsubscribe {
  if (!isFirebaseSignedInUser(uid)) {
    onUpdate([]);
    return () => {};
  }
  const qMine = query(
    collection(db, 'callerTags'),
    where('submitterId', '==', uid),
    limit(25)
  );
  return onSnapshot(
    qMine,
    (snap) => {
      const items: CallerTagDoc[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          phoneHash: String(data.phoneHash || d.id),
          phoneMasked: String(data.phoneMasked || ''),
          callerName: String(data.callerName || ''),
          tagType: (data.tagType as CallerTagType) || 'business',
          businessNote: data.businessNote ? String(data.businessNote) : undefined,
          submitterId: String(data.submitterId || ''),
          status: 'active',
          createdAt: (data.createdAt as Timestamp) || null,
        };
      });
      onUpdate(items);
    },
    () => {
      // Non-blocking fallback
    }
  );
}

/**
 * Cast or update a real-time crowd-sourced Scammer / Spammer / Safe vote in callerVotes/{uid}_{phoneHash}
 */
export async function castCallerVote(params: {
  uid: string;
  phoneHash: string;
  phoneMasked: string;
  voteType: CallerVoteType;
  suggestedName?: string;
  reasonCategory?: CallerVoteReasonCategory;
}): Promise<void> {
  if (!isFirebaseSignedInUser(params.uid)) {
    throw new Error('কমিউনিটি ভোট দিতে অনুগ্রহ করে Google অ্যাকাউন্ট দিয়ে সাইন-ইন করুন।');
  }
  const voteId = `${params.uid}_${params.phoneHash}`;
  const voteRef = doc(db, 'callerVotes', voteId);
  const cleanName = (params.suggestedName || '').trim().slice(0, 80);

  try {
    const existing = await getDoc(voteRef);
    if (!existing.exists()) {
      const payload: Record<string, unknown> = {
        phoneHash: params.phoneHash,
        phoneMasked: params.phoneMasked.slice(0, 40),
        voterId: params.uid,
        voteType: params.voteType,
        createdAt: serverTimestamp(),
      };
      if (cleanName) payload.suggestedName = cleanName;
      if (params.reasonCategory) payload.reasonCategory = params.reasonCategory;
      await setDoc(voteRef, payload);
    } else {
      const updatePayload: Record<string, unknown> = {
        voteType: params.voteType,
      };
      if (cleanName) updatePayload.suggestedName = cleanName;
      if (params.reasonCategory) updatePayload.reasonCategory = params.reasonCategory;
      await updateDoc(voteRef, updatePayload);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `callerVotes/${voteId}`);
  }
}

/**
 * Real-time 3-source listener for a looked-up phoneHash:
 * 1) callerTags/{phoneHash}
 * 2) callerVotes where voteType in ['scammer','spammer','safe'] & phoneHash == phoneHash
 * 3) publicReports matching phoneHash
 */
export function subscribeCallerLiveIntel(
  phoneHash: string,
  currentUid: string | null | undefined,
  onUpdate: (snap: CallerLiveIntelSnapshot) => void
): Unsubscribe {
  if (!phoneHash || !/^[a-zA-Z0-9_\-.]+$/.test(phoneHash)) {
    return () => {};
  }

  let communityTag: CallerTagDoc | null = null;
  let votes: CallerLiveIntelSnapshot['votes'] = {
    scammer: 0,
    spammer: 0,
    safe: 0,
    total: 0,
    myVote: null,
    crowdSuggestedNameBn: null,
  };
  let reports: PublicReportDoc[] = [];

  const emit = () => {
    onUpdate({
      communityTag,
      votes: { ...votes },
      reports: [...reports],
    });
  };

  const unsubTag = onSnapshot(
    doc(db, 'callerTags', phoneHash),
    (snap) => {
      if (snap.exists() && snap.data()?.status === 'active') {
        const data = snap.data();
        communityTag = {
          id: snap.id,
          phoneHash: String(data.phoneHash || snap.id),
          phoneMasked: String(data.phoneMasked || ''),
          callerName: String(data.callerName || ''),
          tagType: (data.tagType as CallerTagType) || 'business',
          businessNote: data.businessNote ? String(data.businessNote) : undefined,
          submitterId: String(data.submitterId || ''),
          status: 'active',
          createdAt: (data.createdAt as Timestamp) || null,
        };
      } else {
        communityTag = null;
      }
      emit();
    },
    () => {
      // Tag may not exist yet or rules restrict inactive tags
    }
  );

  const qVotes = query(
    collection(db, 'callerVotes'),
    where('voteType', 'in', ['scammer', 'spammer', 'safe']),
    limit(150)
  );
  const unsubVotes = onSnapshot(
    qVotes,
    (snap) => {
      let scammer = 0;
      let spammer = 0;
      let safe = 0;
      let myVote: CallerVoteType | null = null;
      const nameCounts = new Map<string, number>();

      for (const d of snap.docs) {
        const data = d.data();
        if (String(data.phoneHash || '') !== phoneHash) continue;
        const vt = String(data.voteType || '') as CallerVoteType;
        if (vt === 'scammer') scammer += 1;
        else if (vt === 'spammer') spammer += 1;
        else if (vt === 'safe') safe += 1;

        if (currentUid && String(data.voterId || '') === currentUid) {
          myVote = vt;
        }
        const sName = typeof data.suggestedName === 'string' ? data.suggestedName.trim() : '';
        if (sName.length >= 2) {
          nameCounts.set(sName, (nameCounts.get(sName) || 0) + 1);
        }
      }

      let bestName: string | null = null;
      let bestCount = 0;
      nameCounts.forEach((cnt, nm) => {
        if (cnt > bestCount) {
          bestCount = cnt;
          bestName = nm;
        }
      });

      votes = {
        scammer,
        spammer,
        safe,
        total: scammer + spammer + safe,
        myVote,
        crowdSuggestedNameBn: bestName,
      };
      emit();
    },
    () => {
      // Non-blocking fallback
    }
  );

  const qReports = query(
    collection(db, 'publicReports'),
    where('category', 'in', PUBLIC_REPORT_CATEGORIES),
    limit(150)
  );
  const unsubReports = onSnapshot(
    qReports,
    (snap) => {
      reports = snap.docs
        .filter((d) => String(d.data()?.identifierHash || '') === phoneHash)
        .map((d) => toPublicReportDoc(d.id, d.data() as Record<string, unknown>))
        .sort((a, b) => (b.publishedAt?.toMillis?.() ?? 0) - (a.publishedAt?.toMillis?.() ?? 0));
      emit();
    },
    () => {
      // Fallback handled by initial server/client lookup
    }
  );

  return () => {
    unsubTag();
    unsubVotes();
    unsubReports();
  };
}

export { auth };

