export interface SeedReportItem {
  id: string;
  reporterId?: string; // Stripped on publicReports per security rules
  category: 'investment' | 'ecommerce' | 'mfs' | 'crypto' | 'job' | 'other';
  categoryBn: string;
  identifierType: 'phone' | 'facebook_page' | 'wallet' | 'url' | 'other';
  identifierHash: string;
  identifierDisplay: string;
  description: string;
  evidence: string[]; // Up to 3 items per security rules
  trxId: string;
  evidenceSummary: string;
  status: 'published' | 'disputed' | 'pending' | 'rejected' | 'held';
  reportCount: number;
  createdAtLabel: string;
  disputeNote?: string;
}

export const INITIAL_REPORTS: SeedReportItem[] = [
  {
    id: 'rep-mfs-01',
    category: 'mfs',
    categoryBn: 'MFS (বিকাশ/নগদ/রকেট)',
    identifierType: 'phone',
    identifierHash: '01711998877',
    identifierDisplay: '0171****877',
    description:
      'বিকাশ কাস্টমার কেয়ারের কথা বলে একাউন্ট ব্লক হওয়ার ভয় দেখায় এবং ভেরিফিকেশন কোড (OTP) চেয়ে ১৮,৫০০ টাকা ক্যাশ-আউট করে নেওয়ার অভিযোগ।',
    evidence: ['TrxID: BKS982341KL', 'কল লগ ও বিকাশ স্টেটমেন্ট স্ক্রিনশট যাচাইকৃত'],
    trxId: 'BKS982341KL',
    evidenceSummary: 'কল লগ ও বিকাশ স্টেটমেন্ট স্ক্রিনশট যাচাইকৃত',
    status: 'published',
    reportCount: 5,
    createdAtLabel: '২ দিন আগে',
  },
  {
    id: 'rep-inv-02',
    category: 'investment',
    categoryBn: 'ইনভেস্টমেন্ট ও ব্যবসা',
    identifierType: 'facebook_page',
    identifierHash: 'facebook.com_halal-agro-profit-bd',
    identifierDisplay: 'facebook.com/halal-agro-profit-bd',
    description:
      'গরু মোটাতাজাকরণ প্রজেক্টে মাসে ১৫% গ্যারান্টেড লাভের কথা বলে ৩০০ টাকার স্ট্যাম্পে সই করে ২ লক্ষ টাকা নেওয়ার পর প্রথম ১ মাস টাকা দিয়ে যোগাযোগ বন্ধ করে দেওয়ার অভিযোগ।',
    evidence: ['TrxID: DBBL-CHQ-44910', 'ব্যাংক ডিপোজিট স্লিপ ও স্ট্যাম্প পেপারের কপি সংযুক্ত'],
    trxId: 'DBBL-CHQ-44910',
    evidenceSummary: 'ব্যাংক ডিপোজিট স্লিপ ও স্ট্যাম্প পেপারের কপি সংযুক্ত',
    status: 'published',
    reportCount: 4,
    createdAtLabel: '৫ দিন আগে',
  },
  {
    id: 'rep-crypto-03',
    category: 'crypto',
    categoryBn: 'USDT / ডলার P2P',
    identifierType: 'wallet',
    identifierHash: 'tqry8899scamwallettrx991122',
    identifierDisplay: 'TQrY88...1122',
    description:
      'টেলিগ্রাম গ্রুপে কম রেটে ৩০০ USDT বিক্রির কথা বলে বাইন্যান্স এসক্রো ছাড়া আগে নগদে ৩৫,৪০০ টাকা নিয়ে ব্লক করে দেওয়ার অভিযোগ।',
    evidence: ['TrxID: NGD77123099', 'টেলিগ্রাম চ্যাট ও নগদ পেমেন্ট রিসিট যাচাইকৃত'],
    trxId: 'NGD77123099',
    evidenceSummary: 'টেলিগ্রাম চ্যাট ও নগদ পেমেন্ট রিসিট যাচাইকৃত',
    status: 'published',
    reportCount: 3,
    createdAtLabel: '১ সপ্তাহ আগে',
  },
  {
    id: 'rep-ecom-04',
    category: 'ecommerce',
    categoryBn: 'ই-কমার্স ও শপ',
    identifierType: 'facebook_page',
    identifierHash: 'facebook.com_gadget-flash-sale-dhaka',
    identifierDisplay: 'facebook.com/gadget-flash-sale-dhaka',
    description:
      'অরিজিনাল স্মার্টওয়াচের ভিডিও দেখিয়ে ৫০০ টাকা অগ্রিম ডেলিভারি চার্জ নেয়, কিন্তু পার্সেলে নষ্ট প্লাস্টিকের ঘড়ি পাঠানোর অভিযোগ।',
    evidence: ['TrxID: STEADFAST-88219', 'আনবক্সিং ভিডিও স্ক্রিনশট ও কুরিয়ার রিসিট'],
    trxId: 'STEADFAST-88219',
    evidenceSummary: 'আনবক্সিং ভিডিও স্ক্রিনশট ও কুরিয়ার রিসিট',
    status: 'disputed',
    reportCount: 2,
    createdAtLabel: '১০ দিন আগে',
    disputeNote:
      'পেজ কর্তৃপক্ষ আপিল করেছে যে কুরিয়ারে ভুল পণ্য গিয়েছিল এবং তারা রিফান্ড প্রক্রিয়া শুরু করেছে (মডারেশন টিম যাচাই করছে)।',
  },
  {
    id: 'rep-mfs-05',
    category: 'mfs',
    categoryBn: 'MFS (বিকাশ/নগদ/রকেট)',
    identifierType: 'phone',
    identifierHash: '01844556677',
    identifierDisplay: '0184****677',
    description:
      'ভুয়া ক্যাশ-ইন SMS পাঠিয়ে "মা হাসপাতালে অসুস্থ, ভুল করে ৫,০০০ টাকা গেছে" দাবি করে দ্রুত টাকা ফেরত চাওয়ার অভিযোগ।',
    evidence: ['TrxID: FAKE-SMS-ALERT', 'ভুয়া সেন্ডার নম্বর থেকে আসা SMS স্ক্রিনশট'],
    trxId: 'FAKE-SMS-ALERT',
    evidenceSummary: 'ভুয়া সেন্ডার নম্বর থেকে আসা SMS স্ক্রিনশট',
    status: 'published',
    reportCount: 6,
    createdAtLabel: '২ সপ্তাহ আগে',
  },
];

export interface SeedTrustProfile {
  id: string;
  investeeId: string;
  businessName: string;
  headline: string;
  docs: string[];
  status: 'draft' | 'in_review' | 'verified' | 'rejected';
  shareToken: string;
  badgeExpiresAt: string;
  reviewerNote?: string;
  updatedAtLabel: string;
}

export const INITIAL_TRUST_PROFILES: SeedTrustProfile[] = [
  {
    id: 'tp-verified-01',
    investeeId: 'seed-investee-1',
    businessName: 'বারাকা অর্গানিক ফুডস লিমিটেড (Baraka Organic Foods Ltd.)',
    headline: 'RJSC নিবন্ধিত অ্যাগ্রো ও অর্গানিক ফুড প্রসেসিং প্রতিষ্ঠান (C-178*** / 2023)',
    docs: [
      'RJSC ইনকর্পোরেশন সার্টিফিকেট',
      'হালনাগাদ ট্রেড লাইসেন্স',
      'কোম্পানির ব্যাংক একাউন্টের ৬ মাসের স্টেটমেন্ট',
      '৩ জন পূর্ববর্তী বিনিয়োগকারীর রেফারেন্স',
    ],
    status: 'verified',
    shareToken: 'TR-BARAKA-2026',
    badgeExpiresAt: 'অক্টোবর ২০২৭',
    updatedAtLabel: '১৫ দিন আগে যাচাইকৃত',
  },
  {
    id: 'tp-review-02',
    investeeId: 'seed-investee-2',
    businessName: 'সুরমা টেক সলিউশনস (Surma Tech Solutions)',
    headline: 'একক মালিকানাধীন সফটওয়্যার ও আইটি সেবা প্রতিষ্ঠান (TRAD/DNCC/049***)',
    docs: [
      'উদ্যোক্তার জাতীয় পরিচয়পত্র (NID)',
      'ঢাকা উত্তর সিটি কর্পোরেশনের ট্রেড লাইসেন্স',
      'কারেন্ট ব্যাংক একাউন্ট স্টেটমেন্ট',
    ],
    status: 'in_review',
    shareToken: 'TR-SURMA-2026',
    badgeExpiresAt: 'রিভিউ প্রক্রিয়াধীন',
    updatedAtLabel: 'গতকাল জমা দেওয়া হয়েছে',
  },
];

export interface SampleContractPreset {
  id: string;
  title: string;
  summary: string;
  text: string;
}

export const SAMPLE_CONTRACTS: SampleContractPreset[] = [
  {
    id: 'risky-stamp-contract',
    title: 'নমুনা ১: ঝুঁকিপূর্ণ ৩০০ টাকার স্ট্যাম্প চুক্তি (গ্যারান্টেড প্রফিট)',
    summary: 'মূলধন ফেরতের শর্তহীন এবং অস্বাভাবিক মাসিক লাভের অঙ্গীকারনামা',
    text: `৩০০ টাকার নন-জুডিশিয়াল স্ট্যাম্পে দ্বিপাক্ষিক বিনিয়োগ চুক্তিপত্র:
১ম পক্ষ (উদ্যোক্তা): মোঃ কামরুল হাসান, প্রোপ্রাইটর, গ্রীন ভ্যালি অ্যাগ্রো ফার্ম।
২য় পক্ষ (বিনিয়োগকারী): মোঃ ইমরান হোসেন।
শর্তাবলী:
১. ২য় পক্ষ অদ্য নগদে ২,০০,০০০ (দুই লক্ষ) টাকা ১ম পক্ষের হাতে প্রদান করলেন।
২. ১ম পক্ষ প্রতি মাসে ২য় পক্ষকে নিশ্চিত ১২% হারে ২৪,০০০ টাকা মুনাফা বিকাশের মাধ্যমে প্রদান করবেন। ব্যবসায় কোনো লোকসান হলেও ২য় পক্ষের মুনাফা কমবে না।
৩. প্রজেক্ট চলাকালীন ২য় পক্ষ কোনো অবস্থাতেই মূল টাকা ফেরত চাইতে পারবেন না এবং কবে মূল টাকা ফেরত দেওয়া হবে তা ১ম পক্ষ পরবর্তীতে সুবিধা অনুযায়ী নির্ধারণ করবেন।
৪. এই চুক্তি নিয়ে কোনো বিরোধ দেখা দিলে কোনো আদালতের আশ্রয় নেওয়া যাবে না, উভয় পক্ষ নিজেরা মিটিয়ে নেবেন।`,
  },
  {
    id: 'balanced-contract',
    title: 'নমুনা ২: তুলনামূলক স্বচ্ছ অংশীদারিত্ব চুক্তির খসড়া',
    summary: 'ব্যাংক লেনদেন, লাভ-ক্ষতির বাস্তবসম্মত বণ্টন ও প্রস্থান ধারা সহ',
    text: `অংশীদারিত্ব ও প্রকল্প বিনিয়োগ চুক্তির খসড়া:
১. সকল বিনিয়োগের অর্থ শুধুমাত্র কোম্পানির নামের তফসিলি ব্যাংক একাউন্টে (A/C: Baraka Organic Foods Ltd) চেক বা পে-অর্ডারের মাধ্যমে জমা হবে। কোনো নগদ লেনদেন গ্রহণযোগ্য নয়।
২. ত্রৈমাসিক অডিটকৃত হিসাবের ভিত্তিতে প্রকৃত নিট মুনাফার ৪০% বিনিয়োগকারী ও ৬০% পরিচালনাকারী পক্ষ পাবেন। ব্যবসায় ক্ষতি হলে প্রকৃত হিসাব অনুযায়ী উভয় পক্ষ আনুপাতিক হারে বহন করবেন।
৩. ১২ মাস পূর্ণ হওয়ার পর বিনিয়োগকারী ৩০ দিনের লিখিত নোটিশে তার মূলধন উত্তোলন করতে পারবেন এবং কোম্পানি ব্যাংকিং চ্যানেলে তা পরিশোধ করতে বাধ্য থাকবে।
৪. বাংলাদেশের প্রচলিত সালিশি আইন ও আদালতের এখতিয়ার বলবৎ থাকবে।`,
  },
];

export const OFFICIAL_HELPLINES = [
  {
    org: 'জাতীয় জরুরি সেবা (পুলিশ ও সাইবার সহায়তা)',
    number: '999',
    url: 'https://nhd.gov.bd',
    desc: 'তাৎক্ষণিক প্রতারণা বা হুমকির ক্ষেত্রে নিকটস্থ থানার সহায়তা নিতে কল করুন।',
  },
  {
    org: 'বাংলাদেশ ব্যাংক (গ্রাহক স্বার্থ সংরক্ষণ কেন্দ্র - CIPC)',
    number: '16236',
    url: 'https://www.bb.org.bd',
    desc: 'ব্যাংক ও অনুমোদিত আর্থিক প্রতিষ্ঠানের লেনদেন সংক্রান্ত অভিযোগ জানাতে।',
  },
  {
    org: 'বিকাশ (bKash) অফিসিয়াল হেল্পলাইন',
    number: '16247',
    url: 'https://www.bkash.com',
    desc: 'বিকাশ একাউন্ট বা লেনদেন বিষয়ে সরাসরি যাচাই ও অভিযোগ করতে।',
  },
  {
    org: 'নগদ (Nagad) অফিসিয়াল হেল্পলাইন',
    number: '16167',
    url: 'https://nagad.com.bd',
    desc: 'নগদ একাউন্ট সংক্রান্ত যেকোনো তথ্য ও প্রতারণা রিপোর্ট করতে।',
  },
  {
    org: 'রকেট (Rocket / DBBL) হেল্পলাইন',
    number: '16216',
    url: 'https://www.dutchbanglabank.com',
    desc: 'ডাচ-বাংলা ব্যাংক ও রকেট একাউন্টের অফিসিয়াল কাস্টমার কেয়ার।',
  },
  {
    org: 'জাতীয় ভোক্তা অধিকার সংরক্ষণ অধিদপ্তর (DNCRP)',
    number: '16121',
    url: 'https://dncrp.gov.bd',
    desc: 'ই-কমার্স ও অনলাইন শপে প্রতারণা বা নকল পণ্যের বিরুদ্ধে প্রমাণসহ অভিযোগ।',
  },
  {
    org: 'যৌথমূলধন কোম্পানি ও ফার্মসমূহের পরিদপ্তর (RJSC)',
    number: 'অফিসিয়াল পোর্টাল',
    url: 'https://roc.gov.bd',
    desc: 'কোম্পানি নিবন্ধিত কি না তা নিজে অনলাইনে নাম ও নম্বর দিয়ে যাচাই করুন।',
  },
  {
    org: 'বাংলাদেশ সিকিউরিটিজ অ্যান্ড এক্সচেঞ্জ কমিশন (BSEC)',
    number: 'অফিসিয়াল পোর্টাল',
    url: 'https://sec.gov.bd',
    desc: 'পুঁজিবাজার ও অনুমোদিত বিনিয়োগ প্রতিষ্ঠানের তালিকা যাচাই করুন।',
  },
];
