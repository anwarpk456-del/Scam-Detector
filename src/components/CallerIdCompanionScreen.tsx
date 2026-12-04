import React, { useState, useEffect, useMemo } from 'react';
import { motion } from 'motion/react';
import {
  PhoneIncoming,
  ShieldAlert,
  ShieldCheck,
  Search,
  UserPlus,
  Smartphone,
  Download,
  Flag,
  CheckCircle2,
  AlertTriangle,
  Info,
  Radio,
  ThumbsDown,
  ThumbsUp,
  Ban,
  VolumeX,
  Bell,
  Zap,
  Users,
} from 'lucide-react';
import { signInWithPopup } from 'firebase/auth';
import { auth, googleProvider } from '../lib/firebase';
import { hashIdentifier } from '../lib/identifier';
import {
  lookupCallerTagByHash,
  lookupSellerReportsByHash,
  saveCallerTag,
  subscribeMyCallerTags,
  subscribeCallerLiveIntel,
  castCallerVote,
  saveCheckSummary,
  translateFirestoreError,
  CATEGORY_LABELS_BN,
  type CallerTagDoc,
  type PublicReportDoc,
  type CallerVoteType,
  type CallerLiveIntelSnapshot,
} from '../lib/db';
import {
  inspectTelecomNumberMetadata,
  evaluateCallerRiskSummary,
  type CallerTagType,
  type CallerCommunityVotes,
  type TelecomNumberMetadata,
} from '../utils/scamEngine';
import { broadcastLiveThreatEvent } from '../lib/realtimeClient';
import { GoogleLogoSvg } from './AuthBottomSheet';
import { emitShieldState } from './BrandShieldLogo';
import { useSubscription } from '../lib/SubscriptionContext';

interface CallerIdCompanionScreenProps {
  currentUserId?: string | null;
  onNavigateHash: (hash: string) => void;
}

type CompanionTab = 'lookup' | 'register' | 'android';

interface LiveCallerLookupBase {
  phoneHash: string;
  phoneMeta: TelecomNumberMetadata;
  initialTag: {
    callerName: string;
    tagType: CallerTagType;
    businessNote?: string;
  } | null;
  initialReportCount: number;
  initialReports: PublicReportDoc[];
  initialVotes: CallerCommunityVotes;
  initialCrowdName: string | null;
}

const TAG_TYPE_OPTIONS: Array<{ id: CallerTagType; labelBn: string }> = [
  { id: 'business', labelBn: 'ব্যবসা / অনলাইন শপ' },
  { id: 'service', labelBn: 'ডেলিভারি / কাস্টমার কেয়ার' },
  { id: 'personal_verified', labelBn: 'ব্যক্তিগত ভেরিফায়েড নাম' },
  { id: 'spam_alert', labelBn: 'স্প্যাম / বিরক্তিকর কল সতর্কতা' },
];

const toBnDigits = (val: string | number): string =>
  String(val).replace(/\d/g, (d) => '০১২৩৪৫৬৭৮৯'[Number(d)]);

export const CallerIdCompanionScreen: React.FC<CallerIdCompanionScreenProps> = ({
  currentUserId,
  onNavigateHash,
}) => {
  const { guardAction } = useSubscription();
  const [activeTab, setActiveTab] = useState<CompanionTab>('lookup');

  // Tab 1: Live Caller Lookup State + Real-Time Firestore Subscription
  const [phoneInput, setPhoneInput] = useState('');
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [lookupBase, setLookupBase] = useState<LiveCallerLookupBase | null>(null);
  const [liveIntel, setLiveIntel] = useState<CallerLiveIntelSnapshot | null>(null);
  const [showOverlayPreview, setShowOverlayPreview] = useState(true);

  // Community Vote & Crowd Name State
  const [voteSuggestedName, setVoteSuggestedName] = useState('');
  const [voteSaving, setVoteSaving] = useState(false);
  const [voteNotice, setVoteNotice] = useState<string | null>(null);
  const [voteError, setVoteError] = useState<string | null>(null);

  // Live Incoming Call Push Trigger State
  const [pushLoading, setPushLoading] = useState(false);
  const [pushStatus, setPushStatus] = useState<string | null>(null);

  // Beyond-Truecaller Auto-Shield Policy Toggles (persisted in localStorage)
  const [autoBlockScammer, setAutoBlockScammer] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem('scamcheck_autoblock_scammer') !== '0';
    } catch {
      return true;
    }
  });
  const [autoSilenceSpammer, setAutoSilenceSpammer] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem('scamcheck_silence_spammer') !== '0';
    } catch {
      return true;
    }
  });
  const [callAlertsEnabled, setCallAlertsEnabled] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem('scamcheck_call_notifications') === '1';
    } catch {
      return false;
    }
  });

  // Tab 2: Register Caller Tag State
  const [regPhone, setRegPhone] = useState('');
  const [regName, setRegName] = useState('');
  const [regType, setRegType] = useState<CallerTagType>('business');
  const [regNote, setRegNote] = useState('');
  const [regLoading, setRegLoading] = useState(false);
  const [regError, setRegError] = useState<string | null>(null);
  const [regSuccess, setRegSuccess] = useState<string | null>(null);
  const [myTags, setMyTags] = useState<CallerTagDoc[]>([]);
  const [googleSigningIn, setGoogleSigningIn] = useState(false);

  const firebaseUid =
    auth.currentUser && !auth.currentUser.isAnonymous ? auth.currentUser.uid : null;
  const isFirebaseRealUser = Boolean(firebaseUid);

  // Real-time Firestore listener for user's own caller tags
  useEffect(() => {
    const uid = firebaseUid || currentUserId;
    if (!uid) {
      setMyTags([]);
      return;
    }
    const unsub = subscribeMyCallerTags(uid, setMyTags);
    return () => unsub();
  }, [currentUserId, firebaseUid]);

  // Real-time 3-source Firestore subscription for the currently looked-up phoneHash
  useEffect(() => {
    if (!lookupBase?.phoneHash) {
      setLiveIntel(null);
      return;
    }
    const unsub = subscribeCallerLiveIntel(
      lookupBase.phoneHash,
      firebaseUid,
      (snap) => {
        setLiveIntel(snap);
      }
    );
    return () => unsub();
  }, [lookupBase?.phoneHash, firebaseUid]);

  // Merge initial API/Firestore lookup with real-time onSnapshot updates
  const mergedLookup = useMemo(() => {
    if (!lookupBase) return null;

    const mergedTag = liveIntel?.communityTag
      ? {
          callerName: liveIntel.communityTag.callerName,
          tagType: liveIntel.communityTag.tagType,
          businessNote: liveIntel.communityTag.businessNote,
        }
      : lookupBase.initialTag;

    const mergedReports =
      liveIntel && liveIntel.reports.length > 0
        ? liveIntel.reports
        : lookupBase.initialReports;

    const mergedReportCount = Math.max(
      lookupBase.initialReportCount,
      mergedReports.length
    );

    const scammerV = Math.max(lookupBase.initialVotes.scammer, liveIntel?.votes.scammer ?? 0);
    const spammerV = Math.max(lookupBase.initialVotes.spammer, liveIntel?.votes.spammer ?? 0);
    const safeV = Math.max(lookupBase.initialVotes.safe, liveIntel?.votes.safe ?? 0);
    const mergedVotes: CallerCommunityVotes = {
      scammer: scammerV,
      spammer: spammerV,
      safe: safeV,
      total: scammerV + spammerV + safeV,
    };

    const crowdName = liveIntel?.votes.crowdSuggestedNameBn || lookupBase.initialCrowdName;
    const matchedCategories = Array.from(
      new Set(
        mergedReports.map((r) => CATEGORY_LABELS_BN[r.category] || r.category)
      )
    );

    const evaluation = evaluateCallerRiskSummary({
      phoneMetadata: lookupBase.phoneMeta,
      communityTag: mergedTag,
      reportCount: mergedReportCount,
      communityVotes: mergedVotes,
      crowdSuggestedNameBn: crowdName,
      latestReportCategoriesBn: matchedCategories,
    });

    return {
      phoneHash: lookupBase.phoneHash,
      phoneMeta: lookupBase.phoneMeta,
      communityTag: mergedTag,
      reportCount: mergedReportCount,
      latestReports: mergedReports,
      myVote: liveIntel?.votes.myVote ?? null,
      evaluation,
    };
  }, [lookupBase, liveIntel]);

  const togglePolicy = (key: string, next: boolean, setter: (v: boolean) => void) => {
    setter(next);
    try {
      window.localStorage.setItem(key, next ? '1' : '0');
    } catch {
      // Ignore storage failure
    }
  };

  const handleToggleBrowserAlerts = async () => {
    if (callAlertsEnabled) {
      togglePolicy('scamcheck_call_notifications', false, setCallAlertsEnabled);
      return;
    }
    if (typeof Notification === 'undefined') {
      setPushStatus('এই ব্রাউজারে নোটিফিকেশন সাপোর্ট সীমিত, তবে ইন-অ্যাপ ভাসমান অ্যালার্ট চালু আছে।');
      return;
    }
    try {
      const perm =
        Notification.permission === 'granted'
          ? 'granted'
          : await Notification.requestPermission();
      if (perm === 'granted') {
        togglePolicy('scamcheck_call_notifications', true, setCallAlertsEnabled);
        setPushStatus('রিয়েল-টাইম কল নোটিফিকেশন সক্রিয় হয়েছে।');
      } else {
        setPushStatus('ব্রাউজার নোটিফিকেশন অনুমতি দেওয়া হয়নি — ইন-অ্যাপ লাইভ শিল্ড সক্রিয় থাকবে।');
      }
    } catch {
      setPushStatus('ইন-অ্যাপ লাইভ কল শিল্ড সক্রিয় রয়েছে।');
    }
  };

  const handleLookupCaller = async (e: React.FormEvent) => {
    e.preventDefault();
    const raw = phoneInput.trim();
    const meta = inspectTelecomNumberMetadata(raw);
    if (!meta.isValid) {
      setLookupError('সঠিক বাংলাদেশি বা আন্তর্জাতিক মোবাইল নম্বর লিখুন (যেমন: 01711223344)।');
      return;
    }

    const allowed = await guardAction('caller_id_lookup');
    if (!allowed) return;

    setLookupLoading(true);
    setLookupError(null);
    setVoteNotice(null);
    setVoteError(null);
    setPushStatus(null);
    emitShieldState('scanning');

    try {
      const phoneHash = await hashIdentifier('phone', meta.normalizedLocal);

      const [serverRes, clientTagRes, clientReportsRes] = await Promise.all([
        fetch('/api/caller-lookup', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ phoneNumber: meta.normalizedLocal }),
        })
          .then((r) => (r.ok ? r.json() : null))
          .catch(() => null),
        lookupCallerTagByHash(phoneHash),
        lookupSellerReportsByHash(phoneHash).catch(() => ({ count: 0, latest: [] })),
      ]);

      const initialTag = clientTagRes
        ? {
            callerName: clientTagRes.callerName,
            tagType: clientTagRes.tagType,
            businessNote: clientTagRes.businessNote,
          }
        : serverRes?.communityTag || null;

      const initialReportCount = Math.max(
        clientReportsRes.count,
        Number(serverRes?.reportCount || 0)
      );

      const initScammer = Number(serverRes?.communityVotes?.scammer || 0);
      const initSpammer = Number(serverRes?.communityVotes?.spammer || 0);
      const initSafe = Number(serverRes?.communityVotes?.safe || 0);
      const initialVotes: CallerCommunityVotes = {
        scammer: initScammer,
        spammer: initSpammer,
        safe: initSafe,
        total: initScammer + initSpammer + initSafe,
      };

      const initialCrowdName: string | null = serverRes?.crowdSuggestedNameBn || null;

      setLookupBase({
        phoneHash,
        phoneMeta: meta,
        initialTag,
        initialReportCount,
        initialReports: clientReportsRes.latest,
        initialVotes,
        initialCrowdName,
      });

      const evalPreview = evaluateCallerRiskSummary({
        phoneMetadata: meta,
        communityTag: initialTag,
        reportCount: initialReportCount,
        communityVotes: initialVotes,
        crowdSuggestedNameBn: initialCrowdName,
      });

      emitShieldState(evalPreview.verdict === 'scam' ? 'high_risk' : 'idle');

      await saveCheckSummary(
        currentUserId,
        'message',
        evalPreview.verdict,
        evalPreview.riskScore
      );
    } catch {
      emitShieldState('idle');
      setLookupError('কলার আইডি যাচাই করতে সাময়িক সমস্যা হয়েছে। আবার চেষ্টা করুন।');
    } finally {
      setLookupLoading(false);
    }
  };

  const handleTriggerLiveIncomingCallPush = async () => {
    const candidate = mergedLookup?.phoneMeta.normalizedLocal || phoneInput.trim();
    const meta = inspectTelecomNumberMetadata(candidate);
    if (!meta.isValid) {
      setPushStatus('লাইভ কল অ্যালার্ট পুশ করতে আগে একটি বৈধ মোবাইল নম্বর লিখুন (যেমন: 01711223344)।');
      return;
    }

    setPushLoading(true);
    setPushStatus(null);
    try {
      const resp = await fetch('/api/caller-incoming-event', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phoneNumber: meta.normalizedLocal }),
      });
      if (!resp.ok) {
        throw new Error('push_failed');
      }
      setPushStatus(
        `${meta.maskedPhone} নম্বরের রিয়েল-টাইম কল শিল্ড অ্যালার্ট WebSocket-এর মাধ্যমে স্ক্রিনে পাঠানো হয়েছে।`
      );
    } catch {
      setPushStatus('লাইভ কল পুশ পাঠানো যায়নি। কিছুক্ষণ পর আবার চেষ্টা করুন।');
    } finally {
      setPushLoading(false);
    }
  };

  const handleCastCommunityVote = async (voteType: CallerVoteType) => {
    if (!mergedLookup) return;
    setVoteError(null);
    setVoteNotice(null);

    if (!auth.currentUser || auth.currentUser.isAnonymous) {
      setVoteError(
        'রিয়েল-টাইম কমিউনিটি ভোট (স্ক্যামার/স্প্যামার/নিরাপদ) দিতে Google অ্যাকাউন্ট দিয়ে সাইন-ইন করুন।'
      );
      return;
    }

    setVoteSaving(true);
    try {
      await castCallerVote({
        uid: auth.currentUser.uid,
        phoneHash: mergedLookup.phoneHash,
        phoneMasked: mergedLookup.phoneMeta.maskedPhone,
        voteType,
        suggestedName: voteSuggestedName.trim() || undefined,
      });

      const voteLabel =
        voteType === 'scammer'
          ? 'স্ক্যামার'
          : voteType === 'spammer'
            ? 'স্প্যামার'
            : 'নিরাপদ';

      setVoteNotice(
        `আপনার "${voteLabel}" ভোট রিয়েল-টাইমে যুক্ত হয়েছে — সাথে সাথেই স্কোর আপডেট হবে।`
      );
      setVoteSuggestedName('');

      if (voteType === 'scammer' || voteType === 'spammer') {
        void broadcastLiveThreatEvent({
          kind: 'caller_vote',
          titleBn: `${mergedLookup.phoneMeta.maskedPhone} নম্বরটি কমিউনিটি ভোটে "${voteLabel}" চিহ্নিত`,
          subtitleBn: voteSuggestedName.trim()
            ? `কলার নাম পরামর্শ: ${voteSuggestedName.trim()} · অপারেটর: ${mergedLookup.phoneMeta.operatorBn}`
            : `অপারেটর: ${mergedLookup.phoneMeta.operatorBn} · রিয়েল-টাইম কল শিল্ড আপডেট`,
          categoryBn: 'কলার আইডি শিল্ড',
          severity: voteType === 'scammer' ? 'critical' : 'high',
        });
      }
    } catch (err: unknown) {
      setVoteError(translateFirestoreError(err));
    } finally {
      setVoteSaving(false);
    }
  };

  const handleGoogleConnectForTagging = async () => {
    setGoogleSigningIn(true);
    setRegError(null);
    setVoteError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch {
      setRegError('Google সাইন-ইন সম্পন্ন হয়নি। পপ-আপ অনুমতি দিয়ে আবার চেষ্টা করুন।');
    } finally {
      setGoogleSigningIn(false);
    }
  };

  const handleSaveCallerTag = async (e: React.FormEvent) => {
    e.preventDefault();
    setRegError(null);
    setRegSuccess(null);

    if (!auth.currentUser || auth.currentUser.isAnonymous) {
      setRegError(
        'ফায়ারবেস নিরাপত্তার জন্য ডিরেক্টরিতে নম্বর যুক্ত করতে নিচের Google সাইন-ইন বাটনে ক্লিক করে লগইন করুন।'
      );
      return;
    }

    const meta = inspectTelecomNumberMetadata(regPhone.trim());
    if (!meta.isValid) {
      setRegError('সঠিক মোবাইল নম্বর দিন (যেমন: 01711223344)।');
      return;
    }

    if (regName.trim().length < 2) {
      setRegError('কলার বা প্রতিষ্ঠানের নাম কমপক্ষে ২ অক্ষরের হতে হবে।');
      return;
    }

    setRegLoading(true);
    try {
      const phoneHash = await hashIdentifier('phone', meta.normalizedLocal);
      await saveCallerTag({
        uid: auth.currentUser.uid,
        phoneHash,
        phoneMasked: meta.maskedPhone,
        callerName: regName.trim(),
        tagType: regType,
        businessNote: regNote.trim() || undefined,
      });

      setRegSuccess(
        `"${regName.trim()}" নামটি ${meta.maskedPhone} নম্বরের জন্য রিয়েল-টাইম কলার ডিরেক্টরিতে সংরক্ষিত হয়েছে।`
      );
      setPhoneInput(meta.normalizedLocal);
      setRegName('');
      setRegNote('');

      if (regType === 'spam_alert') {
        void broadcastLiveThreatEvent({
          kind: 'caller_vote',
          titleBn: `স্প্যাম কল সতর্কতা: ${regName.trim()} (${meta.maskedPhone})`,
          subtitleBn: regNote.trim() || 'কমিউনিটি কলার ডিরেক্টরিতে নতুন স্প্যাম সতর্কতা যুক্ত হয়েছে।',
          categoryBn: 'কলার আইডি শিল্ড',
          severity: 'high',
        });
      }
    } catch (err: unknown) {
      setRegError(translateFirestoreError(err));
    } finally {
      setRegLoading(false);
    }
  };

  const apiBaseOrigin = typeof window !== 'undefined' ? window.location.origin : '';

  const totalVotes = mergedLookup
    ? mergedLookup.evaluation.communityVotes.scammer +
      mergedLookup.evaluation.communityVotes.spammer +
      mergedLookup.evaluation.communityVotes.safe
    : 0;

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2, ease: 'easeOut' }}
      data-testid="caller-id-companion-screen"
      className="space-y-6"
    >
      {/* Beyond-Truecaller Header Banner */}
      <div className="card-soft p-5 sm:p-7 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 border-b border-slate-200/80 dark:border-white/[0.08] pb-4">
          <div className="space-y-1.5">
            <p className="text-xs font-bold text-blue-600 dark:text-emerald-400 flex items-center gap-1.5">
              <PhoneIncoming className="w-4 h-4 shrink-0" />
              <span>Beyond-Truecaller রিয়েল-টাইম কলার আইডি ও অটো-ব্লক শিল্ড ২.০</span>
            </p>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white leading-snug">
              কল আসার মুহূর্তেই স্ক্যামার বনাম স্প্যামার শনাক্তকরণ ও কমিউনিটি কলার নাম
            </h1>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-500/12 border border-emerald-500/25 text-emerald-700 dark:text-emerald-300 text-xs font-bold">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              <span>লাইভ ফায়ারস্টোর + WebSocket সিঙ্ক</span>
            </span>
          </div>
        </div>

        {/* Beyond-Truecaller Auto-Shield Policy Strip */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <button
            type="button"
            onClick={() =>
              togglePolicy('scamcheck_autoblock_scammer', !autoBlockScammer, setAutoBlockScammer)
            }
            aria-pressed={autoBlockScammer}
            data-testid="toggle-autoblock-scammer"
            className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer flex items-center justify-between gap-3 ${
              autoBlockScammer
                ? 'bg-red-500/10 border-red-500/35 text-slate-900 dark:text-white'
                : 'bg-slate-50/80 dark:bg-white/[0.03] border-slate-200/80 dark:border-white/[0.08] text-slate-500 dark:text-slate-400'
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="w-9 h-9 rounded-xl bg-red-500/15 text-red-600 dark:text-red-400 flex items-center justify-center shrink-0">
                <Ban className="w-4 h-4" />
              </span>
              <div className="min-w-0">
                <p className="text-xs font-bold truncate">স্ক্যামার অটো-ব্লক পলিসি</p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                  {autoBlockScammer ? 'চালু (উচ্চ ঝুঁকি স্বয়ংক্রিয় ব্লক)' : 'বন্ধ আছে'}
                </p>
              </div>
            </div>
            <span
              className={`px-2 py-0.5 rounded-md text-[10px] font-bold shrink-0 ${
                autoBlockScammer
                  ? 'bg-red-600 text-white'
                  : 'bg-slate-200 dark:bg-white/10 text-slate-600 dark:text-slate-300'
              }`}
            >
              {autoBlockScammer ? 'ON' : 'OFF'}
            </span>
          </button>

          <button
            type="button"
            onClick={() =>
              togglePolicy('scamcheck_silence_spammer', !autoSilenceSpammer, setAutoSilenceSpammer)
            }
            aria-pressed={autoSilenceSpammer}
            data-testid="toggle-silence-spammer"
            className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer flex items-center justify-between gap-3 ${
              autoSilenceSpammer
                ? 'bg-amber-500/10 border-amber-500/35 text-slate-900 dark:text-white'
                : 'bg-slate-50/80 dark:bg-white/[0.03] border-slate-200/80 dark:border-white/[0.08] text-slate-500 dark:text-slate-400'
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="w-9 h-9 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                <VolumeX className="w-4 h-4" />
              </span>
              <div className="min-w-0">
                <p className="text-xs font-bold truncate">স্প্যামার অটো-সাইলেন্ট</p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                  {autoSilenceSpammer ? 'চালু (বিরক্তিকর কল নীরব করবে)' : 'বন্ধ আছে'}
                </p>
              </div>
            </div>
            <span
              className={`px-2 py-0.5 rounded-md text-[10px] font-bold shrink-0 ${
                autoSilenceSpammer
                  ? 'bg-amber-500 text-slate-950'
                  : 'bg-slate-200 dark:bg-white/10 text-slate-600 dark:text-slate-300'
              }`}
            >
              {autoSilenceSpammer ? 'ON' : 'OFF'}
            </span>
          </button>

          <button
            type="button"
            onClick={handleToggleBrowserAlerts}
            aria-pressed={callAlertsEnabled}
            data-testid="toggle-call-notifications"
            className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer flex items-center justify-between gap-3 ${
              callAlertsEnabled
                ? 'bg-emerald-500/10 border-emerald-500/35 text-slate-900 dark:text-white'
                : 'bg-slate-50/80 dark:bg-white/[0.03] border-slate-200/80 dark:border-white/[0.08] text-slate-500 dark:text-slate-400'
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="w-9 h-9 rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                <Bell className="w-4 h-4" />
              </span>
              <div className="min-w-0">
                <p className="text-xs font-bold truncate">রিয়েল-টাইম কল নোটিফিকেশন</p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                  {callAlertsEnabled ? 'সক্রিয় (পুশ অ্যালার্ট চালু)' : 'ট্যাপ করে চালু করুন'}
                </p>
              </div>
            </div>
            <span
              className={`px-2 py-0.5 rounded-md text-[10px] font-bold shrink-0 ${
                callAlertsEnabled
                  ? 'bg-emerald-600 text-white'
                  : 'bg-slate-200 dark:bg-white/10 text-slate-600 dark:text-slate-300'
              }`}
            >
              {callAlertsEnabled ? 'ON' : 'OFF'}
            </span>
          </button>
        </div>

        {/* Legal & Privacy Boundary Notice */}
        <div className="p-3.5 rounded-xl bg-slate-50/80 dark:bg-white/[0.03] border border-slate-200/80 dark:border-white/[0.08] flex items-start gap-2.5 text-xs text-slate-600 dark:text-slate-300">
          <Info className="w-4 h-4 text-blue-500 dark:text-sky-400 shrink-0 mt-0.5" />
          <p className="leading-relaxed">
            <strong className="text-slate-900 dark:text-white">স্বচ্ছতা ও প্রাইভেসি নীতিমালা:</strong>{' '}
            বাংলাদেশে সিমের বায়োমেট্রিক বা NID তথ্য কেবল BTRC ও অপারেটরের কাছে থাকে। আমাদের
            Beyond-Truecaller ইঞ্জিন{' '}
            <strong className="text-slate-900 dark:text-white">
              মাল্টি-সিগন্যাল ঝুঁকি বিশ্লেষণ + যাচাইকৃত কমিউনিটি রিপোর্ট + লাইভ স্ক্যামার/স্প্যামার
              কনসেনসাস ভোট + স্বেচ্ছা-নিবন্ধিত কলার নাম
            </strong>{' '}
            একত্রিত করে আপনার ফোনবুক চুরি না করেই কল সুরক্ষা দেয়।
          </p>
        </div>

        {/* Segmented Tab Bar */}
        <div
          role="tablist"
          aria-label="কলার আইডি কম্প্যানিয়ন সেকশন"
          className="grid grid-cols-1 sm:grid-cols-3 gap-2 p-1.5 rounded-2xl bg-slate-100/80 dark:bg-white/[0.04] border border-slate-200/80 dark:border-white/[0.08]"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'lookup'}
            data-testid="tab-caller-lookup"
            onClick={() => setActiveTab('lookup')}
            className={`min-h-[42px] px-3 py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-all cursor-pointer whitespace-nowrap ${
              activeTab === 'lookup'
                ? 'bg-white dark:bg-blue-600 text-blue-700 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Search className="w-4 h-4 shrink-0" />
            <span>১. লাইভ কলার যাচাই ও ভোট</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'register'}
            data-testid="tab-caller-register"
            onClick={() => setActiveTab('register')}
            className={`min-h-[42px] px-3 py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-all cursor-pointer whitespace-nowrap ${
              activeTab === 'register'
                ? 'bg-white dark:bg-blue-600 text-blue-700 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <UserPlus className="w-4 h-4 shrink-0" />
            <span>২. ডিরেক্টরিতে নাম যুক্ত করুন</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'android'}
            data-testid="tab-caller-android"
            onClick={() => setActiveTab('android')}
            className={`min-h-[42px] px-3 py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-all cursor-pointer whitespace-nowrap ${
              activeTab === 'android'
                ? 'bg-white dark:bg-blue-600 text-blue-700 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Smartphone className="w-4 h-4 shrink-0" />
            <span>৩. ফোনে Android অটো-ব্লক অ্যাপ</span>
          </button>
        </div>
      </div>

      {/* TAB 1: BEYOND-TRUECALLER REAL-TIME LOOKUP + LIVE VOTING + INCOMING PUSH */}
      {activeTab === 'lookup' && (
        <div className="space-y-5">
          <form onSubmit={handleLookupCaller} className="card-soft p-5 sm:p-6 space-y-4">
            <div className="space-y-1">
              <label
                htmlFor="caller-phone-input"
                className="block text-sm font-bold text-slate-900 dark:text-white"
              >
                ইনকামিং কল বা অপরিচিত মোবাইল নম্বর দিন
              </label>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                নম্বর লিখলে রিয়েল-টাইম ফায়ারস্টোর লিসেনার চালু হয়ে কলার নাম, স্ক্যামার বনাম স্প্যামার
                কনসেনসাস ভোট, রিপোর্ট ও অটো-ব্লক নীতিমালা তাৎক্ষণিক দেখাবে।
              </p>
            </div>

            <div className="flex flex-col sm:flex-row gap-3">
              <input
                id="caller-phone-input"
                data-testid="input-caller-phone"
                type="tel"
                value={phoneInput}
                onChange={(e) => setPhoneInput(e.target.value)}
                placeholder="যেমন: 01711223344 অথবা +8801819..."
                className="flex-1 min-h-[46px] px-4 rounded-xl bg-white dark:bg-[#070C18] border border-slate-200 dark:border-white/[0.12] text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 tabular-nums"
              />
              <button
                type="submit"
                disabled={lookupLoading}
                data-testid="btn-caller-lookup"
                className="min-h-[46px] px-6 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-blue-600 hover:from-emerald-400 hover:to-blue-500 text-white text-sm font-bold inline-flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-60 whitespace-nowrap shrink-0 shadow-md shadow-blue-600/20"
              >
                <Search className="w-4 h-4" />
                <span>{lookupLoading ? 'রিয়েল-টাইম যাচাই হচ্ছে...' : 'রিয়েল-টাইম যাচাই করুন'}</span>
              </button>
              <button
                type="button"
                disabled={pushLoading}
                onClick={handleTriggerLiveIncomingCallPush}
                data-testid="btn-push-live-call"
                className="min-h-[46px] px-4 py-2.5 rounded-xl bg-slate-900 dark:bg-white/[0.08] hover:bg-slate-800 dark:hover:bg-white/[0.14] border border-slate-700 dark:border-white/15 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer disabled:opacity-60 whitespace-nowrap shrink-0"
              >
                <Zap className="w-3.5 h-3.5 text-amber-400" />
                <span>{pushLoading ? 'পুশ হচ্ছে...' : 'লাইভ কল অ্যালার্ট পুশ'}</span>
              </button>
            </div>

            {lookupError && (
              <div className="p-3 rounded-xl bg-red-500/12 border border-red-500/30 text-red-700 dark:text-red-300 text-xs font-medium flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{lookupError}</span>
              </div>
            )}

            {pushStatus && (
              <div className="p-3 rounded-xl bg-blue-500/12 border border-blue-500/30 text-blue-700 dark:text-sky-300 text-xs font-medium flex items-center gap-2">
                <Radio className="w-4 h-4 shrink-0 animate-pulse" />
                <span>{pushStatus}</span>
              </div>
            )}
          </form>

          {mergedLookup && (
            <div
              data-testid="caller-lookup-result"
              className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start"
            >
              {/* Left 7 cols: Full Beyond-Truecaller Multi-Signal Result + Real-Time Consensus Voting */}
              <div className="lg:col-span-7 space-y-5">
                <div className="card-soft p-5 sm:p-6 space-y-4">
                  <div className="flex items-start justify-between gap-3 border-b border-slate-200/80 dark:border-white/[0.08] pb-4">
                    <div className="space-y-1.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          data-testid="caller-class-badge"
                          className={`px-2.5 py-0.5 rounded-lg text-[11px] font-bold border ${
                            mergedLookup.evaluation.callerClass === 'HIGH_RISK_SCAMMER'
                              ? 'bg-red-500/15 text-red-700 dark:text-red-300 border-red-500/30'
                              : mergedLookup.evaluation.callerClass === 'LIKELY_SPAMMER'
                                ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30'
                                : mergedLookup.evaluation.callerClass === 'VERIFIED_BUSINESS'
                                  ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30'
                                  : 'bg-blue-500/15 text-blue-700 dark:text-sky-300 border-blue-500/30'
                          }`}
                        >
                          {mergedLookup.evaluation.callerClassLabelBn}
                        </span>
                        <span className="text-[11px] font-mono font-bold text-slate-500 dark:text-slate-400">
                          কনফিডেন্স {toBnDigits(mergedLookup.evaluation.confidencePct)}%
                        </span>
                      </div>

                      <h2 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white">
                        {mergedLookup.evaluation.resolvedDisplayNameBn}
                      </h2>
                      <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                        {mergedLookup.phoneMeta.countryBn} · {mergedLookup.phoneMeta.maskedPhone} ·{' '}
                        {mergedLookup.phoneMeta.operatorBn}
                      </p>
                      <p
                        className={`text-xs font-semibold ${
                          mergedLookup.evaluation.verdict === 'scam'
                            ? 'text-red-600 dark:text-red-400'
                            : mergedLookup.evaluation.verdict === 'suspicious'
                              ? 'text-amber-600 dark:text-amber-400'
                              : 'text-emerald-600 dark:text-emerald-400'
                        }`}
                      >
                        {mergedLookup.evaluation.callerBadgeBn}
                      </p>
                    </div>

                    <div className="text-right shrink-0 px-3.5 py-2.5 rounded-2xl bg-slate-100/90 dark:bg-white/[0.04] border border-slate-200/80 dark:border-white/[0.08]">
                      <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                        ঝুঁকি স্কোর
                      </span>
                      <span className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
                        {toBnDigits(mergedLookup.evaluation.riskScore10)}/১০
                      </span>
                    </div>
                  </div>

                  {/* Auto-Shield Policy Recommendation Banner */}
                  <div
                    className={`p-3.5 rounded-2xl border flex items-center justify-between gap-3 text-xs ${
                      mergedLookup.evaluation.recommendedAction === 'AUTO_REJECT'
                        ? 'bg-red-500/12 border-red-500/30 text-red-700 dark:text-red-300'
                        : mergedLookup.evaluation.recommendedAction === 'SILENCE_AND_WARN'
                          ? 'bg-amber-500/12 border-amber-500/30 text-amber-800 dark:text-amber-300'
                          : 'bg-emerald-500/10 border-emerald-500/25 text-emerald-700 dark:text-emerald-300'
                    }`}
                  >
                    <div className="flex items-center gap-2 font-bold">
                      {mergedLookup.evaluation.recommendedAction === 'AUTO_REJECT' ? (
                        <Ban className="w-4 h-4 shrink-0" />
                      ) : mergedLookup.evaluation.recommendedAction === 'SILENCE_AND_WARN' ? (
                        <VolumeX className="w-4 h-4 shrink-0" />
                      ) : (
                        <ShieldCheck className="w-4 h-4 shrink-0" />
                      )}
                      <span>প্রস্তাবিত কল পলিসি: {mergedLookup.evaluation.recommendedActionBn}</span>
                    </div>
                  </div>

                  {/* Metadata Grid */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                    <div className="p-3 rounded-xl bg-slate-50/80 dark:bg-white/[0.03] border border-slate-200/80 dark:border-white/[0.08] space-y-0.5">
                      <span className="text-slate-500 dark:text-slate-400 block">অপারেটর</span>
                      <span className="font-bold text-slate-900 dark:text-white">
                        {mergedLookup.phoneMeta.operatorBn}
                      </span>
                    </div>
                    <div className="p-3 rounded-xl bg-slate-50/80 dark:bg-white/[0.03] border border-slate-200/80 dark:border-white/[0.08] space-y-0.5">
                      <span className="text-slate-500 dark:text-slate-400 block">
                        কমিউনিটি রিপোর্ট
                      </span>
                      <span
                        className={`font-bold tabular-nums ${
                          mergedLookup.reportCount > 0
                            ? 'text-red-600 dark:text-red-400'
                            : 'text-emerald-600 dark:text-emerald-400'
                        }`}
                      >
                        {toBnDigits(mergedLookup.reportCount)}টি প্রকাশিত অভিযোগ
                      </span>
                    </div>
                    <div className="p-3 rounded-xl bg-slate-50/80 dark:bg-white/[0.03] border border-slate-200/80 dark:border-white/[0.08] space-y-0.5">
                      <span className="text-slate-500 dark:text-slate-400 block">
                        কনসেনসাস ভোট (লাইভ)
                      </span>
                      <span className="font-bold tabular-nums text-slate-900 dark:text-white">
                        {toBnDigits(totalVotes)}টি ভোট
                      </span>
                    </div>
                  </div>

                  {mergedLookup.communityTag?.businessNote && (
                    <div className="p-3 rounded-xl bg-slate-50/80 dark:bg-white/[0.03] border border-slate-200/80 dark:border-white/[0.08] text-xs text-slate-800 dark:text-slate-200">
                      <span className="font-semibold text-slate-500 dark:text-slate-400">
                        প্রতিষ্ঠান/কলার নোট:{' '}
                      </span>
                      {mergedLookup.communityTag.businessNote}
                    </div>
                  )}

                  {mergedLookup.latestReports.length > 0 && (
                    <div className="space-y-2 pt-1">
                      <h3 className="text-xs font-bold text-red-600 dark:text-red-400">
                        সাম্প্রতিক প্রকাশিত স্ক্যাম অভিযোগসমূহ (লাইভ সিঙ্ক):
                      </h3>
                      <div className="space-y-2">
                        {mergedLookup.latestReports.map((rep) => (
                          <div
                            key={rep.id}
                            className="p-3 rounded-xl bg-red-500/10 border border-red-500/25 text-xs space-y-1"
                          >
                            <div className="font-semibold text-red-700 dark:text-red-300">
                              {CATEGORY_LABELS_BN[rep.category] || rep.category}
                            </div>
                            <p className="text-slate-800 dark:text-slate-200 leading-relaxed">
                              {rep.description}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="space-y-1.5 pt-1">
                    {mergedLookup.evaluation.adviceBn.map((tip, idx) => (
                      <div
                        key={idx}
                        className="flex items-start gap-2 text-xs text-slate-700 dark:text-slate-200"
                      >
                        <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                        <span>{tip}</span>
                      </div>
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-200/80 dark:border-white/[0.08]">
                    <button
                      type="button"
                      onClick={() => setShowOverlayPreview((v) => !v)}
                      className="min-h-[40px] px-4 py-2 rounded-xl bg-slate-100 dark:bg-white/[0.05] border border-slate-200 dark:border-white/10 text-xs font-semibold text-slate-800 dark:text-slate-200 cursor-pointer"
                    >
                      {showOverlayPreview
                        ? 'কল পপ-আপ প্রিভিউ লুকান'
                        : 'ফোনে কল পপ-আপ প্রিভিউ দেখান'}
                    </button>

                    <button
                      type="button"
                      onClick={() => onNavigateHash('#/report/new')}
                      className="min-h-[40px] px-4 py-2 rounded-xl bg-red-500/15 hover:bg-red-500/25 border border-red-500/30 text-red-700 dark:text-red-300 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Flag className="w-3.5 h-3.5" />
                      <span>বিস্তারিত প্রমাণসহ রিপোর্ট করুন</span>
                    </button>
                  </div>
                </div>

                {/* Live Community Consensus Voting Panel (Beyond-Truecaller Crowd Intelligence) */}
                <div
                  data-testid="caller-consensus-voting"
                  className="card-soft p-5 sm:p-6 space-y-4"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Users className="w-4 h-4 text-blue-500 dark:text-emerald-400" />
                      <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                        কমিউনিটি কনসেনসাস ভোট ও কলার নাম পরামর্শ (রিয়েল-টাইম)
                      </h3>
                    </div>
                    <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                      মোট {toBnDigits(totalVotes)} ভোট
                    </span>
                  </div>

                  {/* Live Vote Counts Bar */}
                  <div className="grid grid-cols-3 gap-2.5 text-center text-xs">
                    <div className="p-2.5 rounded-xl bg-red-500/10 border border-red-500/25">
                      <span className="block text-[11px] text-red-600 dark:text-red-300 font-semibold">
                        স্ক্যামার
                      </span>
                      <span className="text-base font-bold font-mono tabular-nums text-red-700 dark:text-red-200">
                        {toBnDigits(mergedLookup.evaluation.communityVotes.scammer)}
                      </span>
                    </div>
                    <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/25">
                      <span className="block text-[11px] text-amber-700 dark:text-amber-300 font-semibold">
                        স্প্যামার
                      </span>
                      <span className="text-base font-bold font-mono tabular-nums text-amber-800 dark:text-amber-200">
                        {toBnDigits(mergedLookup.evaluation.communityVotes.spammer)}
                      </span>
                    </div>
                    <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/25">
                      <span className="block text-[11px] text-emerald-700 dark:text-emerald-300 font-semibold">
                        নিরাপদ
                      </span>
                      <span className="text-base font-bold font-mono tabular-nums text-emerald-800 dark:text-emerald-200">
                        {toBnDigits(mergedLookup.evaluation.communityVotes.safe)}
                      </span>
                    </div>
                  </div>

                  {/* Optional Crowd Caller Name Input */}
                  <div className="space-y-1.5">
                    <label
                      htmlFor="vote-suggested-name"
                      className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                    >
                      এই কলারের পরিচিত নাম (ঐচ্ছিক — অন্যদের কল স্ক্রিনে দেখাবে)
                    </label>
                    <input
                      id="vote-suggested-name"
                      type="text"
                      maxLength={80}
                      value={voteSuggestedName}
                      onChange={(e) => setVoteSuggestedName(e.target.value)}
                      placeholder="যেমন: ভুয়া বিকাশ এজেন্ট / পাঠাও ডেলিভারি"
                      className="w-full min-h-[42px] px-3.5 rounded-xl bg-white dark:bg-[#070C18] border border-slate-200 dark:border-white/[0.12] text-xs text-slate-900 dark:text-slate-100"
                    />
                  </div>

                  {/* One-Tap Scammer / Spammer / Safe Buttons */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <button
                      type="button"
                      disabled={voteSaving}
                      onClick={() => handleCastCommunityVote('scammer')}
                      data-testid="btn-vote-scammer"
                      className={`min-h-[42px] px-3 py-2 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 border transition-all cursor-pointer disabled:opacity-60 ${
                        mergedLookup.myVote === 'scammer'
                          ? 'bg-red-600 text-white border-red-500'
                          : 'bg-red-500/12 hover:bg-red-500/20 text-red-700 dark:text-red-300 border-red-500/30'
                      }`}
                    >
                      <ShieldAlert className="w-4 h-4" />
                      <span>স্ক্যামার চিহ্নিত করুন</span>
                    </button>

                    <button
                      type="button"
                      disabled={voteSaving}
                      onClick={() => handleCastCommunityVote('spammer')}
                      data-testid="btn-vote-spammer"
                      className={`min-h-[42px] px-3 py-2 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 border transition-all cursor-pointer disabled:opacity-60 ${
                        mergedLookup.myVote === 'spammer'
                          ? 'bg-amber-500 text-slate-950 border-amber-400'
                          : 'bg-amber-500/12 hover:bg-amber-500/20 text-amber-800 dark:text-amber-300 border-amber-500/30'
                      }`}
                    >
                      <ThumbsDown className="w-4 h-4" />
                      <span>স্প্যামার চিহ্নিত করুন</span>
                    </button>

                    <button
                      type="button"
                      disabled={voteSaving}
                      onClick={() => handleCastCommunityVote('safe')}
                      data-testid="btn-vote-safe"
                      className={`min-h-[42px] px-3 py-2 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 border transition-all cursor-pointer disabled:opacity-60 ${
                        mergedLookup.myVote === 'safe'
                          ? 'bg-emerald-600 text-white border-emerald-500'
                          : 'bg-emerald-500/12 hover:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border-emerald-500/30'
                      }`}
                    >
                      <ThumbsUp className="w-4 h-4" />
                      <span>নিরাপদ নম্বর</span>
                    </button>
                  </div>

                  {!isFirebaseRealUser && (
                    <button
                      type="button"
                      onClick={handleGoogleConnectForTagging}
                      disabled={googleSigningIn}
                      className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-white dark:bg-white/[0.06] border border-slate-200 dark:border-white/15 text-xs font-semibold text-slate-800 dark:text-slate-100 inline-flex items-center gap-2 cursor-pointer"
                    >
                      <GoogleLogoSvg className="w-3.5 h-3.5" />
                      <span>ভোট দিতে Google অ্যাকাউন্ট সংযুক্ত করুন</span>
                    </button>
                  )}

                  {voteError && (
                    <p className="text-xs font-medium text-red-600 dark:text-red-400">
                      {voteError}
                    </p>
                  )}
                  {voteNotice && (
                    <p className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      <span>{voteNotice}</span>
                    </p>
                  )}
                </div>
              </div>

              {/* Right 5 cols: Live Android Floating Caller-ID Card Preview */}
              {showOverlayPreview && (
                <div
                  className="lg:col-span-5 card-soft p-5 space-y-4"
                  data-testid="caller-overlay-preview"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold flex items-center gap-1.5 text-slate-900 dark:text-white">
                      <Radio className="w-3.5 h-3.5 text-emerald-500 animate-pulse" />
                      ফোনের ইনকামিং কল পপ-আপ প্রিভিউ
                    </span>
                    <span className="text-[11px] font-mono text-emerald-600 dark:text-emerald-400">
                      LIVE SYNC
                    </span>
                  </div>

                  {/* Simulated Phone Call Banner matching upgraded CallerOverlayService.kt */}
                  <div
                    className={`rounded-2xl p-4 bg-[#0B1222] text-white border-2 shadow-xl space-y-3 ${
                      mergedLookup.evaluation.callerClass === 'HIGH_RISK_SCAMMER'
                        ? 'border-red-500'
                        : mergedLookup.evaluation.callerClass === 'LIKELY_SPAMMER'
                          ? 'border-amber-500'
                          : mergedLookup.evaluation.callerClass === 'VERIFIED_BUSINESS'
                            ? 'border-emerald-500'
                            : 'border-blue-500'
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs font-bold">
                      <span
                        className={`inline-flex items-center gap-1.5 ${
                          mergedLookup.evaluation.callerClass === 'HIGH_RISK_SCAMMER'
                            ? 'text-red-400'
                            : mergedLookup.evaluation.callerClass === 'LIKELY_SPAMMER'
                              ? 'text-amber-400'
                              : mergedLookup.evaluation.callerClass === 'VERIFIED_BUSINESS'
                                ? 'text-emerald-400'
                                : 'text-sky-400'
                        }`}
                      >
                        {mergedLookup.evaluation.callerClass === 'HIGH_RISK_SCAMMER' ? (
                          <ShieldAlert className="w-4 h-4" />
                        ) : (
                          <ShieldCheck className="w-4 h-4" />
                        )}
                        <span>{mergedLookup.evaluation.callerClassLabelBn}</span>
                      </span>
                      <span className="font-mono tabular-nums text-slate-300">
                        {toBnDigits(mergedLookup.evaluation.riskScore10)}/১০ ·{' '}
                        {toBnDigits(mergedLookup.evaluation.confidencePct)}%
                      </span>
                    </div>

                    <div className="space-y-0.5">
                      <p className="text-base font-bold text-white">
                        {mergedLookup.evaluation.resolvedDisplayNameBn}
                      </p>
                      <p className="text-xs text-slate-300 font-mono tabular-nums">
                        {mergedLookup.phoneMeta.normalizedLocal} ·{' '}
                        {mergedLookup.phoneMeta.operatorBn}
                      </p>
                    </div>

                    <div className="p-2.5 rounded-xl bg-white/[0.06] border border-white/[0.08] text-[11px] text-slate-200 flex items-center justify-between gap-2">
                      <span className="font-semibold">
                        {mergedLookup.evaluation.recommendedActionBn}
                      </span>
                      <span className="font-mono text-slate-400">
                        রিপোর্ট {toBnDigits(mergedLookup.reportCount)}
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={pushLoading}
                    onClick={handleTriggerLiveIncomingCallPush}
                    className="w-full min-h-[42px] px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
                  >
                    <Zap className="w-4 h-4 text-amber-300" />
                    <span>এই নম্বরের লাইভ ভাসমান কল শিল্ড টেস্ট করুন</span>
                  </button>

                  <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                    ফোনে Android কম্প্যানিয়ন অ্যাপ ইনস্টল থাকলে কল রিং হওয়ার মুহূর্তেই উপরের মতো
                    ভাসমান কার্ড ভেসে উঠবে এবং উচ্চ ঝুঁকির স্ক্যামার অটো-ব্লক হবে।
                  </p>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: REGISTER REAL CALLER NAME / BUSINESS TAG IN FIRESTORE */}
      {activeTab === 'register' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <form
            onSubmit={handleSaveCallerTag}
            data-testid="caller-tag-form"
            className="lg:col-span-7 card-soft p-5 sm:p-6 space-y-4"
          >
            <div className="space-y-1 border-b border-slate-200/80 dark:border-white/[0.08] pb-3">
              <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                স্বেচ্ছা কলার নাম ও বিজনেস নম্বর ডিরেক্টরিতে যুক্ত করুন
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                আপনার ব্যবসা, ডেলিভারি সার্ভিস বা পরিচিত নম্বরের সঠিক নাম যুক্ত করলে অন্যরা কল রিসিভের
                আগেই রিয়েল-টাইমে দেখতে পাবেন (কোনো NID তথ্য সংগ্রহ করা হয় না)।
              </p>
            </div>

            {!isFirebaseRealUser && (
              <div className="p-3.5 rounded-xl bg-blue-500/10 border border-blue-500/30 space-y-2.5">
                <p className="text-xs text-slate-800 dark:text-slate-200 font-medium">
                  নিরাপদ ফায়ারবেস ডিরেক্টরিতে নম্বর ও নাম সংরক্ষণ করতে Google অ্যাকাউন্ট দিয়ে যাচাই করুন:
                </p>
                <button
                  type="button"
                  onClick={handleGoogleConnectForTagging}
                  disabled={googleSigningIn}
                  data-testid="btn-google-caller-tag-auth"
                  className="min-h-[42px] px-4 py-2 rounded-xl bg-white dark:bg-white/10 border border-slate-200 dark:border-white/15 text-xs font-bold text-slate-900 dark:text-white inline-flex items-center gap-2 cursor-pointer"
                >
                  <GoogleLogoSvg className="w-4 h-4" />
                  <span>
                    {googleSigningIn
                      ? 'Google সংযোগ হচ্ছে...'
                      : 'Google দিয়ে সাইন-ইন করে ডিরেক্টরি সক্রিয় করুন'}
                  </span>
                </button>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="tag-phone-input"
                  className="block text-xs font-semibold text-slate-800 dark:text-slate-200"
                >
                  মোবাইল বা সার্ভিস নম্বর *
                </label>
                <input
                  id="tag-phone-input"
                  data-testid="input-tag-phone"
                  type="tel"
                  value={regPhone}
                  onChange={(e) => setRegPhone(e.target.value)}
                  placeholder="যেমন: 01711223344"
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-white dark:bg-[#070C18] border border-slate-200 dark:border-white/[0.12] text-sm text-slate-900 dark:text-slate-100 tabular-nums"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="tag-name-input"
                  className="block text-xs font-semibold text-slate-800 dark:text-slate-200"
                >
                  কলার / প্রতিষ্ঠানের নাম *
                </label>
                <input
                  id="tag-name-input"
                  data-testid="input-tag-name"
                  type="text"
                  maxLength={80}
                  value={regName}
                  onChange={(e) => setRegName(e.target.value)}
                  placeholder="যেমন: সবুজ অর্গানিক ডেলিভারি হাব"
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-white dark:bg-[#070C18] border border-slate-200 dark:border-white/[0.12] text-sm text-slate-900 dark:text-slate-100"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-800 dark:text-slate-200">
                ক্যাটাগরি নির্বাচন
              </label>
              <div className="grid grid-cols-2 gap-2">
                {TAG_TYPE_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setRegType(opt.id)}
                    className={`min-h-[40px] px-3 py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                      regType === opt.id
                        ? 'bg-blue-600 text-white border-blue-500'
                        : 'bg-slate-50 dark:bg-white/[0.04] text-slate-700 dark:text-slate-300 border-slate-200 dark:border-white/[0.1]'
                    }`}
                  >
                    {opt.labelBn}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="tag-note-input"
                className="block text-xs font-semibold text-slate-800 dark:text-slate-200"
              >
                সংক্ষিপ্ত পরিচয় বা নোট (ঐচ্ছিক)
              </label>
              <input
                id="tag-note-input"
                data-testid="input-tag-note"
                type="text"
                maxLength={160}
                value={regNote}
                onChange={(e) => setRegNote(e.target.value)}
                placeholder="যেমন: হোম ডেলিভারি কাস্টমার কেয়ার ডেস্ক"
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-white dark:bg-[#070C18] border border-slate-200 dark:border-white/[0.12] text-sm text-slate-900 dark:text-slate-100"
              />
            </div>

            {regError && (
              <div className="p-3 rounded-xl bg-red-500/12 border border-red-500/30 text-red-700 dark:text-red-300 text-xs font-medium">
                {regError}
              </div>
            )}

            {regSuccess && (
              <div className="p-3 rounded-xl bg-emerald-500/12 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-xs font-semibold flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{regSuccess}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={regLoading}
              data-testid="btn-save-caller-tag"
              className="min-h-[46px] px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-sm font-bold inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
            >
              <UserPlus className="w-4 h-4" />
              <span>{regLoading ? 'সংরক্ষণ হচ্ছে...' : 'ডিরেক্টরিতে সংরক্ষণ করুন'}</span>
            </button>
          </form>

          {/* User's Real-time Submitted Caller Tags */}
          <div className="lg:col-span-5 card-soft p-5 space-y-3">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              আপনার যুক্ত করা কলার ট্যাগসমূহ ({toBnDigits(myTags.length)})
            </h3>
            {myTags.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                আপনি এখনো ডিরেক্টরিতে কোনো কলার নাম যুক্ত করেননি। পাশের ফর্ম ব্যবহার করে আপনার
                পরিচিত বা ব্যবসায়িক নম্বর যুক্ত করলে সেটি রিয়েল-টাইমে এখানে ও ইনকামিং কল স্ক্রিনে দেখাবে।
              </p>
            ) : (
              <div className="space-y-2">
                {myTags.map((tag) => (
                  <div
                    key={tag.id}
                    className="p-3 rounded-xl bg-slate-50/80 dark:bg-white/[0.03] border border-slate-200/80 dark:border-white/[0.08] space-y-1 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-slate-900 dark:text-white">
                        {tag.callerName}
                      </span>
                      <span className="text-slate-500 dark:text-slate-400 tabular-nums">
                        {tag.phoneMasked}
                      </span>
                    </div>
                    {tag.businessNote && (
                      <p className="text-slate-500 dark:text-slate-400">{tag.businessNote}</p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: NATIVE ANDROID CALLSCREENINGSERVICE COMPANION INSTALL GUIDE */}
      {activeTab === 'android' && (
        <div className="card-soft p-5 sm:p-6 space-y-5" data-testid="android-companion-guide">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-200/80 dark:border-white/[0.08] pb-4">
            <div className="space-y-1">
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                ফোনে কল আসলে পপ-আপ ও অটো-ব্লকের নেটিভ Android কম্প্যানিয়ন অ্যাপ
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Android <code className="font-mono">CallScreeningService</code> (Auto-Reject ও
                Silence সহ) ও <code className="font-mono">Overlay</code> ব্যবহার করে এই সার্ভারের
                সাথে সরাসরি সংযুক্ত সম্পূর্ণ Kotlin সোর্স কোড।
              </p>
            </div>

            <a
              href="/api/caller-companion-bundle"
              download="scam-check-android-caller-companion.json"
              data-testid="btn-download-android-bundle"
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
            >
              <Download className="w-4 h-4" />
              <span>Android Kotlin প্যাকেজ ডাউনলোড (.json)</span>
            </a>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-50/80 dark:bg-white/[0.03] border border-slate-200/80 dark:border-white/[0.08] space-y-1 text-xs">
            <span className="font-semibold text-slate-500 dark:text-slate-400 block">
              রিয়েল-টাইম API এন্ডপয়েন্ট (Android অ্যাপ যা কল করবে):
            </span>
            <code className="font-mono text-blue-600 dark:text-emerald-400 break-all">
              {apiBaseOrigin}/api/caller-lookup
            </code>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div className="p-4 rounded-xl bg-slate-50/80 dark:bg-white/[0.03] border border-slate-200/80 dark:border-white/[0.08] space-y-2">
              <h3 className="font-bold text-slate-900 dark:text-white">
                ১. Truecaller-এর চেয়ে আমাদের শিল্ড কীভাবে বেশি নিরাপদ?
              </h3>
              <ul className="list-disc list-inside space-y-1 text-slate-600 dark:text-slate-300 leading-relaxed">
                <li>
                  আপনার ফোনের ব্যক্তিগত কন্টাক্ট লিস্ট কখনোই সার্ভারে আপলোড করা হয় না।
                </li>
                <li>
                  শুধুমাত্র স্ক্যামার/স্প্যামার আলাদা শ্রেণিবিন্যাস, কনফিডেন্স % ও কমিউনিটি কনসেনসাস
                  ভোট দেখে সিদ্ধান্ত নেয়।
                </li>
                <li>
                  উচ্চ ঝুঁকির স্ক্যামার স্বয়ংক্রিয়ভাবে ব্লক (Auto-Reject) ও স্প্যামার নীরব
                  (Silence) করার অপশন থাকে।
                </li>
              </ul>
            </div>

            <div className="p-4 rounded-xl bg-slate-50/80 dark:bg-white/[0.03] border border-slate-200/80 dark:border-white/[0.08] space-y-2">
              <h3 className="font-bold text-slate-900 dark:text-white">
                ২. ইনস্টল ও চালানোর ৪টি ধাপ
              </h3>
              <ol className="list-decimal list-inside space-y-1 text-slate-600 dark:text-slate-300 leading-relaxed">
                <li>
                  উপরের বাটন থেকে Kotlin সোর্স প্যাকেজ ডাউনলোড করুন (অথবা{' '}
                  <code className="font-mono">android-caller-companion/</code> ফোল্ডার খুলুন)।
                </li>
                <li>Android Studio-তে প্রজেক্ট বিল্ড করে APK তৈরি করুন এবং ফোনে ইনস্টল করুন।</li>
                <li>
                  অ্যাপটি খুলে <strong>Call Screening Role</strong>,{' '}
                  <strong>Overlay</strong> ও <strong>Auto-Block Scammers</strong> চালু করুন।
                </li>
                <li>
                  কল রিং হওয়ার সাথে সাথেই রিয়েল-টাইম কলার নাম, কনফিডেন্স % ও স্ক্যাম সতর্কতা স্ক্রিনে ভেসে উঠবে।
                </li>
              </ol>
            </div>
          </div>
        </div>
      )}
    </motion.div>
  );
};
