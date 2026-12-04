import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import {
  collection,
  doc,
  getDoc,
  query,
  where,
  onSnapshot,
  Timestamp,
} from 'firebase/firestore';
import {
  ShieldCheck,
  Upload,
  CheckCircle2,
  AlertTriangle,
  Copy,
  Check,
  Lock,
  User as UserIcon,
  LogOut,
  Info,
  FileCheck,
  ExternalLink,
  Smartphone,
  Download,
  Share2,
} from 'lucide-react';
import { db, auth } from '../lib/firebase';
import { usePWAInstall } from '../hooks/usePWAInstall';
import {
  saveTrustProfileDraft,
  createTrustShareLink,
  moderatorActOnReport,
  moderatorResolveDispute,
  moderatorActOnTrustProfile,
  assignModeratorRole,
  resolveStorageUrl,
  updateUserDisplayName,
  translateFirestoreError,
  TRUST_DOC_LABELS_BN,
  CATEGORY_LABELS_BN,
  type TrustProfileDoc,
  type TrustDocType,
  type TrustDocEntry,
  type VerifiedBadgeDoc,
  type ReportSubmissionDoc,
  type DisputeDoc,
  type ReportCategory,
} from '../lib/db';
import type { IdType } from '../lib/identifier';
import {
  updateServerAccountProfile,
  type RegisteredAccountProfile,
} from '../lib/authClient';
import {
  BD_DISTRICTS,
  ACCOUNT_PROFESSIONS,
  PRIMARY_MFS_OPTIONS,
} from '../utils/authValidation';
import { CheckHistoryChart } from './CheckHistoryChart';

/* ============================================================================
 * 6) #/trust — Consent-Based Investee Trust Profile
 * ========================================================================== */
interface TrustScreenProps {
  uid: string | null;
  isRealUser: boolean;
  onRequireLogin: () => void;
}

export const TrustScreen: React.FC<TrustScreenProps> = ({
  uid,
  isRealUser,
  onRequireLogin,
}) => {
  const [profile, setProfile] = useState<TrustProfileDoc | null>(null);
  const [businessName, setBusinessName] = useState('');
  const [headline, setHeadline] = useState('');
  const [existingDocs, setExistingDocs] = useState<TrustDocEntry[]>([]);
  const [selectedDocType, setSelectedDocType] = useState<TrustDocType>('company_registration');
  const [pendingFiles, setPendingFiles] = useState<{ type: TrustDocType; file: File }[]>([]);
  const [consentGiven, setConsentGiven] = useState(false);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [shareUrl, setShareUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!uid || !isRealUser) return;
    const q = query(collection(db, 'trustProfiles'), where('investeeId', '==', uid));
    const unsub = onSnapshot(
      q,
      (snap) => {
        if (!snap.empty) {
          const d = snap.docs[0];
          const data = d.data();
          const rawDocs = Array.isArray(data.docs) ? data.docs : [];
          const normalizedDocs: TrustDocEntry[] = rawDocs.map((item: unknown) => {
            if (typeof item === 'object' && item !== null && 'type' in item && 'path' in item) {
              return {
                type: (item as TrustDocEntry).type,
                path: String((item as TrustDocEntry).path),
              };
            }
            return { type: 'other', path: String(item) };
          });

          const tp: TrustProfileDoc = {
            id: d.id,
            investeeId: String(data.investeeId || uid),
            businessName: String(data.businessName || ''),
            headline: String(data.headline || ''),
            status: (data.status as TrustProfileDoc['status']) || 'draft',
            docs: normalizedDocs,
            reviewerNote: data.reviewerNote ? String(data.reviewerNote) : undefined,
            badgeExpiresAt: (data.badgeExpiresAt as Timestamp) || null,
            createdAt: (data.createdAt as Timestamp) || null,
          };
          setProfile(tp);
          setBusinessName((prev) => prev || tp.businessName);
          setHeadline((prev) => prev || tp.headline);
          setExistingDocs(tp.docs);
        }
      },
      () => {}
    );
    return () => unsub();
  }, [uid, isRealUser]);

  if (!isRealUser || !uid) {
    return (
      <div className="card-soft p-6 sm:p-8 text-center space-y-4">
        <div className="w-12 h-12 rounded-2xl bg-[#EEF2FF] text-[#5B7CFA] flex items-center justify-center mx-auto">
          <Lock className="w-6 h-6" />
        </div>
        <h1 className="text-xl font-semibold text-[#1B2430]">
          আপনার ট্রাস্ট প্রোফাইল তৈরি করতে লগইন করুন
        </h1>
        <p className="text-sm text-[#667085] max-w-md mx-auto">
          উদ্যোক্তা বা বিক্রেতা হিসেবে স্বেচ্ছায় আপনার প্রতিষ্ঠানের কাগজপত্র যাচাই করে ইনভেস্টরদের সাথে শেয়ারযোগ্য ভেরিফিকেশন লিংক তৈরি করুন।
        </p>
        <button
          type="button"
          onClick={onRequireLogin}
          className="min-h-[48px] px-6 py-2.5 rounded-xl bg-[#5B7CFA] hover:bg-[#4A6AE8] text-white text-sm font-semibold cursor-pointer"
        >
          লগইন বা নিবন্ধন করুন
        </button>
      </div>
    );
  }

  const handleSave = async (submitForReview: boolean) => {
    setError(null);
    setToast(null);

    if (!businessName.trim() || !headline.trim()) {
      setError('প্রতিষ্ঠানের নাম এবং সংক্ষিপ্ত শিরোনাম (headline) লিখুন।');
      return;
    }
    if (submitForReview && !consentGiven) {
      setError('রিভিউয়ের জন্য জমা দিতে সম্মতি বক্সে টিক দেওয়া বাধ্যতামূলক।');
      return;
    }

    setSaving(true);
    try {
      await saveTrustProfileDraft({
        profileId: profile?.id,
        uid,
        businessName,
        headline,
        existingDocs,
        newFiles: pendingFiles,
        submitForReview,
      });
      setPendingFiles([]);
      setToast(
        submitForReview
          ? 'প্রোফাইল রিভিউয়ের জন্য জমা দেওয়া হয়েছে (status: in_review)।'
          : 'খসড়া সংরক্ষিত হয়েছে (status: draft)।'
      );
    } catch (err) {
      setError(translateFirestoreError(err));
    } finally {
      setSaving(false);
    }
  };

  const handleGenerateShareLink = async () => {
    if (!profile) return;
    setError(null);
    try {
      const token = await createTrustShareLink(profile.id, uid);
      const url = `${window.location.origin}${window.location.pathname}#/t/${token}`;
      setShareUrl(url);
      navigator.clipboard?.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch (err) {
      setError(translateFirestoreError(err));
    }
  };

  const currentStatus = profile?.status || 'draft';

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, ease: 'easeOut' }}
      className="space-y-6"
    >
      <div className="card-soft p-5 sm:p-7 space-y-6">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold text-[#1B2430]">আপনার ট্রাস্ট প্রোফাইল</h1>
          <p className="text-sm text-[#667085]">
            স্বেচ্ছায় আপনার প্রতিষ্ঠানের নিবন্ধন ও সহায়ক নথি জমা দিন। মূল ফাইল কখনোই পাবলিকলি দেখানো হয় না—শুধুমাত্র কী ধরনের নথি যাচাই হয়েছে তার তালিকা দেখানো হয়।
          </p>
        </div>

        {/* Status Timeline: draft -> in_review -> verified/rejected */}
        <div className="grid grid-cols-3 gap-2 p-3 rounded-xl bg-[#F6F7F9] border border-[#E6E8EC] text-center text-xs font-semibold">
          <div
            className={`p-2 rounded-lg ${
              currentStatus === 'draft'
                ? 'bg-[#FFFFFF] text-[#5B7CFA] shadow-xs'
                : 'text-[#667085]'
            }`}
          >
            ১. খসড়া (Draft)
          </div>
          <div
            className={`p-2 rounded-lg ${
              currentStatus === 'in_review'
                ? 'bg-[#FFF4E5] text-[#B54708] shadow-xs'
                : 'text-[#667085]'
            }`}
          >
            ২. রিভিউ চলছে (In Review)
          </div>
          <div
            className={`p-2 rounded-lg ${
              currentStatus === 'verified'
                ? 'bg-[#E8F7EE] text-[#067647] shadow-xs'
                : currentStatus === 'rejected'
                  ? 'bg-[#FDECEC] text-[#B42318] shadow-xs'
                  : 'text-[#667085]'
            }`}
          >
            ৩. {currentStatus === 'rejected' ? 'সংশোধন প্রয়োজন' : 'ভেরিফায়েড (Verified)'}
          </div>
        </div>

        {/* If Verified: show Verified badge + Share Link Generator */}
        {currentStatus === 'verified' && profile && (
          <div className="p-4 rounded-2xl bg-[#E8F7EE] border border-[#BDE5CE] space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-[#067647] font-semibold text-sm">
                <CheckCircle2 className="w-5 h-5" />
                <span>Verified Badge সক্রিয় আছে</span>
              </div>
              {profile.badgeExpiresAt && (
                <span className="text-xs text-[#067647]">
                  মেয়াদ: {profile.badgeExpiresAt.toDate().toLocaleDateString('bn-BD')}
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={handleGenerateShareLink}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-[#067647] text-white text-xs font-semibold inline-flex items-center gap-2 cursor-pointer"
            >
              {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              <span>{copied ? 'লিংক কপি হয়েছে!' : 'শেয়ার লিংক তৈরি করুন (৩০ দিন মেয়াদ)'}</span>
            </button>

            {shareUrl && (
              <div className="p-2.5 rounded-xl bg-[#FFFFFF] border border-[#BDE5CE] text-xs font-mono text-[#1B2430] break-all">
                {shareUrl}
              </div>
            )}
          </div>
        )}

        {/* Form */}
        <div className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[#1B2430] mb-1">
              প্রতিষ্ঠানের নাম (businessName, সর্বোচ্চ ১২০ অক্ষর) *
            </label>
            <input
              type="text"
              maxLength={120}
              value={businessName}
              onChange={(e) => setBusinessName(e.target.value)}
              placeholder="যেমন: বারাকাহ অ্যাগ্রো অ্যান্ড ডেইরি লিমিটেড"
              className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-[#E6E8EC] bg-[#FFFFFF] text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#1B2430] mb-1">
              সংক্ষিপ্ত শিরোনাম ও পরিচিতি (headline, সর্বোচ্চ ২০০ অক্ষর) *
            </label>
            <input
              type="text"
              maxLength={200}
              value={headline}
              onChange={(e) => setHeadline(e.target.value)}
              placeholder="যেমন: RJSC নিবন্ধিত প্রাইভেট লিমিটেড কোম্পানি ও ভেরিফায়েড ব্যাংক চ্যানেল"
              className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-[#E6E8EC] bg-[#FFFFFF] text-sm"
            />
          </div>

          {/* Document Type & File Upload */}
          <div className="p-4 rounded-xl bg-[#F6F7F9] border border-[#E6E8EC] space-y-3">
            <label className="block text-xs font-semibold text-[#1B2430]">
              নথি যুক্ত করুন (trust-docs/{'{uid}'}/{'{profileId}'}/...)
            </label>
            <div className="flex flex-col sm:flex-row gap-2.5">
              <select
                value={selectedDocType}
                onChange={(e) => setSelectedDocType(e.target.value as TrustDocType)}
                className="min-h-[44px] px-3 py-2 rounded-xl border border-[#E6E8EC] bg-[#FFFFFF] text-xs font-medium text-[#1B2430]"
              >
                {Object.entries(TRUST_DOC_LABELS_BN).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>

              <label className="min-h-[44px] px-4 py-2 rounded-xl bg-[#EEF2FF] text-[#5B7CFA] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer">
                <Upload className="w-4 h-4" />
                <span>ফাইল যোগ করুন</span>
                <input
                  type="file"
                  accept="image/*,application/pdf"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f && existingDocs.length + pendingFiles.length < 10) {
                      setPendingFiles((prev) => [...prev, { type: selectedDocType, file: f }]);
                    }
                    e.target.value = '';
                  }}
                  className="hidden"
                />
              </label>
            </div>

            {(existingDocs.length > 0 || pendingFiles.length > 0) && (
              <div className="flex flex-wrap gap-2 pt-1">
                {existingDocs.map((d, i) => (
                  <span
                    key={`ex-${i}`}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FFFFFF] border border-[#E6E8EC] text-xs text-[#1B2430]"
                  >
                    <FileCheck className="w-3.5 h-3.5 text-[#2BB5A0]" />
                    <span>{TRUST_DOC_LABELS_BN[d.type] || d.type}</span>
                  </span>
                ))}
                {pendingFiles.map((pf, i) => (
                  <span
                    key={`new-${i}`}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#EEF2FF] text-xs text-[#5B7CFA] font-medium"
                  >
                    <span>
                      {TRUST_DOC_LABELS_BN[pf.type]}: {pf.file.name}
                    </span>
                  </span>
                ))}
              </div>
            )}
          </div>

          <label className="flex items-start gap-2.5 p-3.5 rounded-xl bg-[#F6F7F9] border border-[#E6E8EC] cursor-pointer">
            <input
              type="checkbox"
              checked={consentGiven}
              onChange={(e) => setConsentGiven(e.target.checked)}
              className="mt-1 w-4 h-4 accent-[#5B7CFA] rounded shrink-0"
            />
            <span className="text-xs text-[#1B2430]">
              আমি স্বেচ্ছায় এই তথ্য ও নথি যাচাইয়ের জন্য জমা দিচ্ছি এবং শেয়ার লিংকের মাধ্যমে শুধুমাত্র যাচাইকৃত নথির ধরন দেখানোর সম্মতি দিচ্ছি।
            </span>
          </label>

          {error && <p className="text-xs font-semibold text-[#B42318]">{error}</p>}
          {toast && <p className="text-xs font-semibold text-[#067647]">{toast}</p>}

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              disabled={saving}
              onClick={() => handleSave(false)}
              className="min-h-[48px] px-5 py-2.5 rounded-xl border border-[#E6E8EC] bg-[#FFFFFF] hover:opacity-85 text-xs sm:text-sm font-semibold text-[#1B2430] cursor-pointer"
            >
              খসড়া সংরক্ষণ করুন
            </button>

            {(currentStatus === 'draft' || currentStatus === 'rejected') && (
              <button
                type="button"
                disabled={saving}
                onClick={() => handleSave(true)}
                className="min-h-[48px] px-6 py-2.5 rounded-xl bg-[#5B7CFA] hover:bg-[#4A6AE8] text-white text-xs sm:text-sm font-semibold active:scale-[0.98] transition-all cursor-pointer"
              >
                রিভিউয়ের জন্য জমা দিন
              </button>
            )}
          </div>
        </div>
      </div>
    </motion.div>
  );
};

/* ============================================================================
 * 7) #/t/:token — Public Verification Badge View
 * ========================================================================== */
export const PublicTrustTokenScreen: React.FC<{ token: string }> = ({ token }) => {
  const [loading, setLoading] = useState(true);
  const [invalidOrExpired, setInvalidOrExpired] = useState(false);
  const [badge, setBadge] = useState<VerifiedBadgeDoc | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function loadToken() {
      setLoading(true);
      setInvalidOrExpired(false);
      setBadge(null);

      try {
        const linkSnap = await getDoc(doc(db, 'shareLinks', token));
        if (!linkSnap.exists()) {
          if (!cancelled) {
            setInvalidOrExpired(true);
            setLoading(false);
          }
          return;
        }

        const linkData = linkSnap.data();
        const expiresAt = linkData.expiresAt as Timestamp | undefined;
        if (!expiresAt || expiresAt.toMillis() <= Date.now()) {
          if (!cancelled) {
            setInvalidOrExpired(true);
            setLoading(false);
          }
          return;
        }

        const profileId = String(linkData.profileId || '');
        const badgeSnap = await getDoc(doc(db, 'verifiedBadges', profileId));
        if (badgeSnap.exists()) {
          const bData = badgeSnap.data();
          if (!cancelled) {
            setBadge({
              id: badgeSnap.id,
              headline: String(bData.headline || ''),
              businessName: String(bData.businessName || ''),
              docTypes: Array.isArray(bData.docTypes)
                ? (bData.docTypes as TrustDocType[])
                : [],
              badgeExpiresAt: (bData.badgeExpiresAt as Timestamp) || null,
              status: 'verified',
            });
          }
        }
      } catch {
        if (!cancelled) setInvalidOrExpired(true);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadToken();
    return () => {
      cancelled = true;
    };
  }, [token]);

  if (loading) {
    return (
      <div className="card-soft p-6 space-y-3 animate-pulse">
        <div className="h-6 w-48 rounded-lg bg-[#E6E8EC]" />
        <div className="h-4 w-64 rounded-lg bg-[#F6F7F9]" />
      </div>
    );
  }

  if (invalidOrExpired) {
    return (
      <div className="card-soft p-6 sm:p-8 text-center space-y-3">
        <AlertTriangle className="w-8 h-8 text-[#B42318] mx-auto" />
        <h1 className="text-lg font-semibold text-[#1B2430]">
          লিংকটি মেয়াদোত্তীর্ণ বা অবৈধ
        </h1>
        <p className="text-xs text-[#667085]">
          অনুগ্রহ করে প্রস্তাবকের কাছ থেকে নতুন শেয়ার লিংক চেয়ে নিন।
        </p>
      </div>
    );
  }

  if (!badge) {
    return (
      <div className="card-soft p-6 sm:p-8 text-center space-y-3">
        <Info className="w-8 h-8 text-[#B54708] mx-auto" />
        <h1 className="text-lg font-semibold text-[#1B2430]">
          এখনো যাচাই সম্পন্ন হয়নি।
        </h1>
        <p className="text-xs text-[#667085]">
          এই প্রোফাইলের কাগজপত্র এখনো মডারেশন টিমের রিভিউ প্রক্রিয়াধীন রয়েছে।
        </p>
      </div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="card-soft p-6 sm:p-8 space-y-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-[#E6E8EC]">
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#E8F7EE] text-[#067647] text-xs font-semibold">
          <CheckCircle2 className="w-4 h-4" />
          <span>Verified</span>
        </span>
        {badge.badgeExpiresAt && (
          <span className="text-xs text-[#667085]">
            মেয়াদ: {badge.badgeExpiresAt.toDate().toLocaleDateString('bn-BD')}
          </span>
        )}
      </div>

      <div className="space-y-1">
        <h1 className="text-2xl font-semibold text-[#1B2430]">{badge.businessName}</h1>
        <p className="text-sm text-[#667085]">{badge.headline}</p>
      </div>

      <div className="space-y-2">
        <h2 className="text-xs font-semibold text-[#1B2430]">
          যাচাইকৃত কাগজপত্রের ধরন (মূল ফাইল গোপন রাখা হয়েছে):
        </h2>
        <div className="flex flex-wrap gap-2">
          {badge.docTypes.map((dt, idx) => (
            <span
              key={idx}
              className="px-3 py-1.5 rounded-full bg-[#F6F7F9] border border-[#E6E8EC] text-xs font-medium text-[#1B2430]"
            >
              ✓ {TRUST_DOC_LABELS_BN[dt] || dt}
            </span>
          ))}
        </div>
      </div>

      <div className="p-4 rounded-xl bg-[#FFF4E5] border border-[#FCD9B6] text-xs font-medium text-[#B54708]">
        এই ব্যাজ মানে শুধু কাগজপত্র যাচাই হয়েছে; এটি বিনিয়োগের নিরাপত্তার নিশ্চয়তা নয়।
      </div>
    </motion.div>
  );
};

/* ============================================================================
 * 8) #/mod — Moderator Dashboard (পেন্ডিং রিপোর্ট | ডিসপিউট | ট্রাস্ট রিভিউ)
 * ========================================================================== */
export const ModeratorScreen: React.FC<{ isModerator: boolean; currentUserId?: string | null }> = ({
  isModerator,
  currentUserId,
}) => {
  const [modTab, setModTab] = useState<'reports' | 'disputes' | 'trust'>('reports');
  const [pendingReports, setPendingReports] = useState<ReportSubmissionDoc[]>([]);
  const [disputes, setDisputes] = useState<DisputeDoc[]>([]);
  const [inReviewProfiles, setInReviewProfiles] = useState<TrustProfileDoc[]>([]);
  const [reviewerNote, setReviewerNote] = useState<Record<string, string>>({});
  const [evidenceUrls, setEvidenceUrls] = useState<Record<string, string[]>>({});
  const [actionMsg, setActionMsg] = useState<string | null>(null);
  const [actionErr, setActionErr] = useState<string | null>(null);
  const [newModUid, setNewModUid] = useState<string>(() => currentUserId || auth.currentUser?.uid || '');
  const [addingMod, setAddingMod] = useState(false);

  useEffect(() => {
    if (currentUserId) {
      setNewModUid((prev) => prev || currentUserId);
    }
  }, [currentUserId]);

  useEffect(() => {
    if (!isModerator) return;

    const qReports = query(
      collection(db, 'reportSubmissions'),
      where('status', '==', 'pending')
    );
    const unsubReports = onSnapshot(
      qReports,
      (snap) => {
        setPendingReports(
          snap.docs.map((d) => {
            const data = d.data();
            return {
              id: d.id,
              reporterId: String(data.reporterId || ''),
              category: (data.category as ReportCategory) || 'other',
              identifierType: (data.identifierType as IdType) || 'other',
              identifierHash: String(data.identifierHash || ''),
              identifierDisplay: String(data.identifierDisplay || ''),
              description: String(data.description || ''),
              evidence: Array.isArray(data.evidence) ? data.evidence.map(String) : [],
              status: 'pending',
            };
          })
        );
      },
      () => {}
    );

    const qDisputes = query(collection(db, 'disputes'));
    const unsubDisputes = onSnapshot(
      qDisputes,
      (snap) => {
        setDisputes(
          snap.docs.map((d) => {
            const data = d.data();
            return {
              id: d.id,
              reportId: String(data.reportId || ''),
              responderContact: String(data.responderContact || ''),
              statement: String(data.statement || ''),
              status: (data.status as DisputeDoc['status']) || 'open',
            };
          })
        );
      },
      () => {}
    );

    const qTrust = query(
      collection(db, 'trustProfiles'),
      where('status', '==', 'in_review')
    );
    const unsubTrust = onSnapshot(
      qTrust,
      (snap) => {
        setInReviewProfiles(
          snap.docs.map((d) => {
            const data = d.data();
            return {
              id: d.id,
              investeeId: String(data.investeeId || ''),
              headline: String(data.headline || ''),
              businessName: String(data.businessName || ''),
              status: 'in_review',
              docs: Array.isArray(data.docs) ? (data.docs as TrustDocEntry[]) : [],
            };
          })
        );
      },
      () => {}
    );

    return () => {
      unsubReports();
      unsubDisputes();
      unsubTrust();
    };
  }, [isModerator]);

  if (!isModerator) {
    return (
      <div className="card-soft p-6 sm:p-8 text-center space-y-3">
        <Lock className="w-8 h-8 text-[#B42318] mx-auto" />
        <h1 className="text-lg font-semibold text-[#1B2430]">
          শুধুমাত্র মডারেটরদের জন্য সংরক্ষিত
        </h1>
        <p className="text-xs text-[#667085]">
          এই প্যানেলটি ব্যবহার করতে আপনার UID ফায়ারস্টোরের <code>moderators/{'{uid}'}</code> কালেকশনে যুক্ত থাকতে হবে।
        </p>
      </div>
    );
  }

  const handleLoadEvidence = async (report: ReportSubmissionDoc) => {
    setActionErr(null);
    try {
      const urls: string[] = [];
      for (const p of report.evidence) {
        const u = await resolveStorageUrl(p);
        urls.push(u || p);
      }
      setEvidenceUrls((prev) => ({ ...prev, [report.id]: urls }));
    } catch (err) {
      setActionErr(translateFirestoreError(err));
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="space-y-6"
    >
      <div className="card-soft p-5 sm:p-7 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="text-2xl font-semibold text-[#1B2430]">মডারেশন প্যানেল (#/mod)</h1>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#E8F7EE] text-[#067647] text-xs font-semibold">
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>moderators/{'{uid}'} ও ফাইল স্টোরেজ সক্রিয়</span>
          </span>
        </div>

        {/* Auto-provisioned Moderator & Storage Card */}
        <div className="p-4 rounded-xl bg-[#F6F7F9] border border-[#E6E8EC] space-y-3">
          <p className="text-xs text-[#1B2430]">
            আপনার অ্যাডমিন অ্যাকাউন্টের জন্য <code>moderators/{'{uid}'}</code> (<code>{`{ role: "moderator" }`}</code>) এবং প্রমাণ/কাগজপত্র সংরক্ষণের জন্য স্বয়ংক্রিয় স্টোরেজ রুলস ইতিমধ্যে সক্রিয় করা হয়েছে। নতুন কোনো মডারেটর UID যুক্ত করতে নিচে লিখুন:
          </p>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={newModUid}
              onChange={(e) => setNewModUid(e.target.value)}
              placeholder="Firebase Auth UID লিখুন..."
              className="flex-1 min-h-[40px] px-3 py-1.5 rounded-lg border border-[#E6E8EC] bg-[#FFFFFF] text-xs"
            />
            <button
              type="button"
              disabled={addingMod || !newModUid.trim()}
              onClick={async () => {
                setAddingMod(true);
                setActionMsg(null);
                setActionErr(null);
                try {
                  await assignModeratorRole(newModUid);
                  setActionMsg(`moderators/${newModUid.trim()} ডকুমেন্ট সফলভাবে তৈরি হয়েছে ({ role: "moderator" })।`);
                } catch (err) {
                  setActionErr(translateFirestoreError(err));
                } finally {
                  setAddingMod(false);
                }
              }}
              className="min-h-[40px] px-4 py-1.5 rounded-lg bg-[#5B7CFA] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
            >
              {addingMod ? 'যুক্ত হচ্ছে...' : 'moderators/{uid}-এ যুক্ত করুন'}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-3 p-1 rounded-xl bg-[#F6F7F9] border border-[#E6E8EC]">
          {[
            { id: 'reports' as const, label: `পেন্ডিং রিপোর্ট (${pendingReports.length})` },
            { id: 'disputes' as const, label: `ডিসপিউট (${disputes.length})` },
            { id: 'trust' as const, label: `ট্রাস্ট রিভিউ (${inReviewProfiles.length})` },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setModTab(t.id)}
              className={`min-h-[42px] rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                modTab === t.id
                  ? 'bg-[#FFFFFF] text-[#5B7CFA] shadow-xs'
                  : 'text-[#667085] hover:text-[#1B2430]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {actionMsg && (
          <div className="p-3 rounded-xl bg-[#E8F7EE] text-[#067647] text-xs font-semibold">
            {actionMsg}
          </div>
        )}
        {actionErr && (
          <div className="p-3 rounded-xl bg-[#FDECEC] text-[#B42318] text-xs font-semibold">
            {actionErr}
          </div>
        )}

        {/* TAB 1: PENDING REPORTS */}
        {modTab === 'reports' && (
          <div className="space-y-3">
            {pendingReports.length === 0 ? (
              <p className="text-xs text-[#667085]">কোনো পেন্ডিং রিপোর্ট নেই।</p>
            ) : (
              pendingReports.map((rep) => (
                <div
                  key={rep.id}
                  className="p-4 rounded-xl bg-[#F6F7F9] border border-[#E6E8EC] space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-sm font-bold text-[#1B2430]">
                      {rep.identifierDisplay}
                    </span>
                    <span className="text-xs text-[#5B7CFA] font-semibold">
                      {CATEGORY_LABELS_BN[rep.category]}
                    </span>
                  </div>
                  <p className="text-xs text-[#1B2430]">{rep.description}</p>

                  {rep.evidence.length > 0 && (
                    <div className="space-y-1">
                      <button
                        type="button"
                        onClick={() => handleLoadEvidence(rep)}
                        className="text-xs font-semibold text-[#5B7CFA] underline cursor-pointer"
                      >
                        প্রমাণ দেখুন ({rep.evidence.length}টি ফাইল)
                      </button>
                      {evidenceUrls[rep.id] && (
                        <div className="flex flex-wrap gap-2 pt-1">
                          {evidenceUrls[rep.id].map((u, idx) => (
                            <a
                              key={idx}
                              href={u}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-xs text-[#2BB5A0] underline inline-flex items-center gap-1"
                            >
                              <span>প্রমাণ #{idx + 1}</span>
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  <div className="flex flex-wrap gap-2 pt-2">
                    <button
                      type="button"
                      onClick={async () => {
                        setActionMsg(null);
                        setActionErr(null);
                        try {
                          await moderatorActOnReport(rep, 'publish');
                          setActionMsg('রিপোর্টটি প্রকাশিত হয়েছে (publicReports)।');
                        } catch (err) {
                          setActionErr(translateFirestoreError(err));
                        }
                      }}
                      className="min-h-[38px] px-3.5 py-1.5 rounded-lg bg-[#067647] text-white text-xs font-semibold cursor-pointer"
                    >
                      প্রকাশ
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        setActionMsg(null);
                        setActionErr(null);
                        try {
                          await moderatorActOnReport(rep, 'reject');
                          setActionMsg('রিপোর্টটি বাতিল করা হয়েছে।');
                        } catch (err) {
                          setActionErr(translateFirestoreError(err));
                        }
                      }}
                      className="min-h-[38px] px-3.5 py-1.5 rounded-lg bg-[#B42318] text-white text-xs font-semibold cursor-pointer"
                    >
                      বাতিল
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        setActionMsg(null);
                        setActionErr(null);
                        try {
                          await moderatorActOnReport(rep, 'hold');
                          setActionMsg('রিপোর্টটি হোল্ড করা হয়েছে।');
                        } catch (err) {
                          setActionErr(translateFirestoreError(err));
                        }
                      }}
                      className="min-h-[38px] px-3.5 py-1.5 rounded-lg bg-[#475467] text-white text-xs font-semibold cursor-pointer"
                    >
                      হোল্ড
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* TAB 2: DISPUTES */}
        {modTab === 'disputes' && (
          <div className="space-y-3">
            {disputes.length === 0 ? (
              <p className="text-xs text-[#667085]">কোনো ডিসপিউট জমা পড়েনি।</p>
            ) : (
              disputes.map((d) => (
                <div
                  key={d.id}
                  className="p-4 rounded-xl bg-[#F6F7F9] border border-[#E6E8EC] space-y-2"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-[#1B2430]">
                      রিপোর্ট আইডি: {d.reportId}
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full bg-[#EEF2FF] text-[#5B7CFA] font-semibold">
                      {d.status}
                    </span>
                  </div>
                  <p className="text-xs text-[#1B2430]">{d.statement}</p>
                  <p className="text-xs text-[#667085]">যোগাযোগ: {d.responderContact}</p>
                  {d.status !== 'resolved' && (
                    <button
                      type="button"
                      onClick={async () => {
                        setActionMsg(null);
                        setActionErr(null);
                        try {
                          await moderatorResolveDispute(d.id);
                          setActionMsg('ডিসপিউট নিষ্পত্তি (resolved) হিসেবে চিহ্নিত হয়েছে।');
                        } catch (err) {
                          setActionErr(translateFirestoreError(err));
                        }
                      }}
                      className="min-h-[38px] px-3.5 py-1.5 rounded-lg bg-[#5B7CFA] text-white text-xs font-semibold cursor-pointer"
                    >
                      নিষ্পত্তি (Mark Resolved)
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
        )}

        {/* TAB 3: TRUST REVIEWS */}
        {modTab === 'trust' && (
          <div className="space-y-3">
            {inReviewProfiles.length === 0 ? (
              <p className="text-xs text-[#667085]">রিভিউয়ের জন্য কোনো ট্রাস্ট প্রোফাইল পেন্ডিং নেই।</p>
            ) : (
              inReviewProfiles.map((tp) => (
                <div
                  key={tp.id}
                  className="p-4 rounded-xl bg-[#F6F7F9] border border-[#E6E8EC] space-y-3"
                >
                  <div>
                    <h3 className="text-sm font-semibold text-[#1B2430]">{tp.businessName}</h3>
                    <p className="text-xs text-[#667085]">{tp.headline}</p>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {tp.docs.map((docItem, idx) => (
                      <span
                        key={idx}
                        className="px-2.5 py-1 rounded-full bg-[#FFFFFF] border border-[#E6E8EC] text-xs text-[#1B2430]"
                      >
                        {TRUST_DOC_LABELS_BN[docItem.type] || docItem.type}
                      </span>
                    ))}
                  </div>
                  <input
                    type="text"
                    placeholder="রিভিউয়ার নোট লিখুন..."
                    value={reviewerNote[tp.id] || ''}
                    onChange={(e) =>
                      setReviewerNote((prev) => ({ ...prev, [tp.id]: e.target.value }))
                    }
                    className="w-full min-h-[40px] px-3 py-1.5 rounded-lg border border-[#E6E8EC] bg-[#FFFFFF] text-xs"
                  />
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={async () => {
                        setActionMsg(null);
                        setActionErr(null);
                        try {
                          await moderatorActOnTrustProfile(
                            tp,
                            'verify',
                            reviewerNote[tp.id] || ''
                          );
                          setActionMsg('প্রোফাইল ভেরিফাই ও ব্যাজ ইস্যু করা হয়েছে।');
                        } catch (err) {
                          setActionErr(translateFirestoreError(err));
                        }
                      }}
                      className="min-h-[38px] px-4 py-1.5 rounded-lg bg-[#067647] text-white text-xs font-semibold cursor-pointer"
                    >
                      Verify ও ব্যাজ দিন
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        setActionMsg(null);
                        setActionErr(null);
                        try {
                          await moderatorActOnTrustProfile(
                            tp,
                            'reject',
                            reviewerNote[tp.id] || ''
                          );
                          setActionMsg('প্রোফাইল রিজেক্ট করা হয়েছে।');
                        } catch (err) {
                          setActionErr(translateFirestoreError(err));
                        }
                      }}
                      className="min-h-[38px] px-4 py-1.5 rounded-lg bg-[#B42318] text-white text-xs font-semibold cursor-pointer"
                    >
                      Reject
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </motion.div>
  );
};

/* ============================================================================
 * 9) #/profile — User Profile Tab
 * ========================================================================== */
interface ProfileScreenProps {
  uid: string | null;
  isRealUser: boolean;
  hasFirebaseAuth?: boolean;
  email?: string | null;
  initialDisplayName: string;
  registeredAccount?: RegisteredAccountProfile | null;
  onAccountUpdated?: (account: RegisteredAccountProfile) => void;
  isModerator: boolean;
  onRequireLogin: () => void;
  onSignOut: () => void;
  onNavigateHash: (hash: string) => void;
}

export const ProfileScreen: React.FC<ProfileScreenProps> = ({
  uid,
  isRealUser,
  hasFirebaseAuth = isRealUser,
  email,
  initialDisplayName,
  registeredAccount,
  onAccountUpdated,
  isModerator,
  onRequireLogin,
  onSignOut,
  onNavigateHash,
}) => {
  const [name, setName] = useState(initialDisplayName);
  const [district, setDistrict] = useState(registeredAccount?.district || BD_DISTRICTS[0]);
  const [profession, setProfession] = useState(
    registeredAccount?.profession || ACCOUNT_PROFESSIONS[0]
  );
  const [primaryMfs, setPrimaryMfs] = useState(
    registeredAccount?.primaryMfs || PRIMARY_MFS_OPTIONS[0]
  );
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [errMsg, setErrMsg] = useState<string | null>(null);

  useEffect(() => {
    setName(initialDisplayName);
  }, [initialDisplayName]);

  useEffect(() => {
    if (registeredAccount) {
      setDistrict(registeredAccount.district || BD_DISTRICTS[0]);
      setProfession(registeredAccount.profession || ACCOUNT_PROFESSIONS[0]);
      setPrimaryMfs(registeredAccount.primaryMfs || PRIMARY_MFS_OPTIONS[0]);
    }
  }, [registeredAccount]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMsg(null);
    setErrMsg(null);
    try {
      if (registeredAccount && !hasFirebaseAuth) {
        const updated = await updateServerAccountProfile({
          displayName: name,
          district,
          profession,
          primaryMfs,
        });
        onAccountUpdated?.(updated);
        setMsg('আপনার নিবন্ধিত প্রোফাইল তথ্য ডাটাবেসে আপডেট হয়েছে।');
      } else if (uid && hasFirebaseAuth) {
        await updateUserDisplayName(uid, name, {
          district,
          profession,
          primaryMfs,
        });
        setMsg('আপনার ক্লাউড প্রোফাইল আপডেট হয়েছে।');
      }
    } catch (err) {
      setErrMsg(
        err instanceof Error && !err.message.includes('Firebase')
          ? err.message
          : translateFirestoreError(err)
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="space-y-6"
    >
      <div className="card-soft p-5 sm:p-7 space-y-5">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-[#EEF2FF] text-[#5B7CFA] flex items-center justify-center shrink-0">
            <UserIcon className="w-6 h-6" />
          </div>
          <div className="min-w-0">
            <h1 className="text-xl font-semibold text-slate-900 dark:text-white">
              আপনার নিবন্ধিত প্রোফাইল
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
              {hasFirebaseAuth
                ? `${email || 'Google ভেরিফায়েড অ্যাকাউন্ট'} (UID: ${uid?.slice(0, 8)}...)`
                : registeredAccount
                  ? `${registeredAccount.email} · ${registeredAccount.phone} (${registeredAccount.securityId})`
                  : 'অ্যানোনিমাস সেশন (দ্রুত চেক মোড)'}
            </p>
          </div>
        </div>

        {/* Registered Account Summary Grid */}
        {registeredAccount && (
          <div
            data-testid="registered-profile-details"
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs"
          >
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-white/[0.04] border border-slate-200 dark:border-white/[0.08]">
              <p className="text-[11px] text-slate-500 dark:text-slate-400">নিবন্ধিত জিমেইল</p>
              <p className="font-semibold text-slate-900 dark:text-white mt-0.5 truncate">
                {registeredAccount.email}
              </p>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-white/[0.04] border border-slate-200 dark:border-white/[0.08]">
              <p className="text-[11px] text-slate-500 dark:text-slate-400">নিবন্ধিত মোবাইল নম্বর</p>
              <p className="font-mono tabular-nums font-semibold text-slate-900 dark:text-white mt-0.5">
                {registeredAccount.phone}
              </p>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-white/[0.04] border border-slate-200 dark:border-white/[0.08]">
              <p className="text-[11px] text-slate-500 dark:text-slate-400">সিকিউরিটি আইডি</p>
              <p className="font-mono tabular-nums font-semibold text-blue-600 dark:text-sky-300 mt-0.5">
                {registeredAccount.securityId}
              </p>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-white/[0.04] border border-slate-200 dark:border-white/[0.08]">
              <p className="text-[11px] text-slate-500 dark:text-slate-400">জেলা / বিভাগ</p>
              <p className="font-semibold text-slate-900 dark:text-white mt-0.5">
                {registeredAccount.district}
              </p>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-white/[0.04] border border-slate-200 dark:border-white/[0.08]">
              <p className="text-[11px] text-slate-500 dark:text-slate-400">পেশা / অ্যাকাউন্টের ধরন</p>
              <p className="font-semibold text-slate-900 dark:text-white mt-0.5">
                {registeredAccount.profession}
              </p>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-white/[0.04] border border-slate-200 dark:border-white/[0.08]">
              <p className="text-[11px] text-slate-500 dark:text-slate-400">প্রধান MFS মাধ্যম</p>
              <p className="font-semibold text-slate-900 dark:text-white mt-0.5">
                {registeredAccount.primaryMfs}
              </p>
            </div>
          </div>
        )}

        {isRealUser ? (
          <form onSubmit={handleSaveProfile} className="space-y-3.5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-800 dark:text-slate-200 mb-1">
                  প্রদর্শিত নাম (সর্বোচ্চ ৬০ অক্ষর)
                </label>
                <input
                  type="text"
                  maxLength={60}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 dark:border-white/[0.12] bg-white dark:bg-[#0B1222] text-sm text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-800 dark:text-slate-200 mb-1">
                  জেলা / বিভাগ
                </label>
                <select
                  value={district}
                  onChange={(e) => setDistrict(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 dark:border-white/[0.12] bg-white dark:bg-[#0B1222] text-sm text-slate-900 dark:text-white"
                >
                  {BD_DISTRICTS.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-800 dark:text-slate-200 mb-1">
                  পেশা / অ্যাকাউন্টের ধরন
                </label>
                <select
                  value={profession}
                  onChange={(e) => setProfession(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 dark:border-white/[0.12] bg-white dark:bg-[#0B1222] text-sm text-slate-900 dark:text-white"
                >
                  {ACCOUNT_PROFESSIONS.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-800 dark:text-slate-200 mb-1">
                  প্রধান মোবাইল ব্যাংকিং
                </label>
                <select
                  value={primaryMfs}
                  onChange={(e) => setPrimaryMfs(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 dark:border-white/[0.12] bg-white dark:bg-[#0B1222] text-sm text-slate-900 dark:text-white"
                >
                  {PRIMARY_MFS_OPTIONS.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {msg && <p className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">{msg}</p>}
            {errMsg && <p className="text-xs font-semibold text-red-600 dark:text-red-400">{errMsg}</p>}

            <div className="flex flex-wrap gap-3 pt-1">
              <button
                type="submit"
                disabled={saving}
                className="min-h-[44px] px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold cursor-pointer"
              >
                {saving ? 'সংরক্ষণ হচ্ছে...' : 'তথ্য আপডেট করুন'}
              </button>
              {!hasFirebaseAuth && (
                <button
                  type="button"
                  onClick={onRequireLogin}
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-emerald-600/10 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-xs font-semibold cursor-pointer"
                >
                  Google ক্লাউড সিঙ্ক যুক্ত করুন
                </button>
              )}
              <button
                type="button"
                onClick={onSignOut}
                className="min-h-[44px] px-4 py-2 rounded-xl border border-red-500/25 bg-red-500/10 text-xs font-semibold text-red-600 dark:text-red-400 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>সাইন আউট</span>
              </button>
            </div>
          </form>
        ) : (
          <div className="p-4 rounded-xl bg-slate-50 dark:bg-white/[0.04] border border-slate-200 dark:border-white/[0.08] space-y-3">
            <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
              আপনার ব্যক্তিগত প্রোফাইল ও রিপোর্ট সংরক্ষণ করতে অনুগ্রহ করে সাইন ইন বা রেজিস্ট্রেশন করুন।
            </p>
            <button
              type="button"
              onClick={onRequireLogin}
              className="min-h-[44px] px-5 py-2 rounded-xl bg-blue-600 text-white text-xs font-semibold cursor-pointer"
            >
              সাইন ইন / রেজিস্ট্রেশন করুন
            </button>
          </div>
        )}

        {/* Quick Navigation Links */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-4 border-t border-[#E6E8EC]">
          <a
            href="#/trust"
            onClick={(e) => {
              e.preventDefault();
              onNavigateHash('#/trust');
            }}
            className="p-3.5 rounded-xl bg-[#F6F7F9] hover:opacity-90 border border-[#E6E8EC] text-xs font-semibold text-[#1B2430] flex items-center justify-between transition-opacity"
          >
            <span>ট্রাস্ট প্রোফাইল (#/trust)</span>
            <span>→</span>
          </a>
          <a
            href="#/about"
            onClick={(e) => {
              e.preventDefault();
              onNavigateHash('#/about');
            }}
            className="p-3.5 rounded-xl bg-[#F6F7F9] hover:opacity-90 border border-[#E6E8EC] text-xs font-semibold text-[#1B2430] flex items-center justify-between transition-opacity"
          >
            <span>নীতিমালা ও সম্পর্কে (#/about)</span>
            <span>→</span>
          </a>
          {isModerator && (
            <a
              href="#/mod"
              onClick={(e) => {
                e.preventDefault();
                onNavigateHash('#/mod');
              }}
              className="p-3.5 rounded-xl bg-[#EEF2FF] border border-[#5B7CFA]/30 text-xs font-semibold text-[#5B7CFA] flex items-center justify-between"
            >
              <span>মডারেশন প্যানেল (#/mod)</span>
              <span>→</span>
            </a>
          )}
        </div>
      </div>

      {/* Recharts Scam-Detection Activity History */}
      <CheckHistoryChart uid={uid} />
    </motion.div>
  );
};

/* ============================================================================
 * 10) #/about — How It Works, Privacy Promise, Reporting Rules & Official Helplines
 * ========================================================================== */
const OFFICIAL_ABOUT_HELPLINES = [
  { label: 'জাতীয় জরুরি সেবা (পুলিশ ও সাইবার)', number: '৯৯৯', portal: 'https://police.gov.bd' },
  { label: 'পুলিশ সাইবার সাপোর্ট ও হেল্পডেস্ক', number: '01320-000888', portal: 'https://gd.police.gov.bd' },
  { label: 'বাংলাদেশ ব্যাংক গ্রাহক সহায়তা (CIPC)', number: '১৬২৩৬', portal: 'https://bb.org.bd' },
  { label: 'বীমা উন্নয়ন ও নিয়ন্ত্রণ কর্তৃপক্ষ (IDRA)', number: '১৬১৩০', portal: 'https://idra.org.bd' },
  { label: 'প্রবাস বন্ধু কল সেন্টার (BMET)', number: '১৬১৩৫', portal: 'https://bmet.gov.bd' },
  { label: 'জাতীয় ভোক্তা অধিকার (DNCRP)', number: '১৬১২১', portal: 'https://dncrp.gov.bd' },
  { label: 'বিটিআরসি (BTRC) হেল্পলাইন', number: '১০০', portal: 'https://btrc.gov.bd' },
];

export const AboutScreen: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [copiedLink, setCopiedLink] = useState(false);

  const handleCopyAppLink = async () => {
    try {
      const origin = typeof window !== 'undefined' ? window.location.origin : '';
      if (origin && navigator.clipboard) {
        await navigator.clipboard.writeText(origin);
        setCopiedLink(true);
        setTimeout(() => setCopiedLink(false), 2500);
      }
    } catch {
      // Ignore clipboard permission fallback
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="space-y-6"
      data-testid="about-privacy-screen"
    >
      {/* 3-Stage Phone Install, Beta Testing & Play Store Readiness Card */}
      <div
        data-testid="phone-install-launch-card"
        className="card-soft p-5 sm:p-7 space-y-5 border border-emerald-500/25"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 text-xs font-bold">
              <Smartphone className="w-3.5 h-3.5" />
              <span>ফোনে ইনস্টল ও প্লে স্টোর প্রস্তুতি</span>
            </span>
            <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">
              প্লে স্টোর ছাড়াই ফোনে অ্যাপ ইনস্টল ও টেস্ট করুন
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300">
              প্রথমে নিজের Android ফোনে ইনস্টল করে কয়েক দিন ব্যবহার করুন, এরপর পরিচিত ইউজারদের সাথে বিটা টেস্ট করে গুগল প্লে স্টোরে পাবলিশ করুন।
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {isInstalled ? (
              <span
                data-testid="phone-installed-badge"
                className="min-h-[42px] px-4 py-2 rounded-xl bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/35 text-xs font-extrabold inline-flex items-center gap-1.5"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>অ্যাপটি ফোনে ইনস্টল করা আছে</span>
              </span>
            ) : isInstallable ? (
              <button
                type="button"
                onClick={install}
                data-testid="about-pwa-install-btn"
                className="min-h-[42px] px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold inline-flex items-center gap-2 shadow-sm cursor-pointer transition-all active:scale-[0.98]"
              >
                <Download className="w-4 h-4" />
                <span>ফোনে অ্যাপ ইনস্টল করুন</span>
              </button>
            ) : null}

            <button
              type="button"
              onClick={handleCopyAppLink}
              data-testid="btn-copy-beta-link"
              className="min-h-[42px] px-4 py-2 rounded-xl bg-slate-100 dark:bg-white/[0.07] hover:bg-slate-200 dark:hover:bg-white/[0.12] border border-slate-200 dark:border-white/[0.12] text-slate-800 dark:text-slate-100 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-all active:scale-[0.98]"
            >
              {copiedLink ? <Check className="w-4 h-4 text-emerald-500" /> : <Share2 className="w-4 h-4" />}
              <span>{copiedLink ? 'লিংক কপি হয়েছে!' : 'বিটা টেস্ট লিংক কপি করুন'}</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5 text-xs">
          <div className="p-4 rounded-xl bg-slate-50 dark:bg-white/[0.04] border border-slate-200/80 dark:border-white/[0.08] space-y-1.5">
            <p className="font-extrabold text-emerald-700 dark:text-emerald-300">
              ধাপ ১ · নিজের ফোনে ইনস্টল (এখনই)
            </p>
            <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
              {isIOS
                ? 'iPhone Safari-তে Share → Add to Home Screen ট্যাপ করলেই ফুল-স্ক্রিন অ্যাপ আইকন চলে আসবে।'
                : 'Android ফোনের Chrome-এ এই লিংক খুলে মেনু (⋮) → Install app চাপলেই প্লে স্টোর ছাড়া ফুল-স্ক্রিন অ্যাপ ইনস্টল হবে।'}
            </p>
          </div>

          <div className="p-4 rounded-xl bg-slate-50 dark:bg-white/[0.04] border border-slate-200/80 dark:border-white/[0.08] space-y-1.5">
            <p className="font-extrabold text-blue-700 dark:text-sky-300">
              ধাপ ২ · ইউজার বিটা টেস্টিং
            </p>
            <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
              উপরের &ldquo;বিটা টেস্ট লিংক কপি করুন&rdquo; বাটনে লিংক শেয়ার করে পরিচিত ইউজারদের সাইন-আপ ও সব ফিচার চালিয়ে দেখতে দিন।
            </p>
          </div>

          <div className="p-4 rounded-xl bg-slate-50 dark:bg-white/[0.04] border border-slate-200/80 dark:border-white/[0.08] space-y-2">
            <p className="font-extrabold text-violet-700 dark:text-violet-300">
              ধাপ ৩ · Google Play Store রেডিনেস
            </p>
            <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
              Play Console-এ দেওয়ার জন্য পাবলিক প্রাইভেসি পলিসি ও Android TWA AssetLinks রুট আগে থেকেই সক্রিয় আছে:
            </p>
            <div className="flex flex-wrap items-center gap-2 pt-0.5">
              <a
                href="/privacy-policy"
                target="_blank"
                rel="noopener noreferrer"
                data-testid="link-public-privacy-policy"
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-violet-500/15 text-violet-700 dark:text-violet-300 border border-violet-500/30 font-bold hover:underline"
              >
                <span>পাবলিক প্রাইভেসি পলিসি</span>
                <ExternalLink className="w-3 h-3" />
              </a>
              <a
                href="/.well-known/assetlinks.json"
                target="_blank"
                rel="noopener noreferrer"
                data-testid="link-assetlinks-json"
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-200/70 dark:bg-white/[0.08] text-slate-700 dark:text-slate-200 font-mono text-[11px] hover:underline"
              >
                <span>assetlinks.json</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          </div>
        </div>
      </div>

      <div className="card-soft p-5 sm:p-7 space-y-5">
        <div className="space-y-1">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#EEF2FF] text-[#5B7CFA] text-xs font-semibold">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>স্ক্যাম চেক সম্পর্কে</span>
          </span>
          <h1 className="text-2xl font-semibold text-slate-900 dark:text-white pt-1">
            কীভাবে কাজ করে ও আমাদের গোপনীয়তার অঙ্গীকার
          </h1>
        </div>

        <div className="space-y-4 text-sm text-[#1B2430] leading-relaxed">
          <div className="p-4 rounded-xl bg-[#F6F7F9] border border-[#E6E8EC] space-y-1.5">
            <h2 className="font-semibold text-[#1B2430]">১. কীভাবে কাজ করে</h2>
            <p className="text-xs text-[#667085]">
              ব্যবহারকারী সন্দেহজনক মেসেজ, স্ক্রিনশট, লিংক বা বিনিয়োগের প্রস্তাব দিলে AI এবং পরিচিত স্ক্যাম প্যাটার্ন বিশ্লেষণ করে সহজ বাংলায় ঝুঁকি স্কোর ও করণীয় জানানো হয়।
            </p>
          </div>

          <div className="p-4 rounded-xl bg-[#F6F7F9] border border-[#E6E8EC] space-y-1.5">
            <h2 className="font-semibold text-[#1B2430]">২. প্রাইভেসি অঙ্গীকার (Privacy Promise)</h2>
            <p className="text-xs text-[#667085]">
              আপনার পেস্ট করা মূল মেসেজ বা ছবি কখনোই localStorage, sessionStorage বা ডাটাবেসে সংরক্ষণ করা হয় না। আমরা কোনো ব্যক্তির ইমেইল বা সোশ্যাল মিডিয়া অ্যাকাউন্ট গোপনে খুঁজে বের করি না।
            </p>
          </div>

          <div className="p-4 rounded-xl bg-[#F6F7F9] border border-[#E6E8EC] space-y-1.5">
            <h2 className="font-semibold text-[#1B2430]">৩. রিপোর্টিং নীতিমালা</h2>
            <p className="text-xs text-[#667085]">
              প্রমাণ ছাড়া কোনো রিপোর্ট প্রকাশিত হয় না। সব রিপোর্টকে &ldquo;অভিযোগ (প্রমাণিত অপরাধ নয়)&rdquo; হিসেবে দেখানো হয় এবং অভিযুক্ত ব্যক্তি ডিসপিউট ফর্মের মাধ্যমে নিজের জবাব দিতে পারেন।
            </p>
          </div>

          <div className="p-4 rounded-xl bg-[#E8F7EE] border border-[#BDE5CE] space-y-3">
            <h2 className="font-semibold text-[#067647]">
              ৪. অফিসিয়াল হেল্পলাইন ও সাইবার সহায়তা (বাংলাদেশ)
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {OFFICIAL_ABOUT_HELPLINES.map((item) => (
                <div
                  key={item.label}
                  className="p-3 rounded-xl bg-[#FFFFFF] border border-[#E6E8EC] flex items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-[#1B2430] truncate">{item.label}</p>
                    <a
                      href={item.portal}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[11px] text-[#5B7CFA] hover:underline inline-flex items-center gap-1"
                    >
                      <span>{item.portal.replace(/^https?:\/\//, '')}</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                  <span className="font-mono font-bold text-[#B42318] shrink-0">
                    {item.number}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </motion.div>
  );
};
