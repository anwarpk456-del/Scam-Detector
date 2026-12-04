import React, { useState, useEffect, useRef } from 'react';
import { motion } from 'motion/react';
import {
  MessageSquare,
  Image as ImageIcon,
  Link2,
  Upload,
  X,
  ShieldCheck,
  RefreshCw,
  Building2,
  Umbrella,
  Plane,
  Smartphone,
  FileText,
  Radar,
  ExternalLink,
  ArrowRight,
  PhoneCall,
  ShoppingBag,
  Sparkles,
  BadgeCheck,
  Globe,
  AlertTriangle,
  CheckCircle2,
} from 'lucide-react';
import { runCheck, type CheckResult, type Mode } from '../lib/ai';
import { resizeImageToBase64 } from '../lib/identifier';
import {
  saveCheckSummary,
  subscribeLivePublicReports,
  CATEGORY_LABELS_BN,
  type PublicReportDoc,
} from '../lib/db';
import {
  LIVE_SCAM_RADAR_ALERTS,
  type PhishingUrlAnalysisResult,
} from '../utils/scamEngine';
import {
  threatRadarRealtime,
  type LiveRadarEvent,
} from '../lib/realtimeClient';
import { ResultCard } from './ResultCard';
import { CheckHistoryChart } from './CheckHistoryChart';
import { GmailInvestorCheckerModule } from './InvestorScreen';
import { BkashLogoSvg, BkashShieldScreen } from './BkashShieldScreen';
import { GoogleLogoSvg } from './AuthBottomSheet';
import { emitShieldState } from './BrandShieldLogo';
import { useSubscription } from '../lib/SubscriptionContext';

interface CheckScreenProps {
  currentUserId?: string | null;
  onNavigateHash: (hash: string) => void;
}

const LOADING_MESSAGES = [
  'মেসেজ, এনজিও বা পলিসির শর্ত বিশ্লেষণ করা হচ্ছে...',
  'বাংলাদেশ ও গ্লোবাল প্রতারণার কৌশলের সাথে মিলিয়ে দেখা হচ্ছে...',
  'সহজ বাংলায় করণীয় ও সরকারি যাচাই নির্দেশনা তৈরি হচ্ছে...',
];

const REGULATORY_DIRECTORY = [
  {
    code: 'MRA',
    titleBn: 'এনজিও ও ক্ষুদ্রঋণ যাচাই',
    orgBn: 'মাইক্রোক্রেডিট রেগুলেটরি অথরিটি',
    url: 'https://mra.gov.bd',
    accent: 'text-blue-600 dark:text-sky-300 bg-blue-500/12 border-blue-500/20',
  },
  {
    code: 'IDRA',
    titleBn: 'বীমা ও ইন্স্যুরেন্স যাচাই',
    orgBn: 'বীমা উন্নয়ন ও নিয়ন্ত্রণ কর্তৃপক্ষ (১৬১৩০)',
    url: 'https://idra.org.bd',
    accent: 'text-emerald-600 dark:text-emerald-300 bg-emerald-500/12 border-emerald-500/20',
  },
  {
    code: 'BMET',
    titleBn: 'প্রবাসী ভিসা ও RL যাচাই',
    orgBn: 'জনশক্তি ব্যুরো ও আমি প্রবাসী (১৬১৩৫)',
    url: 'https://bmet.gov.bd',
    accent: 'text-amber-600 dark:text-amber-300 bg-amber-500/12 border-amber-500/20',
  },
  {
    code: 'BB',
    titleBn: 'ব্যাংক ও লোন অ্যাপ যাচাই',
    orgBn: 'বাংলাদেশ ব্যাংক CIPC (১৬২৩৬)',
    url: 'https://bb.org.bd',
    accent: 'text-indigo-600 dark:text-indigo-300 bg-indigo-500/12 border-indigo-500/20',
  },
];

export const CheckScreen: React.FC<CheckScreenProps> = ({
  currentUserId,
  onNavigateHash,
}) => {
  const { guardAction } = useSubscription();
  const [subTab, setSubTab] = useState<'message' | 'contract' | 'screenshot' | 'link' | 'gmail' | 'bkash'>('message');
  const [selectedMode, setSelectedMode] = useState<Mode>('message');
  const [text, setText] = useState('');
  const [imagePayload, setImagePayload] = useState<{
    data: string;
    mimeType: string;
    previewUrl: string;
    name: string;
  } | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadingStep, setLoadingStep] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<CheckResult | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Real-time Threat Radar state (Firestore onSnapshot + WebSocket)
  const [liveReports, setLiveReports] = useState<PublicReportDoc[]>([]);
  const [wsRadarEvents, setWsRadarEvents] = useState<LiveRadarEvent[]>([]);
  const [liveWatchers, setLiveWatchers] = useState<number>(1);

  // Live Phishing URL & Shortlink Unmasker state
  const [urlInput, setUrlInput] = useState('');
  const [urlLoading, setUrlLoading] = useState(false);
  const [urlError, setUrlError] = useState<string | null>(null);
  const [urlResult, setUrlResult] = useState<
    (PhishingUrlAnalysisResult & {
      redirectChain?: string[];
      dnsResolved?: boolean;
      hasHttps?: boolean;
    }) | null
  >(null);

  useEffect(() => {
    const unsubDb = subscribeLivePublicReports(setLiveReports, undefined, 8);
    const unsubWs = threatRadarRealtime.subscribeState((st) => {
      setWsRadarEvents(st.liveEvents);
      setLiveWatchers(st.activeWatchers);
    });
    return () => {
      unsubDb();
      unsubWs();
    };
  }, []);

  useEffect(() => {
    if (!loading) {
      setLoadingStep(0);
      return;
    }
    const timer = setInterval(() => {
      setLoadingStep((prev) => (prev + 1) % LOADING_MESSAGES.length);
    }, 1400);
    return () => clearInterval(timer);
  }, [loading]);

  const handleInspectUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = urlInput.trim();
    if (!cleaned) return;
    const allowed = await guardAction('phishing_url');
    if (!allowed) return;
    setUrlLoading(true);
    setUrlError(null);
    emitShieldState('scanning');
    try {
      const resp = await fetch('/api/inspect-url', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: cleaned }),
      });
      const json = await resp.json();
      if (!resp.ok) {
        emitShieldState('idle');
        setUrlResult(null);
        setUrlError(
          json?.messageBn || 'লিংকটি যাচাই করা যায়নি। অনুগ্রহ করে সঠিক ওয়েব লিংক দিন।'
        );
        return;
      }
      setUrlResult(json);
      emitShieldState(json.verdict === 'scam' ? 'high_risk' : 'idle');
      await saveCheckSummary(currentUserId, 'message', json.verdict, json.riskScore);
    } catch {
      emitShieldState('idle');
      setUrlError('সার্ভারের সাথে সংযোগ করতে সমস্যা হয়েছে। আবার চেষ্টা করুন।');
    } finally {
      setUrlLoading(false);
    }
  };

  const handleFileChange = async (file?: File | null) => {
    if (!file) return;
    setError(null);
    if (!file.type.startsWith('image/')) {
      setError('অনুগ্রহ করে শুধুমাত্র ছবি (JPG, PNG, WEBP) নির্বাচন করুন।');
      return;
    }
    try {
      const processed = await resizeImageToBase64(file);
      setImagePayload({
        ...processed,
        name: file.name,
      });
    } catch {
      setError('ছবিটি প্রসেস করতে সমস্যা হয়েছে। অন্য একটি স্ক্রিনশট চেষ্টা করুন।');
    }
  };

  const handleRunCheck = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!text.trim() && !imagePayload) return;

    const featureKey = selectedMode === 'contract' ? 'investment_contract' : 'scam_check';
    const allowed = await guardAction(featureKey);
    if (!allowed) return;

    setLoading(true);
    setError(null);
    emitShieldState('scanning');
    try {
      const res = await runCheck(
        selectedMode,
        text,
        imagePayload
          ? { data: imagePayload.data, mimeType: imagePayload.mimeType }
          : undefined
      );
      setResult(res);
      emitShieldState(res.verdict === 'scam' ? 'high_risk' : 'idle');
      await saveCheckSummary(currentUserId, selectedMode, res.verdict, res.risk_score);
    } catch (err: unknown) {
      emitShieldState('idle');
      const code = (err as Error)?.message || '';
      if (code === 'rate_limited') {
        setError('অনেকবার চেক করেছেন, কিছুক্ষণ পরে চেষ্টা করুন');
      } else {
        setError('এই মুহূর্তে যাচাই করা যায়নি। অনুগ্রহ করে আবার চেষ্টা করুন।');
      }
    } finally {
      setLoading(false);
    }
  };

  const isSubmitDisabled = loading || (!text.trim() && !imagePayload);

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.24, ease: 'easeOut' }}
      className="space-y-6"
    >
      {/* HERO COMMAND BANNER: Deep Mesh-Gradient Cyber Intelligence Strip */}
      <div className="relative overflow-hidden rounded-3xl border border-slate-800/80 dark:border-white/[0.1] bg-gradient-to-br from-[#070D1D] via-[#0F1B35] to-[#081523] text-white p-5 sm:p-7 shadow-[0_20px_50px_-12px_rgba(0,0,0,0.5)]">
        {/* Subtle Animated Grid & Ambient Mesh Orbs */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 cyber-grid-overlay opacity-50" />
        <div aria-hidden="true" className="pointer-events-none absolute -top-24 -right-16 w-72 h-72 rounded-full bg-emerald-500/15 blur-3xl" />
        <div aria-hidden="true" className="pointer-events-none absolute -bottom-24 left-1/4 w-72 h-72 rounded-full bg-blue-500/20 blur-3xl" />

        <div className="relative z-10 flex flex-col xl:flex-row xl:items-center justify-between gap-5">
          <div className="space-y-2 max-w-2xl">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-emerald-500/15 text-emerald-300 border border-emerald-400/30 text-[11px] font-bold backdrop-blur-md">
                <Radar className="w-3.5 h-3.5 animate-pulse" />
                <span>লাইভ স্ক্যাম শিল্ড ২.০</span>
              </span>
              <span className="text-xs font-medium text-slate-300">
                বাংলাদেশ ও গ্লোবাল প্রতারণা প্রতিরোধ কমান্ড সেন্টার
              </span>
            </div>
            <h2 className="text-lg sm:text-xl font-bold text-white leading-relaxed">
              টাকা, সঞ্চয়, প্রিমিয়াম বা ভিসার ফি পাঠানোর আগে ৩০ সেকেন্ডে সত্যতা যাচাই করুন
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 xl:flex xl:flex-wrap items-stretch sm:items-center gap-2.5">
            <button
              type="button"
              onClick={() => setSubTab('bkash')}
              data-testid="hero-bkash-btn"
              className="min-h-[42px] px-4 py-2 rounded-xl bg-[#E2136E] hover:bg-[#c80f60] text-white border border-rose-300/35 text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98] transition-all shadow-md"
            >
              <span className="w-5 h-5 rounded-full bg-white p-[1.5px] flex items-center justify-center shrink-0">
                <BkashLogoSvg className="w-full h-full" />
              </span>
              <span className="leading-snug text-center">বিকাশ প্রতারণার হাত থেকে বাঁচুন</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigateHash('#/investor')}
              className="min-h-[42px] px-4 py-2 rounded-xl bg-white hover:bg-slate-100 text-slate-900 text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98] transition-all shadow-md"
            >
              <GoogleLogoSvg className="w-3.5 h-3.5 shrink-0" />
              <span className="leading-snug text-center">ইনভেস্টমেন্ট স্ক্যাম · জিমেইল চেকিং</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigateHash('#/shield')}
              className="min-h-[42px] px-4 py-2 rounded-xl bg-blue-600/90 hover:bg-blue-500 text-white border border-blue-400/30 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer active:scale-[0.98] transition-all"
            >
              <Building2 className="w-3.5 h-3.5 shrink-0" />
              <span>এনজিও, বীমা ও ভিসা শিল্ড</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigateHash('#/seller')}
              className="min-h-[42px] px-4 py-2 rounded-xl bg-emerald-600/90 hover:bg-emerald-500 text-white border border-emerald-400/30 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer active:scale-[0.98] transition-all"
            >
              <ShoppingBag className="w-3.5 h-3.5 shrink-0" />
              <span>পণ্য, খাদ্য ও পোশাক ডেলিভারি যাচাই</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigateHash('#/emergency')}
              className="min-h-[42px] px-4 py-2 rounded-xl bg-red-500/20 hover:bg-red-500/30 text-red-200 border border-red-400/35 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer active:scale-[0.98] transition-all"
            >
              <FileText className="w-3.5 h-3.5 shrink-0" />
              <span>থানায় জিডি জেনারেটর ও ৯৯৯</span>
            </button>
          </div>
        </div>
      </div>

      {/* BENTO QUICK-LAUNCH GRID (6 Tactile Category Cards with Duotone Squircles) */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5">
        <button
          type="button"
          onClick={() => onNavigateHash('#/investor')}
          className="card-soft p-4 text-left border border-blue-500/35 dark:border-blue-400/30 hover:border-blue-500 hover:-translate-y-0.5 transition-all cursor-pointer flex flex-col justify-between gap-3 group"
        >
          <div className="flex items-center justify-between">
            <div className="w-10 h-10 rounded-2xl bg-white dark:bg-white/[0.08] border border-slate-200/80 dark:border-white/10 flex items-center justify-center shadow-xs">
              <GoogleLogoSvg className="w-5 h-5" />
            </div>
            <ArrowRight className="w-4 h-4 text-blue-500 group-hover:translate-x-1 transition-transform" />
          </div>
          <div>
            <p className="text-xs sm:text-sm font-bold text-blue-600 dark:text-sky-300">
              জিমেইল চেকিং
            </p>
            <p className="text-[11px] text-slate-600 dark:text-slate-300 font-medium truncate mt-0.5">
              ইনভেস্টমেন্ট স্ক্যাম যাচাই
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigateHash('#/bkash')}
          data-testid="bento-bkash-card"
          className="card-soft p-4 text-left border border-rose-500/35 dark:border-rose-400/30 hover:border-rose-500 hover:-translate-y-0.5 transition-all cursor-pointer flex flex-col justify-between gap-3 group"
        >
          <div className="flex items-center justify-between">
            <div className="w-10 h-10 rounded-2xl bg-white dark:bg-white/[0.08] border border-rose-200/80 dark:border-rose-400/20 flex items-center justify-center shadow-xs">
              <BkashLogoSvg className="w-6 h-6" />
            </div>
            <ArrowRight className="w-4 h-4 text-[#E2136E] dark:text-rose-400 group-hover:translate-x-1 transition-transform" />
          </div>
          <div>
            <p className="text-xs sm:text-sm font-bold text-[#E2136E] dark:text-rose-300 leading-snug">
              বিকাশ প্রতারণার হাত থেকে বাঁচুন
            </p>
            <p className="text-[11px] text-slate-600 dark:text-slate-300 font-medium truncate mt-0.5">
              নম্বর, SMS ও ১৬২৪৭ সমাধান
            </p>
          </div>
        </button>

        {[
          {
            title: 'এনজিও ও ক্ষুদ্রঋণ',
            sub: 'MRA সনদ ও সঞ্চয় ফাঁদ',
            icon: Building2,
            hash: '#/shield',
            accent:
              'text-blue-600 dark:text-sky-300 bg-blue-500/12 border border-blue-500/20',
          },
          {
            title: 'ইন্স্যুরেন্স ও পলিসি',
            sub: 'IDRA ও বোনাস কল যাচাই',
            icon: Umbrella,
            hash: '#/shield',
            accent:
              'text-emerald-600 dark:text-emerald-300 bg-emerald-500/12 border border-emerald-500/20',
          },
          {
            title: 'প্রবাসী ভিসা ও লোন',
            sub: 'BMET, RL ও পার্সেল',
            icon: Plane,
            hash: '#/shield',
            accent:
              'text-amber-600 dark:text-amber-300 bg-amber-500/12 border border-amber-500/20',
          },
          {
            title: 'জিডি ও জরুরি সাহায্য',
            sub: 'অটো-ড্রাফট ও হেল্পলাইন',
            icon: PhoneCall,
            hash: '#/emergency',
            accent:
              'text-red-600 dark:text-red-300 bg-red-500/12 border border-red-500/20',
          },
        ].map((card) => {
          const Icon = card.icon;
          return (
            <button
              key={card.title}
              type="button"
              onClick={() => onNavigateHash(card.hash)}
              className="card-soft p-4 text-left hover:border-blue-500/50 dark:hover:border-white/20 hover:-translate-y-0.5 transition-all cursor-pointer flex flex-col justify-between gap-3 group"
            >
              <div className="flex items-center justify-between">
                <div className={`w-10 h-10 rounded-2xl flex items-center justify-center ${card.accent}`}>
                  <Icon className="w-4.5 h-4.5" />
                </div>
                <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-blue-500 group-hover:translate-x-1 transition-all" />
              </div>
              <div>
                <p className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
                  {card.title}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                  {card.sub}
                </p>
              </div>
            </button>
          );
        })}
      </div>

      {/* MAIN 12-COLUMN BENTO COMMAND WORKSPACE */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT COLUMN (7 cols): Unified Multimodal Scanner + Consolidated Gmail Tab + AI Result */}
        <div className="lg:col-span-7 space-y-6">
          <div className="relative overflow-hidden card-soft p-5 sm:p-7 space-y-5">
            {/* Active Laser Scanning Beam while loading */}
            {loading && (
              <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-20 overflow-hidden">
                <div className="radar-scan-beam w-full h-24 bg-gradient-to-b from-transparent via-blue-500/20 to-emerald-400/25 border-b border-emerald-400/70 shadow-[0_6px_25px_rgba(16,185,129,0.35)]" />
              </div>
            )}

            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="space-y-1.5">
                <div className="inline-flex items-center gap-2 text-xs font-semibold text-blue-600 dark:text-emerald-400">
                  <span className="w-7 h-7 rounded-xl bg-blue-500/12 dark:bg-emerald-500/15 border border-blue-500/20 dark:border-emerald-500/25 flex items-center justify-center">
                    <Sparkles className="w-3.5 h-3.5" />
                  </span>
                  <span>মাল্টিমোডাল এআই ও প্যাটার্ন স্ক্যানার</span>
                </div>
                <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white pt-0.5 leading-snug">
                  সন্দেহ হলে আগে চেক করুন
                </h1>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
                  মেসেজ, এনজিও ঋণের প্রস্তাব, ইন্স্যুরেন্স রশিদ, ভিসা অফার, স্ক্রিনশট, লিংক বা জিমেইল পেস্ট করুন — সহজ বাংলায় ঝুঁকি ও করণীয় জানুন।
                </p>
              </div>
            </div>

            {/* Unified Segmented Tabs with Sliding layoutId Pill (Includes consolidated Gmail & bKash tabs) */}
            <div
              role="tablist"
              aria-label="ইনপুট ধরন"
              className="flex flex-wrap gap-1.5 p-1.5 rounded-2xl bg-slate-100 dark:bg-white/[0.04] border border-slate-200/80 dark:border-white/[0.08]"
            >
              {[
                { id: 'message' as const, label: 'মেসেজ / প্রস্তাব', icon: MessageSquare },
                { id: 'contract' as const, label: 'বিনিয়োগ চুক্তি', icon: FileText },
                { id: 'screenshot' as const, label: 'স্ক্রিনশট / রশিদ', icon: ImageIcon },
                { id: 'link' as const, label: 'লিংক / নম্বর', icon: Link2 },
                { id: 'gmail' as const, label: 'জিমেইল চেক', isGoogle: true },
                { id: 'bkash' as const, label: 'বিকাশ প্রতারণার হাত থেকে বাঁচুন', isBkash: true },
              ].map((tab) => {
                const active = subTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    data-testid={`check-tab-${tab.id}`}
                    aria-selected={active}
                    onClick={() => {
                      setSubTab(tab.id);
                      if (tab.id === 'contract') {
                        setSelectedMode('contract');
                      } else if (tab.id === 'message' && selectedMode === 'contract') {
                        setSelectedMode('message');
                      }
                    }}
                    className={`relative z-10 flex-auto min-w-fit min-h-[42px] px-3 py-2 rounded-xl text-[11px] sm:text-xs font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer ${
                      active
                        ? tab.isBkash
                          ? 'text-[#E2136E] dark:text-rose-200'
                          : 'text-slate-900 dark:text-white'
                        : tab.isBkash
                          ? 'text-[#E2136E] dark:text-rose-300 hover:bg-rose-500/10'
                          : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="check-scanner-tab-pill"
                        transition={{ type: 'spring', stiffness: 450, damping: 32 }}
                        className={`absolute inset-0 rounded-xl shadow-xs -z-10 ${
                          tab.isBkash
                            ? 'bg-white dark:bg-rose-950/60 border border-rose-500/35'
                            : 'bg-white dark:bg-white/[0.1] border border-slate-200/60 dark:border-white/10'
                        }`}
                      />
                    )}
                    {tab.isGoogle ? (
                      <GoogleLogoSvg className="w-3.5 h-3.5 shrink-0" />
                    ) : tab.isBkash ? (
                      <BkashLogoSvg className="w-4 h-4" />
                    ) : (
                      tab.icon && <tab.icon className="w-3.5 h-3.5 text-blue-600 dark:text-sky-400 shrink-0" />
                    )}
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>

            {subTab === 'gmail' ? (
              <div className="pt-1">
                <GmailInvestorCheckerModule currentUserId={currentUserId} embedded />
              </div>
            ) : subTab === 'bkash' ? (
              <div className="pt-1">
                <BkashShieldScreen
                  currentUserId={currentUserId}
                  onNavigateHash={onNavigateHash}
                  embedded
                />
              </div>
            ) : (
              <>
                {/* Mode Selector Chips */}
                <div className="space-y-2">
                  <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400">
                    যাচাইয়ের খাত নির্বাচন করুন:
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      { id: 'message' as Mode, label: 'সাধারণ মেসেজ/কল' },
                      { id: 'contract' as Mode, label: 'বিনিয়োগ চুক্তি ও মেসেজ (১–১০ স্কোর)' },
                      { id: 'seller' as Mode, label: 'অনলাইন পণ্য, খাদ্য ও পোশাক' },
                      { id: 'ngo' as Mode, label: 'এনজিও ও ক্ষুদ্রঋণ (MRA)' },
                      { id: 'insurance' as Mode, label: 'ইন্স্যুরেন্স (IDRA)' },
                      { id: 'visa' as Mode, label: 'প্রবাসী ভিসা (BMET)' },
                      { id: 'loan_app' as Mode, label: 'লোন অ্যাপ/পার্সেল' },
                      { id: 'investment' as Mode, label: 'ইনভেস্টমেন্ট স্ক্যাম ও জিমেইল চেকিং' },
                    ].map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        data-testid={`check-mode-${m.id}`}
                        onClick={() => {
                          setSelectedMode(m.id);
                          if (m.id === 'contract') {
                            setSubTab('contract');
                          }
                        }}
                        className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all cursor-pointer inline-flex items-center gap-1.5 active:scale-[0.98] ${
                          selectedMode === m.id
                            ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white border-blue-500 shadow-sm shadow-blue-600/20'
                            : 'bg-slate-50 dark:bg-white/[0.03] border-slate-200 dark:border-white/[0.08] text-slate-700 dark:text-slate-300 hover:border-blue-500/40'
                        }`}
                      >
                        {m.id === 'investment' && <GoogleLogoSvg className="w-3.5 h-3.5" />}
                        <span>{m.label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Real-Time Phishing URL & Shortlink Unmasker inside Link Tab */}
                {subTab === 'link' && (
                  <div
                    data-testid="live-url-unmasker"
                    className="p-4 sm:p-5 rounded-2xl bg-slate-50/90 dark:bg-white/[0.03] border border-blue-500/25 dark:border-emerald-500/25 space-y-3.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="w-8 h-8 rounded-xl bg-blue-500/15 text-blue-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                          <Globe className="w-4 h-4" />
                        </span>
                        <div>
                          <h3 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
                            লাইভ ফিশিং লিংক ও শর্টলিংক আনমাস্কার (SSRF নিরাপদ)
                          </h3>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400">
                            নকল bKash/Nagad/MRA ডোমেইন, Punycode ছদ্মবেশ ও শর্টলিংক রিডাইরেক্ট সাথে সাথেই যাচাই করুন
                          </p>
                        </div>
                      </div>
                    </div>

                    <form onSubmit={handleInspectUrl} className="flex flex-col sm:flex-row gap-2.5">
                      <input
                        type="text"
                        value={urlInput}
                        onChange={(e) => setUrlInput(e.target.value)}
                        data-testid="input-url-unmasker"
                        placeholder="যেমন: http://bkash-bonus-bd.xyz/claim অথবা bit.ly/..."
                        className="flex-1 min-h-[42px] px-3.5 rounded-xl bg-white dark:bg-[#070C18] border border-slate-200 dark:border-white/[0.12] text-xs sm:text-sm text-slate-900 dark:text-slate-100"
                      />
                      <button
                        type="submit"
                        disabled={urlLoading || !urlInput.trim()}
                        data-testid="btn-inspect-url"
                        className="min-h-[42px] px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                      >
                        <Globe className="w-3.5 h-3.5" />
                        <span>{urlLoading ? 'লিংক বিশ্লেষণ হচ্ছে...' : 'লাইভ লিংক যাচাই'}</span>
                      </button>
                    </form>

                    {urlError && (
                      <div
                        data-testid="url-unmasker-error"
                        className="p-3 rounded-xl bg-red-500/12 border border-red-500/25 text-xs font-medium text-red-700 dark:text-red-300 flex items-center gap-2"
                      >
                        <AlertTriangle className="w-4 h-4 shrink-0" />
                        <span>{urlError}</span>
                      </div>
                    )}

                    {urlResult && (
                      <div
                        data-testid="url-unmasker-result"
                        className={`p-3.5 rounded-xl border space-y-2.5 text-xs ${
                          urlResult.verdict === 'scam'
                            ? 'bg-red-500/10 border-red-500/35'
                            : urlResult.verdict === 'suspicious'
                              ? 'bg-amber-500/10 border-amber-500/35'
                              : 'bg-emerald-500/10 border-emerald-500/35'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="space-y-0.5 min-w-0">
                            <p
                              className={`font-bold ${
                                urlResult.verdict === 'scam'
                                  ? 'text-red-700 dark:text-red-300'
                                  : urlResult.verdict === 'suspicious'
                                    ? 'text-amber-800 dark:text-amber-300'
                                    : 'text-emerald-700 dark:text-emerald-300'
                              }`}
                            >
                              {urlResult.verdictBn}
                            </p>
                            <p className="font-mono text-[11px] text-slate-600 dark:text-slate-300 break-all">
                              গন্তব্য ডোমেইন: {urlResult.finalHostname || urlResult.hostname} ·{' '}
                              {urlResult.hasHttps ? 'HTTPS সক্রিয়' : 'HTTPS নেই'} ·{' '}
                              {urlResult.dnsResolved ? 'DNS সক্রিয়' : 'DNS পাওয়া যায়নি'}
                            </p>
                          </div>
                          <span className="px-2.5 py-1 rounded-lg bg-slate-900/90 text-white font-mono font-bold shrink-0">
                            {String(urlResult.riskScore10).replace(/\d/g, (d) => '০১২৩৪৫৬৭৮৯'[Number(d)])}/১০
                          </span>
                        </div>

                        <ul className="space-y-1 text-slate-800 dark:text-slate-200">
                          {urlResult.flagsBn.map((flag, i) => (
                            <li key={i} className="flex items-start gap-1.5 leading-relaxed">
                              <AlertTriangle className="w-3.5 h-3.5 text-amber-500 shrink-0 mt-0.5" />
                              <span>{flag}</span>
                            </li>
                          ))}
                        </ul>

                        {urlResult.safeActionsBn.length > 0 && (
                          <div className="pt-1 border-t border-slate-200/60 dark:border-white/[0.08] space-y-1 text-slate-700 dark:text-slate-300">
                            {urlResult.safeActionsBn.map((act, i) => (
                              <p key={i} className="flex items-start gap-1.5">
                                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" />
                                <span>{act}</span>
                              </p>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}

                <form onSubmit={handleRunCheck} className="space-y-4">
                  {/* Drag-and-Drop Glass Screenshot Dropzone */}
                  {(subTab === 'screenshot' ||
                    subTab === 'contract' ||
                    selectedMode === 'contract' ||
                    selectedMode === 'investment' ||
                    imagePayload) && (
                    <div className="space-y-2">
                      <label className="block text-xs font-semibold text-slate-800 dark:text-slate-200">
                        {subTab === 'contract' || selectedMode === 'contract' || selectedMode === 'investment'
                          ? 'সন্দেহজনক বিনিয়োগ চুক্তিপত্র, স্ট্যাম্প পেপার বা মেসেজের স্ক্রিনশট আপলোড করুন (ঐচ্ছিক যদি টেক্সট পেস্ট করেন)'
                          : 'স্ক্রিনশট, রশিদ বা চুক্তিপত্রের ছবি যোগ করুন (সর্বোচ্চ ১২৮০px-এ স্বয়ংক্রিয় রিসাইজ হবে)'}
                      </label>

                      {!imagePayload ? (
                        <div
                          onDragOver={(e) => e.preventDefault()}
                          onDrop={(e) => {
                            e.preventDefault();
                            handleFileChange(e.dataTransfer.files?.[0]);
                          }}
                          onClick={() => fileInputRef.current?.click()}
                          className="p-5 rounded-2xl border-2 border-dashed border-slate-300 dark:border-white/15 bg-slate-50/70 dark:bg-white/[0.02] hover:border-blue-500 dark:hover:border-emerald-400/60 text-center space-y-2 cursor-pointer transition-all group"
                        >
                          <div className="w-11 h-11 rounded-2xl bg-blue-500/12 text-blue-600 dark:text-sky-400 border border-blue-500/20 flex items-center justify-center mx-auto group-hover:scale-105 transition-transform">
                            <Upload className="w-5 h-5" />
                          </div>
                          <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                            চুক্তিপত্র বা মেসেজের স্ক্রিনশট আপলোড করতে ট্যাপ করুন বা টেনে আনুন
                          </p>
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            JPG, PNG বা WEBP ফরম্যাট
                          </p>
                        </div>
                      ) : (
                        <div className="p-3 rounded-2xl bg-slate-50 dark:bg-white/[0.04] border border-slate-200 dark:border-white/[0.1] flex items-center justify-between gap-3">
                          <div className="flex items-center gap-3 min-w-0">
                            <img
                              src={imagePayload.previewUrl}
                              alt="স্ক্রিনশট প্রিভিউ"
                              className="w-14 h-14 object-cover rounded-xl border border-slate-200 dark:border-white/10 shrink-0"
                            />
                            <div className="min-w-0">
                              <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                                {imagePayload.name}
                              </p>
                              <p className="text-[11px] text-emerald-600 dark:text-emerald-400">
                                যাচাইয়ের জন্য প্রস্তুত
                              </p>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => setImagePayload(null)}
                            aria-label="ছবি সরান"
                            className="min-w-[40px] min-h-[40px] rounded-xl hover:bg-slate-200/70 dark:hover:bg-white/10 flex items-center justify-center text-slate-500 dark:text-slate-400 cursor-pointer"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Always-mounted file input */}
                  <input
                    ref={fileInputRef}
                    data-testid="check-file-input"
                    type="file"
                    accept="image/*"
                    onChange={(e) => {
                      handleFileChange(e.target.files?.[0]);
                      e.target.value = '';
                    }}
                    className="hidden"
                  />

                  {/* Glass Terminal Textarea with 8000 char counter */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <label htmlFor="check-input-textarea" className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                        {subTab === 'link'
                          ? 'সন্দেহজনক লিংক, পেজ বা নম্বরের বিবরণ লিখুন'
                          : subTab === 'contract' || selectedMode === 'contract'
                            ? 'সন্দেহজনক বিনিয়োগ চুক্তির শর্ত বা মেসেজ এখানে পেস্ট করুন'
                            : 'মেসেজ, এনজিও/বীমা শর্ত বা প্রস্তাবের বিস্তারিত লিখুন'}
                      </label>
                      <span className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                        {text.length} / 8000
                      </span>
                    </div>
                    <textarea
                      id="check-input-textarea"
                      rows={subTab === 'screenshot' ? 3 : 5}
                      maxLength={8000}
                      value={text}
                      onChange={(e) => setText(e.target.value)}
                      placeholder={
                        subTab === 'link'
                          ? 'যেমন: https://bkash-offer-bd.xyz অথবা 017XXXXXXXX নম্বর থেকে আসা প্রস্তাব...'
                          : subTab === 'contract' || selectedMode === 'contract'
                            ? 'এখানে সন্দেহজনক বিনিয়োগ চুক্তিপত্র, ৩০০ টাকার নন-জুডিশিয়াল স্ট্যাম্পের শর্ত, লাভের গ্যারান্টি বা হোয়াটসঅ্যাপ মেসেজ পেস্ট করুন — তাৎক্ষণিক ১ থেকে ১০ ঝুঁকি স্কোর ও বাংলা ব্যাখ্যা পাবেন...'
                            : 'এখানে সন্দেহজনক SMS, বিনিয়োগ প্রস্তাব, এনজিও ঋণের শর্ত, ইন্স্যুরেন্স বোনাস কল বা ভিসার মেসেজ পেস্ট করুন...'
                      }
                      className="w-full p-4 rounded-2xl border border-slate-200 dark:border-white/[0.1] bg-white dark:bg-[#070C18] text-base text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500 dark:focus:ring-emerald-500/60 leading-relaxed"
                    />
                  </div>

                  {error && (
                    <div className="p-3.5 rounded-xl bg-red-500/10 border border-red-500/25 flex items-center justify-between gap-3">
                      <span className="text-xs font-medium text-red-700 dark:text-red-300">{error}</span>
                      <button
                        type="button"
                        onClick={() => handleRunCheck()}
                        className="text-xs font-semibold text-red-700 dark:text-red-300 underline shrink-0 cursor-pointer"
                      >
                        আবার চেষ্টা করুন
                      </button>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-200 dark:border-white/[0.1] bg-slate-50 dark:bg-white/[0.04] hover:bg-blue-50 dark:hover:bg-white/[0.08] text-xs font-semibold text-slate-800 dark:text-slate-200 inline-flex items-center gap-1.5 cursor-pointer active:scale-[0.98] transition-all"
                    >
                      <ImageIcon className="w-4 h-4 text-blue-600 dark:text-sky-400" />
                      <span>{imagePayload ? 'স্ক্রিনশট পরিবর্তন করুন' : 'স্ক্রিনশট যুক্ত করুন'}</span>
                    </button>

                    <button
                      type="submit"
                      data-testid="check-submit-btn"
                      disabled={isSubmitDisabled}
                      className="flex-1 sm:flex-initial min-w-[220px] min-h-[48px] px-6 py-3 rounded-xl bg-gradient-to-r from-emerald-500 to-blue-600 hover:from-emerald-400 hover:to-blue-500 disabled:from-slate-300 disabled:to-slate-300 dark:disabled:from-white/10 dark:disabled:to-white/10 disabled:text-slate-500 text-white text-sm font-semibold shadow-lg shadow-blue-600/20 disabled:shadow-none active:scale-[0.98] transition-all inline-flex items-center justify-center gap-2 cursor-pointer disabled:cursor-not-allowed"
                    >
                      {loading ? (
                        <>
                          <RefreshCw className="w-4 h-4 animate-spin" />
                          <span>ঝুঁকি স্কোর তৈরি হচ্ছে...</span>
                        </>
                      ) : (
                        <>
                          <ShieldCheck className="w-4 h-4" />
                          <span>ঝুঁকি স্কোর (১–১০) ও বাংলা ব্যাখ্যা দেখুন</span>
                        </>
                      )}
                    </button>
                  </div>
                </form>
              </>
            )}
          </div>

          {/* Skeleton Loader with Rotating Bengali Status */}
          {loading && subTab !== 'gmail' && subTab !== 'bkash' && (
            <div className="card-soft p-6 space-y-4 animate-pulse" aria-live="polite">
              <div className="flex items-center gap-4">
                <div className="w-20 h-20 rounded-full bg-slate-200 dark:bg-white/[0.08]" />
                <div className="flex-1 space-y-2.5">
                  <div className="h-4 w-40 rounded-full bg-blue-500/20" />
                  <p className="text-sm font-medium text-blue-600 dark:text-sky-300">
                    {LOADING_MESSAGES[loadingStep]}
                  </p>
                  <div className="h-3 w-3/4 rounded-full bg-slate-200 dark:bg-white/[0.06]" />
                </div>
              </div>
              <div className="space-y-2 pt-2">
                <div className="h-10 w-full rounded-xl bg-slate-100 dark:bg-white/[0.04]" />
                <div className="h-10 w-full rounded-xl bg-slate-100 dark:bg-white/[0.04]" />
              </div>
            </div>
          )}

          {/* AI Check Result Card */}
          {!loading && result && subTab !== 'gmail' && subTab !== 'bkash' && (
            <ResultCard
              result={result}
              onReset={() => {
                setResult(null);
                setText('');
                setImagePayload(null);
                emitShieldState('idle');
              }}
              onReportNavigate={() => onNavigateHash('#/report/new')}
            />
          )}
        </div>

        {/* RIGHT COLUMN (5 cols): Live Analytics Sparklines + Official Regulatory Directory + Live Threat Radar */}
        <div className="lg:col-span-5 space-y-6">
          <CheckHistoryChart uid={currentUserId} />

          {/* Official Bangladesh Regulatory Verification Directory */}
          <div className="card-soft p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-2 border-b border-slate-200/80 dark:border-white/[0.08] pb-3.5">
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  সরকারি লাইসেন্স ও নিবন্ধন যাচাই ডিরেক্টরি
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  এনজিও, বীমা, ভিসা ও আর্থিক প্রতিষ্ঠানের অফিসিয়াল ডাটাবেস
                </p>
              </div>
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-500/12 border border-emerald-500/25 text-emerald-700 dark:text-emerald-300 text-[11px] font-bold shrink-0">
                <BadgeCheck className="w-3.5 h-3.5" />
                <span>অফিসিয়াল</span>
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {REGULATORY_DIRECTORY.map((reg) => (
                <a
                  key={reg.code}
                  href={reg.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="p-3.5 rounded-2xl bg-slate-50/80 dark:bg-white/[0.03] border border-slate-200/80 dark:border-white/[0.08] hover:border-blue-500/50 dark:hover:border-emerald-400/40 hover:-translate-y-0.5 transition-all flex flex-col justify-between gap-2 group"
                >
                  <div className="flex items-center justify-between">
                    <span className={`px-2 py-0.5 rounded-md text-xs font-mono font-bold border ${reg.accent}`}>
                      {reg.code}
                    </span>
                    <ExternalLink className="w-3.5 h-3.5 text-slate-400 group-hover:text-blue-500 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-slate-900 dark:text-white">{reg.titleBn}</p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                      {reg.orgBn}
                    </p>
                  </div>
                </a>
              ))}
            </div>
          </div>

          {/* Live Threat Radar Preview Card (Real-time WebSocket + Firestore + Sector Advisories) */}
          <div data-testid="live-threat-radar-card" className="card-soft p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="w-8 h-8 rounded-xl bg-red-500/12 border border-red-500/25 text-red-600 dark:text-red-400 flex items-center justify-center">
                  <Radar className="w-4 h-4 animate-pulse" />
                </span>
                <div>
                  <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                    চলমান শীর্ষ প্রতারণা সতর্কতা
                  </h3>
                  <p className="text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold">
                    রিয়েল-টাইম রাডার ·{' '}
                    {String(liveWatchers).replace(/\d/g, (d) => '০১২৩৪৫৬৭৮৯'[Number(d)])} জন সক্রিয়
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onNavigateHash('#/emergency')}
                className="text-xs font-semibold text-blue-600 dark:text-sky-300 hover:underline cursor-pointer"
              >
                সব দেখুন →
              </button>
            </div>

            <div className="space-y-3">
              {wsRadarEvents.slice(0, 2).map((ev) => (
                <div
                  key={ev.id}
                  className="p-3.5 rounded-2xl bg-red-500/10 border border-red-500/30 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold text-red-600 dark:text-red-300">
                      {ev.categoryBn}
                    </span>
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-red-600 text-white text-[10px] font-bold">
                      <span className="w-1.5 h-1.5 rounded-full bg-white animate-ping" />
                      <span>লাইভ অ্যালার্ট</span>
                    </span>
                  </div>
                  <p className="text-xs font-bold text-slate-900 dark:text-white leading-snug">
                    {ev.titleBn}
                  </p>
                  <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
                    {ev.subtitleBn}
                  </p>
                </div>
              ))}

              {liveReports.slice(0, 2).map((rep) => (
                <div
                  key={rep.id}
                  className="p-3.5 rounded-2xl bg-amber-500/10 dark:bg-amber-500/[0.07] border border-amber-500/25 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold text-amber-700 dark:text-amber-300">
                      {CATEGORY_LABELS_BN[rep.category] || rep.category}
                    </span>
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-500/15 border border-emerald-500/25 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                      <span>কমিউনিটি ডাটাবেস</span>
                    </span>
                  </div>
                  <p className="text-xs font-bold text-slate-900 dark:text-white leading-snug font-mono">
                    {rep.identifierDisplay}
                  </p>
                  <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed line-clamp-2">
                    {rep.description}
                  </p>
                </div>
              ))}

              {LIVE_SCAM_RADAR_ALERTS.slice(
                0,
                Math.max(1, 3 - Math.min(2, wsRadarEvents.length) - Math.min(1, liveReports.length))
              ).map((item) => (
                <div
                  key={item.id}
                  className="p-3.5 rounded-2xl bg-slate-50/80 dark:bg-white/[0.03] border border-slate-200/80 dark:border-white/[0.08] space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold text-red-600 dark:text-red-300">
                      {item.sectorBn}
                    </span>
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-red-500/12 border border-red-500/25 text-[11px] font-mono font-bold text-red-700 dark:text-red-300">
                      <span className="w-1.5 h-1.5 rounded-full bg-red-500 animate-ping" />
                      <span>{item.trendPctBn}</span>
                    </span>
                  </div>
                  <p className="text-xs font-bold text-slate-900 dark:text-white leading-snug">
                    {item.titleBn}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                    {item.verifyRuleBn}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </motion.div>
  );
};
