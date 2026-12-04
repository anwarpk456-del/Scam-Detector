import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import {
  AlertTriangle,
  CheckCircle2,
  HelpCircle,
  ShieldAlert,
  Share2,
  RotateCcw,
  Flag,
  MessageCircle,
  Lock,
} from 'lucide-react';
import type { CheckResult, Verdict } from '../lib/ai';
import { RadialRiskGauge } from './RadialRiskGauge';

interface ResultCardProps {
  result: CheckResult;
  onReset: () => void;
  onReportNavigate?: () => void;
}

const VERDICT_CONFIG: Record<
  Verdict,
  {
    label: string;
    boxClass: string;
    textClass: string;
    pillClass: string;
    icon: React.FC<{ className?: string }>;
  }
> = {
  scam: {
    label: 'উচ্চ ঝুঁকি (প্রতারণার জোরালো লক্ষণ)',
    boxClass: 'bg-red-500/10 border-red-500/25',
    textClass: 'text-red-700 dark:text-red-300',
    pillClass: 'bg-red-500/15 text-red-700 dark:text-red-300 border-red-500/30',
    icon: ShieldAlert,
  },
  suspicious: {
    label: 'সন্দেহজনক (সতর্কতা জরুরি)',
    boxClass: 'bg-amber-500/10 border-amber-500/25',
    textClass: 'text-amber-700 dark:text-amber-300',
    pillClass: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30',
    icon: AlertTriangle,
  },
  low_risk: {
    label: 'ঝুঁকি তুলনামূলক কম (তবু যাচাই করুন)',
    boxClass: 'bg-emerald-500/10 border-emerald-500/25',
    textClass: 'text-emerald-700 dark:text-emerald-300',
    pillClass: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30',
    icon: CheckCircle2,
  },
  unclear: {
    label: 'বোঝা যাচ্ছে না (আরও তথ্য প্রয়োজন)',
    boxClass: 'bg-slate-500/10 border-slate-500/25',
    textClass: 'text-slate-700 dark:text-slate-300',
    pillClass: 'bg-slate-500/15 text-slate-700 dark:text-slate-300 border-slate-500/30',
    icon: HelpCircle,
  },
};

const CONFIDENCE_LABELS: Record<'low' | 'medium' | 'high', string> = {
  high: 'উচ্চ আস্থা',
  medium: 'মাঝারি আস্থা',
  low: 'কম তথ্যভিত্তিক আস্থা',
};

export const ResultCard: React.FC<ResultCardProps> = ({
  result,
  onReset,
  onReportNavigate,
}) => {
  const [displayScore, setDisplayScore] = useState(0);
  const cfg = VERDICT_CONFIG[result.verdict] || VERDICT_CONFIG.unclear;
  const Icon = cfg.icon;

  useEffect(() => {
    const target = Math.max(0, Math.min(100, Math.round(result.risk_score)));
    const duration = 360;
    const startTime = performance.now();

    let rafId = 0;
    const step = (now: number) => {
      const progress = Math.min(1, (now - startTime) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplayScore(Math.round(target * eased));
      if (progress < 1) {
        rafId = requestAnimationFrame(step);
      }
    };
    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [result.risk_score]);

  const score10 = Math.max(
    1,
    Math.min(10, Math.round(result.risk_score_10 || Math.round(result.risk_score / 10)))
  );
  const toBengaliDigits = (n: number) =>
    String(n).replace(/\d/g, (d) => '০১২৩৪৫৬৭৮৯'[Number(d)] ?? d);

  const shareText = `স্ক্যাম চেক ফলাফল: ${cfg.label} (ঝুঁকি স্কোর ${toBengaliDigits(score10)}/১০) — ${result.justification_bn || result.short_summary}`;
  const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(shareText)}`;
  const messengerUrl = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(
    window.location.origin
  )}&quote=${encodeURIComponent(shareText)}`;

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.26, ease: 'easeOut' }}
      className="card-soft p-5 sm:p-7 space-y-6"
      data-testid="ai-result-card"
    >
      {/* Top Row: Animated Radial Risk Gauge + 1-10 Risk Score Meter + Verdict + Summary */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-6 pb-5 border-b border-slate-200/80 dark:border-white/[0.08]">
        <RadialRiskGauge
          score100={result.risk_score}
          score10={score10}
          displayScore100={displayScore}
          verdict={result.verdict}
        />

        <div className="flex-1 space-y-3 text-center sm:text-left">
          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 text-xs">
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border font-bold ${cfg.pillClass}`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{cfg.label}</span>
            </span>
            <span className="text-slate-500 dark:text-slate-400 font-medium px-2 py-0.5 rounded-md bg-slate-100 dark:bg-white/[0.05]">
              {CONFIDENCE_LABELS[result.confidence] || CONFIDENCE_LABELS.medium}
            </span>
          </div>

          {/* 1-10 Visual Risk Scale Meter */}
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
              <span className="font-semibold text-slate-900 dark:text-slate-100">
                তাৎক্ষণিক ঝুঁকি স্কোর (১–১০ স্কেল):{' '}
                <strong className={cfg.textClass}>{toBengaliDigits(score10)} / ১০</strong>
              </span>
              <span>১ = কম ঝুঁকি · ১০ = সর্বোচ্চ ঝুঁকি</span>
            </div>
            <div
              className="grid grid-cols-10 gap-1"
              role="meter"
              aria-label="ঝুঁকি স্কোর ১ থেকে ১০"
              aria-valuemin={1}
              aria-valuemax={10}
              aria-valuenow={score10}
            >
              {Array.from({ length: 10 }, (_, idx) => {
                const stepVal = idx + 1;
                const filled = stepVal <= score10;
                const barColor =
                  stepVal >= 8
                    ? '#EF4444'
                    : stepVal >= 5
                      ? '#F59E0B'
                      : '#10B981';
                return (
                  <div
                    key={stepVal}
                    className={`h-2.5 rounded-sm transition-all ${
                      !filled ? 'bg-slate-200 dark:bg-white/[0.08]' : ''
                    }`}
                    style={filled ? { backgroundColor: barColor } : undefined}
                  />
                );
              })}
            </div>
          </div>

          <p className="text-base text-slate-900 dark:text-slate-100 font-semibold leading-relaxed">
            {result.short_summary}
          </p>
        </div>
      </div>

      {/* Bengali Justification Box */}
      {result.justification_bn && (
        <div
          data-testid="result-justification-bn"
          className={`p-4 rounded-2xl border space-y-1.5 ${cfg.boxClass}`}
        >
          <p className={`text-xs font-bold flex items-center gap-1.5 ${cfg.textClass}`}>
            <Icon className="w-4 h-4 shrink-0" />
            <span>
              ঝুঁকি স্কোরের কারণ ও ব্যাখ্যা ({toBengaliDigits(score10)}/১০ কেন দেওয়া হলো):
            </span>
          </p>
          <p className="text-sm text-slate-900 dark:text-slate-100 leading-relaxed">
            {result.justification_bn}
          </p>
        </div>
      )}

      {/* Gentle prompt if needs_more_info */}
      {result.needs_more_info.length > 0 && (
        <div className="p-4 rounded-2xl bg-blue-500/10 border border-blue-500/25 space-y-1.5">
          <p className="text-xs font-semibold text-blue-700 dark:text-sky-300">
            আরও নিশ্চিত হতে নিচের তথ্যগুলো যোগ করতে পারেন:
          </p>
          <ul className="space-y-1 text-sm text-slate-900 dark:text-slate-100 leading-relaxed">
            {result.needs_more_info.map((info, i) => (
              <li key={i} className="flex items-start gap-2">
                <span className="text-blue-500 font-semibold">•</span>
                <span>{info}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Staggered Lists: Red Flags, Do Now, Don't Do */}
      <div className="space-y-4">
        {result.red_flags.length > 0 && (
          <div className="space-y-2.5">
            <h3 className="text-sm font-bold text-red-700 dark:text-red-300">
              কেন সন্দেহজনক ({toBengaliDigits(result.red_flags.length)}টি লক্ষণ)
            </h3>
            <ul className="space-y-2">
              {result.red_flags.map((flag, idx) => (
                <motion.li
                  key={idx}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: idx * 0.04, duration: 0.2, ease: 'easeOut' }}
                  className="p-3.5 rounded-xl bg-red-500/10 border border-red-500/20 text-sm text-slate-900 dark:text-slate-100 flex items-start gap-2.5 leading-relaxed"
                >
                  <span className="text-red-600 dark:text-red-400 font-bold tabular-nums shrink-0">
                    {toBengaliDigits(idx + 1)}.
                  </span>
                  <span>{flag}</span>
                </motion.li>
              ))}
            </ul>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {result.do_now.length > 0 && (
            <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/25 space-y-2">
              <h3 className="text-sm font-bold text-emerald-700 dark:text-emerald-300">
                এখনই যা করবেন
              </h3>
              <ul className="space-y-1.5 text-sm text-slate-900 dark:text-slate-100 leading-relaxed">
                {result.do_now.map((item, idx) => (
                  <motion.li
                    key={idx}
                    initial={{ opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: idx * 0.04, duration: 0.2 }}
                    className="flex items-start gap-2"
                  >
                    <span className="text-emerald-600 dark:text-emerald-400 font-bold">✓</span>
                    <span>{item}</span>
                  </motion.li>
                ))}
              </ul>
            </div>
          )}

          {result.dont_do.length > 0 && (
            <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/25 space-y-2">
              <h3 className="text-sm font-bold text-amber-700 dark:text-amber-300">
                যা করবেন না
              </h3>
              <ul className="space-y-1.5 text-sm text-slate-900 dark:text-slate-100 leading-relaxed">
                {result.dont_do.map((item, idx) => (
                  <motion.li
                    key={idx}
                    initial={{ opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: idx * 0.04, duration: 0.2 }}
                    className="flex items-start gap-2"
                  >
                    <span className="text-red-600 dark:text-red-400 font-bold">✕</span>
                    <span>{item}</span>
                  </motion.li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>

      {/* Soft Banner for Scam / Suspicious linking to #/report/new */}
      {(result.verdict === 'scam' || result.verdict === 'suspicious') && (
        <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/25 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-0.5">
            <p className="text-sm font-bold text-amber-700 dark:text-amber-300">
              অন্যদের সতর্ক করতে চান?
            </p>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              আপনার কাছে লেনদেন বা কথোপকথনের প্রমাণ থাকলে কমিউনিটি ডাটাবেসে রিপোর্ট জমা দিতে পারেন।
            </p>
          </div>
          <a
            href="#/report/new"
            onClick={(e) => {
              if (onReportNavigate) {
                e.preventDefault();
                onReportNavigate();
              }
            }}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-white dark:bg-white/[0.06] border border-slate-200 dark:border-white/[0.1] text-xs font-semibold text-slate-900 dark:text-white hover:border-amber-500/40 inline-flex items-center justify-center gap-1.5 shrink-0 active:scale-[0.98] transition-all"
          >
            <Flag className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
            <span>রিপোর্ট জমা দিন</span>
          </a>
        </div>
      )}

      {/* Share & Reset Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-200/80 dark:border-white/[0.08]">
        <div className="flex flex-wrap items-center gap-2">
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[44px] px-3.5 py-2 rounded-xl bg-emerald-500/12 border border-emerald-500/25 text-emerald-700 dark:text-emerald-300 text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-emerald-500/20 active:scale-[0.98] transition-all"
          >
            <MessageCircle className="w-4 h-4" />
            <span>WhatsApp শেয়ার</span>
          </a>
          <a
            href={messengerUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[44px] px-3.5 py-2 rounded-xl bg-blue-500/12 border border-blue-500/25 text-blue-700 dark:text-sky-300 text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-blue-500/20 active:scale-[0.98] transition-all"
          >
            <Share2 className="w-4 h-4" />
            <span>Messenger শেয়ার</span>
          </a>
        </div>

        <button
          type="button"
          onClick={onReset}
          className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-200 dark:border-white/[0.1] bg-white dark:bg-white/[0.05] hover:bg-slate-50 dark:hover:bg-white/[0.08] text-xs font-semibold text-slate-900 dark:text-white inline-flex items-center gap-1.5 cursor-pointer active:scale-[0.98] transition-all"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>আবার চেক করুন</span>
        </button>
      </div>

      {/* Mandatory Footer Disclaimers */}
      <div className="pt-3 border-t border-slate-200/80 dark:border-white/[0.08] space-y-1 text-xs text-slate-500 dark:text-slate-400">
        <p className="leading-relaxed">
          এটি AI-এর অনুমান, আইনি বা আর্থিক পরামর্শ নয়। টাকা পাঠানোর আগে অফিসিয়াল চ্যানেলে যাচাই করুন।
        </p>
        <p className="inline-flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400 font-medium">
          <Lock className="w-3.5 h-3.5" />
          <span>আপনার মেসেজ সংরক্ষণ করা হয় না।</span>
        </p>
      </div>
    </motion.div>
  );
};
