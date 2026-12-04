import { isValidBdPhone, normalizeBdPhone } from './authValidation.ts';

export type PlanTier = 'free' | 'pro' | 'premium';
export type BillingCycle = 'monthly' | 'quarterly' | 'yearly';
export type PaymentMethod = 'bkash' | 'nagad' | 'rocket' | 'card';

export type GuardedFeatureKey =
  | 'bkash_lookup'
  | 'bkash_sms'
  | 'bkash_action_steps'
  | 'scam_check'
  | 'phishing_url'
  | 'gmail_forensics'
  | 'investment_contract'
  | 'caller_id_lookup'
  | 'sector_check'
  | 'seller_check'
  | 'unusual_message_xray';

export const PRO_LOCKED_FEATURES: ReadonlySet<GuardedFeatureKey> = new Set([
  'bkash_lookup',
  'bkash_sms',
  'bkash_action_steps',
  'scam_check',
  'phishing_url',
  'gmail_forensics',
  'investment_contract',
  'caller_id_lookup',
  'sector_check',
  'seller_check',
  'unusual_message_xray',
]);

// Strict per-feature monthly caps for Pro tier (Free = 0 visit-only, Premium = Unlimited)
export const PRO_FEATURE_CAPS: Partial<Record<GuardedFeatureKey, number>> = {
  caller_id_lookup: 3,
  gmail_forensics: 3,
};

export const FEATURE_LABELS_BN: Record<GuardedFeatureKey, string> = {
  bkash_lookup: 'বিকাশ প্রতারক নম্বর যাচাই',
  bkash_sms: 'বিকাশ SMS ও মেসেজ ফরেনসিক বিশ্লেষণ',
  bkash_action_steps: 'বিকাশ প্রতারণার অ্যাকশন প্ল্যান, ১৬২৪৭ ও থানা জিডি',
  scam_check: 'AI স্ক্যাম ও স্ক্রিনশট বিশ্লেষণ',
  phishing_url: 'লাইভ ফিশিং লিংক ও শর্টলিংক আনমাস্কার',
  gmail_forensics: 'জিমেইল OSINT ও ডেটা ব্রিচ ফরেনসিক',
  investment_contract: 'বিনিয়োগ চুক্তি ও স্ট্যাম্প পেপার অডিট',
  caller_id_lookup: 'কলার আইডি শিল্ড (Beyond Truecaller)',
  sector_check: 'এনজিও (MRA), বীমা (IDRA) ও ভিসা যাচাই',
  seller_check: 'অনলাইন সেলার ও ফেসবুক পেজ যাচাই',
  unusual_message_xray: 'অপরিচিত SMS ও স্ক্রিনশট এক্স-রে ফরেনসিক',
};

export interface PlanDefinition {
  id: PlanTier;
  nameBn: string;
  taglineBn: string;
  audienceBn: string;
  monthlyLimit: number | null; // 0 = Visit-only, number = Fixed quota, null = Unlimited
  pricesBdt: Record<BillingCycle, number>;
  pricesUsd: Record<BillingCycle, number>;
  badgeBn?: string;
  highlightsBn: string[];
}

export const PLAN_CATALOG: Record<PlanTier, PlanDefinition> = {
  free: {
    id: 'free',
    nameBn: 'ফ্রি (ভিজিট মোড)',
    taglineBn: 'শুধুমাত্র অ্যাপ ভিজিট ও প্রাথমিক ধারণা নেওয়ার জন্য',
    audienceBn: 'অ্যাপ ঘুরে দেখতে ইচ্ছুক নতুন ভিজিটরদের জন্য',
    monthlyLimit: 0,
    pricesBdt: { monthly: 0, quarterly: 0, yearly: 0 },
    pricesUsd: { monthly: 0, quarterly: 0, yearly: 0 },
    highlightsBn: [
      'শুধুমাত্র অ্যাপের ইন্টারফেস ভিজিট ও ব্রাউজ করার সুবিধা',
      'বিকাশ প্রতারণার ধরন সম্পর্কে প্রাথমিক ধারণা (কোনো অ্যাকশন/যাচাই নেই)',
      'বিকাশ নম্বর যাচাই, অ্যাকশন স্টেপ ও জিডি সম্পূর্ণ লক থাকবে',
      'ট্রু কলার (Caller ID), জিমেইল ও স্ক্রিনশট ফরেনসিক লক থাকবে',
    ],
  },
  pro: {
    id: 'pro',
    nameBn: 'প্রো (Pro)',
    taglineBn: 'সীমিত কোটায় বিকাশ, ট্রু কলার, জিমেইল ও মেসেজ যাচাই',
    audienceBn: 'ব্যক্তিগত ব্যবহারকারী ও নিয়মিত অনলাইন ক্রেতাদের জন্য',
    monthlyLimit: 15,
    pricesBdt: { monthly: 149, quarterly: 399, yearly: 1299 },
    pricesUsd: { monthly: 2.99, quarterly: 7.99, yearly: 24.99 },
    badgeBn: 'সীমিত সুরক্ষা',
    highlightsBn: [
      'বিকাশ প্রতারক নম্বর যাচাই, করণীয় অ্যাকশন ও ১৬২৪৭/জিডি আনলক',
      'মাসে সর্বোচ্চ ৩টি কলার আইডি (Truecaller) যাচাই',
      'মাসে সর্বোচ্চ ৩টি জিমেইল OSINT ও ডেটা ব্রিচ যাচাই',
      'মাসে মোট ১৫টি স্ক্যাম, লিংক ও অপরিচিত স্ক্রিনশট এক্স-রে টেস্ট',
      'নির্দিষ্ট মেয়াদ (৩০ / ৯০ / ৩৬৫ দিন) ও দ্রুত সুরক্ষা গাইড',
    ],
  },
  premium: {
    id: 'premium',
    nameBn: 'প্রিমিয়াম অল-ইন-ওয়ান (Max)',
    taglineBn: 'গ্রাউন্ড থেকে হাইপার লেভেল — সবকিছুই সম্পূর্ণ সীমাহীন',
    audienceBn: 'ব্যবসায়ী, ই-কমার্স ওনার ও পুরো পরিবারের সর্বোচ্চ সুরক্ষায়',
    monthlyLimit: null,
    pricesBdt: { monthly: 499, quarterly: 1299, yearly: 4499 },
    pricesUsd: { monthly: 9.99, quarterly: 24.99, yearly: 89.99 },
    badgeBn: 'অল-ইন-ওয়ান আনলিমিটেড',
    highlightsBn: [
      'সীমাহীন (Unlimited) ট্রু কলার (Beyond Truecaller) ও লাইভ কল শিল্ড',
      'সীমাহীন বিকাশ নম্বর যাচাই, রিকভারি অ্যাকশন ও থানা জিডি ড্রাফট',
      'সীমাহীন জিমেইল ফরেনসিক, অপরিচিত SMS/স্ক্রিনশট এক্স-রে ও URL আনমাস্কার',
      'বিনিয়োগ চুক্তি, এনজিও/বীমা ও অনলাইন সেলার হাইপার-লেভেল অডিট',
      'সর্বোচ্চ ৫ জনের ফ্যামিলি শিল্ড ও প্রিন্টযোগ্য PDF ফরেনসিক রিপোর্ট',
    ],
  },
};

export const BILLING_CYCLE_INFO: Record<
  BillingCycle,
  { labelBn: string; durationDays: number; discountLabelBn?: string }
> = {
  monthly: { labelBn: '১ মাস', durationDays: 30 },
  quarterly: { labelBn: '৩ মাস', durationDays: 90, discountLabelBn: '১৩% পর্যন্ত ছাড়' },
  yearly: { labelBn: '১২ মাস', durationDays: 365, discountLabelBn: '২৫% পর্যন্ত ছাড়' },
};

export interface PaymentMethodInfo {
  id: PaymentMethod;
  labelBn: string;
  subtitleBn: string;
  accountLabelBn: string;
  accountNumber: string;
  instructionBn: string;
  accentHex: string;
}

export const PAYMENT_METHODS: PaymentMethodInfo[] = [
  {
    id: 'bkash',
    labelBn: 'বিকাশ (bKash)',
    subtitleBn: 'বিকাশ অ্যাপ থেকে Send Money / Payment',
    accountLabelBn: 'বিকাশ মার্চেন্ট / পার্সোনাল নম্বর',
    accountNumber: '01711-000999',
    instructionBn: 'বিকাশ অ্যাপে পেমেন্ট সম্পন্ন করে নিচে আপনার নম্বর ও TrxID দিন।',
    accentHex: '#E2136E',
  },
  {
    id: 'nagad',
    labelBn: 'নগদ (Nagad)',
    subtitleBn: 'নগদ অ্যাপ বা *167# থেকে পেমেন্ট',
    accountLabelBn: 'নগদ মার্চেন্ট নম্বর',
    accountNumber: '01811-000999',
    instructionBn: 'নগদ পেমেন্ট শেষে কনফার্মেশন SMS থেকে TrxID কপি করে বসান।',
    accentHex: '#F6921E',
  },
  {
    id: 'rocket',
    labelBn: 'রকেট (Rocket)',
    subtitleBn: 'DBBL রকেট মোবাইল ব্যাংকিং',
    accountLabelBn: 'রকেট একাউন্ট নম্বর',
    accountNumber: '01711-000999-5',
    instructionBn: 'রকেট থেকে পেমেন্ট করে TxnId এবং আপনার নম্বর দিয়ে কনফার্ম করুন।',
    accentHex: '#8C3494',
  },
  {
    id: 'card',
    labelBn: 'কার্ড / ব্যাংক (SSLCommerz)',
    subtitleBn: 'Visa, Mastercard, DBBL Nexus ও ইন্টারনেট ব্যাংকিং',
    accountLabelBn: 'পেমেন্ট রেফারেন্স কোড',
    accountNumber: 'SCAMCHECK-PAY',
    instructionBn: 'কার্ড বা ব্যাংক ট্রান্সফার রেফারেন্স / Approval Code দিয়ে সাবস্ক্রিপশন চালু করুন।',
    accentHex: '#2563EB',
  },
];

export function getCurrentMonthKey(nowMs: number = Date.now()): string {
  const d = new Date(nowMs);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

export function getPlanPriceBdt(tier: PlanTier, cycle: BillingCycle): number {
  return PLAN_CATALOG[tier].pricesBdt[cycle];
}

export function isSubscriptionActive(
  planTier: PlanTier,
  expiresAtIso: string | null,
  nowMs: number = Date.now()
): boolean {
  if (planTier === 'free') return true;
  if (!expiresAtIso) return false;
  const expMs = Date.parse(expiresAtIso);
  return Number.isFinite(expMs) && expMs > nowMs;
}

export function getEffectivePlanTier(
  planTier: PlanTier,
  expiresAtIso: string | null,
  nowMs: number = Date.now()
): PlanTier {
  if (planTier === 'free') return 'free';
  return isSubscriptionActive(planTier, expiresAtIso, nowMs) ? planTier : 'free';
}

export interface GateEvaluationInput {
  planTier: PlanTier;
  expiresAtIso: string | null;
  usedThisMonth: number;
  featureKey: GuardedFeatureKey;
  featureUsageCounts?: Partial<Record<GuardedFeatureKey, number>>;
  nowMs?: number;
}

export interface GateEvaluationResult {
  allowed: boolean;
  effectivePlan: PlanTier;
  reasonCode:
    | 'ok'
    | 'free_visit_only'
    | 'pro_feature_locked'
    | 'free_quota_exceeded'
    | 'pro_feature_cap_exceeded'
    | 'pro_quota_exceeded'
    | 'plan_expired';
  titleBn: string;
  messageBn: string;
  recommendedPlan: 'pro' | 'premium';
  monthlyLimit: number | null;
  usedCount: number;
  remaining: number | null;
  featureLimit?: number | null;
  featureUsed?: number;
  featureRemaining?: number | null;
}

export function evaluateSubscriptionGate(
  input: GateEvaluationInput
): GateEvaluationResult {
  const nowMs = input.nowMs ?? Date.now();
  const wasPaidButExpired =
    input.planTier !== 'free' && !isSubscriptionActive(input.planTier, input.expiresAtIso, nowMs);
  const effectivePlan = getEffectivePlanTier(input.planTier, input.expiresAtIso, nowMs);
  const planDef = PLAN_CATALOG[effectivePlan];
  const featureLabel = FEATURE_LABELS_BN[input.featureKey] || 'এই টুল';

  if (effectivePlan === 'premium') {
    return {
      allowed: true,
      effectivePlan: 'premium',
      reasonCode: 'ok',
      titleBn: 'প্রিমিয়াম অল-ইন-ওয়ান আনলিমিটেড সক্রিয়',
      messageBn: 'আপনার প্রিমিয়াম প্ল্যানে কোনো সীমাবদ্ধতা নেই — সব টুল সীমাহীন ব্যবহার করুন।',
      recommendedPlan: 'premium',
      monthlyLimit: null,
      usedCount: input.usedThisMonth,
      remaining: null,
      featureLimit: null,
      featureUsed: input.featureUsageCounts?.[input.featureKey] ?? 0,
      featureRemaining: null,
    };
  }

  const limit = planDef.monthlyLimit ?? 0;
  const remaining = Math.max(0, limit - input.usedThisMonth);

  // Paid plan expired check
  if (wasPaidButExpired) {
    return {
      allowed: false,
      effectivePlan: 'free',
      reasonCode: 'plan_expired',
      titleBn: 'আপনার সাবস্ক্রিপশনের মেয়াদ শেষ হয়েছে',
      messageBn: `${featureLabel} চালু রাখতে অনুগ্রহ করে আপনার প্রো (৳১৪৯/মাস) অথবা প্রিমিয়াম অল-ইন-ওয়ান (৳৪৯৯/মাস) প্ল্যানটি রিনিউ করুন।`,
      recommendedPlan: input.planTier === 'premium' ? 'premium' : 'pro',
      monthlyLimit: limit,
      usedCount: input.usedThisMonth,
      remaining,
    };
  }

  // Free tier is STRICTLY visit-only (0 actionable checks, no bKash/Truecaller/Gmail/X-Ray actions)
  if (effectivePlan === 'free') {
    const isHyperTool =
      input.featureKey === 'caller_id_lookup' || input.featureKey === 'gmail_forensics';
    return {
      allowed: false,
      effectivePlan: 'free',
      reasonCode: 'free_visit_only',
      titleBn: 'ফ্রি ভার্সনে শুধুমাত্র অ্যাপ ভিজিট করা যাবে',
      messageBn: isHyperTool
        ? `"${featureLabel}" ফ্রি ভার্সনে লক করা আছে। সীমিত ব্যবহারের জন্য প্রো (৳১৪৯/মাস — মাসে ৩টি) অথবা সবকিছু সীমাহীন ব্যবহারের জন্য প্রিমিয়াম অল-ইন-ওয়ান (৳৪৯৯/মাস) প্ল্যান নিন।`
        : `"${featureLabel}" ব্যবহার করতে আপনার অ্যাকাউন্টটি আপডেট করুন। ফ্রি ভার্সনে বিকাশ যাচাই, অ্যাকশন স্টেপ বা কোনো স্ক্যান চালানো যায় না — প্রো (৳১৪৯/মাস) বা অল-ইন-ওয়ান প্রিমিয়াম (৳৪৯৯/মাস) নিলেই সাথে সাথে আনলক হবে।`,
      recommendedPlan: isHyperTool ? 'premium' : 'pro',
      monthlyLimit: 0,
      usedCount: 0,
      remaining: 0,
    };
  }

  // Pro tier: check per-feature strict cap first (e.g., max 3 Caller ID lookups, max 3 Gmail checks)
  const featureCap = PRO_FEATURE_CAPS[input.featureKey];
  const featureUsed = input.featureUsageCounts?.[input.featureKey] ?? 0;
  if (typeof featureCap === 'number' && featureUsed >= featureCap) {
    return {
      allowed: false,
      effectivePlan: 'pro',
      reasonCode: 'pro_feature_cap_exceeded',
      titleBn: `প্রো প্ল্যানের সীমিত কোটা (${featureCap}/${featureCap}) শেষ হয়েছে`,
      messageBn: `প্রো প্ল্যানে "${featureLabel}" মাসে সর্বোচ্চ ${featureCap} বার ব্যবহার করা যায়। কোনো সীমাবদ্ধতা ছাড়াই গ্রাউন্ড ও হাইপার লেভেলে আনলিমিটেড ব্যবহারের জন্য প্রিমিয়াম অল-ইন-ওয়ান (৳৪৯৯/মাস) প্ল্যানে আপডেট করুন।`,
      recommendedPlan: 'premium',
      monthlyLimit: limit,
      usedCount: input.usedThisMonth,
      remaining,
      featureLimit: featureCap,
      featureUsed,
      featureRemaining: 0,
    };
  }

  // Pro tier: check overall monthly quota
  if (input.usedThisMonth >= limit) {
    return {
      allowed: false,
      effectivePlan: 'pro',
      reasonCode: 'pro_quota_exceeded',
      titleBn: `আপনার প্রো প্ল্যানের মাসিক কোটা (${limit}/${limit}) পূর্ণ হয়েছে`,
      messageBn: `"${featureLabel}" কোনো বাধা ছাড়াই যত খুশি ততবার ব্যবহার করতে প্রিমিয়াম অল-ইন-ওয়ান (৳৪৯৯/মাস — সীমাহীন) প্ল্যানে আপডেট করুন।`,
      recommendedPlan: 'premium',
      monthlyLimit: limit,
      usedCount: input.usedThisMonth,
      remaining: 0,
      featureLimit: featureCap ?? null,
      featureUsed,
      featureRemaining: typeof featureCap === 'number' ? Math.max(0, featureCap - featureUsed) : null,
    };
  }

  return {
    allowed: true,
    effectivePlan,
    reasonCode: 'ok',
    titleBn: 'অনুমোদিত',
    messageBn: 'আপনার কোটা সক্রিয় আছে।',
    recommendedPlan: 'premium',
    monthlyLimit: limit,
    usedCount: input.usedThisMonth,
    remaining,
    featureLimit: featureCap ?? null,
    featureUsed,
    featureRemaining: typeof featureCap === 'number' ? Math.max(0, featureCap - featureUsed) : null,
  };
}

export interface PaymentCheckoutInput {
  planTier: string;
  billingCycle: string;
  paymentMethod: string;
  senderNumber: string;
  trxId: string;
}

export interface ValidatedCheckoutPayload {
  planTier: 'pro' | 'premium';
  billingCycle: BillingCycle;
  paymentMethod: PaymentMethod;
  senderNumber: string;
  trxId: string;
  amountBdt: number;
  durationDays: number;
}

export function validateCheckoutSubmission(input: PaymentCheckoutInput): {
  valid: boolean;
  errorBn?: string;
  normalized?: ValidatedCheckoutPayload;
} {
  const planTier = input.planTier === 'pro' || input.planTier === 'premium' ? input.planTier : null;
  if (!planTier) {
    return { valid: false, errorBn: 'অনুগ্রহ করে প্রো অথবা প্রিমিয়াম প্ল্যান নির্বাচন করুন।' };
  }

  const billingCycle: BillingCycle | null =
    input.billingCycle === 'monthly' ||
    input.billingCycle === 'quarterly' ||
    input.billingCycle === 'yearly'
      ? input.billingCycle
      : null;
  if (!billingCycle) {
    return { valid: false, errorBn: 'সঠিক মেয়াদ (১ মাস / ৩ মাস / ১২ মাস) নির্বাচন করুন।' };
  }

  const paymentMethod: PaymentMethod | null =
    input.paymentMethod === 'bkash' ||
    input.paymentMethod === 'nagad' ||
    input.paymentMethod === 'rocket' ||
    input.paymentMethod === 'card'
      ? input.paymentMethod
      : null;
  if (!paymentMethod) {
    return { valid: false, errorBn: 'সঠিক পেমেন্ট মাধ্যম (বিকাশ/নগদ/রকেট/কার্ড) নির্বাচন করুন।' };
  }

  const rawSender = String(input.senderNumber || '').trim();
  const normalizedPhone = normalizeBdPhone(rawSender);
  if (paymentMethod !== 'card') {
    if (!isValidBdPhone(normalizedPhone)) {
      return {
        valid: false,
        errorBn: 'যে ১১ ডিজিটের মোবাইল নম্বর থেকে পেমেন্ট করেছেন তা সঠিকভাবে লিখুন (যেমন: 017XXXXXXXX)।',
      };
    }
  } else if (rawSender.length < 4 || rawSender.length > 40) {
    return {
      valid: false,
      errorBn: 'কার্ড হোল্ডারের নাম বা শেষ ৪ ডিজিট (অথবা মোবাইল নম্বর) লিখুন।',
    };
  }

  const cleanTrxId = String(input.trxId || '')
    .trim()
    .toUpperCase()
    .replace(/\s+/g, '');
  if (!/^[A-Z0-9_-]{6,28}$/.test(cleanTrxId)) {
    return {
      valid: false,
      errorBn: 'সঠিক Transaction ID (TrxID) লিখুন (কমপক্ষে ৬ অক্ষরের ইংরেজি অক্ষর ও সংখ্যা)।',
    };
  }

  const amountBdt = getPlanPriceBdt(planTier, billingCycle);
  const durationDays = BILLING_CYCLE_INFO[billingCycle].durationDays;

  return {
    valid: true,
    normalized: {
      planTier,
      billingCycle,
      paymentMethod,
      senderNumber: paymentMethod === 'card' ? rawSender.slice(0, 40) : normalizedPhone,
      trxId: cleanTrxId,
      amountBdt,
      durationDays,
    },
  };
}
