import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  ScanSearch,
  Upload,
  X,
  ShieldAlert,
  ShieldCheck,
  AlertTriangle,
  Phone,
  Link2,
  FileSearch,
  CheckCircle2,
  Ban,
  ArrowRight,
  ClipboardPaste,
  ExternalLink,
  RefreshCw,
  Flag,
  Globe,
  Lock,
  Sparkles,
} from 'lucide-react';
import { resizeImageToBase64 } from '../lib/identifier';
import { saveCheckSummary } from '../lib/db';
import { useSubscription } from '../lib/SubscriptionContext';
import { emitShieldState } from './BrandShieldLogo';
import type { MessageXRayReport } from '../utils/messageXRayEngine';

interface MessageXRayScreenProps {
  currentUserId?: string | null;
  onNavigateHash: (hash: string) => void;
}

const BN_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];
const toBn = (v: string | number) =>
  String(v).replace(/\d/g, (d) => BN_DIGITS[Number(d)] ?? d);

export const MessageXRayScreen: React.FC<MessageXRayScreenProps> = ({
  currentUserId,
  onNavigateHash,
}) => {
  const { guardAction } = useSubscription();
  const [imagePayload, setImagePayload] = useState<{
    data: string;
    mimeType: string;
    previewUrl: string;
    name: string;
  } | null>(null);
  const [rawText, setRawText] = useState('');
  const [senderHint, setSenderHint] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loadingStep, setLoadingStep] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [report, setReport] = useState<MessageXRayReport | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const SCAN_STEPS = [
    'স্ক্রিনশট থেকে প্রেরকের নম্বর, টাকার অঙ্ক ও লিংক পিক্সেল-বাই-পিক্সেল পড়া হচ্ছে...',
    'প্রেরকের সিম অপারেটর ও অফিসিয়াল Sender ID যাচাই করা হচ্ছে...',
    'শর্টলিংক ও URL-এর আসল গন্তব্য, রিডাইরেক্ট চেইন ও DNS লাইভ ট্রেস করা হচ্ছে...',
    'হাইপার-অ্যাকুরেট ফরেনসিক রিপোর্ট ও ক্লিক-নিরাপত্তা রায় তৈরি হচ্ছে...',
  ];

  useEffect(() => {
    if (!loading) {
      setLoadingStep(0);
      return;
    }
    const timer = setInterval(() => {
      setLoadingStep((prev) => (prev + 1) % SCAN_STEPS.length);
    }, 1500);
    return () => clearInterval(timer);
  }, [loading]);

  const processImageFile = async (file?: File | null) => {
    if (!file) return;
    setError(null);
    if (!file.type.startsWith('image/')) {
      setError('অনুগ্রহ করে শুধুমাত্র ছবি বা স্ক্রিনশট (JPG, PNG, WEBP) আপলোড করুন।');
      return;
    }
    try {
      const processed = await resizeImageToBase64(file);
      setImagePayload({
        ...processed,
        name: file.name || 'pasted-screenshot.png',
      });
    } catch {
      setError('স্ক্রিনশটটি প্রসেস করা যায়নি। অনুগ্রহ করে অন্য একটি পরিষ্কার ছবি দিন।');
    }
  };

  // Support direct Ctrl+V screenshot paste anywhere on this screen
  useEffect(() => {
    const handleWindowPaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (let i = 0; i < items.length; i++) {
        const item = items[i];
        if (item.type && item.type.startsWith('image/')) {
          const file = item.getAsFile();
          if (file) {
            e.preventDefault();
            void processImageFile(file);
            return;
          }
        }
      }
    };
    window.addEventListener('paste', handleWindowPaste);
    return () => window.removeEventListener('paste', handleWindowPaste);
  }, []);

  const handleRunXRay = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!imagePayload && !rawText.trim()) {
      setError('অনুগ্রহ করে সন্দেহজনক মেসেজের একটি স্ক্রিনশট দিন অথবা মেসেজের লেখাটি পেস্ট করুন।');
      return;
    }

    const allowed = await guardAction('unusual_message_xray');
    if (!allowed) return;

    setLoading(true);
    setReport(null);
    emitShieldState('scanning');

    try {
      const resp = await fetch('/api/forensic-message-xray', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: imagePayload?.data || '',
          imageMimeType: imagePayload?.mimeType || 'image/jpeg',
          rawText: rawText.trim(),
          senderHint: senderHint.trim(),
        }),
      });
      const json = (await resp.json().catch(() => ({}))) as {
        report?: MessageXRayReport;
        messageBn?: string;
      };

      if (!resp.ok || !json.report) {
        emitShieldState('idle');
        setError(
          json.messageBn ||
            'মেসেজ ফরেনসিক বিশ্লেষণ সম্পন্ন করা যায়নি। অনুগ্রহ করে আবার চেষ্টা করুন।'
        );
        return;
      }

      setReport(json.report);
      emitShieldState(json.report.overallVerdict === 'scam' ? 'high_risk' : 'idle');
      await saveCheckSummary(
        currentUserId,
        'message',
        json.report.overallVerdict,
        json.report.overallRiskScore
      );
    } catch {
      emitShieldState('idle');
      setError('সার্ভারের সাথে সংযোগ করতে সমস্যা হয়েছে। অনুগ্রহ করে আবার চেষ্টা করুন।');
    } finally {
      setLoading(false);
    }
  };

  const verdictStyle =
    report?.overallVerdict === 'scam'
      ? {
          border: 'border-red-500/45',
          bg: 'bg-red-500/[0.08]',
          badge: 'bg-red-600 text-white',
          text: 'text-red-700 dark:text-red-300',
        }
      : report?.overallVerdict === 'suspicious'
        ? {
            border: 'border-amber-500/45',
            bg: 'bg-amber-500/[0.08]',
            badge: 'bg-amber-600 text-white',
            text: 'text-amber-700 dark:text-amber-300',
          }
        : {
            border: 'border-emerald-500/45',
            bg: 'bg-emerald-500/[0.08]',
            badge: 'bg-emerald-600 text-white',
            text: 'text-emerald-700 dark:text-emerald-300',
          };

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, ease: 'easeOut' }}
      className="space-y-6"
      data-testid="message-xray-screen"
    >
      {/* HERO HEADER */}
      <div className="card-soft p-5 sm:p-7 border border-blue-500/25 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex items-center gap-2 text-xs font-bold text-blue-600 dark:text-sky-400">
            <span className="w-8 h-8 rounded-xl bg-blue-500/15 border border-blue-500/30 flex items-center justify-center">
              <ScanSearch className="w-4.5 h-4.5" />
            </span>
            <span>অপরিচিত মেসেজ, SMS ও শর্টলিংক ফরেনসিক এক্স-রে</span>
          </div>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-500/12 border border-emerald-500/25 text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
            <Sparkles className="w-3.5 h-3.5" />
            <span>রিয়েল-টাইম OCR + লাইভ URL রিডাইরেক্ট ট্রেস</span>
          </span>
        </div>

        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white leading-snug">
          ফোনে আসা অপরিচিত মেসেজের স্ক্রিনশট দিয়ে সবকিছু যাচাই করুন
        </h1>
        <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 max-w-3xl leading-relaxed">
          হঠাৎ ফোনে আসা <strong className="text-slate-800 dark:text-slate-200">"Your account credited ৳2,000.00! Withdraw now: ln.run/..."</strong> কিংবা যেকোনো অপরিচিত SMS, WhatsApp বা নোটিফিকেশনের স্ক্রিনশট আপলোড বা পেস্ট (<kbd className="px-1.5 py-0.5 rounded bg-slate-200 dark:bg-white/10 font-mono text-[11px]">Ctrl+V</kbd>) করুন। আমাদের এক্স-রে ইঞ্জিন প্রেরকের নম্বরটি আসল কিনা, মেসেজটি কিসের প্রেক্ষিতে এসেছে এবং লিংকটিতে ক্লিক করলে কী বিপদ হতে পারে তা রিয়েল-টাইমে বের করে দেবে।
        </p>
      </div>

      {/* UPLOAD + INPUT FORM */}
      <form
        onSubmit={handleRunXRay}
        className="card-soft p-5 sm:p-7 border border-slate-200/80 dark:border-white/[0.09] space-y-5"
      >
        {/* Screenshot Upload / Drag-Drop / Paste Zone */}
        <div className="space-y-2">
          <label className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center justify-between gap-2">
            <span>১. সন্দেহজনক মেসেজের স্ক্রিনশট আপলোড বা পেস্ট করুন (Ctrl+V)</span>
            {imagePayload && (
              <button
                type="button"
                onClick={() => {
                  setImagePayload(null);
                  if (fileInputRef.current) fileInputRef.current.value = '';
                }}
                className="text-xs font-bold text-red-600 dark:text-red-400 hover:underline inline-flex items-center gap-1 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
                <span>ছবি সরান</span>
              </button>
            )}
          </label>

          <div
            data-testid="xray-dropzone"
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              const file = e.dataTransfer.files?.[0];
              if (file) void processImageFile(file);
            }}
            className={`relative rounded-2xl border-2 border-dashed p-5 sm:p-6 transition-all text-center ${
              isDragging
                ? 'border-blue-500 bg-blue-500/10'
                : imagePayload
                  ? 'border-emerald-500/45 bg-emerald-500/[0.04]'
                  : 'border-slate-300 dark:border-white/[0.15] bg-slate-50/70 dark:bg-white/[0.02] hover:border-blue-500/50'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              data-testid="xray-file-input"
              onChange={(e) => void processImageFile(e.target.files?.[0])}
              className="hidden"
            />

            {imagePayload ? (
              <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
                <img
                  src={imagePayload.previewUrl}
                  alt="আপলোডকৃত মেসেজ স্ক্রিনশট"
                  className="max-h-44 rounded-xl border border-slate-200 dark:border-white/15 object-contain shadow-md bg-white"
                />
                <div className="text-left space-y-2">
                  <p className="text-xs font-extrabold text-emerald-700 dark:text-emerald-300 flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4" />
                    <span>স্ক্রিনশট সংযুক্ত হয়েছে</span>
                  </p>
                  <p className="text-xs text-slate-600 dark:text-slate-400 font-mono break-all">
                    {imagePayload.name}
                  </p>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-white dark:bg-white/[0.06] border border-slate-200 dark:border-white/[0.12] text-xs font-bold text-slate-800 dark:text-slate-200 hover:border-blue-500/40 cursor-pointer"
                  >
                    অন্য স্ক্রিনশট পরিবর্তন করুন
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-3 py-2">
                <div className="w-12 h-12 mx-auto rounded-2xl bg-blue-500/12 border border-blue-500/25 text-blue-600 dark:text-sky-400 flex items-center justify-center">
                  <Upload className="w-5 h-5" />
                </div>
                <div className="space-y-1">
                  <p className="text-sm font-extrabold text-slate-900 dark:text-white">
                    SMS, নোটিফিকেশন, WhatsApp বা Messenger-এর স্ক্রিনশট এখানে দিন
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    JPG, PNG বা WEBP ছবি সিলেক্ট করুন, ড্র্যাগ করে ছাড়ুন অথবা সরাসরি ক্লিপবোর্ড থেকে Ctrl+V পেস্ট করুন
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="min-h-[42px] px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold inline-flex items-center gap-2 cursor-pointer"
                  >
                    <Upload className="w-4 h-4" />
                    <span>গ্যালারি / ফাইল থেকে স্ক্রিনশট নিন</span>
                  </button>
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    <ClipboardPaste className="w-3.5 h-3.5" />
                    <span>অথবা Ctrl+V দিয়ে পেস্ট করুন</span>
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Optional Text + Sender Fields */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="space-y-1.5">
            <label
              htmlFor="xray-sender-input"
              className="text-xs font-bold text-slate-700 dark:text-slate-300 block"
            >
              ২. প্রেরকের নম্বর / আইডি (ঐচ্ছিক — স্ক্রিনশট থেকে অটো পড়বে)
            </label>
            <input
              id="xray-sender-input"
              type="text"
              value={senderHint}
              onChange={(e) => setSenderHint(e.target.value)}
              placeholder="যেমন: 01736-915054 বা bKash"
              data-testid="xray-sender-input"
              className="w-full min-h-[46px] px-3.5 py-2.5 rounded-xl bg-white dark:bg-[#070D1B] border border-slate-300 dark:border-white/[0.12] text-sm font-mono text-slate-900 dark:text-white focus:outline-none focus:border-blue-500"
            />
          </div>

          <div className="lg:col-span-2 space-y-1.5">
            <label
              htmlFor="xray-text-input"
              className="text-xs font-bold text-slate-700 dark:text-slate-300 block"
            >
              ৩. অতিরিক্ত মেসেজ টেক্সট বা লিংক (ঐচ্ছিক — শুধু স্ক্রিনশট দিলেও চলবে)
            </label>
            <textarea
              id="xray-text-input"
              rows={2}
              value={rawText}
              onChange={(e) => setRawText(e.target.value)}
              placeholder="যেমন: Your account credited ৳2,000.00! Withdraw now: ln.run/AYQud"
              data-testid="xray-text-input"
              className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-[#070D1B] border border-slate-300 dark:border-white/[0.12] text-sm text-slate-900 dark:text-white focus:outline-none focus:border-blue-500"
            />
          </div>
        </div>

        {error && (
          <div
            role="alert"
            data-testid="xray-error-alert"
            className="p-3.5 rounded-xl bg-red-500/12 border border-red-500/30 text-xs font-semibold text-red-700 dark:text-red-300 flex items-start gap-2"
          >
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <button
            type="submit"
            disabled={loading || (!imagePayload && !rawText.trim())}
            data-testid="btn-run-xray"
            className="min-h-[50px] px-6 py-3 rounded-xl bg-gradient-to-r from-blue-600 to-emerald-600 hover:from-blue-500 hover:to-emerald-500 disabled:opacity-55 text-white text-sm font-extrabold inline-flex items-center justify-center gap-2 shadow-lg shadow-blue-600/20 cursor-pointer active:scale-[0.98] transition-all"
          >
            {loading ? (
              <>
                <RefreshCw className="w-4 h-4 animate-spin" />
                <span>এক্স-রে ফরেনসিক চলছে...</span>
              </>
            ) : (
              <>
                <ScanSearch className="w-4.5 h-4.5" />
                <span>হাইপার-অ্যাকুরেট এক্স-রে স্ক্যান চালান</span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>

          {loading && (
            <p className="text-xs font-semibold text-blue-600 dark:text-sky-300 animate-pulse">
              {SCAN_STEPS[loadingStep]}
            </p>
          )}
        </div>
      </form>

      {/* FORENSIC X-RAY RESULT DASHBOARD */}
      {report && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25 }}
          data-testid="xray-result-panel"
          className="space-y-5"
        >
          {/* MASTER VERDICT & CLICK-SAFETY BANNER */}
          <div className={`card-soft p-5 sm:p-6 border-2 ${verdictStyle.border} ${verdictStyle.bg} space-y-4`}>
            <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className={`px-3 py-1 rounded-lg text-xs font-extrabold inline-flex items-center gap-1.5 ${verdictStyle.badge}`}>
                    {report.clickAdviceVerdict === 'do_not_click' ? (
                      <Ban className="w-3.5 h-3.5" />
                    ) : report.clickAdviceVerdict === 'caution' ? (
                      <AlertTriangle className="w-3.5 h-3.5" />
                    ) : (
                      <ShieldCheck className="w-3.5 h-3.5" />
                    )}
                    <span>
                      {report.clickAdviceVerdict === 'do_not_click'
                        ? 'ক্লিক করবেন না — চরম ঝুঁকিপূর্ণ স্ক্যাম!'
                        : report.clickAdviceVerdict === 'caution'
                          ? 'সন্দেহজনক — যাচাই ছাড়া ক্লিক করবেন না'
                          : 'তুলনামূলক কম ঝুঁকি'}
                    </span>
                  </span>
                  <span className="px-2.5 py-1 rounded-lg bg-white/80 dark:bg-white/[0.08] border border-slate-200 dark:border-white/[0.12] text-xs font-bold text-slate-700 dark:text-slate-200">
                    মাধ্যম: {report.detectedChannelBn}
                  </span>
                  {report.timestampText && (
                    <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                      সময়: {report.timestampText}
                    </span>
                  )}
                </div>

                <h2 className={`text-xl sm:text-2xl font-extrabold leading-snug ${verdictStyle.text}`}>
                  {report.overallHeadlineBn}
                </h2>
                <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
                  {report.clickAdviceBn}
                </p>
              </div>

              {/* Risk Gauge */}
              <div className="rounded-2xl bg-white/90 dark:bg-[#080E1C] border border-slate-200 dark:border-white/[0.12] px-5 py-3.5 text-center shrink-0 min-w-[140px]">
                <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                  ফরেনসিক ঝুঁকি স্কোর
                </p>
                <p
                  data-testid="xray-risk-score"
                  className={`font-mono tabular-nums text-3xl font-black mt-0.5 ${verdictStyle.text}`}
                >
                  {toBn(report.overallRiskScore)}/১০০
                </p>
                <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                  স্তর: {toBn(report.overallRiskScore10)}/১০
                </p>
              </div>
            </div>

            {/* Verbatim Extracted Text from Screenshot */}
            <div className="rounded-xl bg-white/85 dark:bg-[#070D1B] border border-slate-200/90 dark:border-white/[0.1] p-3.5 space-y-1">
              <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                স্ক্রিনশট থেকে শনাক্তকৃত হুবহু মেসেজ টেক্সট:
              </p>
              <p
                data-testid="xray-extracted-text"
                className="text-xs sm:text-sm font-mono text-slate-900 dark:text-slate-100 whitespace-pre-wrap break-words"
              >
                {report.extractedText}
              </p>
            </div>
          </div>

          {/* 3-PILLAR FORENSIC GRID: SENDER + OFFER + URL */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* PILLAR 1: SENDER PHONE / ID AUTHENTICITY */}
            <div
              data-testid="xray-sender-card"
              className="card-soft p-5 border border-slate-200/80 dark:border-white/[0.09] space-y-3.5"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span
                    className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                      report.senderReport.verdictLevel === 'high_risk'
                        ? 'bg-red-500/15 text-red-600 dark:text-red-400 border border-red-500/30'
                        : 'bg-blue-500/15 text-blue-600 dark:text-sky-400 border border-blue-500/30'
                    }`}
                  >
                    <Phone className="w-4.5 h-4.5" />
                  </span>
                  <div>
                    <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                      ১. প্রেরকের ফোন নম্বর ও পরিচয় যাচাই
                    </p>
                    <h3 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white">
                      {report.senderReport.headlineBn}
                    </h3>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5 text-xs">
                <div className="rounded-xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200/70 dark:border-white/[0.07] p-3">
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">প্রেরক নম্বর / আইডি</p>
                  <p className="font-mono font-extrabold text-slate-900 dark:text-white mt-0.5 break-all">
                    {report.senderReport.rawSender}
                  </p>
                </div>
                <div className="rounded-xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200/70 dark:border-white/[0.07] p-3">
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">অপারেটর / ধরন</p>
                  <p className="font-bold text-slate-900 dark:text-white mt-0.5">
                    {report.senderReport.operatorBn}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span
                  className={`px-2.5 py-1 rounded-lg font-bold ${
                    report.senderReport.isOfficialChannel
                      ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30'
                      : 'bg-red-500/15 text-red-700 dark:text-red-300 border border-red-500/30'
                  }`}
                >
                  {report.senderReport.isOfficialChannel
                    ? 'পরিচিত অফিসিয়াল আইডি'
                    : 'অফিশিয়াল ব্যাংক / বিকাশ Sender ID নয়'}
                </span>
                {report.communityReportCount > 0 && (
                  <span className="px-2.5 py-1 rounded-lg bg-rose-500/15 text-rose-700 dark:text-rose-300 border border-rose-500/30 font-bold">
                    লাইভ রাডারে {toBn(report.communityReportCount)}টি সতর্কতা মিলেছে
                  </span>
                )}
              </div>

              <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                {report.senderReport.explanationBn}
              </p>

              {report.senderReport.flagsBn.length > 0 && (
                <ul className="space-y-1.5 text-xs text-red-700 dark:text-red-300">
                  {report.senderReport.flagsBn.map((f, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* PILLAR 2: OFFER & ORIGIN FORENSICS */}
            <div
              data-testid="xray-offer-card"
              className="card-soft p-5 border border-slate-200/80 dark:border-white/[0.09] space-y-3.5"
            >
              <div className="flex items-center gap-2.5">
                <span className="w-9 h-9 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30 flex items-center justify-center shrink-0">
                  <FileSearch className="w-4.5 h-4.5" />
                </span>
                <div>
                  <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                    ২. প্রস্তাবনা যাচাই ও কিসের প্রেক্ষিতে এসেছে
                  </p>
                  <h3 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white">
                    {report.offerReport.campaignTypeBn}
                  </h3>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span
                  className={`px-2.5 py-1 rounded-lg font-bold ${
                    report.offerReport.isAuthenticOffer
                      ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30'
                      : 'bg-red-500/15 text-red-700 dark:text-red-300 border border-red-500/30'
                  }`}
                >
                  {report.offerReport.isAuthenticOffer
                    ? 'প্রাথমিকভাবে স্বাভাবিক প্রস্তাবনা'
                    : 'ভুয়া / প্রতারণামূলক প্রস্তাবনা'}
                </span>
                {report.offerReport.claimedAmount && (
                  <span className="px-2.5 py-1 rounded-lg bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-500/30 font-mono font-bold">
                    প্রলোভনের অঙ্ক: {report.offerReport.claimedAmount}
                  </span>
                )}
              </div>

              <div className="rounded-xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200/70 dark:border-white/[0.07] p-3.5 space-y-1">
                <p className="text-[11px] font-bold text-blue-600 dark:text-sky-400">
                  কিসের প্রেক্ষিতে এই ধরনের মেসেজ ফোনে আসে?
                </p>
                <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                  {report.offerReport.whyThisMessageArrivesBn}
                </p>
              </div>

              {report.offerReport.flagsBn.length > 0 && (
                <ul className="space-y-1.5 text-xs text-slate-700 dark:text-slate-300">
                  {report.offerReport.flagsBn.map((flag, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <ShieldAlert className="w-3.5 h-3.5 text-rose-500 shrink-0 mt-0.5" />
                      <span>{flag}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          {/* PILLAR 3: URL / SHORTLINK LIVE UNMASKER & REDIRECT CHAIN */}
          <div
            data-testid="xray-url-section"
            className="card-soft p-5 sm:p-6 border border-slate-200/80 dark:border-white/[0.09] space-y-4"
          >
            <div className="flex items-center gap-2.5">
              <span className="w-9 h-9 rounded-xl bg-rose-500/15 text-rose-600 dark:text-rose-400 border border-rose-500/30 flex items-center justify-center shrink-0">
                <Link2 className="w-4.5 h-4.5" />
              </span>
              <div>
                <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                  ৩. URL / শর্টলিংক এক্স-রে ও ক্লিক-নিরাপত্তা যাচাই
                </p>
                <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                  মেসেজে থাকা লিংকটি আসল নাকি ক্লিক করলে বিপদ?
                </h3>
              </div>
            </div>

            {report.urlReports.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                এই মেসেজ বা স্ক্রিনশটে কোনো ওয়েব লিংক (URL) পাওয়া যায়নি।
              </p>
            ) : (
              <div className="space-y-4">
                {report.urlReports.map((urlItem, idx) => (
                  <div
                    key={`${urlItem.rawUrl}-${idx}`}
                    data-testid="xray-url-card"
                    className={`rounded-2xl border p-4 space-y-3 ${
                      urlItem.clickSafety === 'do_not_click'
                        ? 'border-red-500/40 bg-red-500/[0.05]'
                        : urlItem.clickSafety === 'caution'
                          ? 'border-amber-500/40 bg-amber-500/[0.05]'
                          : 'border-emerald-500/40 bg-emerald-500/[0.05]'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-sm font-extrabold text-slate-900 dark:text-white break-all">
                          {urlItem.rawUrl}
                        </span>
                        {urlItem.isShortener && (
                          <span className="px-2 py-0.5 rounded-md bg-rose-600 text-white text-[10px] font-extrabold">
                            গোপন শর্টলিংক ({urlItem.hostname})
                          </span>
                        )}
                        {urlItem.isApkDownload && (
                          <span className="px-2 py-0.5 rounded-md bg-red-700 text-white text-[10px] font-extrabold">
                            ক্ষতিকর APK ফাইল!
                          </span>
                        )}
                      </div>
                      <span className="font-mono tabular-nums text-xs font-extrabold px-2.5 py-1 rounded-lg bg-white/80 dark:bg-white/[0.08] text-red-700 dark:text-red-300">
                        ঝুঁকি: {toBn(urlItem.riskScore)}/১০০
                      </span>
                    </div>

                    <p className="text-xs sm:text-sm font-extrabold text-red-700 dark:text-red-300">
                      {urlItem.clickSafetyBn}
                    </p>
                    <p className="text-xs text-slate-700 dark:text-slate-300">
                      {urlItem.originSummaryBn}
                    </p>

                    {/* Live Technical Telemetry */}
                    <div className="flex flex-wrap gap-2 text-[11px]">
                      <span className="px-2.5 py-1 rounded-lg bg-white dark:bg-white/[0.05] border border-slate-200 dark:border-white/[0.1] inline-flex items-center gap-1 font-semibold">
                        <Globe className="w-3 h-3 text-blue-500" />
                        <span>
                          DNS:{' '}
                          {urlItem.dnsResolved === true
                            ? 'সক্রিয় (Live)'
                            : urlItem.dnsResolved === false
                              ? 'অকার্যকর / বন্ধ'
                              : 'অজানা'}
                        </span>
                      </span>
                      <span className="px-2.5 py-1 rounded-lg bg-white dark:bg-white/[0.05] border border-slate-200 dark:border-white/[0.1] inline-flex items-center gap-1 font-semibold">
                        <Lock className="w-3 h-3 text-emerald-500" />
                        <span>HTTPS: {urlItem.hasHttps ? 'চালু' : 'নেই'}</span>
                      </span>
                      {urlItem.finalHostname && (
                        <span className="px-2.5 py-1 rounded-lg bg-white dark:bg-white/[0.05] border border-slate-200 dark:border-white/[0.1] font-mono font-semibold">
                          চূড়ান্ত ডোমেইন: {urlItem.finalHostname}
                        </span>
                      )}
                      {urlItem.pageTitle && (
                        <span className="px-2.5 py-1 rounded-lg bg-white dark:bg-white/[0.05] border border-slate-200 dark:border-white/[0.1] font-semibold">
                          পেজ টাইটেল: {urlItem.pageTitle}
                        </span>
                      )}
                    </div>

                    {/* Redirect Chain */}
                    {urlItem.redirectChain.length > 0 && (
                      <div className="rounded-xl bg-white/80 dark:bg-[#070D1B] border border-slate-200/80 dark:border-white/[0.08] p-3 space-y-1.5">
                        <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                          লাইভ রিডাইরেক্ট পাথ (Redirect Chain — মোট {toBn(urlItem.redirectChain.length)} ধাপ):
                        </p>
                        <ol className="space-y-1 text-xs font-mono text-slate-800 dark:text-slate-200 break-all">
                          {urlItem.redirectChain.map((hop, hopIdx) => (
                            <li key={`${hop}-${hopIdx}`} className="flex items-start gap-2">
                              <span className="px-1.5 py-0.5 rounded bg-slate-200 dark:bg-white/[0.1] text-[10px] font-bold shrink-0">
                                ধাপ {toBn(hopIdx + 1)}
                              </span>
                              <span>{hop}</span>
                            </li>
                          ))}
                        </ol>
                      </div>
                    )}

                    {urlItem.flagsBn.length > 0 && (
                      <ul className="space-y-1 text-xs text-slate-700 dark:text-slate-300">
                        {urlItem.flagsBn.map((fl, fIdx) => (
                          <li key={fIdx} className="flex items-start gap-2">
                            <ExternalLink className="w-3.5 h-3.5 text-rose-500 shrink-0 mt-0.5" />
                            <span>{fl}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* PILLAR 4: SAFE ACTIONS & COMMUNITY REPORT CTA */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="card-soft p-5 border border-emerald-500/25 space-y-3">
              <h3 className="text-sm font-extrabold text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4" />
                <span>এখনই আপনার করণীয়</span>
              </h3>
              <ul className="space-y-2 text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                {report.immediateActionsBn.map((act, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">
                      {toBn(idx + 1)}.
                    </span>
                    <span>{act}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="card-soft p-5 border border-red-500/25 space-y-3 flex flex-col justify-between">
              <div className="space-y-3">
                <h3 className="text-sm font-extrabold text-red-700 dark:text-red-300 flex items-center gap-2">
                  <Ban className="w-4 h-4" />
                  <span>ভুলেও যা করবেন না</span>
                </h3>
                <ul className="space-y-2 text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                  {report.dontDoBn.map((d, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span className="font-mono font-bold text-red-600 dark:text-red-400">
                        ✕
                      </span>
                      <span>{d}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="pt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => onNavigateHash('#/report/new')}
                  className="min-h-[42px] px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold inline-flex items-center gap-2 cursor-pointer"
                >
                  <Flag className="w-3.5 h-3.5" />
                  <span>অন্যদের বাঁচাতে এই নম্বর/লিংক রিপোর্ট করুন</span>
                </button>
              </div>
            </div>
          </div>
        </motion.div>
      )}
    </motion.div>
  );
};
