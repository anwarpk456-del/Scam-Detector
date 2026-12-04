import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'motion/react';
import {
  PhoneCall,
  Search,
  CheckCircle2,
  AlertTriangle,
  Copy,
  Check,
  Printer,
  FileText,
  ExternalLink,
  BookOpen,
  ShieldCheck,
  ArrowRight,
  Clock,
  Lock,
  Mail,
  Send,
  RefreshCw,
  Flag,
  Upload,
  FileCheck,
  X,
} from 'lucide-react';
import { signInWithPopup } from 'firebase/auth';
import {
  BKASH_SCAM_TYPOLOGIES,
  BKASH_OFFICIAL_CHANNELS,
  BKASH_RECOVERY_PLANS,
  analyzeBkashSmsAndSender,
  generateBkashFraudGdAndComplaint,
  inspectTelecomNumberMetadata,
  validateAndFormatBkashQuickReport,
  type BkashEmergencyScenarioId,
  type BkashSmsAnalysisResult,
} from '../utils/scamEngine';
import { runCheck, type CheckResult } from '../lib/ai';
import { hashIdentifier, normalizeIdentifier } from '../lib/identifier';
import {
  lookupMfsNumberReports,
  subscribeLiveMfsReports,
  saveCheckSummary,
  submitQuickBkashReport,
  ensureUserProfile,
  translateFirestoreError,
  type PublicReportDoc,
} from '../lib/db';
import { broadcastLiveThreatEvent } from '../lib/realtimeClient';
import { auth, googleProvider } from '../lib/firebase';
import { GoogleLogoSvg } from './AuthBottomSheet';
import { emitShieldState } from './BrandShieldLogo';
import { useSubscription } from '../lib/SubscriptionContext';

export const BkashLogoSvg: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
  <img
    src="/assets/aistudio/download_b3dfcd8e.png"
    alt="বিকাশ লোগো"
    className={`object-contain rounded-full shrink-0 select-none ${className}`}
  />
);

interface BkashShieldScreenProps {
  currentUserId?: string | null;
  onNavigateHash: (hash: string) => void;
  embedded?: boolean;
}

type BkashTab = 'verify' | 'recovery' | 'typologies' | 'complaint';

const BKASH_SCAM_SUBTYPES = [
  'ভুয়া কাস্টমার কেয়ার (PIN/OTP চুরি)',
  'ভুয়া "ভুল করে টাকা গেছে" SMS প্রতারণা',
  '*247# USSD মেনু ডায়াল প্রতারণা',
  'লটারি / ঈদ বোনাস / ফিশিং লিংক প্রতারণা',
  'ভুয়া এনজিও লোন / চাকরি / ই-কমার্স অগ্রিম পেমেন্ট',
  'AnyDesk / TeamViewer রিমোট অ্যাপ হ্যাকিং',
  'SIM Swap / সিম ক্লোনিং জালিয়াতি',
  'ভুয়া পেমেন্ট স্ক্রিনশট প্রতারণা',
];

const SMS_PRESETS = [
  {
    id: 'wrong-sms',
    label: 'ভুয়া "ভুল করে টাকা গেছে" SMS',
    senderId: '01844556677',
    trxId: 'BKH99210',
    messageText:
      'Cash In Tk 5,000.00 from 01844556677 successful. ভাই আমার মা হাসপাতালে খুব অসুস্থ, ভুল করে আপনার নম্বরে ৫,০০০ টাকা চলে গেছে। দয়া করে এখনই ক্যাশ-আউট করে ফেরত দিন।',
  },
  {
    id: 'fake-otp',
    label: 'ভুয়া কাস্টমার কেয়ার OTP কল',
    senderId: '01711998877',
    trxId: '',
    messageText:
      'বিকাশ হেড অফিস থেকে বলছি, আপনার অ্যাকাউন্ট ১০ মিনিটে ব্লক করা হবে। সচল রাখতে ফোনে আসা ৬ সংখ্যার OTP কোড ও আপনার ৫ সংখ্যার পিন নম্বরটি বলুন।',
  },
  {
    id: 'ussd-trap',
    label: '*247# ডায়াল করানোর ফাঁদ',
    senderId: '01922334455',
    trxId: '',
    messageText:
      'আপনি বিকাশ ঈদ বোনাস ১০,০০০ টাকা জিতেছেন! অফারটি চালু করতে এখনই *247# ডায়াল করে ১ চাপুন এবং আমাদের দেওয়া কোড ও পিন দিন।',
  },
  {
    id: 'phish-link',
    label: 'লটারি ও নকল লিংক ফাঁদ',
    senderId: 'bKash-Gift',
    trxId: '',
    messageText:
      'অভিনন্দন! বিকাশ ১০ বছর পূর্তি উপলক্ষে ৫,০০০ টাকা ক্যাশব্যাক পেতে নিচের লিংকে গিয়ে নম্বর ও পিন ভেরিফাই করুন: http://bkash-bonus-bd.xyz/claim',
  },
];

interface NumberLookupResult {
  normalizedLocal: string;
  maskedPhone: string;
  operatorBn: string;
  communityTagName: string | null;
  communityTagType: string | null;
  mfsMatchedCount: number;
  apiReportCount: number;
  matchedReports: PublicReportDoc[];
}

export const BkashShieldScreen: React.FC<BkashShieldScreenProps> = ({
  currentUserId,
  onNavigateHash,
  embedded = false,
}) => {
  const { guardAction, subscription } = useSubscription();
  const isFreeVisitOnly = subscription !== null && subscription.planTier === 'free';
  const [activeTab, setActiveTab] = useState<BkashTab>('verify');

  const handleSelectBkashTab = async (tab: BkashTab) => {
    if (tab === 'recovery' || tab === 'complaint') {
      const allowed = await guardAction('bkash_action_steps');
      if (!allowed) return;
    }
    setActiveTab(tab);
  };

  // Tab 1A: bKash Number Community Lookup
  const [phoneInput, setPhoneInput] = useState('');
  const [phoneLoading, setPhoneLoading] = useState(false);
  const [phoneError, setPhoneError] = useState<string | null>(null);
  const [phoneResult, setPhoneResult] = useState<NumberLookupResult | null>(null);
  const [recentMfsReports, setRecentMfsReports] = useState<PublicReportDoc[]>([]);

  // Tab 1B: SMS / Sender ID / TrxID Forensic Analyzer
  const [senderId, setSenderId] = useState('');
  const [trxId, setTrxId] = useState('');
  const [smsText, setSmsText] = useState('');
  const [smsLoading, setSmsLoading] = useState(false);
  const [smsError, setSmsError] = useState<string | null>(null);
  const [smsLocalResult, setSmsLocalResult] = useState<BkashSmsAnalysisResult | null>(null);
  const [smsAiResult, setSmsAiResult] = useState<CheckResult | null>(null);

  // Tab 2: Golden Hour Recovery Checklist
  const [scenarioId, setScenarioId] = useState<BkashEmergencyScenarioId>('pin_otp_leaked');
  const [completedSteps, setCompletedSteps] = useState<Record<string, boolean>>({});

  // Tab 3: Scam Typology filter
  const [severityFilter, setSeverityFilter] = useState<'all' | 'critical' | 'high' | 'medium'>('all');

  // Tab 4: bKash 16247 + Police GD + Bangladesh Bank Complaint Generator
  const [complaintForm, setComplaintForm] = useState({
    victimName: '',
    victimBkashNumber: '',
    scammerNumber: '',
    transactionId: '',
    amountBdt: '',
    incidentDate: new Date().toISOString().slice(0, 10),
    scamSubtypeBn: BKASH_SCAM_SUBTYPES[0],
    bkashRefId: '',
    policeStation: '',
    district: '',
    extraDetails: '',
  });
  const [draftMode, setDraftMode] = useState<'gd' | 'email'>('gd');
  const [copiedDraft, setCopiedDraft] = useState(false);

  // Quick Report Modal State
  const [quickReportOpen, setQuickReportOpen] = useState(false);
  const [quickReportType, setQuickReportType] = useState<'phone' | 'trxid'>('phone');
  const [quickReportIdentifier, setQuickReportIdentifier] = useState('');
  const [quickReportSecondaryRef, setQuickReportSecondaryRef] = useState('');
  const [quickReportSubtype, setQuickReportSubtype] = useState(BKASH_SCAM_SUBTYPES[0]);
  const [quickReportAmount, setQuickReportAmount] = useState('');
  const [quickReportDescription, setQuickReportDescription] = useState('');
  const [quickReportFiles, setQuickReportFiles] = useState<File[]>([]);
  const [quickReportConfirmed, setQuickReportConfirmed] = useState(false);
  const [quickReportSubmitting, setQuickReportSubmitting] = useState(false);
  const [quickReportError, setQuickReportError] = useState<string | null>(null);
  const [quickReportSuccess, setQuickReportSuccess] = useState<{
    id: string;
    maskedDisplay: string;
  } | null>(null);
  const [verifiedFirebaseUid, setVerifiedFirebaseUid] = useState<string | null>(() =>
    auth.currentUser && !auth.currentUser.isAnonymous ? auth.currentUser.uid : null
  );
  const [googleAuthLoading, setGoogleAuthLoading] = useState(false);

  const liveFirebaseUid =
    auth.currentUser && !auth.currentUser.isAnonymous
      ? auth.currentUser.uid
      : verifiedFirebaseUid;

  // Real-time Firestore listener for MFS / bKash community reports
  useEffect(() => {
    const unsub = subscribeLiveMfsReports(
      (items) => {
        setRecentMfsReports(items);
      },
      undefined,
      8
    );
    return () => unsub();
  }, []);

  useEffect(() => {
    if (!quickReportOpen) return;
    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape' && !quickReportSubmitting) {
        setQuickReportOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [quickReportOpen, quickReportSubmitting]);

  const openQuickReport = (
    presetType?: 'phone' | 'trxid',
    presetIdentifier?: string,
    presetSecondary?: string
  ) => {
    const resolvedType = presetType || (trxId.trim() && !phoneInput.trim() ? 'trxid' : 'phone');
    let resolvedId = presetIdentifier ?? '';
    let resolvedSecondary = presetSecondary ?? '';

    if (!presetIdentifier) {
      if (resolvedType === 'phone' && phoneInput.trim()) {
        resolvedId = phoneInput.trim();
      } else if (resolvedType === 'trxid' && trxId.trim()) {
        resolvedId = trxId.trim();
        if (senderId.trim()) resolvedSecondary = senderId.trim();
      }
    }

    setQuickReportType(resolvedType);
    setQuickReportIdentifier(resolvedId);
    setQuickReportSecondaryRef(resolvedSecondary);
    setQuickReportError(null);
    setQuickReportSuccess(null);
    setVerifiedFirebaseUid(
      auth.currentUser && !auth.currentUser.isAnonymous ? auth.currentUser.uid : null
    );
    setQuickReportOpen(true);
  };

  const handleQuickReportFilesChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const incoming = Array.from(e.target.files || []).slice(0, 3);
    const oversized = incoming.find((f) => f.size > 5 * 1024 * 1024);
    if (oversized) {
      setQuickReportError('প্রতিটি প্রমাণ ফাইলের আকার সর্বোচ্চ ৫ মেগাবাইট হতে পারবে।');
      return;
    }
    setQuickReportError(null);
    setQuickReportFiles(incoming);
  };

  const handleGoogleVerifyForQuickReport = async () => {
    setQuickReportError(null);
    setGoogleAuthLoading(true);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      if (cred.user) {
        setVerifiedFirebaseUid(cred.user.uid);
        await ensureUserProfile(
          cred.user.uid,
          cred.user.displayName || cred.user.email?.split('@')[0] || 'ব্যবহারকারী'
        ).catch(() => {});
      }
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/popup-closed-by-user') {
        setQuickReportError('গুগল সাইন-ইন পপআপ বন্ধ করা হয়েছে। অনুগ্রহ করে আবার চেষ্টা করুন।');
      } else {
        setQuickReportError('গুগল ভেরিফিকেশন সম্পন্ন করা যায়নি। পপআপ ব্লকার বন্ধ করে আবার চেষ্টা করুন।');
      }
    } finally {
      setGoogleAuthLoading(false);
    }
  };

  const handleQuickReportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setQuickReportError(null);

    const validation = validateAndFormatBkashQuickReport({
      reportType: quickReportType,
      identifier: quickReportIdentifier,
      secondaryRef: quickReportSecondaryRef,
      scamSubtypeBn: quickReportSubtype,
      amountBdt: quickReportAmount,
      description: quickReportDescription,
    });

    if (!validation.ok) {
      setQuickReportError(validation.errorBn);
      return;
    }

    if (!quickReportConfirmed) {
      setQuickReportError('অনুগ্রহ করে নিশ্চিত করুন যে আপনি প্রতারিত হয়েছেন বা সন্দেহজনক তথ্যের সত্যতা যাচাই করেছেন।');
      return;
    }

    const uidToUse =
      auth.currentUser && !auth.currentUser.isAnonymous ? auth.currentUser.uid : null;
    if (!uidToUse) {
      setQuickReportError(
        'কমিউনিটি ডাটাবেসে রিপোর্ট সংরক্ষণের জন্য অনুগ্রহ করে নিচের "গুগল দিয়ে রিয়েল-টাইম ভেরিফাই করুন" বাটনে ক্লিক করে সাইন-ইন করুন।'
      );
      return;
    }

    setQuickReportSubmitting(true);
    try {
      const idHash = await hashIdentifier(
        validation.identifierType,
        validation.normalizedIdentifier
      );
      const submittedId = await submitQuickBkashReport({
        uid: uidToUse,
        identifierType: validation.identifierType,
        identifierHash: idHash,
        identifierDisplay: validation.maskedDisplay,
        description: validation.formattedDescription,
        files: quickReportFiles,
      });

      setQuickReportSuccess({
        id: submittedId,
        maskedDisplay: validation.maskedDisplay,
      });
      setQuickReportDescription('');
      setQuickReportFiles([]);
      setQuickReportConfirmed(false);

      void broadcastLiveThreatEvent({
        kind: 'bkash_alert',
        titleBn: `বিকাশ প্রতারণা রিপোর্ট: ${validation.maskedDisplay}`,
        subtitleBn: `${quickReportSubtype} — কমিউনিটি সতর্কতায় যুক্ত হয়েছে।`,
        categoryBn: 'বিকাশ শিল্ড',
        severity: 'critical',
      });
    } catch (err: unknown) {
      if ((err as Error)?.message === 'ALREADY_REPORTED') {
        setQuickReportError('আপনি এই বিকাশ নম্বর বা TrxID-টি আগেই রিপোর্ট করেছেন।');
      } else {
        setQuickReportError(translateFirestoreError(err));
      }
    } finally {
      setQuickReportSubmitting(false);
    }
  };

  const handleNumberLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    setPhoneError(null);
    const meta = inspectTelecomNumberMetadata(phoneInput);
    if (!meta.isValid || !/^01[3-9]\d{8}$/.test(meta.normalizedLocal)) {
      setPhoneError('অনুগ্রহ করে সঠিক ১১ ডিজিটের বাংলাদেশি বিকাশ/মোবাইল নম্বর লিখুন (যেমন: 017XXXXXXXX)।');
      return;
    }

    const allowed = await guardAction('bkash_lookup');
    if (!allowed) return;

    setPhoneLoading(true);
    emitShieldState('scanning');
    try {
      const norm = normalizeIdentifier('phone', meta.normalizedLocal);
      const idHash = await hashIdentifier('phone', norm);

      const [apiRes, mfsRes] = await Promise.all([
        fetch('/api/caller-lookup', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ phoneNumber: meta.normalizedLocal }),
        })
          .then((r) => (r.ok ? r.json() : null))
          .catch(() => null),
        lookupMfsNumberReports(idHash),
      ]);

      const apiReportCount = Number(apiRes?.reportCount || 0);
      const totalReports = Math.max(apiReportCount, mfsRes.matchedCount);

      setPhoneResult({
        normalizedLocal: meta.normalizedLocal,
        maskedPhone: meta.maskedPhone,
        operatorBn: meta.operatorBn,
        communityTagName: apiRes?.communityTag?.callerName || null,
        communityTagType: apiRes?.communityTag?.tagType || null,
        mfsMatchedCount: mfsRes.matchedCount,
        apiReportCount,
        matchedReports: mfsRes.matchedReports,
      });

      if (mfsRes.recentMfsReports.length > 0) {
        setRecentMfsReports(mfsRes.recentMfsReports);
      }

      emitShieldState(totalReports > 0 ? 'high_risk' : 'idle');
    } catch {
      emitShieldState('idle');
      setPhoneError('নম্বর যাচাই করতে সাময়িক সমস্যা হয়েছে। অনুগ্রহ করে আবার চেষ্টা করুন।');
    } finally {
      setPhoneLoading(false);
    }
  };

  const handleAnalyzeSms = async (e: React.FormEvent) => {
    e.preventDefault();
    setSmsError(null);
    if (!smsText.trim() && !senderId.trim() && !trxId.trim()) {
      setSmsError('অনুগ্রহ করে SMS-এর টেক্সট, সেন্ডার নাম অথবা TrxID লিখুন।');
      return;
    }

    const allowed = await guardAction('bkash_sms');
    if (!allowed) return;

    const localAnalysis = analyzeBkashSmsAndSender({
      senderId,
      trxId,
      messageText: smsText,
    });
    setSmsLocalResult(localAnalysis);
    setSmsAiResult(null);
    emitShieldState(localAnalysis.verdict === 'scam' ? 'high_risk' : 'scanning');

    if (smsText.trim().length >= 8) {
      setSmsLoading(true);
      try {
        const contextText = [
          senderId.trim() ? `SMS Sender: ${senderId.trim()}` : '',
          trxId.trim() ? `TrxID: ${trxId.trim()}` : '',
          `bKash SMS/Message: ${smsText.trim()}`,
        ]
          .filter(Boolean)
          .join('\n');
        const aiRes = await runCheck('message', contextText);
        setSmsAiResult(aiRes);
        const worstRisk = Math.max(localAnalysis.riskScore, aiRes.risk_score);
        emitShieldState(worstRisk >= 68 ? 'high_risk' : 'idle');
        await saveCheckSummary(currentUserId, 'message', aiRes.verdict, worstRisk);
      } catch {
        emitShieldState(localAnalysis.verdict === 'scam' ? 'high_risk' : 'idle');
      } finally {
        setSmsLoading(false);
      }
    } else {
      emitShieldState(localAnalysis.verdict === 'scam' ? 'high_risk' : 'idle');
    }
  };

  const activePlan =
    BKASH_RECOVERY_PLANS.find((p) => p.id === scenarioId) || BKASH_RECOVERY_PLANS[0];
  const completedCountForScenario = activePlan.stepsBn.filter(
    (_, idx) => completedSteps[`${scenarioId}_${idx}`]
  ).length;

  const filteredTypologies =
    severityFilter === 'all'
      ? BKASH_SCAM_TYPOLOGIES
      : BKASH_SCAM_TYPOLOGIES.filter((t) => t.severity === severityFilter);

  const complaintDrafts = generateBkashFraudGdAndComplaint(complaintForm);
  const activeDraftText =
    draftMode === 'gd'
      ? complaintDrafts.policeGdDraftBn
      : complaintDrafts.bkashBankComplaintEmailBn;

  const handleCopyDraft = async () => {
    try {
      await navigator.clipboard.writeText(activeDraftText);
      setCopiedDraft(true);
      setTimeout(() => setCopiedDraft(false), 2400);
    } catch {
      // Clipboard error ignored
    }
  };

  const totalCombinedReports = phoneResult
    ? Math.max(phoneResult.mfsMatchedCount, phoneResult.apiReportCount)
    : 0;

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.24, ease: 'easeOut' }}
      className={embedded ? 'space-y-4' : 'space-y-6'}
      data-testid="bkash-shield-screen"
    >
      {/* HERO HEADER & OFFICIAL HELPLINE STRIP */}
      <div
        className={
          embedded
            ? 'p-4 rounded-2xl bg-rose-500/[0.06] dark:bg-rose-500/[0.08] border border-rose-500/25 space-y-4'
            : 'card-soft p-5 sm:p-7 space-y-5'
        }
      >
        <div
          className={
            embedded
              ? 'flex flex-col gap-3.5'
              : 'flex flex-col lg:flex-row lg:items-start justify-between gap-4'
          }
        >
          <div className="space-y-2 max-w-3xl">
            <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-[#E2136E] dark:text-rose-300">
              <span className="w-7 h-7 rounded-xl bg-white dark:bg-white/10 border border-rose-500/25 flex items-center justify-center shrink-0">
                <BkashLogoSvg className="w-5 h-5" />
              </span>
              <span>বিকাশ প্রতারণার হাত থেকে বাঁচুন</span>
              <span aria-hidden="true">·</span>
              <span>রিয়েল-টাইম যাচাই ও গোল্ডেন আওয়ার সুরক্ষা</span>
            </div>
            {embedded ? (
              <h2 className="text-lg sm:text-xl font-bold tracking-tight text-slate-900 dark:text-white leading-snug">
                বিকাশ প্রতারক নম্বর, ভুয়া SMS/TrxID যাচাই ও তাৎক্ষণিক টাকা সুরক্ষা সমাধান
              </h2>
            ) : (
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white leading-snug">
                বিকাশ প্রতারক শনাক্তকরণ, তাৎক্ষণিক অ্যাকাউন্ট সুরক্ষা ও আইনি সহায়তা
              </h1>
            )}
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              ভুয়া "ভুল করে টাকা গেছে" SMS, ১৬২৪৭-এর নামে পিন/ওটিপি কল, *247# ফাঁদ কিংবা ফিশিং লিংক থেকে সাধারণ মানুষকে বাঁচাতে নম্বর যাচাই, তাৎক্ষণিক অ্যাকশন প্ল্যান ও থানায় জিডি/ব্যাংক অভিযোগ ড্রাফট ব্যবহার করুন।
            </p>
          </div>

          <div
            className={
              embedded
                ? 'flex flex-wrap items-center gap-2 shrink-0'
                : 'flex flex-wrap lg:flex-col items-stretch gap-2 shrink-0'
            }
          >
            <button
              type="button"
              onClick={async () => {
                const allowed = await guardAction('bkash_action_steps');
                if (!allowed) return;
                openQuickReport();
              }}
              data-testid="btn-bkash-quick-report"
              className="min-h-[42px] px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold inline-flex items-center justify-center gap-2 shadow-sm cursor-pointer transition-all active:scale-[0.98] whitespace-nowrap"
            >
              {isFreeVisitOnly ? (
                <Lock className="w-3.5 h-3.5 shrink-0" />
              ) : (
                <Flag className="w-4 h-4 shrink-0" />
              )}
              <span>দ্রুত রিপোর্ট (Quick Report)</span>
            </button>
            <a
              href="tel:16247"
              className="min-h-[42px] px-3.5 py-2 rounded-xl bg-[#E2136E] hover:bg-[#c80f60] text-white text-xs font-bold inline-flex items-center justify-center gap-2 shadow-sm transition-all active:scale-[0.98] whitespace-nowrap"
            >
              <PhoneCall className="w-4 h-4 shrink-0" />
              <span className="tabular-nums">বিকাশ জরুরি: ১৬২৪৭ (16247)</span>
            </a>
            <button
              type="button"
              onClick={() => void handleSelectBkashTab('recovery')}
              className="min-h-[42px] px-3.5 py-2 rounded-xl bg-amber-500/12 hover:bg-amber-500/20 text-amber-700 dark:text-amber-300 border border-amber-500/30 text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-all whitespace-nowrap"
            >
              {isFreeVisitOnly ? (
                <Lock className="w-3.5 h-3.5 shrink-0" />
              ) : (
                <Clock className="w-4 h-4 shrink-0" />
              )}
              <span>টাকা/PIN ফাঁস হলে করণীয়</span>
            </button>
            {embedded && (
              <button
                type="button"
                onClick={() => onNavigateHash('#/bkash')}
                className="min-h-[42px] px-3.5 py-2 rounded-xl bg-white dark:bg-white/[0.06] hover:border-rose-400 border border-slate-200 dark:border-white/10 text-xs font-bold text-slate-800 dark:text-slate-100 inline-flex items-center justify-center gap-1.5 cursor-pointer transition-all whitespace-nowrap"
              >
                <ExternalLink className="w-3.5 h-3.5 text-[#E2136E]" />
                <span>পূর্ণ পেজে খুলুন</span>
              </button>
            )}
          </div>
        </div>

        {/* 4 Segmented Navigation Tabs */}
        <div
          role="tablist"
          aria-label="বিকাশ প্রতারণা শিল্ড ট্যাবসমূহ"
          className="grid grid-cols-2 lg:grid-cols-4 gap-1.5 p-1.5 rounded-2xl bg-slate-100/90 dark:bg-white/[0.04] border border-slate-200/80 dark:border-white/[0.08]"
        >
          {[
            { id: 'verify' as const, label: 'নম্বর ও SMS যাচাই', icon: Search, lockedOnFree: false },
            { id: 'recovery' as const, label: 'প্রতারিত হলে করণীয়', icon: Clock, lockedOnFree: true },
            { id: 'typologies' as const, label: 'প্রতারণার ৮টি ধরন', icon: BookOpen, lockedOnFree: false },
            { id: 'complaint' as const, label: '১৬২৪৭ ও জিডি ড্রাফট', icon: FileText, lockedOnFree: true },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                data-testid={`bkash-tab-${tab.id}`}
                onClick={() => void handleSelectBkashTab(tab.id)}
                className={`min-h-[44px] px-2.5 py-2 rounded-xl text-[11px] sm:text-xs font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer text-center leading-tight ${
                  active
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs border border-slate-200/70 dark:border-white/10'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5 text-[#E2136E] dark:text-rose-400 shrink-0" />
                <span>{tab.label}</span>
                {isFreeVisitOnly && tab.lockedOnFree && (
                  <Lock className="w-3 h-3 text-amber-500 shrink-0" />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* TAB 1: LIVE NUMBER LOOKUP + SMS/SENDER/TRXID ANALYZER */}
      {activeTab === 'verify' && (
        <div
          className={
            embedded
              ? 'grid grid-cols-1 gap-5 items-start'
              : 'grid grid-cols-1 lg:grid-cols-12 gap-6 items-start'
          }
        >
          {/* Left: bKash Number Lookup */}
          <div className={`${embedded ? '' : 'lg:col-span-5 '}card-soft p-5 sm:p-6 space-y-5`}>
            <div className="space-y-1 border-b border-slate-200/80 dark:border-white/[0.08] pb-3.5">
              <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                সন্দেহজনক বিকাশ নম্বর যাচাই
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                টাকা পাঠানোর আগে বা কল আসার পর নম্বরটির কমিউনিটি স্ক্যাম রিপোর্ট ও অপারেটর যাচাই করুন।
              </p>
            </div>

            <form onSubmit={handleNumberLookup} className="space-y-3">
              <div>
                <label
                  htmlFor="bkash-phone-lookup"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
                >
                  বিকাশ / কলারের ১১ ডিজিটের নম্বর
                </label>
                <input
                  id="bkash-phone-lookup"
                  type="tel"
                  value={phoneInput}
                  onChange={(e) => setPhoneInput(e.target.value)}
                  placeholder="যেমন: 01712345678"
                  data-testid="input-bkash-phone"
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-950/60 text-sm text-slate-900 dark:text-white font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-rose-500/40"
                />
              </div>

              {phoneError && (
                <p className="text-xs font-medium text-red-600 dark:text-red-400">
                  {phoneError}
                </p>
              )}

              <button
                type="submit"
                disabled={phoneLoading}
                data-testid="btn-bkash-phone-lookup"
                className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-60 text-white text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer transition-all"
              >
                {phoneLoading ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>ডাটাবেস যাচাই হচ্ছে...</span>
                  </>
                ) : (
                  <>
                    <Search className="w-4 h-4" />
                    <span>নম্বরটির রেকর্ড চেক করুন</span>
                  </>
                )}
              </button>
            </form>

            {phoneResult && (
              <div
                data-testid="bkash-phone-result"
                className={`p-4 rounded-xl border space-y-3 ${
                  totalCombinedReports > 0 || phoneResult.communityTagType === 'spam_alert'
                    ? 'bg-red-50/80 dark:bg-red-950/25 border-red-200 dark:border-red-500/30'
                    : 'bg-emerald-50/70 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-500/25'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      নম্বর ({phoneResult.operatorBn})
                    </p>
                    <p className="text-base font-bold font-mono tabular-nums text-slate-900 dark:text-white">
                      {phoneResult.normalizedLocal}
                    </p>
                  </div>
                  <span
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold tabular-nums whitespace-nowrap shrink-0 ${
                      totalCombinedReports > 0
                        ? 'bg-red-600 text-white'
                        : 'bg-emerald-600 text-white'
                    }`}
                  >
                    {totalCombinedReports > 0
                      ? `${totalCombinedReports}টি অভিযোগ`
                      : 'কোনো অভিযোগ নেই'}
                  </span>
                </div>

                {phoneResult.communityTagName && (
                  <p className="text-xs text-slate-700 dark:text-slate-200">
                    কমিউনিটি কলার ট্যাগ: <strong>{phoneResult.communityTagName}</strong>
                  </p>
                )}

                {totalCombinedReports > 0 ? (
                  <div className="space-y-2 text-xs text-red-800 dark:text-red-200">
                    <p className="font-semibold">
                      সতর্কতা: এই নম্বরের বিরুদ্ধে কমিউনিটি ডাটাবেসে প্রতারণার অভিযোগ পাওয়া গেছে! টাকা পাঠাবেন না এবং পিন/ওটিপি দেবেন না।
                    </p>
                    {phoneResult.matchedReports.slice(0, 2).map((rep) => (
                      <div
                        key={rep.id}
                        className="p-2.5 rounded-lg bg-white/80 dark:bg-black/25 border border-red-200/70 dark:border-red-500/20 text-slate-700 dark:text-slate-200"
                      >
                        <p className="line-clamp-2">{rep.description}</p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                    কমিউনিটি ডাটাবেসে এখনো এই নম্বরের বিরুদ্ধে কোনো প্রকাশিত অভিযোগ নেই। তবে নতুন বা অপরিচিত নম্বর হলে যাচাই ছাড়া অগ্রিম Send Money করবেন না।
                  </p>
                )}

                <div className="pt-1 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    data-testid="btn-quick-report-phone-result"
                    onClick={() => openQuickReport('phone', phoneResult.normalizedLocal)}
                    className="min-h-[38px] px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5 transition-colors"
                  >
                    <Flag className="w-3.5 h-3.5" />
                    <span>এই নম্বরটি প্রতারক হিসেবে দ্রুত রিপোর্ট করুন</span>
                  </button>
                </div>
              </div>
            )}

            {/* Recent Live Community MFS Reports */}
            <div className="pt-2 border-t border-slate-200/80 dark:border-white/[0.08] space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  সাম্প্রতিক MFS / বিকাশ কমিউনিটি সতর্কতা
                </h3>
                <button
                  type="button"
                  onClick={() => onNavigateHash('#/reports')}
                  className="text-xs font-semibold text-blue-600 dark:text-sky-400 hover:underline cursor-pointer"
                >
                  সব রিপোর্ট দেখুন
                </button>
              </div>
              {recentMfsReports.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  নতুন MFS অভিযোগ যুক্ত হলে এখানে দেখা যাবে। সন্দেহজনক নম্বর পেলে নিজে রিপোর্ট করে অন্যদের বাঁচান।
                </p>
              ) : (
                <div className="space-y-2">
                  {recentMfsReports.slice(0, 3).map((r) => (
                    <div
                      key={r.id}
                      className="p-2.5 rounded-xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200/70 dark:border-white/[0.06] text-xs space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono font-bold text-slate-800 dark:text-slate-200 tabular-nums">
                          {r.identifierDisplay}
                        </span>
                        <span className="text-[11px] text-rose-600 dark:text-rose-300 font-semibold">
                          MFS সতর্কতা
                        </span>
                      </div>
                      <p className="text-slate-600 dark:text-slate-400 line-clamp-2">
                        {r.description}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Right: Fake SMS / Sender ID / TrxID Forensic Analyzer */}
          <div className={`${embedded ? '' : 'lg:col-span-7 '}card-soft p-5 sm:p-6 space-y-5`}>
            <div className="space-y-1 border-b border-slate-200/80 dark:border-white/[0.08] pb-3.5">
              <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                ভুয়া বিকাশ SMS, সেন্ডার ও TrxID ফরেনসিক বিশ্লেষক
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                "ভুল করে টাকা গেছে", অ্যাকাউন্ট ব্লক বা বোনাসের SMS পেলে সেন্ডার ও লেখা পেস্ট করে সাথে সাথে আসল-নকল যাচাই করুন।
              </p>
            </div>

            {/* One-click test presets */}
            <div className="space-y-2">
              <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                দ্রুত পরীক্ষার জন্য প্রচলিত প্রতারণার নমুনা:
              </p>
              <div className="flex flex-wrap gap-2">
                {SMS_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => {
                      setSenderId(preset.senderId);
                      setTrxId(preset.trxId);
                      setSmsText(preset.messageText);
                      setSmsError(null);
                    }}
                    className="min-h-[36px] px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-white/[0.06] hover:bg-slate-200 dark:hover:bg-white/[0.12] border border-slate-200/80 dark:border-white/10 text-xs font-medium text-slate-800 dark:text-slate-200 cursor-pointer transition-colors"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            <form onSubmit={handleAnalyzeSms} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label
                    htmlFor="bkash-sender-id"
                    className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
                  >
                    SMS সেন্ডার নাম বা নম্বর (ঐচ্ছিক)
                  </label>
                  <input
                    id="bkash-sender-id"
                    type="text"
                    value={senderId}
                    onChange={(e) => setSenderId(e.target.value)}
                    placeholder="যেমন: bKash অথবা 018XXXXXXXX"
                    data-testid="input-bkash-sender"
                    className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-950/60 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-rose-500/40"
                  />
                </div>
                <div>
                  <label
                    htmlFor="bkash-trx-id"
                    className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
                  >
                    মেসেজের TrxID (যদি থাকে)
                  </label>
                  <input
                    id="bkash-trx-id"
                    type="text"
                    value={trxId}
                    onChange={(e) => setTrxId(e.target.value)}
                    placeholder="যেমন: BKH8A92K1M"
                    data-testid="input-bkash-trxid"
                    className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-950/60 text-sm text-slate-900 dark:text-white font-mono uppercase focus:outline-none focus:ring-2 focus:ring-rose-500/40"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="bkash-sms-text"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
                >
                  সন্দেহজনক SMS বা কলারের বলা কথা লিখুন / পেস্ট করুন
                </label>
                <textarea
                  id="bkash-sms-text"
                  rows={4}
                  value={smsText}
                  onChange={(e) => setSmsText(e.target.value)}
                  placeholder="এখানে মেসেজ বা কলারের দাবি পেস্ট করুন..."
                  data-testid="input-bkash-sms-text"
                  className="w-full p-3.5 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-950/60 text-sm text-slate-900 dark:text-white leading-relaxed focus:outline-none focus:ring-2 focus:ring-rose-500/40"
                />
              </div>

              {smsError && (
                <p className="text-xs font-medium text-red-600 dark:text-red-400">
                  {smsError}
                </p>
              )}

              <button
                type="submit"
                disabled={smsLoading}
                data-testid="btn-analyze-bkash-sms"
                className="w-full min-h-[46px] px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 disabled:opacity-60 text-white text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer transition-all shadow-sm"
              >
                {smsLoading ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>এআই ও ফরেনসিক যাচাই চলছে...</span>
                  </>
                ) : (
                  <>
                    <ShieldCheck className="w-4 h-4" />
                    <span>বিকাশ SMS ও প্রতারণা ঝুঁকি যাচাই করুন</span>
                  </>
                )}
              </button>
            </form>

            {/* Forensic + AI Result */}
            {smsLocalResult && (
              <div
                data-testid="bkash-sms-result"
                className="p-4 sm:p-5 rounded-2xl bg-slate-50/90 dark:bg-white/[0.03] border border-slate-200 dark:border-white/[0.09] space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-white/[0.08] pb-3.5">
                  <div>
                    <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                      বিকাশ ফরেনসিক ফলাফল
                    </p>
                    <h3
                      className={`text-lg font-bold ${
                        smsLocalResult.verdict === 'scam'
                          ? 'text-red-600 dark:text-red-400'
                          : smsLocalResult.verdict === 'suspicious'
                            ? 'text-amber-600 dark:text-amber-400'
                            : 'text-emerald-600 dark:text-emerald-400'
                      }`}
                    >
                      {smsLocalResult.verdictBn}
                    </h3>
                  </div>

                  <div className="px-3.5 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 text-center">
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">ঝুঁকি স্কোর</p>
                    <p className="text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-white">
                      {Math.max(
                        smsLocalResult.riskScore10,
                        smsAiResult?.risk_score_10 ?? 0
                      )}
                      /10
                    </p>
                  </div>
                </div>

                {/* Sender & TrxID Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div className="p-3 rounded-xl bg-white dark:bg-slate-900/70 border border-slate-200/80 dark:border-white/[0.08] space-y-1">
                    <p className="font-bold text-slate-800 dark:text-slate-200">
                      সেন্ডার আইডি বিশ্লেষণ
                    </p>
                    <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                      {smsLocalResult.senderVerdictBn}
                    </p>
                  </div>
                  <div className="p-3 rounded-xl bg-white dark:bg-slate-900/70 border border-slate-200/80 dark:border-white/[0.08] space-y-1">
                    <p className="font-bold text-slate-800 dark:text-slate-200">
                      TrxID ফরম্যাট যাচাই
                    </p>
                    <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                      {smsLocalResult.trxIdVerdictBn}
                    </p>
                  </div>
                </div>

                {smsAiResult?.justification_bn && (
                  <div className="p-3.5 rounded-xl bg-blue-50/80 dark:bg-blue-950/25 border border-blue-200/80 dark:border-blue-500/25 text-xs sm:text-sm text-slate-800 dark:text-slate-100 leading-relaxed space-y-1">
                    <p className="font-bold text-blue-700 dark:text-sky-300">
                      এআই (AI) বিশ্লেষণ ও ব্যাখ্যা:
                    </p>
                    <p>{smsAiResult.justification_bn}</p>
                  </div>
                )}

                {smsLocalResult.detectedTacticsBn.length > 0 && (
                  <div className="space-y-1.5">
                    <p className="text-xs font-bold text-red-600 dark:text-red-400">
                      শনাক্তকৃত প্রতারণার কৌশল:
                    </p>
                    <ul className="space-y-1 text-xs text-slate-700 dark:text-slate-300 list-disc pl-5">
                      {smsLocalResult.detectedTacticsBn.map((t) => (
                        <li key={t}>{t}</li>
                      ))}
                    </ul>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <div className="space-y-1.5">
                    <p className="text-xs font-bold text-emerald-700 dark:text-emerald-400">
                      এখনই যা করবেন:
                    </p>
                    <ul className="space-y-1 text-xs text-slate-700 dark:text-slate-300 list-disc pl-5">
                      {smsLocalResult.immediateActionsBn.map((a) => (
                        <li key={a}>{a}</li>
                      ))}
                    </ul>
                  </div>
                  <div className="space-y-1.5">
                    <p className="text-xs font-bold text-rose-700 dark:text-rose-400">
                      যা একদমই করবেন না:
                    </p>
                    <ul className="space-y-1 text-xs text-slate-700 dark:text-slate-300 list-disc pl-5">
                      {smsLocalResult.dontDoBn.map((d) => (
                        <li key={d}>{d}</li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-200/80 dark:border-white/[0.08] flex flex-wrap items-center justify-between gap-2.5">
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {smsLocalResult.disclaimer}
                  </p>
                  <button
                    type="button"
                    data-testid="btn-quick-report-sms-result"
                    onClick={() => {
                      const senderMeta = inspectTelecomNumberMetadata(senderId);
                      if (trxId.trim()) {
                        openQuickReport('trxid', trxId.trim(), senderId.trim());
                      } else if (senderMeta.isValid) {
                        openQuickReport('phone', senderMeta.normalizedLocal);
                      } else {
                        openQuickReport('phone', '');
                      }
                    }}
                    className="min-h-[36px] px-3 py-1.5 rounded-lg bg-rose-500/12 hover:bg-rose-500/20 border border-rose-500/30 text-xs font-bold text-rose-700 dark:text-rose-300 inline-flex items-center gap-1.5 cursor-pointer transition-colors shrink-0"
                  >
                    <Flag className="w-3.5 h-3.5" />
                    <span>নম্বর বা TrxID দ্রুত রিপোর্ট করুন</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: GOLDEN HOUR RECOVERY WIZARD & OFFICIAL CHANNELS */}
      {activeTab === 'recovery' && (
        <div
          className={
            embedded
              ? 'grid grid-cols-1 gap-5 items-start'
              : 'grid grid-cols-1 lg:grid-cols-12 gap-6 items-start'
          }
        >
          <div className={`${embedded ? '' : 'lg:col-span-7 '}card-soft p-5 sm:p-6 space-y-5`}>
            <div className="space-y-1">
              <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                আপনার সাথে এই মুহূর্তে কী ঘটেছে? (তাৎক্ষণিক অ্যাকশন প্ল্যান)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                সঠিক পরিস্থিতি নির্বাচন করুন — প্রতারক টাকা ক্যাশ-আউট করার আগেই ধাপে ধাপে ব্যবস্থা নিন।
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {BKASH_RECOVERY_PLANS.map((plan) => {
                const selected = scenarioId === plan.id;
                return (
                  <button
                    key={plan.id}
                    type="button"
                    data-testid={`bkash-scenario-${plan.id}`}
                    onClick={() => setScenarioId(plan.id)}
                    className={`p-3.5 rounded-xl text-left border transition-all cursor-pointer space-y-1 ${
                      selected
                        ? 'bg-rose-500/12 border-rose-500/50 text-slate-900 dark:text-white'
                        : 'bg-white dark:bg-white/[0.03] border-slate-200 dark:border-white/[0.08] text-slate-700 dark:text-slate-300 hover:border-rose-400/50'
                    }`}
                  >
                    <p className="text-[11px] font-bold text-rose-600 dark:text-rose-300">
                      {plan.urgencyBadgeBn}
                    </p>
                    <p className="text-xs sm:text-sm font-bold leading-snug">{plan.titleBn}</p>
                  </button>
                );
              })}
            </div>

            {/* Active Action Plan + Interactive Checklist */}
            <div
              data-testid="bkash-recovery-checklist"
              className="p-4 sm:p-5 rounded-2xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200 dark:border-white/[0.08] space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-bold text-rose-600 dark:text-rose-400">
                    {activePlan.urgencyBadgeBn}
                  </p>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">
                    {activePlan.titleBn}
                  </h3>
                </div>
                <span className="text-xs font-bold font-mono tabular-nums px-3 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 text-slate-800 dark:text-slate-200">
                  {completedCountForScenario}/{activePlan.stepsBn.length} ধাপ সম্পন্ন
                </span>
              </div>

              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300">
                {activePlan.summaryBn}
              </p>

              <div className="space-y-2.5">
                {activePlan.stepsBn.map((step, idx) => {
                  const key = `${scenarioId}_${idx}`;
                  const checked = Boolean(completedSteps[key]);
                  return (
                    <label
                      key={key}
                      className={`flex items-start gap-3 p-3 rounded-xl border cursor-pointer transition-colors ${
                        checked
                          ? 'bg-emerald-50/70 dark:bg-emerald-950/20 border-emerald-300 dark:border-emerald-500/30'
                          : 'bg-white dark:bg-slate-900/60 border-slate-200 dark:border-white/[0.08]'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) =>
                          setCompletedSteps((prev) => ({ ...prev, [key]: e.target.checked }))
                        }
                        className="mt-1 w-4 h-4 accent-emerald-600 shrink-0"
                      />
                      <span
                        className={`text-xs sm:text-sm leading-relaxed ${
                          checked
                            ? 'line-through text-slate-500 dark:text-slate-400'
                            : 'text-slate-800 dark:text-slate-100'
                        }`}
                      >
                        {step}
                      </span>
                    </label>
                  );
                })}
              </div>

              <div className="p-3.5 rounded-xl bg-red-50/80 dark:bg-red-950/25 border border-red-200 dark:border-red-500/25 space-y-1.5">
                <p className="text-xs font-bold text-red-700 dark:text-red-300">
                  সতর্কতা — যা ভুলেও করবেন না:
                </p>
                <ul className="space-y-1 text-xs text-red-900 dark:text-red-200 list-disc pl-5">
                  {activePlan.neverDoBn.map((n) => (
                    <li key={n}>{n}</li>
                  ))}
                </ul>
              </div>

              <div className="flex flex-wrap gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => setActiveTab('complaint')}
                  className="min-h-[42px] px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <FileText className="w-4 h-4" />
                  <span>থানা জিডি ও ১৬২৪৭ অভিযোগ ড্রাফট তৈরি করুন</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>

          {/* Right: Official Bangladesh Reporting Channels */}
          <div className={`${embedded ? '' : 'lg:col-span-5 '}card-soft p-5 sm:p-6 space-y-4`}>
            <div className="space-y-1 border-b border-slate-200/80 dark:border-white/[0.08] pb-3.5">
              <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                অফিসিয়াল বিকাশ, ব্যাংক ও পুলিশ হেল্পলাইন
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                ভুয়া নম্বরে নয় — শুধুমাত্র যাচাইকৃত সরকারি ও অফিসিয়াল মাধ্যমে যোগাযোগ করুন।
              </p>
            </div>

            <div className="space-y-3">
              {BKASH_OFFICIAL_CHANNELS.map((ch) => (
                <div
                  key={ch.titleBn}
                  className="p-3.5 rounded-xl bg-white dark:bg-white/[0.03] border border-slate-200 dark:border-white/[0.08] space-y-1.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
                      {ch.titleBn}
                    </p>
                    <a
                      href={ch.href}
                      target={ch.type === 'url' ? '_blank' : undefined}
                      rel={ch.type === 'url' ? 'noopener noreferrer' : undefined}
                      className="text-xs font-mono font-bold text-blue-600 dark:text-sky-400 hover:underline inline-flex items-center gap-1 tabular-nums"
                    >
                      <span>{ch.contact}</span>
                      {ch.type === 'url' && <ExternalLink className="w-3 h-3" />}
                    </a>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    {ch.roleBn}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: RESEARCHED BKASH SCAM ENCYCLOPEDIA */}
      {activeTab === 'typologies' && (
        <div className="space-y-5">
          <div className="card-soft p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                বাংলাদেশে বিকাশ প্রতারণার ৮টি প্রধান কৌশল ও বাঁচার বাস্তব উপায়
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                প্রতিটি কৌশল জানলে প্রতারক কীভাবে ফাঁদ পাতে তা আগে থেকেই ধরে ফেলা সম্ভব।
              </p>
            </div>

            <div className="flex items-center gap-1.5 flex-wrap">
              {[
                { id: 'all' as const, label: 'সব (৮টি)' },
                { id: 'critical' as const, label: 'অতি ঝুঁকি' },
                { id: 'high' as const, label: 'উচ্চ ঝুঁকি' },
                { id: 'medium' as const, label: 'মাঝারি' },
              ].map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setSeverityFilter(f.id)}
                  className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                    severityFilter === f.id
                      ? 'bg-rose-600 text-white'
                      : 'bg-slate-100 dark:bg-white/[0.06] text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-white/[0.12]'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredTypologies.map((item, idx) => (
              <div
                key={item.id}
                className="card-soft p-5 space-y-3 flex flex-col justify-between"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white leading-snug">
                      {idx + 1}. {item.titleBn}
                    </h3>
                    <span
                      className={`px-2 py-0.5 rounded-md text-[11px] font-bold shrink-0 ${
                        item.severity === 'critical'
                          ? 'bg-red-500/15 text-red-700 dark:text-red-300'
                          : item.severity === 'high'
                            ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                            : 'bg-blue-500/15 text-blue-700 dark:text-blue-300'
                      }`}
                    >
                      {item.severity === 'critical'
                        ? 'অতি ঝুঁকি'
                        : item.severity === 'high'
                          ? 'উচ্চ ঝুঁকি'
                          : 'মাঝারি'}
                    </span>
                  </div>

                  <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                    <strong className="text-slate-800 dark:text-slate-100">কৌশল:</strong>{' '}
                    {item.tacticSummaryBn}
                  </p>

                  <div className="p-3 rounded-xl bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200/80 dark:border-amber-500/20 text-xs space-y-1">
                    <p className="font-bold text-amber-800 dark:text-amber-300">
                      সতর্ক সংকেত (Red Flag):
                    </p>
                    <p className="text-slate-700 dark:text-slate-200 leading-relaxed">
                      {item.redFlagBn}
                    </p>
                  </div>

                  <div className="p-3 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/20 border border-emerald-200/80 dark:border-emerald-500/20 text-xs space-y-1">
                    <p className="font-bold text-emerald-800 dark:text-emerald-300">
                      বাঁচার বাস্তব উপায়:
                    </p>
                    <p className="text-slate-700 dark:text-slate-200 leading-relaxed">
                      {item.defenseBn}
                    </p>
                  </div>
                </div>

                <p className="text-[11px] italic text-slate-500 dark:text-slate-400 pt-1 border-t border-slate-200/70 dark:border-white/[0.06]">
                  নমুনা ফাঁদ: {item.exampleBaitBn}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 4: BKASH 16247 / POLICE GD / BANGLADESH BANK COMPLAINT GENERATOR */}
      {activeTab === 'complaint' && (
        <div
          className={
            embedded
              ? 'grid grid-cols-1 gap-5 items-start'
              : 'grid grid-cols-1 lg:grid-cols-12 gap-6 items-start'
          }
        >
          <div className={`${embedded ? '' : 'lg:col-span-5 '}card-soft p-5 sm:p-6 space-y-4`}>
            <div className="space-y-1 border-b border-slate-200/80 dark:border-white/[0.08] pb-3">
              <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                বিকাশ প্রতারণা অভিযোগ ও জিডি তথ্য ফরম
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                আপনার তথ্যগুলো দিন (সার্ভারে সংরক্ষণ হয় না) — সাথে সাথে থানার জিডি ও বিকাশ/বাংলাদেশ ব্যাংক অভিযোগ তৈরি হবে।
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="bk-victim-name"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
                >
                  আপনার নাম
                </label>
                <input
                  id="bk-victim-name"
                  type="text"
                  value={complaintForm.victimName}
                  onChange={(e) =>
                    setComplaintForm({ ...complaintForm, victimName: e.target.value })
                  }
                  placeholder="পূর্ণ নাম লিখুন"
                  className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-950/60 text-sm text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label
                  htmlFor="bk-victim-phone"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
                >
                  আপনার বিকাশ নম্বর
                </label>
                <input
                  id="bk-victim-phone"
                  type="tel"
                  value={complaintForm.victimBkashNumber}
                  onChange={(e) =>
                    setComplaintForm({ ...complaintForm, victimBkashNumber: e.target.value })
                  }
                  placeholder="017XXXXXXXX"
                  className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-950/60 text-sm font-mono text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label
                  htmlFor="bk-scammer-phone"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
                >
                  প্রতারকের নম্বর / প্রাপক নম্বর
                </label>
                <input
                  id="bk-scammer-phone"
                  type="tel"
                  value={complaintForm.scammerNumber}
                  onChange={(e) =>
                    setComplaintForm({ ...complaintForm, scammerNumber: e.target.value })
                  }
                  placeholder="018XXXXXXXX"
                  className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-950/60 text-sm font-mono text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label
                  htmlFor="bk-trxid"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
                >
                  Transaction ID (TrxID)
                </label>
                <input
                  id="bk-trxid"
                  type="text"
                  value={complaintForm.transactionId}
                  onChange={(e) =>
                    setComplaintForm({ ...complaintForm, transactionId: e.target.value })
                  }
                  placeholder="BKH8A92K1M"
                  className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-950/60 text-sm font-mono uppercase text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label
                  htmlFor="bk-amount"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
                >
                  টাকার পরিমাণ (BDT)
                </label>
                <input
                  id="bk-amount"
                  type="text"
                  value={complaintForm.amountBdt}
                  onChange={(e) =>
                    setComplaintForm({ ...complaintForm, amountBdt: e.target.value })
                  }
                  placeholder="যেমন: 5000"
                  className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-950/60 text-sm tabular-nums text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label
                  htmlFor="bk-date"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
                >
                  ঘটনার তারিখ
                </label>
                <input
                  id="bk-date"
                  type="date"
                  value={complaintForm.incidentDate}
                  onChange={(e) =>
                    setComplaintForm({ ...complaintForm, incidentDate: e.target.value })
                  }
                  className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-950/60 text-sm text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label
                  htmlFor="bk-thana"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
                >
                  থানার নাম
                </label>
                <input
                  id="bk-thana"
                  type="text"
                  value={complaintForm.policeStation}
                  onChange={(e) =>
                    setComplaintForm({ ...complaintForm, policeStation: e.target.value })
                  }
                  placeholder="যেমন: ধানমন্ডি"
                  className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-950/60 text-sm text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label
                  htmlFor="bk-district"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
                >
                  জেলার নাম
                </label>
                <input
                  id="bk-district"
                  type="text"
                  value={complaintForm.district}
                  onChange={(e) =>
                    setComplaintForm({ ...complaintForm, district: e.target.value })
                  }
                  placeholder="যেমন: ঢাকা"
                  className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-950/60 text-sm text-slate-900 dark:text-white"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="bk-subtype"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
              >
                প্রতারণার ধরন
              </label>
              <select
                id="bk-subtype"
                value={complaintForm.scamSubtypeBn}
                onChange={(e) =>
                  setComplaintForm({ ...complaintForm, scamSubtypeBn: e.target.value })
                }
                className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-950/60 text-sm text-slate-900 dark:text-white"
              >
                {BKASH_SCAM_SUBTYPES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="bk-ref"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
              >
                ১৬২৪৭ কমপ্লেইন রেফারেন্স নম্বর (যদি কল করে পেয়ে থাকেন)
              </label>
              <input
                id="bk-ref"
                type="text"
                value={complaintForm.bkashRefId}
                onChange={(e) =>
                  setComplaintForm({ ...complaintForm, bkashRefId: e.target.value })
                }
                placeholder="যেমন: BK-16247-XXXX"
                className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-950/60 text-sm font-mono text-slate-900 dark:text-white"
              />
            </div>

            <div>
              <label
                htmlFor="bk-extra"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
              >
                অতিরিক্ত সংক্ষিপ্ত বিবরণ (ঐচ্ছিক)
              </label>
              <textarea
                id="bk-extra"
                rows={2}
                value={complaintForm.extraDetails}
                onChange={(e) =>
                  setComplaintForm({ ...complaintForm, extraDetails: e.target.value })
                }
                placeholder="যেভাবে প্রতারক যোগাযোগ করেছিল (কল / ফেসবুক / SMS)..."
                className="w-full p-3 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-950/60 text-sm text-slate-900 dark:text-white"
              />
            </div>
          </div>

          <div className={`${embedded ? '' : 'lg:col-span-7 '}card-soft p-5 sm:p-6 space-y-4`}>
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/80 dark:border-white/[0.08] pb-3.5">
              <div className="flex items-center gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-white/[0.05] border border-slate-200/80 dark:border-white/10">
                <button
                  type="button"
                  onClick={() => setDraftMode('gd')}
                  className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                    draftMode === 'gd'
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  থানায় জিডি (GD) আবেদন
                </button>
                <button
                  type="button"
                  onClick={() => setDraftMode('email')}
                  className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                    draftMode === 'email'
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  বিকাশ ও বাংলাদেশ ব্যাংক ইমেইল
                </button>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopyDraft}
                  data-testid="btn-copy-bkash-draft"
                  className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {copiedDraft ? (
                    <Check className="w-3.5 h-3.5" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  <span>{copiedDraft ? 'কপি হয়েছে!' : 'ড্রাফট কপি করুন'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="min-h-[38px] px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-white/[0.06] border border-slate-200 dark:border-white/10 text-xs font-semibold text-slate-800 dark:text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>প্রিন্ট</span>
                </button>
              </div>
            </div>

            <pre
              data-testid="bkash-complaint-preview"
              className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-white/[0.08] text-xs sm:text-sm text-slate-800 dark:text-slate-100 whitespace-pre-wrap font-sans leading-relaxed max-h-[430px] overflow-y-auto"
            >
              {activeDraftText}
            </pre>

            <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl bg-blue-50/80 dark:bg-blue-950/25 border border-blue-200/80 dark:border-blue-500/25 text-xs">
              <div className="flex items-center gap-2 text-slate-700 dark:text-slate-200">
                <Lock className="w-4 h-4 text-blue-600 dark:text-sky-400 shrink-0" />
                <span>
                  এই ফরমের কোনো ব্যক্তিগত তথ্য আমাদের ডাটাবেসে সংরক্ষণ করা হয় না।
                </span>
              </div>
              <div className="flex items-center gap-3">
                <a
                  href={`mailto:support@bkash.com?cc=bb.cipc@bb.org.bd&subject=${encodeURIComponent(
                    `bKash Fraud Complaint - TrxID ${complaintForm.transactionId || 'N/A'}`
                  )}&body=${encodeURIComponent(complaintDrafts.bkashBankComplaintEmailBn)}`}
                  className="font-bold text-rose-600 dark:text-rose-300 hover:underline inline-flex items-center gap-1"
                >
                  <Mail className="w-3.5 h-3.5" />
                  <span>ইমেইল পাঠান</span>
                </a>
                <a
                  href="https://gd.police.gov.bd"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-bold text-blue-600 dark:text-sky-400 hover:underline inline-flex items-center gap-1"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>অনলাইন জিডি পোর্টাল</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* QUICK REPORT MODAL (Suspicious Phone Number or bKash TrxID -> Community DB) */}
      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {quickReportOpen && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.18 }}
                onClick={(e) => {
                  if (e.target === e.currentTarget && !quickReportSubmitting) {
                    setQuickReportOpen(false);
                  }
                }}
                className="fixed inset-0 z-[120] bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5"
              >
                <motion.div
                  role="dialog"
                  aria-modal="true"
                  aria-labelledby="bkash-quick-report-title"
                  data-testid="bkash-quick-report-modal"
                  initial={{ opacity: 0, scale: 0.96, y: 12 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.96, y: 12 }}
                  transition={{ duration: 0.2, ease: 'easeOut' }}
                  className="w-full max-w-lg rounded-2xl bg-white dark:bg-[#0B1221] border border-slate-200 dark:border-white/[0.12] shadow-2xl overflow-hidden max-h-[90dvh] flex flex-col"
                >
                  {/* Modal Header */}
                  <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200/80 dark:border-white/[0.08] flex items-start justify-between gap-3 bg-rose-500/[0.06] dark:bg-rose-500/[0.08] shrink-0">
                    <div className="flex items-start gap-3">
                      <span className="w-9 h-9 rounded-xl bg-white dark:bg-white/10 border border-rose-500/25 flex items-center justify-center shrink-0 mt-0.5">
                        <BkashLogoSvg className="w-6 h-6" />
                      </span>
                      <div>
                        <h2
                          id="bkash-quick-report-title"
                          className="text-base sm:text-lg font-bold text-slate-900 dark:text-white leading-snug"
                        >
                          সন্দেহজনক নম্বর বা TrxID দ্রুত রিপোর্ট
                        </h2>
                        <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                          অন্যদের প্রতারণা থেকে বাঁচাতে সরাসরি কমিউনিটি সতর্কতা ডাটাবেসে রিপোর্ট জমা দিন।
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      aria-label="দ্রুত রিপোর্ট মডাল বন্ধ করুন"
                      data-testid="quick-report-close-btn"
                      disabled={quickReportSubmitting}
                      onClick={() => setQuickReportOpen(false)}
                      className="w-9 h-9 rounded-xl bg-white/80 dark:bg-white/[0.06] hover:bg-slate-100 dark:hover:bg-white/[0.12] border border-slate-200 dark:border-white/10 flex items-center justify-center text-slate-600 dark:text-slate-300 cursor-pointer shrink-0"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Modal Body / Form with Sticky Footer */}
                  {quickReportSuccess ? (
                    <div className="p-5 overflow-y-auto">
                      <div
                        data-testid="quick-report-success"
                        className="p-4 sm:p-5 rounded-2xl bg-emerald-50/80 dark:bg-emerald-950/25 border border-emerald-200 dark:border-emerald-500/30 space-y-4 text-center"
                      >
                        <div className="w-12 h-12 rounded-2xl bg-emerald-600 text-white flex items-center justify-center mx-auto">
                          <CheckCircle2 className="w-6 h-6" />
                        </div>
                        <div className="space-y-1.5">
                          <h3 className="text-base font-bold text-slate-900 dark:text-white">
                            আপনার বিকাশ সতর্কতা রিপোর্ট জমা হয়েছে!
                          </h3>
                          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                            শনাক্তকারী: <strong className="font-mono">{quickReportSuccess.maskedDisplay}</strong>
                            <br />
                            রিপোর্টটি মডারেশন রিভিউয়ের জন্য ডাটাবেসে সংরক্ষিত হয়েছে। যাচাই শেষে এটি কমিউনিটি সতর্কতা তালিকায় যুক্ত হবে।
                          </p>
                          <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400 break-all">
                            রেফারেন্স: {quickReportSuccess.id}
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
                          <button
                            type="button"
                            onClick={() => {
                              setQuickReportOpen(false);
                              onNavigateHash('#/reports');
                            }}
                            className="min-h-[40px] px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold cursor-pointer inline-flex items-center gap-1.5"
                          >
                            <span>কমিউনিটি রিপোর্ট বোর্ড দেখুন</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setQuickReportSuccess(null);
                              setQuickReportIdentifier('');
                              setQuickReportSecondaryRef('');
                              setQuickReportAmount('');
                            }}
                            className="min-h-[40px] px-4 py-2 rounded-xl bg-white dark:bg-white/[0.06] border border-slate-200 dark:border-white/10 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
                          >
                            আরেকটি রিপোর্ট করুন
                          </button>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <form
                      onSubmit={handleQuickReportSubmit}
                      className="flex flex-col min-h-0 flex-1 overflow-hidden"
                    >
                      <div className="p-4 sm:p-5 overflow-y-auto space-y-3.5 flex-1">
                        {/* Phone vs TrxID selector */}
                        <div>
                          <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                            কী রিপোর্ট করতে চান?
                          </span>
                          <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-slate-100 dark:bg-white/[0.04] border border-slate-200/80 dark:border-white/[0.08]">
                            <button
                              type="button"
                              data-testid="quick-report-type-phone"
                              onClick={() => {
                                setQuickReportType('phone');
                                setQuickReportError(null);
                              }}
                              className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                                quickReportType === 'phone'
                                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                              }`}
                            >
                              প্রতারকের মোবাইল নম্বর
                            </button>
                            <button
                              type="button"
                              data-testid="quick-report-type-trxid"
                              onClick={() => {
                                setQuickReportType('trxid');
                                setQuickReportError(null);
                              }}
                              className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                                quickReportType === 'trxid'
                                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                              }`}
                            >
                              Transaction ID (TrxID)
                            </button>
                          </div>
                        </div>

                        {/* Primary identifier */}
                        <div>
                          <label
                            htmlFor="quick-report-identifier"
                            className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
                          >
                            {quickReportType === 'phone'
                              ? 'প্রতারকের ১১ ডিজিটের বিকাশ/মোবাইল নম্বর *'
                              : 'বিকাশ Transaction ID (TrxID) *'}
                          </label>
                          <input
                            id="quick-report-identifier"
                            type={quickReportType === 'phone' ? 'tel' : 'text'}
                            value={quickReportIdentifier}
                            onChange={(e) => setQuickReportIdentifier(e.target.value)}
                            placeholder={
                              quickReportType === 'phone' ? 'যেমন: 01712345678' : 'যেমন: BKH8A92K1M'
                            }
                            data-testid="quick-report-identifier-input"
                            className={`w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-950/60 text-sm font-mono text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-rose-500/40 ${
                              quickReportType === 'trxid' ? 'uppercase' : 'tabular-nums'
                            }`}
                          />
                        </div>

                        {/* Optional secondary ref + amount */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label
                              htmlFor="quick-report-secondary"
                              className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
                            >
                              {quickReportType === 'phone'
                                ? 'সংশ্লিষ্ট TrxID (ঐচ্ছিক)'
                                : 'সংশ্লিষ্ট নম্বর (ঐচ্ছিক)'}
                            </label>
                            <input
                              id="quick-report-secondary"
                              type="text"
                              value={quickReportSecondaryRef}
                              onChange={(e) => setQuickReportSecondaryRef(e.target.value)}
                              placeholder={quickReportType === 'phone' ? 'BKH8A92K1M' : '018XXXXXXXX'}
                              className="w-full min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-950/60 text-sm font-mono text-slate-900 dark:text-white"
                            />
                          </div>
                          <div>
                            <label
                              htmlFor="quick-report-amount"
                              className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
                            >
                              ক্ষতির পরিমাণ (টাকা, ঐচ্ছিক)
                            </label>
                            <input
                              id="quick-report-amount"
                              type="text"
                              inputMode="numeric"
                              value={quickReportAmount}
                              onChange={(e) => setQuickReportAmount(e.target.value)}
                              placeholder="যেমন: 5000"
                              className="w-full min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-950/60 text-sm tabular-nums text-slate-900 dark:text-white"
                            />
                          </div>
                        </div>

                        {/* Scam subtype */}
                        <div>
                          <label
                            htmlFor="quick-report-subtype"
                            className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
                          >
                            প্রতারণার ধরন
                          </label>
                          <select
                            id="quick-report-subtype"
                            value={quickReportSubtype}
                            onChange={(e) => setQuickReportSubtype(e.target.value)}
                            className="w-full min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-950/60 text-sm text-slate-900 dark:text-white"
                          >
                            {BKASH_SCAM_SUBTYPES.map((st) => (
                              <option key={st} value={st}>
                                {st}
                              </option>
                            ))}
                          </select>
                        </div>

                        {/* Description */}
                        <div>
                          <div className="flex items-center justify-between gap-2 mb-1">
                            <label
                              htmlFor="quick-report-description"
                              className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                            >
                              কীভাবে প্রতারণার চেষ্টা করেছে *
                            </label>
                            <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                              {quickReportDescription.trim().length}/১৭০০
                            </span>
                          </div>
                          <textarea
                            id="quick-report-description"
                            rows={2}
                            value={quickReportDescription}
                            onChange={(e) => setQuickReportDescription(e.target.value)}
                            placeholder="কল করে পিন/OTP চেয়েছে, ভুয়া ভুল টাকা আসার SMS দিয়েছে বা টাকা নিয়ে ব্লক করেছে — বিস্তারিত লিখুন (কমপক্ষে ৩০ অক্ষর)..."
                            data-testid="quick-report-description-input"
                            className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-950/60 text-sm text-slate-900 dark:text-white leading-relaxed focus:outline-none focus:ring-2 focus:ring-rose-500/40"
                          />
                        </div>

                        {/* Optional screenshot/PDF evidence */}
                        <div>
                          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                            SMS স্ক্রিনশট বা লেনদেন প্রমাণ (ঐচ্ছিক, সর্বোচ্চ ৩টি)
                          </label>
                          <label className="flex items-center justify-center gap-2 p-2.5 rounded-xl border border-dashed border-slate-300 dark:border-white/15 bg-slate-50 dark:bg-white/[0.02] hover:border-rose-400 text-xs font-medium text-slate-600 dark:text-slate-300 cursor-pointer transition-colors">
                            <Upload className="w-4 h-4 text-rose-500 shrink-0" />
                            <span>
                              {quickReportFiles.length > 0
                                ? `${quickReportFiles.length}টি ফাইল সংযুক্ত হয়েছে`
                                : 'ছবি বা PDF ফাইল যুক্ত করুন'}
                            </span>
                            <input
                              type="file"
                              multiple
                              accept="image/*,application/pdf"
                              onChange={handleQuickReportFilesChange}
                              className="sr-only"
                            />
                          </label>
                          {quickReportFiles.length > 0 && (
                            <div className="mt-2 flex flex-wrap gap-1.5">
                              {quickReportFiles.map((file, idx) => (
                                <span
                                  key={`${file.name}-${idx}`}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-white/[0.06] text-[11px] text-slate-700 dark:text-slate-200"
                                >
                                  <FileCheck className="w-3 h-3 text-emerald-500" />
                                  <span className="truncate max-w-[140px]">{file.name}</span>
                                </span>
                              ))}
                            </div>
                          )}
                        </div>

                        {/* Truth confirmation */}
                        <label className="flex items-start gap-2.5 p-2.5 rounded-xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200 dark:border-white/[0.08] cursor-pointer">
                          <input
                            type="checkbox"
                            checked={quickReportConfirmed}
                            onChange={(e) => setQuickReportConfirmed(e.target.checked)}
                            data-testid="quick-report-confirm-truth"
                            className="mt-0.5 w-4 h-4 accent-rose-600 shrink-0"
                          />
                          <span className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                            আমি নিশ্চিত করছি যে প্রদত্ত নম্বর/TrxID ও তথ্য বাস্তব ঘটনার ওপর ভিত্তি করে দেওয়া হয়েছে।
                          </span>
                        </label>

                        {/* Live Firebase Authentication notice if user used quick local login */}
                        {!liveFirebaseUid && (
                          <div
                            data-testid="quick-report-auth-notice"
                            className="p-3 rounded-xl bg-amber-50/90 dark:bg-amber-950/25 border border-amber-200 dark:border-amber-500/30 space-y-2"
                          >
                            <div className="flex items-start gap-2 text-xs text-amber-900 dark:text-amber-200 leading-relaxed">
                              <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                              <span>
                                কমিউনিটি ডাটাবেসে রিপোর্ট সংরক্ষণ করতে Google অ্যাকাউন্ট দিয়ে রিয়েল-টাইম ভেরিফিকেশন প্রয়োজন (আপনার লেখা তথ্য মুছবে না)।
                              </span>
                            </div>
                            <button
                              type="button"
                              disabled={googleAuthLoading}
                              onClick={handleGoogleVerifyForQuickReport}
                              data-testid="quick-report-google-signin"
                              className="w-full min-h-[38px] px-3.5 py-1.5 rounded-xl bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 border border-slate-200 dark:border-white/15 text-xs font-bold text-slate-800 dark:text-white inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
                            >
                              <GoogleLogoSvg className="w-4 h-4" />
                              <span>
                                {googleAuthLoading
                                  ? 'ভেরিফাই হচ্ছে...'
                                  : 'গুগল দিয়ে রিয়েল-টাইম ভেরিফাই করুন'}
                              </span>
                            </button>
                          </div>
                        )}
                      </div>

                      {/* Sticky Modal Footer: Always visible without scrolling */}
                      <div className="px-4 sm:px-5 py-3 border-t border-slate-200/80 dark:border-white/[0.08] bg-slate-50/95 dark:bg-[#080E1B] shrink-0 space-y-2.5">
                        {quickReportError && (
                          <div
                            role="alert"
                            data-testid="quick-report-error"
                            className="p-2.5 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-500/30 text-xs font-medium text-red-700 dark:text-red-300 leading-relaxed"
                          >
                            {quickReportError}
                          </div>
                        )}
                        <div className="flex items-center justify-end gap-2.5">
                          <button
                            type="button"
                            disabled={quickReportSubmitting}
                            onClick={() => setQuickReportOpen(false)}
                            className="min-h-[40px] px-4 py-2 rounded-xl bg-slate-200/80 dark:bg-white/[0.08] hover:bg-slate-300/80 dark:hover:bg-white/[0.14] text-xs font-semibold text-slate-800 dark:text-slate-200 cursor-pointer"
                          >
                            বাতিল
                          </button>
                          <button
                            type="submit"
                            disabled={quickReportSubmitting}
                            data-testid="quick-report-submit-btn"
                            className="min-h-[40px] px-4 sm:px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 disabled:opacity-60 text-white text-xs sm:text-sm font-bold inline-flex items-center gap-2 cursor-pointer shadow-sm transition-all"
                          >
                            {quickReportSubmitting ? (
                              <>
                                <RefreshCw className="w-4 h-4 animate-spin" />
                                <span>ডাটাবেসে জমা হচ্ছে...</span>
                              </>
                            ) : (
                              <>
                                <Flag className="w-4 h-4" />
                                <span>কমিউনিটি ডাটাবেসে রিপোর্ট জমা দিন</span>
                              </>
                            )}
                          </button>
                        </div>
                      </div>
                    </form>
                  )}
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )}
    </motion.div>
  );
};
