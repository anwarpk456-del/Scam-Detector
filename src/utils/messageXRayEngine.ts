import {
  analyzeSuspiciousUrl,
  inspectTelecomNumberMetadata,
  toTenPointRiskScore,
  type PhishingUrlAnalysisResult,
  type VerdictType,
} from './scamEngine.ts';

export interface ExtractedMessageEntities {
  phones: string[];
  urls: string[];
  amounts: string[];
  senderCandidate: string;
}

export interface SenderAuthenticityReport {
  rawSender: string;
  senderType: 'personal_bd_mobile' | 'official_shortcode' | 'alphanumeric_brand' | 'international' | 'unknown';
  isOfficialChannel: boolean;
  normalizedPhone: string;
  operatorBn: string;
  verdictLevel: 'high_risk' | 'caution' | 'verified_official' | 'unknown';
  headlineBn: string;
  explanationBn: string;
  flagsBn: string[];
}

export interface LiveUrlXRayEntry {
  rawUrl: string;
  normalizedUrl: string;
  hostname: string;
  finalUrl: string;
  finalHostname: string;
  isShortener: boolean;
  redirectChain: string[];
  dnsResolved: boolean | null;
  hasHttps: boolean | null;
  httpStatus: number | null;
  pageTitle: string | null;
  isApkDownload: boolean;
  riskScore: number;
  verdict: VerdictType;
  clickSafety: 'do_not_click' | 'caution' | 'likely_safe';
  clickSafetyBn: string;
  originSummaryBn: string;
  flagsBn: string[];
}

export interface OfferForensicsReport {
  isAuthenticOffer: boolean;
  campaignTypeBn: string;
  whyThisMessageArrivesBn: string;
  claimedAmount: string | null;
  riskScore: number;
  flagsBn: string[];
}

export interface MessageXRayReport {
  detectedChannelBn: string;
  timestampText: string;
  extractedText: string;
  overallRiskScore: number;
  overallRiskScore10: number;
  overallVerdict: VerdictType;
  overallHeadlineBn: string;
  clickAdviceVerdict: 'do_not_click' | 'caution' | 'likely_safe';
  clickAdviceBn: string;
  senderReport: SenderAuthenticityReport;
  offerReport: OfferForensicsReport;
  urlReports: LiveUrlXRayEntry[];
  communityReportCount: number;
  immediateActionsBn: string[];
  dontDoBn: string[];
  aiSummaryBn: string;
}

const OFFICIAL_ALPHANUMERIC_SENDERS = new Set([
  'bkash',
  'nagad',
  'rocket',
  'upay',
  'dbbl',
  'bracbank',
  'citybank',
  'ebl',
  'islamicbank',
  'ibbl',
  'dutchbangla',
  'grameenphone',
  'gp',
  'robi',
  'airtel',
  'banglalink',
  'teletalk',
  'daraz',
  'pathao',
  'foodpanda',
  'btrc',
  'nidw',
  'google',
  'meta',
  'facebook',
  'whatsapp',
]);

const OFFICIAL_SHORTCODES = new Set([
  '16247',
  '16167',
  '16216',
  '16268',
  '16221',
  '16234',
  '16259',
  '16236',
  '121',
  '123',
  '999',
  '333',
]);

const BARE_SHORTENER_PATTERN =
  /\b((?:https?:\/\/)?(?:www\.)?(?:ln\.run|bit\.ly|tinyurl\.com|t\.co|goo\.gl|cutt\.ly|rb\.gy|is\.gd|shorturl\.at|rebrand\.ly|tiny\.cc|ow\.ly|s\.id|t\.ly|short\.gy|tiny\.one|clck\.ru|v\.gd|gg\.gg|dlvr\.it|buff\.ly|lnk\.to|u\.to|kutt\.it|x\.co|han\.gl|c11\.kr|me-qr\.com|qrfy\.io|wa\.me|t\.me)\/[A-Za-z0-9_~:/?#[\]@!$&'()*+,;=.%-]+)/gi;

const GENERAL_URL_PATTERN =
  /\b((?:https?:\/\/)[^\s<>"']+|(?:www\.)[a-z0-9.-]+\.[a-z]{2,}(?:\/[^\s<>"']*)?|\b[a-z0-9][a-z0-9-]{1,40}\.(?:xyz|top|vip|tk|ml|ga|cf|gq|click|loan|buzz|work|cfd|sbs|run|win|bet|casino|club|live|cc|com|net|org|bd|com\.bd|gov\.bd|org\.bd)(?:\/[^\s<>"']*)?)/gi;

const BD_PHONE_EXTRACT_REGEX =
  /(?:\+?880[-\s]?)?0?1[3-9]\d{2}[-\s]?\d{6}\b/g;

const AMOUNT_EXTRACT_REGEX =
  /(?:৳|BDT|Tk\.?|টাকা)\s*[0-9০-৯,]+(?:\.[0-9০-৯]{1,2})?|[0-9০-৯,]+\s*(?:টাকা|BDT|Tk)/gi;

function cleanMatchedUrl(u: string): string {
  return u.trim().replace(/[.,!?;:)'"\]]+$/, '');
}

export function extractForensicEntitiesFromText(
  rawText: string,
  senderHint?: string
): ExtractedMessageEntities {
  const combined = `${senderHint || ''}\n${rawText || ''}`;

  // 1. Phones
  const phoneSet = new Set<string>();
  const rawPhones = combined.match(BD_PHONE_EXTRACT_REGEX) || [];
  for (const p of rawPhones) {
    const meta = inspectTelecomNumberMetadata(p);
    if (meta.isValid && meta.normalizedLocal) {
      phoneSet.add(meta.normalizedLocal);
    }
  }

  // 2. URLs (shortlinks + standard URLs + bare domains)
  const urlMap = new Map<string, string>();
  const addUrl = (raw: string) => {
    const cleaned = cleanMatchedUrl(raw);
    if (!cleaned || cleaned.includes('@')) return;
    // Avoid matching decimal amounts like "2,000.00" or ellipsis like "Messa..."
    if (/^\d+\.\d+$/.test(cleaned) || cleaned.includes('..')) return;
    const key = cleaned.toLowerCase().replace(/^https?:\/\//, '').replace(/^www\./, '');
    if (!urlMap.has(key)) {
      urlMap.set(key, cleaned);
    }
  };

  for (const m of combined.matchAll(BARE_SHORTENER_PATTERN)) {
    if (m[1]) addUrl(m[1]);
  }
  for (const m of combined.matchAll(GENERAL_URL_PATTERN)) {
    if (m[1]) addUrl(m[1]);
  }

  // 3. Amounts
  const amounts = Array.from(
    new Set((combined.match(AMOUNT_EXTRACT_REGEX) || []).map((a) => a.trim()))
  );

  // 4. Sender Candidate
  const cleanHint = (senderHint || '').trim();
  const senderCandidate =
    cleanHint ||
    Array.from(phoneSet)[0] ||
    '';

  return {
    phones: Array.from(phoneSet),
    urls: Array.from(urlMap.values()),
    amounts,
    senderCandidate,
  };
}

export function evaluateSenderAuthenticity(
  rawSender: string,
  messageText: string
): SenderAuthenticityReport {
  const cleanSender = (rawSender || '').trim();
  const lowerText = (messageText || '').toLowerCase();
  const claimsFinancialOrSystemAction =
    /(?:credited|withdraw|balance|account|bonus|cashback|bkash|nagad|rocket|bank|otp|pin|verify|kyc|reward|prize|টাকা|জমা|ক্যাশ|উইথড্র|অ্যাকাউন্ট|লটারি|বোনাস|বিকাশ|নগদ)/i.test(
      lowerText
    );

  if (!cleanSender) {
    return {
      rawSender: 'শনাক্ত হয়নি',
      senderType: 'unknown',
      isOfficialChannel: false,
      normalizedPhone: '',
      operatorBn: 'অজানা',
      verdictLevel: 'caution',
      headlineBn: 'প্রেরকের নম্বর বা আইডি স্পষ্ট নয়',
      explanationBn:
        'স্ক্রিনশট বা মেসেজে প্রেরকের নম্বর স্পষ্টভাবে দেখা যায়নি। অচেনা উৎস থেকে আসা যেকোনো লিংক বা টাকার প্রলোভন যাচাই ছাড়া বিশ্বাস করবেন না।',
      flagsBn: ['প্রেরকের ভেরিফায়েড অফিসিয়াল আইডি অনুপস্থিত।'],
    };
  }

  const digitsOnly = cleanSender.replace(/\D/g, '');
  if (OFFICIAL_SHORTCODES.has(digitsOnly)) {
    return {
      rawSender: cleanSender,
      senderType: 'official_shortcode',
      isOfficialChannel: true,
      normalizedPhone: digitsOnly,
      operatorBn: 'অফিশিয়াল শর্টকোড',
      verdictLevel: 'verified_official',
      headlineBn: `অফিশিয়াল শর্টকোড (${digitsOnly})`,
      explanationBn:
        'এটি পরিচিত অফিসিয়াল শর্টকোডের সাথে মিলেছে। তবু কখনোই পিন বা OTP কাউকে বলবেন না এবং সন্দেহ হলে সরাসরি অফিশিয়াল অ্যাপে ব্যালেন্স চেক করুন।',
      flagsBn: [],
    };
  }

  const telecom = inspectTelecomNumberMetadata(cleanSender);
  if (telecom.isValid && /^01[3-9]\d{8}$/.test(telecom.normalizedLocal)) {
    const flags: string[] = [
      `প্রেরক "${cleanSender}" একটি সাধারণ ব্যক্তিগত ${telecom.operatorBn} মোবাইল সিম নম্বর (${telecom.normalizedLocal})।`,
    ];

    if (claimsFinancialOrSystemAction) {
      flags.push(
        'কোনো আসল ব্যাংক, বিকাশ, নগদ, রকেট বা বৈধ প্রতিষ্ঠান কখনোই ব্যক্তিগত ১১ ডিজিটের মোবাইল সিম থেকে "Account credited / Withdraw now" বা বোনাসের SMS পাঠায় না।'
      );
      flags.push(
        'এটি বাল্ক সিমবক্স বা প্রতারক চক্রের ব্যক্তিগত সিম থেকে পাঠানো ফিশিং/স্প্যাম মেসেজ হওয়ার সম্ভাবনা অত্যন্ত প্রবল।'
      );
      return {
        rawSender: cleanSender,
        senderType: 'personal_bd_mobile',
        isOfficialChannel: false,
        normalizedPhone: telecom.normalizedLocal,
        operatorBn: telecom.operatorBn,
        verdictLevel: 'high_risk',
        headlineBn: `ভুয়া প্রেরক সতর্কতা — ব্যক্তিগত ${telecom.operatorBn} সিম (${telecom.normalizedLocal})`,
        explanationBn: `মেসেজটি কোনো ব্যাংক বা অফিসিয়াল কোম্পানি থেকে আসেনি; এটি "${telecom.normalizedLocal}" নামের একটি সাধারণ ব্যক্তিগত ${telecom.operatorBn} মোবাইল নম্বর থেকে পাঠানো হয়েছে। বৈধ আর্থিক প্রতিষ্ঠান শুধুমাত্র BTRC নিবন্ধিত Masked Sender ID (যেমন bKash, NAGAD, DBBL) ব্যবহার করে।`,
        flagsBn: flags,
      };
    }

    return {
      rawSender: cleanSender,
      senderType: 'personal_bd_mobile',
      isOfficialChannel: false,
      normalizedPhone: telecom.normalizedLocal,
      operatorBn: telecom.operatorBn,
      verdictLevel: 'caution',
      headlineBn: `ব্যক্তিগত মোবাইল নম্বর — ${telecom.operatorBn} (${telecom.normalizedLocal})`,
      explanationBn: `এটি একটি সাধারণ বাংলাদেশি ${telecom.operatorBn} সিম নম্বর, কোনো অফিসিয়াল ব্র্যান্ড আইডি নয়। প্রেরককে ব্যক্তিগতভাবে না চিনলে কোনো লিংকে ক্লিক বা লেনদেন করবেন না।`,
      flagsBn: flags,
    };
  }

  const normalizedAlpha = cleanSender.toLowerCase().replace(/[^a-z0-9]/g, '');
  if (OFFICIAL_ALPHANUMERIC_SENDERS.has(normalizedAlpha)) {
    return {
      rawSender: cleanSender,
      senderType: 'alphanumeric_brand',
      isOfficialChannel: true,
      normalizedPhone: '',
      operatorBn: 'মাস্কড ব্র্যান্ড Sender ID',
      verdictLevel: 'caution',
      headlineBn: `ব্র্যান্ড Sender ID (${cleanSender}) — তবু লিংক যাচাই জরুরি`,
      explanationBn:
        'মাস্কড ব্র্যান্ড নাম দেখালেও অনেক সময় প্রতারকরা SMS স্পুফিং করে। মেসেজে কোনো শর্টলিংক বা পিন/OTP চাওয়া থাকলে সেটি কখনোই আসল নয়।',
      flagsBn: [],
    };
  }

  if (digitsOnly.length >= 10) {
    return {
      rawSender: cleanSender,
      senderType: 'international',
      isOfficialChannel: false,
      normalizedPhone: cleanSender,
      operatorBn: 'আন্তর্জাতিক / VoIP নম্বর',
      verdictLevel: 'high_risk',
      headlineBn: `অচেনা আন্তর্জাতিক বা VoIP নম্বর (${cleanSender})`,
      explanationBn:
        'বিদেশি বা ইন্টারনেট-ভিত্তিক VoIP নম্বর থেকে আসা টাকা জমা বা বোনাস মেসেজ প্রায় সবসময়ই আন্তর্জাতিক ফিশিং বা অনলাইন বেটিং সিন্ডিকেটের কাজ।',
      flagsBn: ['অনিবন্ধিত আন্তর্জাতিক/VoIP উৎস থেকে আর্থিক প্রলোভন পাঠানো হয়েছে।'],
    };
  }

  return {
    rawSender: cleanSender,
    senderType: 'alphanumeric_brand',
    isOfficialChannel: false,
    normalizedPhone: '',
    operatorBn: 'অপরিচিত Sender ID',
    verdictLevel: 'caution',
    headlineBn: `অপরিচিত প্রেরক আইডি (${cleanSender})`,
    explanationBn:
      'এই Sender ID টি বাংলাদেশের স্বীকৃত ব্যাংক বা MFS তালিকার সাথে মেলেনি।',
    flagsBn: ['অযাচাইকৃত প্রেরক আইডি থেকে মেসেজ এসেছে।'],
  };
}

export function evaluateOfferAuthenticity(
  messageText: string,
  senderReport: SenderAuthenticityReport,
  urlReports: LiveUrlXRayEntry[],
  amounts: string[]
): OfferForensicsReport {
  const text = (messageText || '').trim();
  const flagsBn: string[] = [];
  let score = 15;
  let campaignTypeBn = 'সন্দেহজনক অপরিচিত প্রমোশনাল / ফিশিং মেসেজ';
  let whyThisMessageArrivesBn =
    'বাল্ক SMS গেটওয়ে বা ডেটা ব্রোকারের মাধ্যমে সংগ্রহ করা র‍্যান্ডম বাংলাদেশি মোবাইল নম্বরে এই ধরনের অযাচিত মেসেজ পাঠানো হয় যাতে মানুষ কৌতূহলী হয়ে লিংকে ক্লিক করে।';

  const hasFakeCreditWithdraw =
    /(?:account\s*credited|credited\s*(?:৳|tk|bdt)?\s*[\d,]+|withdraw\s*now|claim\s*now|bonus\s*credited|টাকা\s*জমা\s*হয়েছে|উইথড্র\s*করুন|টাকা\s*তুলুন)/i.test(
      text
    );
  const hasGamblingKeywords =
    /(?:casino|bet|1xbet|melbet|jeetbuzz|baji|krikya|nagad88|babu88|slot|spin|jackpot|জুয়া|বেটিং)/i.test(
      text
    );
  const hasBkashPinOtpTrap =
    /(?:pin|otp|পিন|ওটিপি|ব্লক\s*হয়ে\s*যাবে|verify\s*account|kyc\s*update|সচল\s*রাখতে)/i.test(
      text
    );
  const hasLotteryPrizeTrap =
    /(?:lottery|winner|won\s*(?:৳|tk|bdt|\$)|congratulations|লটারি|বিজয়ী|পুরস্কার|ঈদ\s*বোনাস)/i.test(
      text
    );
  const hasJobOrLoanTrap =
    /(?:part[-\s]*time\s*job|daily\s*income|instant\s*loan|কাজ\s*করে\s*আয়|সহজ\s*লোন)/i.test(
      text
    );

  if (hasFakeCreditWithdraw) {
    score += 48;
    campaignTypeBn = 'ভুয়া অ্যাকাউন্ট ক্রেডিট ও উইথড্র ফাঁদ (অনলাইন বেটিং / ফিশিং সিন্ডিকেট)';
    whyThisMessageArrivesBn =
      'এই ধরনের "Your account credited ৳2,000.00! Withdraw now" মেসেজগুলো মূলত অবৈধ অনলাইন ক্যাসিনো/বেটিং চক্র অথবা ফিশিং হ্যাকাররা ব্যক্তিগত সিম ও বাল্ক SMS সিমবক্স দিয়ে হাজার হাজার বাংলাদেশি নম্বরে পাঠায়। আপনার কোনো আসল অ্যাকাউন্টে টাকা জমা হয়নি — লোভ দেখিয়ে শর্টলিংকে ক্লিক করিয়ে অবৈধ জুয়ার সাইটে রেজিস্ট্রেশন করানো, ক্ষতিকর APK ইনস্টল করানো অথবা বিকাশ/নগদ লগইন তথ্য হাতিয়ে নেওয়াই এর মূল উদ্দেশ্য।';
    flagsBn.push(
      'অযাচিত "Account Credited / Withdraw Now" দাবি — আপনি অ্যাকাউন্ট না খুললেও ভুয়া ব্যালেন্স দেখিয়ে ক্লিক করার ফাঁদ পাতা হয়েছে।'
    );
  } else if (hasBkashPinOtpTrap) {
    score += 50;
    campaignTypeBn = 'ভুয়া অ্যাকাউন্ট ভেরিফিকেশন / PIN-OTP চুরি ফিশিং';
    whyThisMessageArrivesBn =
      'বিকাশ, নগদ বা ব্যাংকের নাম ভাঙিয়ে অ্যাকাউন্ট বন্ধ হওয়ার ভয় দেখিয়ে ভুয়া লিংকে পিন ও ওটিপি চুরি করার জন্য এই মেসেজ পাঠানো হয়।';
    flagsBn.push('অ্যাকাউন্ট ব্লক/ভেরিফিকেশনের ভয় দেখিয়ে তাৎক্ষণিক পদক্ষেপ নেওয়ার চাপ।');
  } else if (hasGamblingKeywords) {
    score += 46;
    campaignTypeBn = 'অবৈধ অনলাইন বেটিং / ক্যাসিনো স্প্যাম ক্যাম্পেইন';
    whyThisMessageArrivesBn =
      'অবৈধ অনলাইন জুয়া ও বেটিং প্ল্যাটফর্মগুলো বাল্ক SMS কিনে র‍্যান্ডম বাংলাদেশি নম্বরে ফ্রি বোনাসের লোভ দেখিয়ে ব্যবহারকারী টানার চেষ্টা করে।';
    flagsBn.push('অবৈধ অনলাইন বেটিং/ক্যাসিনো প্রলোভনের স্পষ্ট সংকেত।');
  } else if (hasLotteryPrizeTrap) {
    score += 44;
    campaignTypeBn = 'ভুয়া লটারি / ক্যাশব্যাক বোনাস প্রতারণা';
    whyThisMessageArrivesBn =
      'কোনো প্রতিযোগিতায় অংশ না নিলেও লটারি বা বোনাস জেতার মিথ্যা খবর পাঠিয়ে ফিশিং লিংক বা অগ্রিম ফি আদায়ের ফাঁদ তৈরি করা হয়।';
    flagsBn.push('অযাচিত লটারি বা পুরস্কার জেতার অবাস্তব দাবি।');
  } else if (hasJobOrLoanTrap) {
    score += 38;
    campaignTypeBn = 'ভুয়া অনলাইন চাকরি বা প্রতারণামূলক লোন অ্যাপ ক্যাম্পেইন';
    whyThisMessageArrivesBn =
      'টেলিগ্রাম টাস্ক স্ক্যাম বা অনুমোদনহীন লোন অ্যাপ চক্র সহজ আয়ের বা তাৎক্ষণিক ঋণের প্রলোভন দেখিয়ে এই ধরনের SMS পাঠায়।';
    flagsBn.push('অবাস্তব দৈনিক আয় বা তাৎক্ষণিক ঋণের প্রলোভন।');
  }

  if (senderReport.verdictLevel === 'high_risk') {
    score += 24;
    flagsBn.push('ব্যক্তিগত সিম নম্বর থেকে স্বয়ংক্রিয় আর্থিক লেনদেনের মেসেজ পাঠানো হয়েছে — যা ১০০% অনানুষ্ঠানিক ও ভুয়া প্রক্রিয়া।');
  }

  const hasShortenerUrl = urlReports.some((u) => u.isShortener);
  const hasHighRiskUrl = urlReports.some((u) => u.clickSafety === 'do_not_click');
  const hasApkUrl = urlReports.some((u) => u.isApkDownload);

  if (hasShortenerUrl) {
    score += 20;
    flagsBn.push(
      'মেসেজে শর্টলিংক (যেমন ln.run / bit.ly) ব্যবহার করে আসল ওয়েবসাইটের ঠিকানা লুকানো হয়েছে যাতে টেলিকম ফিল্টার ও ব্যবহারকারী ধরে ফেলতে না পারে।'
    );
  }
  if (hasApkUrl) {
    score += 25;
    flagsBn.push('লিংকটি থেকে ক্ষতিকর APK অ্যাপ ডাউনলোড হওয়ার ঝুঁকি শনাক্ত হয়েছে।');
  } else if (hasHighRiskUrl) {
    score += 18;
    flagsBn.push('মেসেজে থাকা লিংকটি ফিশিং বা উচ্চ-ঝুঁকিপূর্ণ গন্তব্যে নিয়ে যায়।');
  }

  const clampedScore = Math.max(8, Math.min(98, Math.round(score)));
  return {
    isAuthenticOffer: clampedScore < 38,
    campaignTypeBn,
    whyThisMessageArrivesBn,
    claimedAmount: amounts[0] || null,
    riskScore: clampedScore,
    flagsBn,
  };
}

export function buildUrlXRayEntry(params: {
  rawUrl: string;
  finalUrl: string;
  redirectChain: string[];
  dnsResolved: boolean | null;
  hasHttps: boolean | null;
  httpStatus: number | null;
  pageTitle: string | null;
  isApkDownload: boolean;
  messageContextText?: string;
}): LiveUrlXRayEntry {
  const base: PhishingUrlAnalysisResult = analyzeSuspiciousUrl({
    rawUrl: params.rawUrl,
    finalUrl: params.finalUrl,
    redirectChain: params.redirectChain,
    dnsResolved: params.dnsResolved,
    hasHttps: params.hasHttps,
  });

  let score = base.riskScore;
  const flagsBn = [...base.flagsBn];

  if (params.isApkDownload) {
    score = Math.max(score, 94);
    if (!flagsBn.some((f) => f.includes('APK'))) {
      flagsBn.unshift(
        'ক্ষতিকর Android APK ডাউনলোড শনাক্ত — এটি ইনস্টল করলে আপনার ফোনের SMS, OTP ও ব্যাংক অ্যাপ চুরি হতে পারে!'
      );
    }
  }

  if (params.pageTitle && /(?:casino|bet|slot|jeet|baji|1xbet|bonus|login|verify|bkash|nagad|withdraw)/i.test(params.pageTitle)) {
    score = Math.max(score, 86);
    flagsBn.push(`লিংকের গন্তব্য পেজের শিরোনামে ("${params.pageTitle.slice(0, 60)}") বেটিং/ফিশিং/উইথড্র প্রলোভন পাওয়া গেছে।`);
  }

  // Shortener paired with unsolicited credit/withdraw SMS is ALWAYS critical click danger
  if (
    base.isShortener &&
    params.messageContextText &&
    /(?:credited|withdraw|bonus|prize|lottery|bkash|nagad|টাকা|জমা|বোনাস)/i.test(
      params.messageContextText
    )
  ) {
    score = Math.max(score, 88);
    flagsBn.push(
      `অচেনা SMS-এ টাকার প্রলোভনের সাথে শর্টলিংক (${base.hostname}) থাকা চরম ফিশিং ও ম্যালওয়্যারের প্রমাণ — মূল ডোমেইন লুকিয়ে ক্লিক করানো হচ্ছে।`
    );
  }

  const finalScore = Math.max(8, Math.min(98, Math.round(score)));
  const verdict: VerdictType =
    finalScore >= 68 ? 'scam' : finalScore >= 38 ? 'suspicious' : 'low_risk';
  const clickSafety: LiveUrlXRayEntry['clickSafety'] =
    finalScore >= 68 ? 'do_not_click' : finalScore >= 38 ? 'caution' : 'likely_safe';

  const clickSafetyBn =
    clickSafety === 'do_not_click'
      ? 'ক্লিক করবেন না — চরম ঝুঁকিপূর্ণ (ফিশিং / বেটিং / ম্যালওয়্যার ফাঁদ)'
      : clickSafety === 'caution'
        ? 'সতর্কতা — যাচাই না করে এই লিংকে ক্লিক বা লগইন করবেন না'
        : 'তাৎক্ষণিক ক্ষতিকর সংকেত মেলেনি (তবু ব্যক্তিগত তথ্য দেওয়া থেকে বিরত থাকুন)';

  const redirectedDifferentHost =
    base.finalHostname && base.hostname && base.finalHostname !== base.hostname;

  const originSummaryBn = base.isShortener
    ? redirectedDifferentHost
      ? `এটি কোনো আসল প্রতিষ্ঠানের লিংক নয় — "${base.hostname}" শর্টলিংক ব্যবহার করে আপনাকে "${base.finalHostname}" ডোমেইনে রিডাইরেক্ট করা হচ্ছে।`
      : `এটি একটি গোপন শর্টলিংক (${base.hostname}), কোনো ব্যাংক বা অফিসিয়াল কোম্পানির মূল ওয়েবসাইট নয়। আসল গন্তব্য আড়াল করতেই এটি ব্যবহার করা হয়েছে।`
    : `ডোমেইন: ${base.finalHostname || base.hostname}${params.dnsResolved === false ? ' (ডোমেইনটি বর্তমানে অকার্যকর বা সদ্য ব্লককৃত)' : ''}`;

  return {
    rawUrl: params.rawUrl,
    normalizedUrl: base.normalizedUrl,
    hostname: base.hostname,
    finalUrl: params.finalUrl || base.normalizedUrl,
    finalHostname: base.finalHostname || base.hostname,
    isShortener: base.isShortener,
    redirectChain: params.redirectChain.length > 0 ? params.redirectChain : [base.normalizedUrl],
    dnsResolved: params.dnsResolved,
    hasHttps: params.hasHttps,
    httpStatus: params.httpStatus,
    pageTitle: params.pageTitle,
    isApkDownload: params.isApkDownload,
    riskScore: finalScore,
    verdict,
    clickSafety,
    clickSafetyBn,
    originSummaryBn,
    flagsBn: Array.from(new Set(flagsBn)),
  };
}

export function synthesizeMessageXRayReport(params: {
  detectedChannelBn: string;
  timestampText: string;
  extractedText: string;
  senderRaw: string;
  urlReports: LiveUrlXRayEntry[];
  amounts: string[];
  communityReportCount: number;
  aiRiskScore?: number;
  aiOfferOriginBn?: string;
  aiCategoryBn?: string;
  aiSummaryBn?: string;
}): MessageXRayReport {
  const senderReport = evaluateSenderAuthenticity(params.senderRaw, params.extractedText);
  const offerReport = evaluateOfferAuthenticity(
    params.extractedText,
    senderReport,
    params.urlReports,
    params.amounts
  );

  // Merge optional AI contextual explanation while preserving deterministic safety floor
  if (params.aiOfferOriginBn && params.aiOfferOriginBn.trim().length > 20 && offerReport.riskScore < 65) {
    offerReport.whyThisMessageArrivesBn = params.aiOfferOriginBn.trim();
  }
  if (params.aiCategoryBn && params.aiCategoryBn.trim().length > 4 && offerReport.riskScore < 60) {
    offerReport.campaignTypeBn = params.aiCategoryBn.trim();
  }

  const maxUrlRisk = params.urlReports.reduce((acc, u) => Math.max(acc, u.riskScore), 0);
  const communityBoost = params.communityReportCount > 0 ? 15 : 0;
  const senderRisk =
    senderReport.verdictLevel === 'high_risk'
      ? 84
      : senderReport.verdictLevel === 'caution'
        ? 46
        : 18;

  const rawCombined = Math.max(
    offerReport.riskScore,
    maxUrlRisk,
    senderRisk,
    typeof params.aiRiskScore === 'number' && Number.isFinite(params.aiRiskScore)
      ? Math.min(98, Math.max(10, Math.round(params.aiRiskScore)))
      : 0
  ) + communityBoost;

  const overallRiskScore = Math.max(8, Math.min(98, Math.round(rawCombined)));
  const overallRiskScore10 = toTenPointRiskScore(overallRiskScore);
  const overallVerdict: VerdictType =
    overallRiskScore >= 68 ? 'scam' : overallRiskScore >= 38 ? 'suspicious' : 'low_risk';

  const clickAdviceVerdict: MessageXRayReport['clickAdviceVerdict'] =
    overallRiskScore >= 68 || params.urlReports.some((u) => u.clickSafety === 'do_not_click')
      ? 'do_not_click'
      : overallRiskScore >= 38
        ? 'caution'
        : 'likely_safe';

  const overallHeadlineBn =
    overallVerdict === 'scam'
      ? 'উচ্চ ঝুঁকিপূর্ণ প্রতারণা ও ফিশিং মেসেজ শনাক্ত হয়েছে!'
      : overallVerdict === 'suspicious'
        ? 'সন্দেহজনক অপরিচিত মেসেজ — যাচাই ছাড়া কোনো পদক্ষেপ নেবেন না'
        : 'তাৎক্ষণিক বড় ঝুঁকি পাওয়া যায়নি (তবে সতর্ক থাকুন)';

  const clickAdviceBn =
    clickAdviceVerdict === 'do_not_click'
      ? 'এই মেসেজের লিংকে একদমই ক্লিক করবেন না! ক্লিক করলে ফিশিং সাইট, অবৈধ বেটিং ফাঁদ বা ক্ষতিকর APK ফাইল আপনার ফোনের নিয়ন্ত্রণ ও টাকা চুরি করতে পারে।'
      : clickAdviceVerdict === 'caution'
        ? 'লিংকটি সন্দেহজনক। কোনো লগইন, পিন, ওটিপি বা ব্যক্তিগত তথ্য দেওয়া থেকে বিরত থাকুন।'
        : 'লিংকটিতে বড় বিপদসংকেত মেলেনি, তবে অফিসিয়াল অ্যাপ বা ওয়েবসাইট সরাসরি ব্যবহার করা নিরাপদ।';

  const immediateActionsBn: string[] = [
    'মেসেজটি সাথে সাথে ডিলিট করুন এবং প্রেরকের নম্বরটি আপনার ফোনে Block ও Report Spam করুন।',
    'সত্যিই কোনো টাকা এসেছে কিনা জানতে মেসেজের লিংকে না গিয়ে সরাসরি আপনার অফিসিয়াল বিকাশ/নগদ/ব্যাংক অ্যাপে ঢুকে ব্যালেন্স দেখুন।',
    'ভুলে লিংকে ক্লিক করে কোনো তথ্য দিয়ে থাকলে দ্রুত সেই অ্যাকাউন্টের পাসওয়ার্ড/পিন পরিবর্তন করুন।',
  ];

  const dontDoBn: string[] = [
    'শর্টলিংক (যেমন ln.run / bit.ly) বা অপরিচিত ওয়েবসাইটে কখনোই ক্লিক করবেন না।',
    'কোনো ওয়েবসাইট থেকে নামানো .APK ফাইল ফোনে ইনস্টল করবেন না।',
    'প্রেরকের নম্বরে কল ব্যাক বা SMS-এর রিপ্লাই দেবেন না।',
  ];

  const aiSummaryBn =
    params.aiSummaryBn && params.aiSummaryBn.trim().length > 15
      ? params.aiSummaryBn.trim()
      : `${offerReport.campaignTypeBn}। ${senderReport.headlineBn}। ${clickAdviceBn}`;

  return {
    detectedChannelBn: params.detectedChannelBn || 'মোবাইল SMS / মেসেজিং অ্যাপ',
    timestampText: params.timestampText || '',
    extractedText: params.extractedText,
    overallRiskScore,
    overallRiskScore10,
    overallVerdict,
    overallHeadlineBn,
    clickAdviceVerdict,
    clickAdviceBn,
    senderReport,
    offerReport,
    urlReports: params.urlReports,
    communityReportCount: params.communityReportCount,
    immediateActionsBn,
    dontDoBn,
    aiSummaryBn,
  };
}
