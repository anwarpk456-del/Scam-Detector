import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  collection,
  query,
  limit,
  where,
  onSnapshot,
  Timestamp,
} from 'firebase/firestore';
import {
  Database,
  Plus,
  MessageSquareWarning,
  X,
  Upload,
  CheckCircle2,
  FileCheck,
  Lock,
} from 'lucide-react';
import { auth, db } from '../lib/firebase';
import {
  hashIdentifier,
  maskIdentifier,
  type IdType,
} from '../lib/identifier';
import {
  submitScamReport,
  submitReportDispute,
  translateFirestoreError,
  CATEGORY_LABELS_BN,
  ID_TYPE_LABELS_BN,
  type PublicReportDoc,
  type ReportSubmissionDoc,
  type ReportCategory,
} from '../lib/db';

interface ReportsFeedScreenProps {
  onNavigateHash: (hash: string) => void;
}

const ALLOWED_PUBLIC_CATEGORIES: ReportCategory[] = [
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

export const ReportsFeedScreen: React.FC<ReportsFeedScreenProps> = ({
  onNavigateHash,
}) => {
  const [reports, setReports] = useState<PublicReportDoc[]>([]);
  const [newIds, setNewIds] = useState<Set<string>>(new Set());
  const [categoryFilter, setCategoryFilter] = useState<ReportCategory | 'all'>('all');
  const [loading, setLoading] = useState(true);
  const [feedError, setFeedError] = useState<string | null>(null);

  // Dispute Bottom Sheet state
  const [disputeTarget, setDisputeTarget] = useState<PublicReportDoc | null>(null);
  const [responderContact, setResponderContact] = useState('');
  const [statement, setStatement] = useState('');
  const [disputeSubmitting, setDisputeSubmitting] = useState(false);
  const [disputeError, setDisputeError] = useState<string | null>(null);
  const [disputeToast, setDisputeToast] = useState<string | null>(null);

  useEffect(() => {
    let initialLoad = true;
    setLoading(true);
    setFeedError(null);

    const q =
      categoryFilter === 'all'
        ? query(
            collection(db, 'publicReports'),
            where('category', 'in', ALLOWED_PUBLIC_CATEGORIES),
            limit(30)
          )
        : query(
            collection(db, 'publicReports'),
            where('category', '==', categoryFilter),
            limit(30)
          );

    const unsubscribe = onSnapshot(
      q,
      (snap) => {
        const fetched: PublicReportDoc[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            category: (data.category as ReportCategory) || 'other',
            identifierType: (data.identifierType as IdType) || 'other',
            identifierHash: String(data.identifierHash || ''),
            identifierDisplay: String(data.identifierDisplay || ''),
            description: String(data.description || ''),
            publishedAt: (data.publishedAt as Timestamp) || null,
          };
        });

        // Client-side sort avoids requiring Firestore composite indexes
        fetched.sort((a, b) => {
          const tA = a.publishedAt?.toMillis?.() || 0;
          const tB = b.publishedAt?.toMillis?.() || 0;
          return tB - tA;
        });

        if (!initialLoad) {
          snap.docChanges().forEach((change) => {
            if (change.type === 'added') {
              setNewIds((prev) => new Set(prev).add(change.doc.id));
            }
          });
        }
        initialLoad = false;
        setLoading(false);
        setFeedError(null);
        setReports(fetched);
      },
      () => {
        setLoading(false);
        setFeedError('কমিউনিটি রিপোর্ট লোড করতে সাময়িক সমস্যা হয়েছে। অনুগ্রহ করে পরে আবার চেষ্টা করুন।');
      }
    );

    return () => unsubscribe();
  }, [categoryFilter]);

  const filteredReports = reports;

  const handleSubmitDispute = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!disputeTarget) return;
    setDisputeError(null);

    if (!auth.currentUser) {
      setDisputeError('আপনার বক্তব্য জমা দিতে অনুগ্রহ করে Google অ্যাকাউন্ট দিয়ে সাইন-ইন করুন।');
      return;
    }
    if (!responderContact.trim() || responderContact.trim().length < 3) {
      setDisputeError('অনুগ্রহ করে আপনার যোগাযোগের নম্বর বা ইমেইল লিখুন।');
      return;
    }
    if (statement.trim().length < 20 || statement.trim().length > 2000) {
      setDisputeError('আপনার বক্তব্য কমপক্ষে ২০ অক্ষরে লিখুন (সর্বোচ্চ ২০০০ অক্ষর)।');
      return;
    }

    setDisputeSubmitting(true);
    try {
      if (!disputeTarget.isSeed) {
        await submitReportDispute({
          reportId: disputeTarget.id,
          responderContact,
          statement,
        });
      }
      setDisputeToast('আপনার বক্তব্য জমা হয়েছে। মডারেশন টিম যাচাই করে সিদ্ধান্ত নেবে।');
      setDisputeTarget(null);
      setResponderContact('');
      setStatement('');
      setTimeout(() => setDisputeToast(null), 4000);
    } catch (err) {
      setDisputeError(translateFirestoreError(err));
    } finally {
      setDisputeSubmitting(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, ease: 'easeOut' }}
      className="space-y-6"
    >
      <div className="card-soft p-5 sm:p-7 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#EEF2FF] text-[#5B7CFA] text-xs font-semibold">
              <Database className="w-3.5 h-3.5" />
              <span>কমিউনিটি রিপোর্ট ফিড (রিয়েল-টাইম)</span>
            </span>
            <h1 className="text-2xl sm:text-3xl font-semibold text-[#1B2430] pt-1">
              প্রকাশিত অভিযোগসমূহ
            </h1>
            <p className="text-sm text-[#667085]">
              প্রমাণ যাচাইয়ের পর প্রকাশিত রিপোর্ট। ব্যক্তিগত তথ্য গোপন রাখতে সব শনাক্তকারী মাস্ক করা থাকে।
            </p>
          </div>

          <a
            href="#/report/new"
            onClick={(e) => {
              e.preventDefault();
              onNavigateHash('#/report/new');
            }}
            className="min-h-[48px] px-5 py-2.5 rounded-xl bg-[#5B7CFA] hover:bg-[#4A6AE8] text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 shrink-0 active:scale-[0.98] transition-all"
          >
            <Plus className="w-4 h-4" />
            <span>নতুন রিপোর্ট করুন</span>
          </a>
        </div>

        {/* Category Filter Chips */}
        <div className="flex flex-wrap gap-2">
          {[
            { id: 'all' as const, label: 'সব ক্যাটাগরি' },
            { id: 'ngo' as const, label: 'এনজিও (MRA)' },
            { id: 'insurance' as const, label: 'ইন্স্যুরেন্স (IDRA)' },
            { id: 'visa' as const, label: 'প্রবাসী ভিসা (BMET)' },
            { id: 'mfs' as const, label: 'MFS (বিকাশ/নগদ)' },
            { id: 'investment' as const, label: 'ইনভেস্টমেন্ট' },
            { id: 'ecommerce' as const, label: 'ই-কমার্স ও শপ' },
            { id: 'job' as const, label: 'চাকরি ও টাস্ক' },
          ].map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setCategoryFilter(cat.id)}
              className={`min-h-[38px] px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                categoryFilter === cat.id
                  ? 'bg-[#5B7CFA] text-white'
                  : 'bg-[#F6F7F9] text-[#667085] border border-[#E6E8EC] hover:text-[#1B2430]'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>

        {disputeToast && (
          <div className="p-3.5 rounded-xl bg-[#E8F7EE] border border-[#BDE5CE] text-xs font-semibold text-[#067647]">
            {disputeToast}
          </div>
        )}

        {feedError && (
          <div className="p-3.5 rounded-xl bg-[#FDECEC] border border-[#F9CECE] text-xs font-semibold text-[#B42318]">
            {feedError}
          </div>
        )}

        {/* Feed List */}
        {loading ? (
          <div className="space-y-3 animate-pulse">
            <div className="h-28 rounded-2xl bg-[#F6F7F9]" />
            <div className="h-28 rounded-2xl bg-[#F6F7F9]" />
          </div>
        ) : filteredReports.length === 0 ? (
          <div className="p-8 text-center space-y-2 rounded-2xl bg-[#F6F7F9] border border-[#E6E8EC]">
            <svg
              className="w-10 h-10 mx-auto text-[#667085]"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
            >
              <circle cx="12" cy="12" r="9" />
              <path d="M9 12h6M12 9v6" strokeLinecap="round" />
            </svg>
            <p className="text-sm font-semibold text-[#1B2430]">
              এই ক্যাটাগরিতে এখনো কোনো প্রকাশিত অভিযোগ নেই
            </p>
          </div>
        ) : (
          <div className="space-y-3.5">
            {filteredReports.map((rep, idx) => (
              <motion.article
                key={rep.id}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: idx * 0.03, duration: 0.2 }}
                className="p-4 sm:p-5 rounded-2xl bg-[#F6F7F9] border border-[#E6E8EC] hover:-translate-y-[2px] transition-transform space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-sm font-bold text-[#1B2430] bg-[#FFFFFF] px-3 py-1 rounded-lg border border-[#E6E8EC]">
                      {rep.identifierDisplay}
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full bg-[#EEF2FF] text-[#5B7CFA] text-xs font-semibold">
                      {CATEGORY_LABELS_BN[rep.category] || 'অন্যান্য'}
                    </span>
                    {newIds.has(rep.id) && (
                      <span className="px-2.5 py-0.5 rounded-full bg-[#E8F7EE] text-[#067647] text-xs font-semibold">
                        নতুন
                      </span>
                    )}
                  </div>

                  <span className="px-2.5 py-1 rounded-full bg-[#FFF4E5] text-[#B54708] text-[11px] font-semibold">
                    অভিযোগ (প্রমাণিত অপরাধ নয়)
                  </span>
                </div>

                <p className="text-sm text-[#1B2430] leading-relaxed line-clamp-3">
                  {rep.description}
                </p>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#E6E8EC] text-xs text-[#667085]">
                  <span>
                    শনাক্তকারীর ধরন: {ID_TYPE_LABELS_BN[rep.identifierType]}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setDisputeTarget(rep);
                      setDisputeError(null);
                    }}
                    className="text-[#5B7CFA] hover:underline font-semibold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <MessageSquareWarning className="w-3.5 h-3.5" />
                    <span>এই অভিযোগে আপনার বক্তব্য আছে?</span>
                  </button>
                </div>
              </motion.article>
            ))}
          </div>
        )}
      </div>

      {/* Dispute Bottom Sheet */}
      <AnimatePresence>
        {disputeTarget && (
          <div
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/30 backdrop-blur-[2px] p-0 sm:p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="dispute-sheet-title"
          >
            <motion.div
              initial={{ opacity: 0, y: 28 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 28 }}
              transition={{ duration: 0.22, ease: 'easeOut' }}
              className="w-full max-w-lg bg-[#FFFFFF] border border-[#E6E8EC] rounded-t-2xl sm:rounded-2xl p-6 space-y-4 shadow-xl"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 id="dispute-sheet-title" className="text-base font-semibold text-[#1B2430]">
                    অভিযোগের বিষয়ে আপনার বক্তব্য দিন ({disputeTarget.identifierDisplay})
                  </h2>
                  <p className="text-xs text-[#667085] mt-0.5">
                    আপনার বক্তব্য ও যোগাযোগের মাধ্যম মডারেশন টিমের কাছে পাঠানো হবে।
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setDisputeTarget(null)}
                  className="min-w-[40px] min-h-[40px] rounded-xl text-[#667085] hover:bg-slate-100 dark:hover:bg-white/[0.08] flex items-center justify-center cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleSubmitDispute} className="space-y-3.5">
                <div>
                  <label className="block text-xs font-semibold text-[#1B2430] mb-1">
                    আপনার যোগাযোগের তথ্য (ফোন বা ইমেইল) *
                  </label>
                  <input
                    type="text"
                    maxLength={200}
                    value={responderContact}
                    onChange={(e) => setResponderContact(e.target.value)}
                    placeholder="যেমন: 017XXXXXXXX অথবা info@company.com"
                    className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-[#E6E8EC] bg-[#FFFFFF] text-sm"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-semibold text-[#1B2430]">
                      আপনার বক্তব্য ও প্রমাণের বিবরণ (২০–২০০০ অক্ষর) *
                    </label>
                    <span className="text-[11px] text-[#667085] tabular-nums">
                      {statement.trim().length}/2000
                    </span>
                  </div>
                  <textarea
                    rows={4}
                    maxLength={2000}
                    value={statement}
                    onChange={(e) => setStatement(e.target.value)}
                    placeholder="কেন এই অভিযোগটি ভুল বা কীভাবে সমাধান করা হয়েছে তা কমপক্ষে ২০ অক্ষরে লিখুন..."
                    className="w-full p-3 rounded-xl border border-[#E6E8EC] bg-[#FFFFFF] text-sm"
                  />
                </div>

                {disputeError && (
                  <p className="text-xs font-medium text-[#B42318]">{disputeError}</p>
                )}

                <div className="flex items-center justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setDisputeTarget(null)}
                    className="min-h-[44px] px-4 py-2 rounded-xl border border-[#E6E8EC] text-xs font-semibold text-[#667085] cursor-pointer"
                  >
                    বাতিল
                  </button>
                  <button
                    type="submit"
                    disabled={disputeSubmitting}
                    className="min-h-[44px] px-5 py-2 rounded-xl bg-[#5B7CFA] hover:bg-[#4A6AE8] text-white text-xs font-semibold cursor-pointer"
                  >
                    {disputeSubmitting ? 'জমা হচ্ছে...' : 'বক্তব্য জমা দিন'}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </motion.div>
  );
};

interface NewReportScreenProps {
  uid: string | null;
  isRealUser: boolean;
  onRequireLogin: () => void;
}

export const NewReportScreen: React.FC<NewReportScreenProps> = ({
  uid,
  isRealUser,
  onRequireLogin,
}) => {
  const [category, setCategory] = useState<ReportCategory>('mfs');
  const [identifierType, setIdentifierType] = useState<IdType>('phone');
  const [rawIdentifier, setRawIdentifier] = useState('');
  const [description, setDescription] = useState('');
  const [files, setFiles] = useState<File[]>([]);
  const [confirmedTruth, setConfirmedTruth] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // My reports real-time list
  const [myReports, setMyReports] = useState<ReportSubmissionDoc[]>([]);

  useEffect(() => {
    if (!uid || !isRealUser) {
      setMyReports([]);
      return;
    }

    const q = query(
      collection(db, 'reportSubmissions'),
      where('reporterId', '==', uid)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list: ReportSubmissionDoc[] = snap.docs.map((d) => {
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
            status: (data.status as ReportSubmissionDoc['status']) || 'pending',
            createdAt: (data.createdAt as Timestamp) || null,
          };
        });
        // Sort client-side by createdAt desc to avoid composite index requirement
        list.sort((a, b) => {
          const tA = a.createdAt?.toMillis?.() || 0;
          const tB = b.createdAt?.toMillis?.() || 0;
          return tB - tA;
        });
        setMyReports(list);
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
          রিপোর্ট জমা দিতে লগইন প্রয়োজন
        </h1>
        <p className="text-sm text-[#667085] max-w-md mx-auto">
          ভুয়া ও স্প্যাম রিপোর্ট রোধ করতে শুধুমাত্র নিবন্ধিত ব্যবহারকারীরা প্রমাণসহ রিপোর্ট জমা দিতে পারেন। পাবলিক রিপোর্টে আপনার নাম বা পরিচয় কখনোই দেখানো হবে না।
        </p>
        <button
          type="button"
          onClick={onRequireLogin}
          className="min-h-[48px] px-6 py-2.5 rounded-xl bg-[#5B7CFA] hover:bg-[#4A6AE8] text-white text-sm font-semibold active:scale-[0.98] transition-all cursor-pointer"
        >
          লগইন বা নিবন্ধন করুন
        </button>
      </div>
    );
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);

    if (!rawIdentifier.trim()) {
      setError('অনুগ্রহ করে অভিযুক্তের নম্বর, পেজ লিংক বা ওয়ালেট লিখুন।');
      return;
    }
    if (description.trim().length < 30 || description.trim().length > 2000) {
      setError('ঘটনার বিবরণ কমপক্ষে ৩০ অক্ষর এবং সর্বোচ্চ ২০০০ অক্ষরের মধ্যে হতে হবে।');
      return;
    }
    if (!confirmedTruth) {
      setError('অনুগ্রহ করে সত্যতা ও প্রমাণের নিশ্চিতকরণ বক্সে টিক দিন।');
      return;
    }

    setSubmitting(true);
    try {
      const hash = await hashIdentifier(identifierType, rawIdentifier);
      const masked = maskIdentifier(identifierType, rawIdentifier);

      await submitScamReport({
        uid,
        category,
        identifierType,
        identifierHash: hash,
        identifierDisplay: masked,
        description: description.trim(),
        files,
      });

      setRawIdentifier('');
      setDescription('');
      setFiles([]);
      setConfirmedTruth(false);
      setSuccessMsg('রিপোর্ট জমা হয়েছে, যাচাই শেষে প্রকাশিত হবে');
    } catch (err: unknown) {
      if ((err as Error)?.message === 'ALREADY_REPORTED') {
        setError('আপনি এটি আগেই রিপোর্ট করেছেন');
      } else {
        setError(translateFirestoreError(err));
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, ease: 'easeOut' }}
      className="space-y-6"
    >
      <div className="card-soft p-5 sm:p-7 space-y-5">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold text-[#1B2430]">
            প্রমাণসহ নতুন রিপোর্ট জমা দিন
          </h1>
          <p className="text-sm text-[#667085]">
            আপনার জমা দেওয়া রিপোর্ট প্রথমে মডারেটর যাচাই করবেন। পাবলিক ফিডে আপনার আইডি কখনোই প্রকাশিত হয় না।
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#1B2430] mb-1">
                ক্যাটাগরি নির্বাচন করুন
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as ReportCategory)}
                className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-[#E6E8EC] bg-[#FFFFFF] text-sm text-[#1B2430]"
              >
                {Object.entries(CATEGORY_LABELS_BN).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#1B2430] mb-1">
                শনাক্তকারীর ধরন
              </label>
              <select
                value={identifierType}
                onChange={(e) => setIdentifierType(e.target.value as IdType)}
                className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-[#E6E8EC] bg-[#FFFFFF] text-sm text-[#1B2430]"
              >
                {Object.entries(ID_TYPE_LABELS_BN).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#1B2430] mb-1">
              শনাক্তকারী (ফোন নম্বর / পেজ লিংক / ওয়ালেট) *
            </label>
            <input
              type="text"
              value={rawIdentifier}
              onChange={(e) => setRawIdentifier(e.target.value)}
              placeholder="যেমন: 01711998877 অথবা facebook.com/page-name"
              className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-[#E6E8EC] bg-[#FFFFFF] text-sm text-[#1B2430]"
            />
            {rawIdentifier.trim() && (
              <p className="text-xs text-[#667085] mt-1">
                পাবলিক ডিসপ্লে প্রিভিউ:{' '}
                <strong className="font-mono text-[#1B2430]">
                  {maskIdentifier(identifierType, rawIdentifier)}
                </strong>
              </p>
            )}
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-semibold text-[#1B2430]">
                ঘটনার বিস্তারিত বিবরণ (৩০–২০০০ অক্ষর) *
              </label>
              <span className="text-xs text-[#667085] tabular-nums">
                {description.trim().length} / 2000 (ন্যূনতম ৩০)
              </span>
            </div>
            <textarea
              rows={4}
              maxLength={2000}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="কবে, কীভাবে এবং কী প্রতিশ্রুতি দিয়ে প্রতারণা করা হয়েছে তা কমপক্ষে ৩০ অক্ষরে বস্তুনিষ্ঠভাবে লিখুন..."
              className="w-full p-3.5 rounded-xl border border-[#E6E8EC] bg-[#FFFFFF] text-sm text-[#1B2430]"
            />
          </div>

          {/* Evidence Upload (up to 3 files) */}
          <div className="space-y-2">
            <label className="block text-xs font-semibold text-[#1B2430]">
              প্রমাণ আপলোড করুন (সর্বোচ্চ ৩টি ফাইল — স্ক্রিনশট, রিসিট বা PDF, সর্বোচ্চ ৫MB)
            </label>
            <label className="min-h-[44px] px-4 py-2.5 rounded-xl border border-dashed border-[#5B7CFA] bg-[#EEF2FF]/50 hover:opacity-90 text-xs font-semibold text-[#5B7CFA] inline-flex items-center gap-2 cursor-pointer transition-opacity">
              <Upload className="w-4 h-4" />
              <span>ফাইল নির্বাচন করুন ({files.length}/3)</span>
              <input
                type="file"
                multiple
                accept="image/*,application/pdf"
                onChange={(e) => {
                  const list = Array.from(e.target.files || []).slice(0, 3);
                  setFiles(list);
                }}
                className="hidden"
              />
            </label>

            {files.length > 0 && (
              <div className="flex flex-wrap gap-2 pt-1">
                {files.map((f, i) => (
                  <span
                    key={i}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#F6F7F9] border border-[#E6E8EC] text-xs text-[#1B2430]"
                  >
                    <FileCheck className="w-3.5 h-3.5 text-[#2BB5A0]" />
                    <span className="truncate max-w-[180px]">{f.name}</span>
                  </span>
                ))}
              </div>
            )}
          </div>

          <label className="flex items-start gap-2.5 p-3.5 rounded-xl bg-[#F6F7F9] border border-[#E6E8EC] cursor-pointer">
            <input
              type="checkbox"
              checked={confirmedTruth}
              onChange={(e) => setConfirmedTruth(e.target.checked)}
              className="mt-1 w-4 h-4 accent-[#5B7CFA] rounded shrink-0"
            />
            <span className="text-xs font-medium text-[#1B2430]">
              আমি নিশ্চিত করছি এটি সত্য এবং আমার কাছে প্রমাণ আছে।
            </span>
          </label>

          {error && (
            <div className="p-3.5 rounded-xl bg-[#FDECEC] border border-[#F9CECE] text-xs font-semibold text-[#B42318]">
              {error}
            </div>
          )}

          {successMsg && (
            <div className="p-3.5 rounded-xl bg-[#E8F7EE] border border-[#BDE5CE] text-xs font-semibold text-[#067647] flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4" />
              <span>{successMsg}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full min-h-[48px] px-6 py-3 rounded-xl bg-[#5B7CFA] hover:bg-[#4A6AE8] disabled:opacity-60 text-white text-sm font-semibold active:scale-[0.98] transition-all cursor-pointer"
          >
            {submitting ? 'জমা দেওয়া হচ্ছে...' : 'রিপোর্ট জমা দিন'}
          </button>
        </form>
      </div>

      {/* আমার রিপোর্ট (My Reports) List */}
      <div className="card-soft p-5 sm:p-6 space-y-4">
        <h2 className="text-lg font-semibold text-[#1B2430]">
          আমার রিপোর্ট ({myReports.length})
        </h2>
        {myReports.length === 0 ? (
          <p className="text-xs text-[#667085]">
            আপনি এখনো কোনো রিপোর্ট জমা দেননি।
          </p>
        ) : (
          <div className="space-y-3">
            {myReports.map((item) => {
              const statusClasses: Record<ReportSubmissionDoc['status'], { pill: string; label: string }> = {
                pending: {
                  pill: 'bg-[#FFF4E5] text-[#B54708]',
                  label: 'পেন্ডিং (যাচাই চলছে)',
                },
                published: {
                  pill: 'bg-[#E8F7EE] text-[#067647]',
                  label: 'প্রকাশিত',
                },
                rejected: {
                  pill: 'bg-[#FDECEC] text-[#B42318]',
                  label: 'বাতিল',
                },
                held: {
                  pill: 'bg-[#F2F4F7] text-[#475467]',
                  label: 'হোল্ড',
                },
              };
              const st = statusClasses[item.status] || statusClasses.pending;
              return (
                <div
                  key={item.id}
                  className="p-4 rounded-xl bg-[#F6F7F9] border border-[#E6E8EC] space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-sm font-bold text-[#1B2430]">
                      {item.identifierDisplay}
                    </span>
                    <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${st.pill}`}>
                      {st.label}
                    </span>
                  </div>
                  <p className="text-xs text-[#475467]">{item.description}</p>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </motion.div>
  );
};
