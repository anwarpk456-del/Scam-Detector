import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Crown,
  Sparkles,
  Lock,
  CheckCircle2,
  X,
  ArrowRight,
  CreditCard,
  Copy,
  Check,
  ShieldCheck,
  Zap,
  Infinity as InfinityIcon,
  CalendarClock,
  Receipt,
  AlertTriangle,
} from 'lucide-react';
import {
  BILLING_CYCLE_INFO,
  PAYMENT_METHODS,
  PLAN_CATALOG,
  getPlanPriceBdt,
  type BillingCycle,
  type PaymentMethod,
} from '../utils/subscriptionEngine';
import type { SubscriptionOrderRecord } from '../lib/subscriptionStore';
import { useSubscription } from '../lib/SubscriptionContext';
import { BkashLogoSvg } from './BkashShieldScreen';

const BN_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];

function toBnDigits(value: string | number): string {
  return String(value).replace(/\d/g, (d) => BN_DIGITS[Number(d)] ?? d);
}

function formatBdt(amount: number): string {
  return `৳${toBnDigits(amount.toLocaleString('en-US'))}`;
}

function formatExpiryDateBn(iso: string | null): string {
  if (!iso) return 'সীমিত ফ্রি প্ল্যান';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'সক্রিয়';
  try {
    return d.toLocaleDateString('bn-BD', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  } catch {
    return d.toISOString().slice(0, 10);
  }
}

export const HeaderQuotaPill: React.FC<{ onOpenPricing: () => void }> = ({ onOpenPricing }) => {
  const { subscription } = useSubscription();
  const planTier = subscription?.planTier ?? 'premium';
  const monthlyLimit = subscription?.monthlyLimit ?? null;
  const remaining = subscription?.remaining ?? null;

  const isExhausted = planTier !== 'free' && monthlyLimit !== null && remaining !== null && remaining <= 0;
  const isLow = planTier !== 'free' && monthlyLimit !== null && remaining !== null && remaining <= 2;

  const badgeTone =
    planTier === 'premium'
      ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/35 hover:bg-emerald-500/20'
      : planTier === 'free'
        ? 'bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/40 hover:bg-amber-500/25'
        : isExhausted
          ? 'bg-red-500/15 text-red-700 dark:text-red-300 border-red-500/40 hover:bg-red-500/25'
          : isLow
            ? 'bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/35 hover:bg-amber-500/25'
            : 'bg-blue-500/15 text-blue-700 dark:text-sky-300 border-blue-500/35 hover:bg-blue-500/20';

  const statusText =
    planTier === 'premium'
      ? 'প্রিমিয়াম · সীমাহীন'
      : planTier === 'pro'
        ? `প্রো · ${toBnDigits(remaining ?? 0)}/${toBnDigits(monthlyLimit ?? 15)}`
        : 'ফ্রি · ভিজিট মোড';

  const compactStatusText =
    planTier === 'premium'
      ? 'প্রিমিয়াম'
      : planTier === 'pro'
        ? `প্রো ${toBnDigits(remaining ?? 0)}/${toBnDigits(monthlyLimit ?? 15)}`
        : 'ফ্রি মোড';

  return (
    <button
      type="button"
      onClick={onOpenPricing}
      data-testid="header-quota-pill"
      className={`min-h-[38px] px-2 sm:px-3 py-1.5 rounded-xl border text-[11px] sm:text-xs font-bold inline-flex items-center gap-1 sm:gap-1.5 cursor-pointer active:scale-[0.98] transition-all whitespace-nowrap shrink-0 ${badgeTone}`}
    >
      <Crown className="w-3.5 h-3.5 shrink-0" />
      <span className="font-mono tabular-nums sm:hidden">{compactStatusText}</span>
      <span className="font-mono tabular-nums hidden sm:inline">{statusText}</span>
      {planTier !== 'premium' && (
        <span className="hidden md:inline px-1.5 py-0.5 rounded-md bg-blue-600 text-white text-[10px] font-bold">
          আপডেট
        </span>
      )}
    </button>
  );
};

export const UpgradeInterceptModal: React.FC = () => {
  const { interceptState, dismissIntercept, openPricing } = useSubscription();

  return (
    <AnimatePresence>
      {interceptState && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-md"
          role="dialog"
          aria-modal="true"
          aria-labelledby="upgrade-intercept-title"
          data-testid="upgrade-intercept-modal"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ duration: 0.2, ease: 'easeOut' }}
            className="w-full max-w-lg rounded-3xl bg-white dark:bg-[#0B1222] border border-slate-200 dark:border-white/[0.12] shadow-2xl overflow-hidden"
          >
            {/* Header Strip */}
            <div className="p-5 sm:p-6 bg-gradient-to-br from-rose-500/12 via-amber-500/8 to-blue-500/10 border-b border-slate-200/80 dark:border-white/[0.08] flex items-start justify-between gap-3">
              <div className="flex items-start gap-3.5 min-w-0">
                <div className="w-11 h-11 rounded-2xl bg-rose-500/15 border border-rose-500/30 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
                  <Lock className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-rose-600 dark:text-rose-400">
                    <AlertTriangle className="w-3.5 h-3.5" />
                    <span>কাজটি মাঝপথে আটকে দেওয়া হয়েছে</span>
                  </span>
                  <h2
                    id="upgrade-intercept-title"
                    className="text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white leading-snug mt-0.5"
                  >
                    {interceptState.gate.titleBn}
                  </h2>
                </div>
              </div>
              <button
                type="button"
                onClick={dismissIntercept}
                aria-label="বন্ধ করুন"
                className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-white/[0.06] text-slate-500 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white flex items-center justify-center shrink-0 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Body */}
            <div className="p-5 sm:p-6 space-y-5">
              {/* Blocked Feature Context & Quota Meter */}
              <div className="rounded-2xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200/80 dark:border-white/[0.08] p-4 space-y-3">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="text-slate-500 dark:text-slate-400 font-medium">
                    অনুরোধকৃত টুল:
                  </span>
                  <span className="font-bold text-slate-900 dark:text-white text-right">
                    {interceptState.featureLabelBn}
                  </span>
                </div>

                {interceptState.gate.featureLimit ? (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-500 dark:text-slate-400">
                        প্রো প্ল্যানের এই টুলের সীমিত কোটা
                      </span>
                      <span className="font-mono tabular-nums font-bold text-rose-600 dark:text-rose-400">
                        {toBnDigits(interceptState.gate.featureUsed ?? interceptState.gate.featureLimit)}{' '}
                        / {toBnDigits(interceptState.gate.featureLimit)} ব্যবহৃত
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-200 dark:bg-white/[0.08] overflow-hidden">
                      <div className="h-full rounded-full bg-gradient-to-r from-amber-500 to-rose-500 w-full" />
                    </div>
                  </div>
                ) : interceptState.gate.monthlyLimit !== null && interceptState.gate.monthlyLimit > 0 ? (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-500 dark:text-slate-400">মাসিক ব্যবহারের কোটা</span>
                      <span className="font-mono tabular-nums font-bold text-rose-600 dark:text-rose-400">
                        {toBnDigits(interceptState.gate.usedCount)} /{' '}
                        {toBnDigits(interceptState.gate.monthlyLimit)} ব্যবহৃত
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-200 dark:bg-white/[0.08] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-amber-500 to-rose-500"
                        style={{
                          width: `${Math.min(
                            100,
                            Math.round(
                              (interceptState.gate.usedCount /
                                Math.max(1, interceptState.gate.monthlyLimit)) *
                                100
                            )
                          )}%`,
                        }}
                      />
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-500 dark:text-slate-400">বর্তমান স্তর</span>
                    <span className="font-bold text-amber-600 dark:text-amber-400">
                      ফ্রি (শুধুমাত্র ভিজিট মোড — সব টুল লকড)
                    </span>
                  </div>
                )}

                <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                  {interceptState.gate.messageBn}
                </p>
              </div>

              {/* Quick Pro vs Premium Comparison Preview */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => openPricing('pro')}
                  className="text-left p-3.5 rounded-2xl border border-blue-500/35 bg-blue-500/[0.06] hover:bg-blue-500/[0.12] transition-all cursor-pointer space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-xs font-extrabold text-blue-700 dark:text-sky-300">
                      প্রো (Pro)
                    </span>
                    <span className="font-mono tabular-nums text-sm font-extrabold text-slate-900 dark:text-white">
                      ৳১৪৯/মাস
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-snug">
                    বিকাশ অ্যাকশন + মাসে ৩টি ট্রু কলার, ৩টি জিমেইল ও মোট ১৫টি চেক।
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => openPricing('premium')}
                  className="text-left p-3.5 rounded-2xl border border-emerald-500/40 bg-emerald-500/[0.07] hover:bg-emerald-500/[0.14] transition-all cursor-pointer space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-xs font-extrabold text-emerald-700 dark:text-emerald-300 inline-flex items-center gap-1">
                      <Crown className="w-3.5 h-3.5" />
                      অল-ইন-ওয়ান (Max)
                    </span>
                    <span className="font-mono tabular-nums text-sm font-extrabold text-slate-900 dark:text-white">
                      ৳৪৯৯/মাস
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-snug">
                    গ্রাউন্ড ও হাইপার লেভেলে সবকিছু সীমাহীন (আনলিমিটেড ট্রু কলারসহ)।
                  </p>
                </button>
              </div>

              {/* Payment Method Trust Strip */}
              <div className="flex items-center justify-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                <span className="inline-flex items-center gap-1 font-semibold text-[#E2136E] dark:text-rose-300">
                  <BkashLogoSvg className="w-4 h-4" />
                  বিকাশ
                </span>
                <span>·</span>
                <span className="font-semibold text-amber-600 dark:text-amber-400">নগদ</span>
                <span>·</span>
                <span className="font-semibold text-purple-600 dark:text-purple-400">রকেট</span>
                <span>·</span>
                <span className="font-semibold text-blue-600 dark:text-sky-400">কার্ড পেমেন্ট</span>
              </div>

              {/* Action Buttons */}
              <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => openPricing(interceptState.gate.recommendedPlan)}
                  data-testid="intercept-upgrade-btn"
                  className="flex-1 min-h-[48px] px-5 py-3 rounded-xl bg-gradient-to-r from-blue-600 to-emerald-600 hover:from-blue-500 hover:to-emerald-500 text-white text-sm font-extrabold inline-flex items-center justify-center gap-2 shadow-lg shadow-blue-600/20 cursor-pointer active:scale-[0.98] transition-all"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>আপডেট করুন — প্রো ও প্রিমিয়াম দেখুন</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={dismissIntercept}
                  className="min-h-[48px] px-4 py-3 rounded-xl bg-slate-100 dark:bg-white/[0.06] hover:bg-slate-200 dark:hover:bg-white/[0.1] text-slate-700 dark:text-slate-300 text-xs font-bold cursor-pointer"
                >
                  পরে করব
                </button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

const COMPARISON_ROWS = [
  {
    label: 'অ্যাপ ভিজিট ও বিকাশ প্রতারণার ধরন জানা',
    free: 'শুধু ভিজিট ও গাইড',
    pro: 'সম্পূর্ণ সক্রিয়',
    premium: 'সম্পূর্ণ সক্রিয়',
  },
  {
    label: 'বিকাশ নম্বর যাচাই, রিকভারি অ্যাকশন ও ১৬২৪৭/জিডি',
    free: 'লকড (নেই)',
    pro: 'সক্রিয় (মাসে ১৫টির কোটায়)',
    premium: 'সীমাহীন (Unlimited)',
  },
  {
    label: 'কলার আইডি শিল্ড (Beyond Truecaller)',
    free: 'লকড (নেই)',
    pro: 'সীমিত (মাসে ৩টি কল)',
    premium: 'সীমাহীন হাইপার-লেভেল',
  },
  {
    label: 'জিমেইল OSINT ও ডেটা ব্রিচ ফরেনসিক',
    free: 'লকড (নেই)',
    pro: 'সীমিত (মাসে ৩টি জিমেইল)',
    premium: 'সীমাহীন (Unlimited)',
  },
  {
    label: 'অপরিচিত SMS ও স্ক্রিনশট এক্স-রে + শর্টলিংক আনমাস্কার',
    free: 'লকড (নেই)',
    pro: 'সক্রিয় (মাসে ১৫টির কোটায়)',
    premium: 'সীমাহীন (Unlimited)',
  },
  {
    label: 'বিনিয়োগ চুক্তি, এনজিও (MRA), বীমা ও সেলার অডিট',
    free: 'লকড (নেই)',
    pro: 'সক্রিয় (মাসে ১৫টির কোটায়)',
    premium: 'সীমাহীন + PDF রিপোর্ট',
  },
  {
    label: 'ফ্যামিলি শিল্ড (৫ সদস্য) ও বিজনেস ট্রাস্ট ব্যাজ',
    free: 'নেই',
    pro: 'নেই',
    premium: 'সম্পূর্ণ সক্রিয়',
  },
];

export const PricingAndPaymentScreen: React.FC<{
  onNavigateHash: (hash: string) => void;
}> = ({ onNavigateHash }) => {
  const {
    subscription,
    preselectedPlan,
    setPreselectedPlan,
    submitCheckout,
    toggleClientPaywallMode,
  } = useSubscription();
  const [billingCycle, setBillingCycle] = useState<BillingCycle>('monthly');
  const [selectedPlan, setSelectedPlan] = useState<'pro' | 'premium'>(preselectedPlan);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('bkash');
  const [senderNumber, setSenderNumber] = useState<string>('');
  const [trxId, setTrxId] = useState<string>('');
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [togglingMode, setTogglingMode] = useState<boolean>(false);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [completedOrder, setCompletedOrder] = useState<SubscriptionOrderRecord | null>(null);
  const [copiedAccount, setCopiedAccount] = useState<boolean>(false);
  const checkoutRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setSelectedPlan(preselectedPlan);
  }, [preselectedPlan]);

  const currentTier = subscription?.planTier ?? 'premium';
  const currentLimit = subscription?.monthlyLimit ?? null;
  const currentUsed = subscription?.usedCount ?? 0;
  const currentRemaining = subscription?.remaining ?? null;
  const payableAmount = getPlanPriceBdt(selectedPlan, billingCycle);
  const activePaymentInfo =
    PAYMENT_METHODS.find((m) => m.id === paymentMethod) || PAYMENT_METHODS[0];

  const handleChooseTier = (tier: 'pro' | 'premium') => {
    setSelectedPlan(tier);
    setPreselectedPlan(tier);
    setCheckoutError(null);
    setCompletedOrder(null);
    setTimeout(() => {
      checkoutRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  };

  const handleCopyAccount = async () => {
    try {
      await navigator.clipboard.writeText(activePaymentInfo.accountNumber);
      setCopiedAccount(true);
      setTimeout(() => setCopiedAccount(false), 1800);
    } catch {
      setCopiedAccount(false);
    }
  };

  const handleConfirmPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    setCheckoutError(null);
    setSubmitting(true);
    try {
      const res = await submitCheckout({
        planTier: selectedPlan,
        billingCycle,
        paymentMethod,
        senderNumber,
        trxId,
      });
      setCompletedOrder(res.order);
      setTrxId('');
    } catch (err: unknown) {
      setCheckoutError(
        (err as Error)?.message || 'পেমেন্ট যাচাই করতে সমস্যা হয়েছে। আবার চেষ্টা করুন।'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const renderPaymentMethodIcon = (methodId: PaymentMethod) => {
    if (methodId === 'bkash') {
      return (
        <span className="w-8 h-8 rounded-xl bg-white border border-rose-500/25 p-1 flex items-center justify-center shrink-0">
          <BkashLogoSvg className="w-full h-full" />
        </span>
      );
    }
    if (methodId === 'nagad') {
      return (
        <span className="w-8 h-8 rounded-xl bg-[#F6921E]/15 border border-[#F6921E]/35 text-[#D97706] dark:text-[#FBBF24] text-[11px] font-black flex items-center justify-center shrink-0">
          নগদ
        </span>
      );
    }
    if (methodId === 'rocket') {
      return (
        <span className="w-8 h-8 rounded-xl bg-[#8C3494]/15 border border-[#8C3494]/35 text-[#8C3494] dark:text-purple-300 text-[10px] font-black flex items-center justify-center shrink-0">
          রকেট
        </span>
      );
    }
    return (
      <span className="w-8 h-8 rounded-xl bg-blue-500/15 border border-blue-500/35 text-blue-600 dark:text-sky-300 flex items-center justify-center shrink-0">
        <CreditCard className="w-4 h-4" />
      </span>
    );
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, ease: 'easeOut' }}
      className="space-y-6"
      data-testid="pricing-screen"
    >
      {/* Top Active Plan & Quota Summary Strip */}
      <div className="card-soft p-5 sm:p-6 border border-slate-200/80 dark:border-white/[0.09] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-2 text-xs font-bold text-blue-600 dark:text-sky-400">
            <Crown className="w-4 h-4" />
            <span>সাবস্ক্রিপশন প্ল্যান ও পেমেন্ট সেন্টার</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            প্রো ও প্রিমিয়াম প্ল্যানে আপডেট করুন
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 max-w-2xl">
            বিকাশ প্রতারণা যাচাই, ফিশিং লিংক আনমাস্কার, জিমেইল ফরেনসিক, চুক্তি অডিট এবং কলার আইডি শিল্ড কোনো বাধা ছাড়াই চালু করতে আপনার সুবিধামতো প্ল্যান বেছে নিন।
          </p>
        </div>

        {/* Live Account Plan Status Card */}
        <div
          data-testid="active-plan-summary"
          className="rounded-2xl bg-slate-50 dark:bg-white/[0.04] border border-slate-200 dark:border-white/[0.1] p-4 min-w-[260px] space-y-2"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              বর্তমান প্ল্যান
            </span>
            <span
              className={`px-2.5 py-0.5 rounded-lg text-xs font-extrabold ${
                currentTier === 'premium'
                  ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30'
                  : currentTier === 'pro'
                    ? 'bg-blue-500/15 text-blue-700 dark:text-sky-300 border border-blue-500/30'
                    : 'bg-slate-200/80 dark:bg-white/[0.08] text-slate-700 dark:text-slate-200'
              }`}
            >
              {PLAN_CATALOG[currentTier].nameBn}
            </span>
          </div>
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-500 dark:text-slate-400">মাসিক কোটা:</span>
            <span className="font-mono tabular-nums font-bold text-slate-900 dark:text-white">
              {currentTier === 'free'
                ? '০ (শুধুমাত্র ভিজিট মোড)'
                : currentLimit === null
                  ? 'সীমাহীন (Unlimited)'
                  : `${toBnDigits(currentRemaining ?? 0)} / ${toBnDigits(currentLimit)} বাকি (ব্যবহৃত ${toBnDigits(currentUsed)})`}
            </span>
          </div>
          {currentTier === 'pro' && (
            <div className="flex items-center justify-between text-[11px] text-blue-700 dark:text-sky-300 font-mono tabular-nums pt-0.5">
              <span>
                ট্রু কলার: {toBnDigits(subscription?.featureUsage?.caller_id_lookup ?? 0)}/৩
              </span>
              <span>
                জিমেইল: {toBnDigits(subscription?.featureUsage?.gmail_forensics ?? 0)}/৩
              </span>
            </div>
          )}
          {subscription?.expiresAtIso && (
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-500 dark:text-slate-400 inline-flex items-center gap-1">
                <CalendarClock className="w-3.5 h-3.5" /> মেয়াদ শেষ:
              </span>
              <span className="font-semibold text-emerald-700 dark:text-emerald-300">
                {formatExpiryDateBn(subscription.expiresAtIso)}
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Owner-Only Deployment / Client Paywall Mode Control (Hidden from regular clients) */}
      {subscription?.isOwnerAdmin && (
        <div
          data-testid="owner-paywall-control"
          className="card-soft p-4 sm:p-5 border border-emerald-500/35 bg-emerald-500/[0.06] flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        >
          <div className="space-y-1">
            <div className="inline-flex items-center gap-2 text-xs font-extrabold text-emerald-700 dark:text-emerald-300">
              <ShieldCheck className="w-4 h-4" />
              <span>অ্যাডমিন কন্ট্রোল — আপনার প্রিমিয়াম অ্যাকাউন্ট স্থায়ীভাবে আনলকড</span>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              {subscription.clientPaywallEnforced
                ? 'বর্তমানে "লাইভ ক্লায়েন্ট পে-ওয়াল" চালু আছে: সাধারণ ক্লায়েন্টরা ফ্রি (ভিজিট) / প্রো (৳১৪৯) / প্রিমিয়াম (৳৪৯৯) নিয়ম দেখবে, আর আপনার অ্যাডমিন অ্যাকাউন্ট সবসময় সীমাহীন প্রিমিয়াম থাকবে।'
                : 'বর্তমানে "প্রি-ডিপ্লয় ফুল আনলকড মোড" চালু আছে: ডিপ্লয়ের আগে টেস্ট ও ব্যবহারের জন্য সব প্রিমিয়াম ও প্রো টুল কোনো বাধা ছাড়াই সক্রিয়। ডিপ্লয় করার সময় নিচের বাটনে ক্লায়েন্ট পে-ওয়াল চালু করতে পারবেন।'}
            </p>
          </div>
          <button
            type="button"
            disabled={togglingMode}
            data-testid="btn-toggle-client-paywall"
            onClick={async () => {
              setTogglingMode(true);
              try {
                await toggleClientPaywallMode(!subscription.clientPaywallEnforced);
              } finally {
                setTogglingMode(false);
              }
            }}
            className={`min-h-[42px] px-4 py-2 rounded-xl text-xs font-extrabold shrink-0 cursor-pointer transition-all active:scale-[0.98] ${
              subscription.clientPaywallEnforced
                ? 'bg-slate-800 dark:bg-white text-white dark:text-slate-900 hover:opacity-90'
                : 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm'
            }`}
          >
            {togglingMode
              ? 'আপডেট হচ্ছে...'
              : subscription.clientPaywallEnforced
                ? 'প্রি-ডিপ্লয় ফুল আনলক মোডে ফিরুন'
                : 'লাইভ ক্লায়েন্ট পে-ওয়াল চালু করুন'}
          </button>
        </div>
      )}

      {/* Billing Cycle Selector */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          className="inline-flex flex-wrap items-center gap-1.5 p-1.5 rounded-2xl bg-slate-100 dark:bg-white/[0.04] border border-slate-200/80 dark:border-white/[0.08]"
          role="tablist"
          aria-label="বিলিং মেয়াদ নির্বাচন"
        >
          {(['monthly', 'quarterly', 'yearly'] as BillingCycle[]).map((cycle) => {
            const info = BILLING_CYCLE_INFO[cycle];
            const active = billingCycle === cycle;
            return (
              <button
                key={cycle}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setBillingCycle(cycle)}
                data-testid={`cycle-btn-${cycle}`}
                className={`min-h-[40px] px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-2 transition-all cursor-pointer ${
                  active
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-white/70 dark:hover:bg-white/[0.06]'
                }`}
              >
                <span>{info.labelBn}</span>
                {info.discountLabelBn && (
                  <span
                    className={`px-1.5 py-0.5 rounded-md text-[10px] font-extrabold ${
                      active
                        ? 'bg-white/20 text-white'
                        : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                    }`}
                  >
                    {info.discountLabelBn}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => onNavigateHash('#/bkash')}
          className="min-h-[40px] px-4 py-2 rounded-xl bg-rose-500/10 border border-rose-500/25 text-[#E2136E] dark:text-rose-300 text-xs font-bold inline-flex items-center gap-2 hover:bg-rose-500/15 cursor-pointer"
        >
          <BkashLogoSvg className="w-4 h-4" />
          <span>বিকাশ শিল্ডে ফিরে যান</span>
        </button>
      </div>

      {/* 3-Tier Plan Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* FREE TIER */}
        <div className="card-soft p-6 border border-slate-200/80 dark:border-white/[0.08] flex flex-col justify-between space-y-5">
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
                  {PLAN_CATALOG.free.nameBn}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {PLAN_CATALOG.free.taglineBn}
                </p>
              </div>
              {currentTier === 'free' && (
                <span className="px-2.5 py-1 rounded-lg bg-slate-200/80 dark:bg-white/[0.08] text-[11px] font-bold text-slate-700 dark:text-slate-200">
                  চালু আছে
                </span>
              )}
            </div>

            <div className="flex items-baseline gap-1.5">
              <span className="font-mono tabular-nums text-3xl font-black text-slate-900 dark:text-white">
                ৳০
              </span>
              <span className="text-xs text-slate-500 dark:text-slate-400">/ মাস (শুধুমাত্র ভিজিট)</span>
            </div>

            <ul className="space-y-2.5 text-xs text-slate-600 dark:text-slate-300">
              {PLAN_CATALOG.free.highlightsBn.map((item) => (
                <li key={item} className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="pt-2">
            <div className="min-h-[44px] px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-white/[0.04] border border-slate-200 dark:border-white/[0.08] text-xs font-bold text-slate-500 dark:text-slate-400 flex items-center justify-center">
              {currentTier === 'free' ? 'আপনার বর্তমান ফ্রি প্ল্যান' : 'বেসিক ফ্রি স্তর'}
            </div>
          </div>
        </div>

        {/* PRO TIER */}
        <div
          className={`card-soft p-6 border-2 flex flex-col justify-between space-y-5 transition-all ${
            selectedPlan === 'pro'
              ? 'border-blue-500 bg-blue-500/[0.03] dark:bg-blue-500/[0.06]'
              : 'border-blue-500/35'
          }`}
        >
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="text-lg font-extrabold text-slate-900 dark:text-white inline-flex items-center gap-2">
                  <Zap className="w-4.5 h-4.5 text-blue-600 dark:text-sky-400" />
                  <span>{PLAN_CATALOG.pro.nameBn}</span>
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {PLAN_CATALOG.pro.taglineBn}
                </p>
              </div>
              <span className="px-2.5 py-1 rounded-lg bg-blue-600 text-white text-[11px] font-bold shrink-0">
                {PLAN_CATALOG.pro.badgeBn}
              </span>
            </div>

            <div className="flex items-baseline gap-1.5">
              <span className="font-mono tabular-nums text-3xl font-black text-slate-900 dark:text-white">
                {formatBdt(getPlanPriceBdt('pro', billingCycle))}
              </span>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                / {BILLING_CYCLE_INFO[billingCycle].labelBn} (মাসে ১৫টি · ৩ কল + ৩ জিমেইল)
              </span>
            </div>

            <ul className="space-y-2.5 text-xs text-slate-700 dark:text-slate-200">
              {PLAN_CATALOG.pro.highlightsBn.map((item) => (
                <li key={item} className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-blue-600 dark:text-sky-400 shrink-0 mt-0.5" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <button
            type="button"
            onClick={() => handleChooseTier('pro')}
            data-testid="select-plan-pro"
            className={`w-full min-h-[46px] px-4 py-3 rounded-xl text-sm font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98] transition-all ${
              selectedPlan === 'pro'
                ? 'bg-blue-600 hover:bg-blue-500 text-white shadow-md shadow-blue-600/20'
                : 'bg-blue-500/15 hover:bg-blue-500/25 text-blue-700 dark:text-sky-300 border border-blue-500/35'
            }`}
          >
            <span>
              {currentTier === 'pro' ? 'প্রো প্ল্যান রিনিউ করুন' : 'প্রো প্ল্যান আপডেট করুন'}
            </span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        {/* PREMIUM TIER */}
        <div
          className={`card-soft p-6 border-2 flex flex-col justify-between space-y-5 transition-all ${
            selectedPlan === 'premium'
              ? 'border-emerald-500 bg-emerald-500/[0.04] dark:bg-emerald-500/[0.07]'
              : 'border-emerald-500/35'
          }`}
        >
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="text-lg font-extrabold text-slate-900 dark:text-white inline-flex items-center gap-2">
                  <Crown className="w-4.5 h-4.5 text-emerald-600 dark:text-emerald-400" />
                  <span>{PLAN_CATALOG.premium.nameBn}</span>
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {PLAN_CATALOG.premium.taglineBn}
                </p>
              </div>
              <span className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-[11px] font-bold shrink-0 inline-flex items-center gap-1">
                <InfinityIcon className="w-3.5 h-3.5" />
                <span>সীমাহীন</span>
              </span>
            </div>

            <div className="flex items-baseline gap-1.5">
              <span className="font-mono tabular-nums text-3xl font-black text-slate-900 dark:text-white">
                {formatBdt(getPlanPriceBdt('premium', billingCycle))}
              </span>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                / {BILLING_CYCLE_INFO[billingCycle].labelBn} (কোনো সীমা নেই)
              </span>
            </div>

            <ul className="space-y-2.5 text-xs text-slate-700 dark:text-slate-200">
              {PLAN_CATALOG.premium.highlightsBn.map((item) => (
                <li key={item} className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <button
            type="button"
            onClick={() => handleChooseTier('premium')}
            data-testid="select-plan-premium"
            className={`w-full min-h-[46px] px-4 py-3 rounded-xl text-sm font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98] transition-all ${
              selectedPlan === 'premium'
                ? 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-md shadow-emerald-600/20'
                : 'bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-700 dark:text-emerald-300 border border-emerald-500/35'
            }`}
          >
            <span>
              {currentTier === 'premium' ? 'প্রিমিয়াম মেয়াদ বাড়ান' : 'প্রিমিয়াম প্ল্যান আপডেট করুন'}
            </span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* PAYMENT CHECKOUT PANEL (Pro & Premium Payment Methods) */}
      <div
        ref={checkoutRef}
        data-testid="payment-checkout-panel"
        className="card-soft p-5 sm:p-7 border border-blue-500/30 space-y-6"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200/80 dark:border-white/[0.08] pb-4">
          <div>
            <h2 className="text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-emerald-500" />
              <span>নিরাপদ পেমেন্ট সম্পন্ন করুন ({PLAN_CATALOG[selectedPlan].nameBn})</span>
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              বিকাশ, নগদ, রকেট বা কার্ডের মাধ্যমে পেমেন্ট করে TrxID দিলেই সাথে সাথে আপনার প্ল্যান চালু হয়ে যাবে।
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSelectedPlan('pro')}
              className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-bold border cursor-pointer transition-all ${
                selectedPlan === 'pro'
                  ? 'bg-blue-600 text-white border-blue-600'
                  : 'bg-white dark:bg-white/[0.04] text-slate-700 dark:text-slate-300 border-slate-200 dark:border-white/[0.1]'
              }`}
            >
              প্রো ({formatBdt(getPlanPriceBdt('pro', billingCycle))})
            </button>
            <button
              type="button"
              onClick={() => setSelectedPlan('premium')}
              className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-bold border cursor-pointer transition-all ${
                selectedPlan === 'premium'
                  ? 'bg-emerald-600 text-white border-emerald-600'
                  : 'bg-white dark:bg-white/[0.04] text-slate-700 dark:text-slate-300 border-slate-200 dark:border-white/[0.1]'
              }`}
            >
              প্রিমিয়াম ({formatBdt(getPlanPriceBdt('premium', billingCycle))})
            </button>
          </div>
        </div>

        {/* Completed Order Instant Receipt */}
        {completedOrder && (
          <div
            data-testid="payment-success-receipt"
            className="rounded-2xl bg-emerald-500/12 border border-emerald-500/35 p-4 sm:p-5 space-y-3"
          >
            <div className="flex items-start gap-3">
              <CheckCircle2 className="w-6 h-6 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <h3 className="text-base font-extrabold text-emerald-800 dark:text-emerald-200">
                  অভিনন্দন! আপনার {PLAN_CATALOG[completedOrder.planTier].nameBn} প্ল্যান সক্রিয় হয়েছে
                </h3>
                <p className="text-xs text-emerald-700 dark:text-emerald-300">
                  অর্ডার আইডি:{' '}
                  <span className="font-mono font-bold">{completedOrder.orderId}</span> · পরিমাণ:{' '}
                  <span className="font-mono font-bold">{formatBdt(completedOrder.amountBdt)}</span>{' '}
                  · মেয়াদ শেষ: <strong>{formatExpiryDateBn(completedOrder.expiresAtIso)}</strong>
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => onNavigateHash('#/bkash')}
                data-testid="receipt-goto-bkash-btn"
                className="min-h-[42px] px-4 py-2 rounded-xl bg-[#E2136E] hover:bg-[#c91061] text-white text-xs font-bold inline-flex items-center gap-2 cursor-pointer"
              >
                <span className="w-4.5 h-4.5 rounded-full bg-white p-[1px] flex items-center justify-center">
                  <BkashLogoSvg className="w-full h-full" />
                </span>
                <span>বিকাশ প্রতারণা যাচাইয়ে ফিরে যান</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigateHash('#/check')}
                className="min-h-[42px] px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold inline-flex items-center gap-2 cursor-pointer"
              >
                <span>কমান্ড সেন্টারে যান</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* Step 1: Payment Method Grid */}
        <div className="space-y-2.5">
          <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block">
            ১. পেমেন্ট মাধ্যম নির্বাচন করুন
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
            {PAYMENT_METHODS.map((method) => {
              const active = paymentMethod === method.id;
              return (
                <button
                  key={method.id}
                  type="button"
                  onClick={() => {
                    setPaymentMethod(method.id);
                    setCheckoutError(null);
                  }}
                  data-testid={`pay-method-${method.id}`}
                  className={`text-left p-3.5 rounded-2xl border transition-all flex items-center gap-3 cursor-pointer ${
                    active
                      ? 'border-blue-500 bg-blue-500/[0.08] ring-1 ring-blue-500/40'
                      : 'border-slate-200 dark:border-white/[0.09] bg-white dark:bg-white/[0.02] hover:border-blue-500/35'
                  }`}
                >
                  {renderPaymentMethodIcon(method.id)}
                  <div className="min-w-0">
                    <p className="text-xs font-extrabold text-slate-900 dark:text-white truncate">
                      {method.labelBn}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {method.subtitleBn}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Step 2: Payment Instructions + Form */}
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-5">
          {/* Instruction Summary Box */}
          <div className="lg:col-span-2 rounded-2xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200/80 dark:border-white/[0.08] p-4 sm:p-5 space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                মোট পরিশোধযোগ্য
              </span>
              <span
                data-testid="checkout-payable-amount"
                className="font-mono tabular-nums text-2xl font-black text-slate-900 dark:text-white"
              >
                {formatBdt(payableAmount)}
              </span>
            </div>

            <div className="rounded-xl bg-white dark:bg-[#080E1C] border border-slate-200 dark:border-white/[0.1] p-3.5 space-y-2">
              <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                {activePaymentInfo.accountLabelBn}
              </p>
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono tabular-nums text-base font-extrabold text-slate-900 dark:text-white">
                  {activePaymentInfo.accountNumber}
                </span>
                <button
                  type="button"
                  onClick={handleCopyAccount}
                  className="min-h-[34px] px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-white/[0.08] text-xs font-bold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1 cursor-pointer hover:bg-slate-200 dark:hover:bg-white/[0.14]"
                >
                  {copiedAccount ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-500" />
                      <span>কপি হয়েছে</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>কপি</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              {activePaymentInfo.instructionBn}
            </p>

            <div className="pt-1 border-t border-slate-200/70 dark:border-white/[0.07] text-[11px] text-slate-500 dark:text-slate-400 space-y-1">
              <p>
                প্ল্যান: <strong className="text-slate-800 dark:text-slate-200">{PLAN_CATALOG[selectedPlan].nameBn}</strong>
              </p>
              <p>
                মেয়াদ:{' '}
                <strong className="text-slate-800 dark:text-slate-200">
                  {BILLING_CYCLE_INFO[billingCycle].labelBn} ({toBnDigits(BILLING_CYCLE_INFO[billingCycle].durationDays)} দিন)
                </strong>
              </p>
              <p>
                মাসিক লিমিট:{' '}
                <strong className="text-slate-800 dark:text-slate-200">
                  {PLAN_CATALOG[selectedPlan].monthlyLimit === null
                    ? 'সীমাহীন (Unlimited)'
                    : `${toBnDigits(PLAN_CATALOG[selectedPlan].monthlyLimit ?? 30)}টি কাজ`}
                </strong>
              </p>
            </div>
          </div>

          {/* Checkout Input Form */}
          <form onSubmit={handleConfirmPayment} className="lg:col-span-3 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="payment-sender-input"
                  className="text-xs font-bold text-slate-700 dark:text-slate-300 block"
                >
                  {paymentMethod === 'card'
                    ? 'কার্ড হোল্ডারের নাম / শেষ ৪ ডিজিট'
                    : `আপনার ${activePaymentInfo.labelBn} নম্বর (১১ ডিজিট)`}
                </label>
                <input
                  id="payment-sender-input"
                  type="text"
                  value={senderNumber}
                  onChange={(e) => setSenderNumber(e.target.value)}
                  placeholder={paymentMethod === 'card' ? 'যেমন: VISA 4512' : '017XXXXXXXX'}
                  data-testid="input-payment-sender"
                  className="w-full min-h-[46px] px-3.5 py-2.5 rounded-xl bg-white dark:bg-[#070D1B] border border-slate-300 dark:border-white/[0.12] text-sm font-mono text-slate-900 dark:text-white focus:outline-none focus:border-blue-500"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="payment-trxid-input"
                  className="text-xs font-bold text-slate-700 dark:text-slate-300 block"
                >
                  {paymentMethod === 'card'
                    ? 'Approval / Reference Code'
                    : 'Transaction ID (TrxID)'}
                </label>
                <input
                  id="payment-trxid-input"
                  type="text"
                  value={trxId}
                  onChange={(e) => setTrxId(e.target.value.toUpperCase())}
                  placeholder="যেমন: BKA89X72LM"
                  data-testid="input-payment-trxid"
                  className="w-full min-h-[46px] px-3.5 py-2.5 rounded-xl bg-white dark:bg-[#070D1B] border border-slate-300 dark:border-white/[0.12] text-sm font-mono uppercase text-slate-900 dark:text-white focus:outline-none focus:border-blue-500"
                  required
                />
              </div>
            </div>

            {checkoutError && (
              <div
                role="alert"
                data-testid="payment-error-alert"
                className="p-3 rounded-xl bg-red-500/12 border border-red-500/30 text-xs font-semibold text-red-700 dark:text-red-300"
              >
                {checkoutError}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              data-testid="submit-payment-btn"
              className="w-full min-h-[50px] px-5 py-3 rounded-xl bg-gradient-to-r from-blue-600 to-emerald-600 hover:from-blue-500 hover:to-emerald-500 disabled:opacity-60 text-white text-sm font-extrabold inline-flex items-center justify-center gap-2 shadow-lg shadow-blue-600/20 cursor-pointer active:scale-[0.98] transition-all"
            >
              <CheckCircle2 className="w-4.5 h-4.5" />
              <span>
                {submitting
                  ? 'পেমেন্ট যাচাই ও প্ল্যান চালু হচ্ছে...'
                  : `${formatBdt(payableAmount)} পেমেন্ট কনফার্ম ও ${PLAN_CATALOG[selectedPlan].nameBn} চালু করুন`}
              </span>
            </button>

            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              সার্ভার-সাইড যাচাইয়ের মাধ্যমে প্রতিটি TrxID নিরাপদে সংরক্ষিত হয়। কখনোই আপনার বিকাশ/নগদ পিন বা OTP কারও সাথে শেয়ার করবেন না।
            </p>
          </form>
        </div>
      </div>

      {/* Concrete Tier Comparison Table */}
      <div className="card-soft p-5 sm:p-6 border border-slate-200/80 dark:border-white/[0.08] space-y-4">
        <h2 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white">
          ফ্রি বনাম প্রো বনাম প্রিমিয়াম — ফিচার তুলনা
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-white/[0.09] text-slate-500 dark:text-slate-400">
                <th className="py-3 pr-4 font-bold">সুরক্ষা ফিচার</th>
                <th className="py-3 px-3 font-bold">ফ্রি (৳০)</th>
                <th className="py-3 px-3 font-bold text-blue-600 dark:text-sky-400">
                  প্রো (৳১৪৯/মাস)
                </th>
                <th className="py-3 pl-3 font-bold text-emerald-600 dark:text-emerald-400">
                  প্রিমিয়াম অল-ইন-ওয়ান (৳৪৯৯/মাস)
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/70 dark:divide-white/[0.06]">
              {COMPARISON_ROWS.map((row) => (
                <tr key={row.label}>
                  <td className="py-3 pr-4 font-semibold text-slate-800 dark:text-slate-200">
                    {row.label}
                  </td>
                  <td className="py-3 px-3 text-slate-500 dark:text-slate-400">{row.free}</td>
                  <td className="py-3 px-3 font-semibold text-blue-700 dark:text-sky-300">
                    {row.pro}
                  </td>
                  <td className="py-3 pl-3 font-bold text-emerald-700 dark:text-emerald-300">
                    {row.premium}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* User Order / Receipt History */}
      {subscription && subscription.orders.length > 0 && (
        <div
          data-testid="payment-order-history"
          className="card-soft p-5 sm:p-6 border border-slate-200/80 dark:border-white/[0.08] space-y-3"
        >
          <h2 className="text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
            <Receipt className="w-4.5 h-4.5 text-blue-500" />
            <span>আপনার পেমেন্ট ও সাবস্ক্রিপশন রসিদ</span>
          </h2>
          <div className="space-y-2.5">
            {subscription.orders.map((ord) => (
              <div
                key={ord.orderId}
                className="p-3.5 rounded-2xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200/80 dark:border-white/[0.07] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
              >
                <div className="space-y-0.5">
                  <p className="font-extrabold text-slate-900 dark:text-white">
                    {PLAN_CATALOG[ord.planTier].nameBn} ·{' '}
                    {BILLING_CYCLE_INFO[ord.billingCycle].labelBn}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                    {ord.orderId} · {ord.paymentMethod.toUpperCase()} · TrxID: {ord.trxId}
                  </p>
                </div>
                <div className="sm:text-right">
                  <p className="font-mono tabular-nums font-extrabold text-emerald-700 dark:text-emerald-300">
                    {formatBdt(ord.amountBdt)}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    মেয়াদ: {formatExpiryDateBn(ord.expiresAtIso)}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </motion.div>
  );
};
