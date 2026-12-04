export type VerdictType = 'scam' | 'suspicious' | 'low_risk' | 'unclear';
export type ConfidenceLevel = 'high' | 'medium' | 'low';

export interface ScamAnalysisResult {
  verdict: VerdictType;
  verdict_bn: string;
  risk_score: number; // Clamped between 5 and 98 (Never 0 or 100 per PRD Rule 1)
  risk_score_10: number; // 1-10 scale derived from risk analysis
  justification_bn: string; // Concise Bengali justification for the 1-10 risk score
  confidence: ConfidenceLevel;
  confidence_bn: string;
  short_summary: string;
  red_flags: string[];
  do_now: string[];
  dont_do: string[];
  needs_more_info: string[];
  matched_patterns: string[];
  report_matches: number;
  disclaimer: string;
}

export const MANDATORY_DISCLAIMER =
  'এটি AI-এর অনুমান, আইনি বা আর্থিক পরামর্শ নয়। টাকা পাঠানোর আগে অফিসিয়াল চ্যানেলে যাচাই করুন।';

export interface ScamSamplePreset {
  id: string;
  title: string;
  persona: string;
  category: 'mfs' | 'investment' | 'ecommerce' | 'crypto' | 'job' | 'ngo' | 'insurance' | 'visa';
  inputType: 'text' | 'link' | 'phone' | 'contract';
  content: string;
  identifier?: string;
}

export const SCAM_SAMPLE_PRESETS: ScamSamplePreset[] = [
  {
    id: 'ngo-microcredit',
    title: 'ভুয়া এনজিও লোন ও সঞ্চয় জামানত',
    persona: 'কবির (ক্ষুদ্র ব্যবসায়ী)',
    category: 'ngo',
    inputType: 'text',
    identifier: '01755223344',
    content:
      'আন্তর্জাতিক মানবিক উন্নয়ন এনজিও থেকে মাত্র ২% সুদে ২ লক্ষ টাকা ক্ষুদ্রঋণ অনুমোদন হয়েছে! আজই ঋণ ছাড় পেতে আমাদের ফিল্ড অফিসারের বিকাশ নম্বরে ২০,০০০ টাকা অগ্রিম সঞ্চয় জামানত ও ১,২০০ টাকা বীমা ফরম ফি পাঠান।',
  },
  {
    id: 'insurance-bonus',
    title: 'ইন্স্যুরেন্স পলিসি দ্বিগুণ ও বোনাস কল',
    persona: 'রহিমা (বীমা গ্রাহক)',
    category: 'insurance',
    inputType: 'text',
    identifier: '01811445566',
    content:
      'আপনার লাইফ ইন্স্যুরেন্স পলিসির মেয়াদপূর্তি বোনাস ও ২.৫ লক্ষ টাকা ডিভিডেন্ড চেক প্রস্তুত। মাত্র ৩ বছরে টাকা দ্বিগুণ স্কিমের টাকা আজই ব্যাংক একাউন্টে পেতে ৪,৫০০ টাকা IDRA ভ্যাট ও প্রসেসিং চার্জ বিকাশে জমা দিন।',
  },
  {
    id: 'visa-bmet-scam',
    title: 'প্রবাসী ভিসা ও এয়ারপোর্ট ক্লিয়ারেন্স',
    persona: 'সুমন (প্রবাসী কর্মী)',
    category: 'visa',
    inputType: 'text',
    identifier: '01933445566',
    content:
      'সৌদি ও ইউরোপে কোম্পানির ফ্রি ভিসা রেডি! কোনো বিএমইটি (BMET) কার্ড বা রিক্রুটিং লাইসেন্স লাগবে না, ট্যুরিস্ট ভিসায় গিয়ে ওয়ার্ক পারমিট করে দেওয়া হবে। আজই বিমানের টিকিট ও মেডিকেল বাবদ ৫০,০০০ টাকা এজেন্টের পার্সোনাল বিকাশে পাঠান।',
  },
  {
    id: 'bkash-otp',
    title: 'বিকাশ কাস্টমার কেয়ার ওটিপি কল',
    persona: 'রহিমা (গৃহিণী)',
    category: 'mfs',
    inputType: 'text',
    identifier: '01711998877',
    content:
      'প্রিয় গ্রাহক, আপনার বিকাশ একাউন্টটি সিস্টেম আপডেটের কারণে সাময়িকভাবে ব্লক করা হয়েছে। এখনই সচল করতে আপনার ফোনে পাঠানো ৬ সংখ্যার ভেরিফিকেশন কোড (OTP) এবং পিন নম্বরটি আমাদের বলুন অথবা নিচের লিংকে ক্লিক করুন: http://bkash-verify-bd.xyz/login',
  },
  {
    id: 'fb-investment',
    title: 'স্ট্যাম্প পেপারে মাসে ১৫% লাভের প্রস্তাব',
    persona: 'ইমরান (ছোট ইনভেস্টর)',
    category: 'investment',
    inputType: 'text',
    identifier: 'facebook.com/halal-agro-profit-bd',
    content:
      'মাত্র ১ লক্ষ টাকা বিনিয়োগে প্রতি মাসে ১৫,০০০ টাকা হালাল গ্যারান্টেড প্রফিট! আমাদের গরু মোটাতাজাকরণ ও অ্যাগ্রো প্রজেক্টে ৩০০ টাকার নন-জুডিশিয়াল স্ট্যাম্পে চুক্তি করে টাকা নেওয়া হয়। কোনো ঝুঁকি নেই, আজই শেষ সিট খালি আছে। দ্রুত ক্যাশ বা বিকাশে বুকিং দিন।',
  },
  {
    id: 'telegram-task',
    title: 'টেলিগ্রাম ইউটিউব লাইক ও ভিআইপি টাস্ক',
    persona: 'সাকিব (ফ্রিল্যান্সার)',
    category: 'job',
    inputType: 'text',
    identifier: 't.me/bd_earning_vip99',
    content:
      'ঘরে বসে প্রতিদিন ২০০০-৫০০০ টাকা আয় করুন! শুধু ইউটিউব ভিডিও লাইক করে স্ক্রিনশট দিন এবং সাথে সাথে ১৫০ টাকা বোনাস নিন। এরপর VIP লেভেল আনলক করতে ৩,০০০ টাকা রিচার্জ করলে সাথে সাথে ৪,২০০ টাকা ক্যাশব্যাক পাবেন।',
  },
  {
    id: 'wrong-number-mfs',
    title: 'ভুল করে টাকা গেছে দাবি করে ফেরত চাওয়া',
    persona: 'রহিমা (গৃহিণী)',
    category: 'mfs',
    inputType: 'text',
    identifier: '01844556677',
    content:
      'ভাই আমার মা হাসপাতালে খুব অসুস্থ, দোকানে টাকা পাঠাতে গিয়ে ভুল করে আপনার নম্বরে ৫,০০০ টাকা চলে গেছে। আমি মেসেজ পাঠিয়েছি দেখুন, দয়া করে এখনই এই 01844556677 নম্বরে টাকাটা ক্যাশ-আউট করে ফেরত দিন, আল্লাহ আপনার ভালো করবে।',
  },
  {
    id: 'anydesk-loan',
    title: 'অ্যানিডেস্ক (AnyDesk) ও ভুয়া লোন অ্যাপ',
    persona: 'নুসরাত (অনলাইন ক্রেতা)',
    category: 'mfs',
    inputType: 'text',
    identifier: '01988776655',
    content:
      'মাত্র ১০ মিনিটে জামানত ছাড়া ৫০,০০০ টাকা লোন অনুমোদন হয়েছে! টাকা ব্যাংক বা বিকাশে পেতে এখনই ফোনে AnyDesk অ্যাপ ডাউনলোড করে ৯ সংখ্যার কোড দিন এবং ১,৫০০ টাকা প্রসেসিং ফি জমা দিন।',
  },
];

export interface PatternRule {
  id: string;
  name_bn: string;
  weight: number;
  regex: RegExp;
  red_flag_bn: string;
  do_now_bn: string;
  dont_do_bn: string;
}

export const SCAM_PATTERN_LIBRARY: PatternRule[] = [
  {
    id: 'otp_pin_request',
    name_bn: 'পিন বা ওটিপি (OTP/PIN) চাওয়ার প্রতারণা',
    weight: 50,
    regex: /(?:otp|ওটিপি|পিন|pin\s*number|পিন\s*নম্বর|ভেরিফিকেশন\s*কোড|গোপন\s*নম্বর|৬\s*সংখ্যার\s*কোড)/i,
    red_flag_bn: 'মেসেজে বা কলে গোপন পিন (PIN) বা ওটিপি (OTP) কোড চাওয়া হয়েছে — কোনো বৈধ প্রতিষ্ঠান কখনো পিন বা ওটিপি চায় না।',
    do_now_bn: 'সাথে সাথে কল কেটে দিন এবং অফিসিয়াল হেল্পলাইনে (যেমন বিকাশ ১৬২৪৭, নগদ ১৬১৬৭) সরাসরি কল করে যাচাই করুন।',
    dont_do_bn: 'কারো সাথে ফোনের ওটিপি (OTP), পিন (PIN) বা পাসওয়ার্ড শেয়ার করবেন না।',
  },
  {
    id: 'ngo_microcredit_fraud',
    name_bn: 'ভুয়া এনজিও লোন ও অগ্রিম সঞ্চয়/বীমা ফি প্রতারণা',
    weight: 48,
    regex: /(?:এনজিও|ngo|ক্ষুদ্রঋণ|মাইক্রোক্রেডিট|সঞ্চয়\s*জামানত|সদস্য\s*ফি|ফরম\s*ফি|কিস্তি.*অগ্রিম|২%\s*সুদে.*লোন|ফিল্ড\s*অফিসার.*বিকাশ)/i,
    red_flag_bn: 'এনজিও বা ক্ষুদ্রঋণ দেওয়ার নামে ঋণ ছাড়ের আগেই ব্যক্তিগত বিকাশ/নগদে "সঞ্চয় জামানত", "সদস্য ফি" বা "বীমা ফি" দাবি করা হচ্ছে — MRA নিবন্ধিত বৈধ এনজিও কখনো এভাবে অগ্রিম টাকা নেয় না।',
    do_now_bn: 'মাইক্রোক্রেডিট রেগুলেটরি অথরিটির (MRA) অফিসিয়াল ওয়েবসাইটে (mra.gov.bd) এনজিওটির লাইসেন্স নম্বর ও স্থায়ী শাখা যাচাই করুন।',
    dont_do_bn: 'লোন পাওয়ার আশায় কোনো ফিল্ড অফিসার বা এজেন্টের ব্যক্তিগত মোবাইল ব্যাংকিং নম্বরে সঞ্চয় বা ফরম ফি পাঠাবেন না।',
  },
  {
    id: 'insurance_policy_fraud',
    name_bn: 'ভুয়া ইন্স্যুরেন্স পলিসি, অস্বাভাবিক দ্বিগুণ মুনাফা বা বোনাস কল',
    weight: 46,
    regex: /(?:ইন্স্যুরেন্স|বীমা\s*পলিসি|লাইফ\s*ইন্স্যুরেন্স|মেয়াদপূর্তি\s*বোনাস|ডিভিডেন্ড\s*চেক|৩\s*বছরে.*দ্বিগুণ|idra.*ভ্যাট|পলিসি\s*বোনাস)/i,
    red_flag_bn: 'বীমা পলিসিতে অল্প সময়ে (২-৩ বছরে) টাকা দ্বিগুণ করার অবাস্তব প্রলোভন অথবা মেয়াদপূর্তি/বোনাসের টাকা ছাড় করার নামে অগ্রিম ভ্যাট বা চার্জ চাওয়া হচ্ছে।',
    do_now_bn: 'বীমা উন্নয়ন ও নিয়ন্ত্রণ কর্তৃপক্ষের (IDRA — idra.org.bd / ১৬১৩০) মাধ্যমে কোম্পানিটি নিবন্ধিত কি না এবং UMP ই-রিসিপ্ট আসল কি না তা যাচাই করুন।',
    dont_do_bn: 'অফিসিয়াল ই-রিসিপ্ট ছাড়া হাতে লেখা রশিদে প্রিমিয়াম দেবেন না এবং বোনাস পাওয়ার জন্য আগে কোনো ফি পাঠাবেন না।',
  },
  {
    id: 'visa_bmet_fraud',
    name_bn: 'ভুয়া প্রবাসী ভিসা, BMET ছাড়া যাত্রা বা এয়ারপোর্ট ক্লিয়ারেন্স প্রতারণা',
    weight: 47,
    regex: /(?:ফ্রি\s*ভিসা|ওয়ার্ক\s*পারমিট|ট্যুরিস্ট\s*ভিসায়.*কাজ|bmet.*লাগবে\s*না|বিএমইটি.*ছাড়া|মেডিকেল\s*বাবদ.*বিকাশে|রিক্রুটিং\s*লাইসেন্স\s*ছাড়া|সৌদি.*ভিসা\s*রেডি)/i,
    red_flag_bn: 'বিএমইটি (BMET) ক্লিয়ারেন্স বা বৈধ রিক্রুটিং লাইসেন্স (RL) ছাড়া ট্যুরিস্ট ভিসায় বিদেশে কাজের প্রলোভন ও ব্যক্তিগত নম্বরে টাকা চাওয়া হচ্ছে।',
    do_now_bn: 'প্রবাসী কল্যাণ ও BMET পোর্টালে (bmet.gov.bd বা আমি প্রবাসী অ্যাপ) রিক্রুটিং এজেন্সির RL নম্বর ও ভিসার সত্যতা যাচাই করুন।',
    dont_do_bn: 'দালাল বা মধ্যস্বত্বভোগীর ব্যক্তিগত একাউন্টে বা নগদে পাসপোর্ট ও ভিসার টাকা জমা দেবেন না।',
  },
  {
    id: 'predatory_loan_app_blackmail',
    name_bn: 'অনুমোদনহীন লোন অ্যাপ ও কন্টাক্ট/ছবি ব্ল্যাকমেইল ঝুঁকি',
    weight: 46,
    regex: /(?:৭\s*দিনের\s*লোন|কন্টাক্ট\s*লিস্ট.*পারমিশন|গ্যালারি\s*অ্যাক্সেস|ছবি\s*এডিট.*মানহানি|দ্রুত\s*লোন\s*অ্যাপ|apk\s*ডাউনলোড.*লোন)/i,
    red_flag_bn: 'বাংলাদেশ ব্যাংকের অনুমোদনহীন অ্যাপের মাধ্যমে ফোনের কন্টাক্ট লিস্ট ও গ্যালারি চুরি করে অতিরিক্ত সুদ ও মানহানির ব্ল্যাকমেইল করার ঝুঁকি রয়েছে।',
    do_now_bn: 'অ্যাপটির সব পারমিশন (Contacts, Storage, Camera) বন্ধ করে আনইনস্টল করুন এবং পুলিশ সাইবার সাপোর্টে অভিযোগ জানান।',
    dont_do_bn: 'অপরিচিত APK বা অনুমোদনহীন লোন অ্যাপে জাতীয় পরিচয়পত্র ও ফোনের কন্টাক্ট অ্যাক্সেস দেবেন না।',
  },
  {
    id: 'global_parcel_customs_scam',
    name_bn: 'বিদেশি উপহার বা এয়ারপোর্ট কাস্টমস পার্সেল প্রতারণা',
    weight: 45,
    regex: /(?:কাস্টমস\s*ক্লিয়ারেন্স|এয়ারপোর্ট\s*কাস্টমস.*পার্সেল|বিদেশ\s*থেকে.*উপহার|ডলারের\s*বাক্স.*আটকে|customs\s*duty.*parcel|আইফোন.*পার্সেল\s*ফি)/i,
    red_flag_bn: 'বিদেশি বন্ধু বা লটারির দামি পার্সেল/ডলার এয়ারপোর্ট কাস্টমসে আটকে আছে বলে ক্লিয়ারেন্স ফি বা ট্যাক্স দাবি করা হচ্ছে — এটি আন্তর্জাতিক পার্সেল স্ক্যাম।',
    do_now_bn: 'এয়ারপোর্ট কাস্টমসের অফিসিয়াল নম্বরে যাচাই করুন এবং অপরিচিত বিদেশি অ্যাকাউন্টকে ব্লক করুন।',
    dont_do_bn: 'পার্সেল বা উপহার ছাড়ানোর নামে কোনো বিকাশ/নগদ বা ব্যাংক একাউন্টে কাস্টমস ফি পাঠাবেন না।',
  },
  {
    id: 'account_block_threat',
    name_bn: 'একাউন্ট বন্ধ বা ব্লক হওয়ার ভয় দেখানো',
    weight: 28,
    regex: /(?:ব্লক\s*করা\s*হয়েছে|বন্ধ\s*হয়ে\s*যাবে|সিস্টেম\s*আপডেট|account\s*blocked|suspended|সচল\s*করতে|ভেরিফাই\s*না\s*করলে)/i,
    red_flag_bn: 'একাউন্ট ব্লক বা বন্ধ হয়ে যাওয়ার ভয় দেখিয়ে তাড়াহুড়ো করে পদক্ষেপ নিতে চাপ দেওয়া হচ্ছে।',
    do_now_bn: 'ভয় না পেয়ে আপনার অফিসিয়াল অ্যাপ (বিকাশ/নগদ/ব্যাংক অ্যাপ) খুলে দেখুন একাউন্ট স্বাভাবিক আছে কি না।',
    dont_do_bn: 'তাড়াহুড়ো করে কোনো অপরিচিত নম্বরে কল ব্যাক বা তথ্য প্রদান করবেন না।',
  },
  {
    id: 'phishing_link',
    name_bn: 'সন্দেহজনক ফিশিং লিংক বা নকল ওয়েবসাইট',
    weight: 35,
    regex: /(?:https?:\/\/[^\s]*(?:\.xyz|\.top|\.club|\.work|\.click|\.vip|bkash-|nagad-|verify-|free-bonus|bit\.ly|tinyurl\.com)[^\s]*)/i,
    red_flag_bn: 'অপরিচিত বা নকল ডোমেইনের লিংক (.xyz, .vip, শর্ট লিংক ইত্যাদি) দিয়ে লগইন বা তথ্য দিতে বলা হয়েছে।',
    do_now_bn: 'লিংকের ডোমেইন নামটি অফিসিয়াল ঠিকানার (যেমন bkash.com) সাথে অক্ষরে অক্ষরে মিলিয়ে দেখুন।',
    dont_do_bn: 'সন্দেহজনক লিংকে ক্লিক করে মোবাইল নম্বর, পিন বা পাসওয়ার্ড টাইপ করবেন না।',
  },
  {
    id: 'guaranteed_high_return',
    name_bn: 'অস্বাভাবিক বা গ্যারান্টেড মুনাফার প্রলোভন',
    weight: 45,
    regex: /(?:গ্যারান্টেড\s*প্রফিট|guaranteed\s*profit|কোনো\s*ঝুঁকি\s*নেই|নিশ্চিত\s*(?:লাভ|মুনাফা|প্রফিট)|মাস(?:ে|িক)\s*(?:[১-৯][০-৯]|[1-9][0-9])%?\s*(?:নিশ্চিত\s*)?(?:লাভ|মুনাফা|প্রফিট|হাজার)|দ্বিগুণ\s*টাকা|ডাবল\s*রিটার্ন)/i,
    red_flag_bn: 'ব্যবসায় "কোনো ঝুঁকি নেই" বা অস্বাভাবিক মাসিক "গ্যারান্টেড প্রফিট" দেওয়ার প্রতিশ্রুতি দেওয়া হয়েছে, যা পনজি বা বিনিয়োগ প্রতারণার প্রধান লক্ষণ।',
    do_now_bn: 'কোম্পানিটি RJSC-তে নিবন্ধিত কি না এবং বাংলাদেশ ব্যাংক বা BSEC-এর অনুমোদন আছে কি না তা অফিসিয়াল ওয়েবসাইটে যাচাই করুন।',
    dont_do_bn: 'শুধু মৌখিক কথা বা ফেসবুক পোস্ট দেখে কোনো বিনিয়োগ প্রকল্পে টাকা পাঠাবেন না।',
  },
  {
    id: 'stamp_paper_false_security',
    name_bn: 'স্ট্যাম্প পেপারের চুক্তিকে শতভাগ নিরাপত্তা দাবি',
    weight: 25,
    regex: /(?:স্ট্যাম্পে\s*চুক্তি|নন-জুডিশিয়াল\s*স্ট্যাম্প|৩০০\s*টাকার\s*স্ট্যাম্প|স্ট্যাম্প\s*করে\s*টাকা|stamp\s*paper)/i,
    red_flag_bn: 'শুধু স্ট্যাম্প পেপারে সই করলেই টাকা নিরাপদ বলে দাবি করা হয়েছে — অনুমোদনহীন পাবলিক ডিপোজিট বা প্রতারণায় স্ট্যাম্প পেপার টাকা ফেরতের নিশ্চয়তা দেয় না।',
    do_now_bn: 'চুক্তিপত্রটি একজন নিবন্ধিত আইনজীবীকে দেখান এবং কোম্পানির গত ১ বছরের ব্যাংক স্টেটমেন্ট ও আগের বিনিয়োগকারীদের রেফারেন্স যাচাই করুন।',
    dont_do_bn: 'কোম্পানির ট্রেড লাইসেন্স, RJSC নিবন্ধন ও জামানত যাচাই ছাড়া শুধু স্ট্যাম্পের ভরসায় টাকা দেবেন না।',
  },
  {
    id: 'contract_one_sided_clauses',
    name_bn: 'একতরফা ও ঝুঁকিপূর্ণ বিনিয়োগ চুক্তির শর্ত',
    weight: 36,
    regex: /(?:আদালতের\s*আশ্রয়\s*নেওয়া\s*যাবে\s*না|মূল\s*টাকা\s*ফেরত\s*চাইতে\s*পারবেন\s*না|কোনো\s*লোকসান\s*হলেও.*মুনাফা|দায়বদ্ধ\s*থাকবে\s*না|দায়বদ্ধ\s*থাকবে\s*না|ক্যাশ\s*বা\s*বিকাশে\s*বুকিং|চেক\s*ছাড়া\s*নগদে)/i,
    red_flag_bn: 'চুক্তিপত্রে মূলধন ফেরত না দেওয়ার শর্ত, নগদ/ব্যক্তিগত বিকাশে লেনদেন অথবা আইনি প্রতিকার চাওয়ার ওপর নিষেধাজ্ঞা রয়েছে।',
    do_now_bn: 'চুক্তিতে স্বাক্ষর করার আগে একজন নিবন্ধিত কর্পোরেট আইনজীবীর মাধ্যমে প্রতিটি ধারা যাচাই করান এবং কোম্পানির নামের ব্যাংক অ্যাকাউন্ট ব্যবহার করুন।',
    dont_do_bn: 'আসল টাকা ফেরতের সুস্পষ্ট সময়সীমা ও আদালতের এখতিয়ার ছাড়া কোনো চুক্তিতে স্বাক্ষর করবেন না।',
  },
  {
    id: 'telegram_vip_task',
    name_bn: 'টেলিগ্রাম টাস্ক, ইউটিউব লাইক বা ভিআইপি রিচার্জ স্ক্যাম',
    weight: 48,
    regex: /(?:ইউটিউব\s*ভিডিও\s*লাইক|টেলিগ্রাম.*টাস্ক|vip\s*লেভেল|রিচার্জ\s*করলে.*ক্যাশব্যাক|ঘরে\s*বসে\s*প্রতিদিন.*আয়|স্ক্রিনশট\s*দিন.*বোনাস)/i,
    red_flag_bn: 'সহজ কাজের (লাইক/টাস্ক) লোভ দেখিয়ে প্রথমে অল্প টাকা দিয়ে বিশ্বাস অর্জন এবং পরে বড় অংকের "VIP রিচার্জ" বা ডিপোজিট চাওয়া হচ্ছে।',
    do_now_bn: 'এমন গ্রুপ বা চ্যানেল থেকে অবিলম্বে বের হয়ে যান এবং ব্লক করুন।',
    dont_do_bn: 'কাজ পাওয়ার জন্য বা "লেভেল আনলক" করার জন্য কখনো নিজের পকেট থেকে টাকা ডিপোজিট করবেন না।',
  },
  {
    id: 'wrong_number_reversal',
    name_bn: 'ভুল করে টাকা গেছে দাবি করে তাৎক্ষণিক ফেরত চাওয়া',
    weight: 42,
    regex: /(?:ভুল\s*করে.*টাকা\s*চলে\s*গেছে|ভুলে.*টাকা\s*গেছে|ক্যাশ-আউট\s*করে\s*ফেরত|অসুস্থ.*ভুল\s*করে.*টাকা)/i,
    red_flag_bn: 'আবেগপ্রবণ অজুহাত (মা অসুস্থ/হাসপাতাল) দেখিয়ে ভুল করে টাকা চলে গেছে দাবি করে দ্রুত অন্য নম্বরে টাকা ফেরত চাওয়া হচ্ছে (অনেক সময় ভুয়া SMS পাঠানো হয়)।',
    do_now_bn: 'SMS-এর ওপর নির্ভর না করে আপনার বিকাশ/নগদ অ্যাপে ঢুকে আসল ব্যালেন্স ও স্টেটমেন্ট চেক করুন এবং কাস্টমার কেয়ারের মাধ্যমে রিভার্সাল প্রক্রিয়া অনুসরণ করুন।',
    dont_do_bn: 'আসল ব্যালেন্স না দেখে এবং কাস্টমার কেয়ারকে না জানিয়ে নিজে থেকে অন্য কোনো নম্বরে টাকা পাঠাবেন না।',
  },
  {
    id: 'remote_access_app',
    name_bn: 'রিমোট অ্যাপ (AnyDesk/TeamViewer) ইনস্টলের চাপ',
    weight: 52,
    regex: /(?:anydesk|teamviewer|rustdesk|অ্যানিডেস্ক|স্ক্রিন\s*শেয়ার|৯\s*সংখ্যার\s*কোড)/i,
    red_flag_bn: 'ফোনে AnyDesk বা রিমোট কন্ট্রোল অ্যাপ ইনস্টল করতে বলা হয়েছে, যার মাধ্যমে অন্য প্রান্ত থেকে আপনার ফোনের SMS ও ব্যাংক/MFS অ্যাপ নিয়ন্ত্রণ করা সম্ভব।',
    do_now_bn: 'যদি ইতিমধ্যে AnyDesk বা অনুরূপ অ্যাপ ইনস্টল করে থাকেন, সাথে সাথে ইন্টারনেট বন্ধ করে অ্যাপটি আনইনস্টল করুন।',
    dont_do_bn: 'কোনো কাস্টমার কেয়ার বা লোন এজেন্টের কথায় ফোনে রিমোট অ্যাক্সেস অ্যাপ ইনস্টল করবেন না।',
  },
  {
    id: 'advance_fee_loan_lottery',
    name_bn: 'লোন বা লটারির জন্য অগ্রিম প্রসেসিং ফি দাবি',
    weight: 40,
    regex: /(?:প্রসেসিং\s*ফি|processing\s*fee|লটারি\s*জিতেছেন|লাকি\s*ড্র|জামানত\s*ছাড়া.*লোন|অগ্রিম.*জমা\s*দিন)/i,
    red_flag_bn: 'লোন বা পুরস্কারের টাকা পাওয়ার আগে অগ্রিম "প্রসেসিং ফি" বা চার্জ জমা দিতে বলা হচ্ছে।',
    do_now_bn: 'প্রতিষ্ঠানটির নাম বাংলাদেশ ব্যাংকের অনুমোদিত আর্থিক প্রতিষ্ঠানের তালিকায় আছে কি না তা যাচাই করুন।',
    dont_do_bn: 'লোন বা পুরস্কার পাওয়ার আশায় আগে থেকে কোনো প্রসেসিং ফি বা ভ্যাট পাঠাবেন না।',
  },
  {
    id: 'crypto_p2p_no_escrow',
    name_bn: 'এসক্রো ছাড়া সরাসরি USDT/ডলার লেনদেনের চাপ',
    weight: 44,
    regex: /(?:usdt|টিআরসি২০|trc20|বাইন্যান্স\s*এসক্রো.*ছাড়া|আগে.*টাকা\s*পাঠান.*ডলার|কম\s*রেটে.*usdt)/i,
    red_flag_bn: 'বাজারমূল্যের চেয়ে কম রেটে ডলার/USDT বিক্রির লোভ দেখিয়ে মধ্যস্থতাকারী (Escrow) ছাড়া আগে টাকা পাঠাতে বলা হচ্ছে।',
    do_now_bn: 'বিক্রেতার মোবাইল নম্বর ও ওয়ালেট অ্যাড্রেস স্ক্যাম চেক রিপোর্ট ডাটাবেসে সার্চ করুন।',
    dont_do_bn: 'অপরিচিত ব্যক্তির কাছে কখনোই আগে টাকা বা কয়েন ট্রান্সফার করবেন না এবং বাংলাদেশে অনুমোদনহীন বৈদেশিক মুদ্রা/ক্রিপ্টো লেনদেনের আইনি ঝুঁকি সম্পর্কে সতর্ক থাকুন।',
  },
  {
    id: 'urgency_pressure',
    name_bn: 'কৃত্রিম তাড়াহুড়ো ও মানসিক চাপ সৃষ্টি',
    weight: 18,
    regex: /(?:এখনই|আজই\s*শেষ\s*সুযোগ|মাত্র\s*১০\s*মিনিটে|১\s*মিনিটে|দ্রুত\s*বুকিং|সীমিত\s*সময়ের\s*জন্য)/i,
    red_flag_bn: 'চিন্তা করার বা যাচাই করার সময় না দিয়ে "এখনই" বা "আজই শেষ সুযোগ" বলে তাড়াহুড়ো তৈরি করা হচ্ছে।',
    do_now_bn: 'যেকোনো আর্থিক সিদ্ধান্ত নেওয়ার আগে অন্তত ২৪ ঘণ্টা সময় নিন এবং পরিবারের অভিজ্ঞ কারো সাথে কথা বলুন।',
    dont_do_bn: 'তাড়াহুড়োর চাপে পড়ে যাচাই ছাড়া টাকা পাঠাবেন না।',
  },
];

export type IdType = 'phone' | 'facebook_page' | 'wallet' | 'url' | 'other';

function detectIdType(raw: string): IdType {
  const s = raw.trim();
  const digits = s.replace(/\D/g, '');
  if (
    (digits.length === 11 && digits.startsWith('01')) ||
    (digits.length === 13 && digits.startsWith('8801')) ||
    (digits.length === 10 && digits.startsWith('1'))
  ) {
    return 'phone';
  }
  if (/facebook\.com|fb\.com/i.test(s)) {
    return 'facebook_page';
  }
  if (/^https?:\/\//i.test(s) || /\.[a-z]{2,}\//i.test(s)) {
    return 'url';
  }
  return 'other';
}

/**
 * Normalizes a phone number, Facebook page, URL, or wallet identifier.
 * Supports both normalizeIdentifier(type, raw) and normalizeIdentifier(raw).
 */
export function normalizeIdentifier(typeOrRaw: IdType | string, maybeRaw?: string): string {
  const isTwoArg = typeof maybeRaw === 'string';
  const type: IdType = isTwoArg
    ? (typeOrRaw as IdType)
    : detectIdType(typeOrRaw);
  const raw = isTwoArg ? maybeRaw : typeOrRaw;

  const s = raw.trim();
  if (!s) return '';
  if (type === 'phone') {
    let d = s.replace(/\D/g, '');
    if (d.startsWith('880')) d = '0' + d.slice(3);
    if (d.length === 10 && d.startsWith('1')) d = '0' + d;
    return d;
  }
  if (type === 'facebook_page' || type === 'url') {
    return s
      .toLowerCase()
      .replace(/^https?:\/\//, '')
      .replace(/^www\./, '')
      .replace(/[?#].*$/, '')
      .replace(/\/+$/, '');
  }
  return s;
}

export async function hashIdentifier(type: IdType, raw: string): Promise<string> {
  const data = new TextEncoder().encode(`${type}:${normalizeIdentifier(type, raw)}`);
  const buf = await crypto.subtle.digest('SHA-256', data);
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export function maskIdentifier(type: IdType, raw: string): string {
  const n = normalizeIdentifier(type, raw);
  if (type === 'phone') return n.length >= 6 ? `${n.slice(0, 3)}••••••${n.slice(-2)}` : '••••';
  if (n.length <= 8) return n.slice(0, 2) + '•••';
  return `${n.slice(0, 4)}•••${n.slice(-3)}`;
}

/**
 * Masks PII in identifiers for public display per PRD §8 & §10 ("পাবলিক রিপোর্টে ব্যক্তিগত তথ্য ঢাকা থাকবে").
 */
export function maskIdentifierDisplay(
  raw: string,
  type: 'phone' | 'page_url' | 'facebook_page' | 'wallet' | 'url' | 'other'
): string {
  const mappedType: IdType = type === 'page_url' ? 'facebook_page' : type;
  return maskIdentifier(mappedType, raw);
}

/**
 * Converts a 0-100 risk score (or optional explicit 1-10 score) into a clamped 1..10 integer score.
 */
export function toTenPointRiskScore(riskScore100: number, explicitScore10?: number): number {
  const from100 = Math.max(1, Math.min(10, Math.round((Number(riskScore100) || 0) / 10)));
  if (typeof explicitScore10 === 'number' && Number.isFinite(explicitScore10)) {
    return Math.max(1, Math.min(10, Math.round(explicitScore10)));
  }
  return from100;
}

/**
 * Enforces PRD §7 strict AI output rules:
 * 1. Never say "100% safe" or "100% scam" (clamps score to 5..98 and scrubs "১০০%").
 * 2. Never call a person "স্ক্যামার" or "খারাপ মানুষ" directly; frame as risk indicators.
 * 3. Always attach mandatory disclaimer and 1-10 risk score + Bengali justification.
 */
export function sanitizeAiVerdict(raw: Partial<ScamAnalysisResult>): ScamAnalysisResult {
  const rawScore = typeof raw.risk_score === 'number' && !Number.isNaN(raw.risk_score) ? Math.round(raw.risk_score) : 50;
  const clampedScore = Math.max(5, Math.min(98, rawScore));
  const score10 = toTenPointRiskScore(clampedScore, raw.risk_score_10);

  let verdict: VerdictType = raw.verdict || 'unclear';
  if (!['scam', 'suspicious', 'low_risk', 'unclear'].includes(verdict)) {
    verdict = clampedScore >= 75 ? 'scam' : clampedScore >= 40 ? 'suspicious' : 'low_risk';
  }

  const scrubText = (str: string): string =>
    str
      .replace(/১০০%\s*(?:নিরাপদ|স্ক্যাম|নিশ্চিত)/g, 'অত্যন্ত')
      .replace(/100%\s*(?:safe|scam|sure)/gi, 'অত্যন্ত')
      .replace(/এই\s*ব্যক্তি\s*একজন\s*স্ক্যামার/g, 'এই প্রস্তাবে প্রতারণার জোরালো লক্ষণ রয়েছে')
      .replace(/খারাপ\s*মানুষ/g, 'ঝুঁকিপূর্ণ আচরণ');

  const verdictLabels: Record<VerdictType, string> = {
    scam: 'উচ্চ ঝুঁকি (প্রতারণার জোরালো লক্ষণ)',
    suspicious: 'সন্দেহজনক (সতর্কতা জরুরি)',
    low_risk: 'ঝুঁকি তুলনামূলক কম (তবু যাচাই করুন)',
    unclear: 'বোঝা যাচ্ছে না (আরও তথ্য প্রয়োজন)',
  };

  const confidence: ConfidenceLevel =
    raw.confidence && ['high', 'medium', 'low'].includes(raw.confidence) ? raw.confidence : 'medium';

  const confidenceLabels: Record<ConfidenceLevel, string> = {
    high: 'উচ্চ মাত্রার মিল',
    medium: 'মাঝারি মাত্রার মিল',
    low: 'কম তথ্যভিত্তিক অনুমান',
  };

  const redFlags = (raw.red_flags && raw.red_flags.length > 0
    ? raw.red_flags
    : verdict === 'unclear'
      ? ['পর্যাপ্ত তথ্যের অভাব রয়েছে — মেসেজের পুরো অংশ বা স্ক্রিনশট প্রয়োজন।']
      : ['কোনো সুস্পষ্ট প্রতারণার কীওয়ার্ড পাওয়া যায়নি, তবে অপরিচিত লেনদেনে সর্বদা সতর্ক থাকুন।']
  ).map(scrubText);

  const doNow = (raw.do_now && raw.do_now.length > 0
    ? raw.do_now
    : [
        'টাকা পাঠানোর আগে অফিসিয়াল হেল্পলাইন বা ওয়েবসাইটে যাচাই করুন।',
        'পরিবারের অভিজ্ঞ কোনো সদস্যের সাথে বিষয়টি শেয়ার করুন।',
      ]
  ).map(scrubText);

  const dontDo = (raw.dont_do && raw.dont_do.length > 0
    ? raw.dont_do
    : [
        'কারো সাথে ফোনের ওটিপি (OTP) বা পিন (PIN) নম্বর শেয়ার করবেন না।',
        'যাচাই ছাড়া তাড়াহুড়ো করে কোনো টাকা পাঠাবেন না।',
      ]
  ).map(scrubText);

  const defaultSummary =
    'প্রদত্ত তথ্যের ভিত্তিতে ঝুঁকির লক্ষণগুলো বিশ্লেষণ করা হয়েছে। টাকা পাঠানোর আগে নিচের নির্দেশনাগুলো অনুসরণ করুন।';
  const shortSummary = scrubText(raw.short_summary || defaultSummary);
  const justificationBn = scrubText(
    (raw.justification_bn && raw.justification_bn.trim()) ||
      `১–১০ স্কেলে এই প্রস্তাব বা বার্তার ঝুঁকি স্কোর ${score10}/১০ নির্ধারণ করা হয়েছে। ${shortSummary}`
  );

  return {
    verdict,
    verdict_bn: verdictLabels[verdict],
    risk_score: clampedScore,
    risk_score_10: score10,
    justification_bn: justificationBn,
    confidence,
    confidence_bn: confidenceLabels[confidence],
    short_summary: shortSummary,
    red_flags: redFlags,
    do_now: doNow,
    dont_do: dontDo,
    needs_more_info: (raw.needs_more_info || []).map(scrubText),
    matched_patterns: raw.matched_patterns || [],
    report_matches: raw.report_matches ?? 0,
    disclaimer: MANDATORY_DISCLAIMER,
  };
}

/**
 * Deterministic Bengali Scam Pattern Analyzer (used both for instant pre-scoring and fallback).
 */
export function analyzeInputWithPatterns(
  text: string,
  identifier = '',
  reportMatches = 0,
  hasImage = false
): ScamAnalysisResult {
  const combined = `${text} ${identifier}`.trim();

  // Rule 2: If input is too short and has no image or report matches, return 'unclear'
  if (combined.length < 10 && !hasImage && reportMatches === 0) {
    return sanitizeAiVerdict({
      verdict: 'unclear',
      risk_score: 25,
      confidence: 'low',
      short_summary:
        'আপনার দেওয়া তথ্যটি খুব ছোট হওয়ায় ঝুঁকি সঠিকভাবে বোঝা যাচ্ছে না। অনুগ্রহ করে সম্পূর্ণ মেসেজ, লিংক বা স্ক্রিনশট দিন।',
      red_flags: ['বিশ্লেষণের জন্য পর্যাপ্ত টেক্সট বা প্রসঙ্গ নেই।'],
      do_now: [
        'পুরো মেসেজটি কপি করে পেস্ট করুন অথবা স্ক্রিনশট আপলোড করুন।',
        'যে নম্বর বা পেজ থেকে মেসেজ এসেছে সেটি উল্লেখ করুন।',
      ],
      dont_do: [
        'নিশ্চিত না হয়ে কোনো টাকা পাঠাবেন না বা লিংকে ক্লিক করবেন না।',
        'কারো কাছে ওটিপি (OTP) বা পিন বলবেন না।',
      ],
      needs_more_info: [
        'মেসেজটি কে পাঠিয়েছে এবং কী দাবি করেছে?',
        'কোনো টাকা, পিন, ওটিপি বা লিংকে ক্লিক করতে বলা হয়েছে কি?',
      ],
      matched_patterns: [],
      report_matches: 0,
    });
  }

  let totalWeight = 12;
  const redFlags: string[] = [];
  const doNowSet = new Set<string>();
  const dontDoSet = new Set<string>();
  const matchedPatterns: string[] = [];

  for (const rule of SCAM_PATTERN_LIBRARY) {
    if (rule.regex.test(combined)) {
      totalWeight += rule.weight;
      matchedPatterns.push(rule.name_bn);
      redFlags.push(rule.red_flag_bn);
      doNowSet.add(rule.do_now_bn);
      dontDoSet.add(rule.dont_do_bn);
    }
  }

  if (reportMatches > 0) {
    totalWeight += Math.min(45, reportMatches * 18);
    redFlags.unshift(
      `এই নম্বর/পেজ/ওয়ালেটের বিরুদ্ধে আমাদের ক্রাউডসোর্সড ডাটাবেসে ${reportMatches}টি পূর্ববর্তী অভিযোগ পাওয়া গেছে।`
    );
    doNowSet.add('রিপোর্ট ডাটাবেস ট্যাবে গিয়ে এই শনাক্তকারীর বিরুদ্ধে জমা পড়া অভিযোগের বিবরণ দেখুন।');
  }

  // Always include OTP/PIN safety rule
  dontDoSet.add('কোনো অবস্থাতেই আপনার বিকাশ/নগদ/ব্যাংকের পিন (PIN) বা ওটিপি (OTP) কাউকে বলবেন না।');

  const riskScore = Math.max(8, Math.min(96, totalWeight));
  let verdict: VerdictType = 'low_risk';
  if (riskScore >= 70) {
    verdict = 'scam';
  } else if (riskScore >= 38) {
    verdict = 'suspicious';
  } else {
    verdict = 'low_risk';
  }

  const confidence: ConfidenceLevel =
    matchedPatterns.length >= 2 || reportMatches >= 2
      ? 'high'
      : matchedPatterns.length === 1 || reportMatches === 1
        ? 'medium'
        : 'low';

  let shortSummary = '';
  if (verdict === 'scam') {
    shortSummary = `সতর্কতা! এই তথ্যে প্রতারণার অত্যন্ত জোরালো লক্ষণ (${matchedPatterns.slice(0, 2).join(', ') || 'একাধিক অভিযোগ'}) পাওয়া গেছে। এখনই কোনো টাকা পাঠাবেন না বা গোপন তথ্য দেবেন না।`;
  } else if (verdict === 'suspicious') {
    shortSummary = `এই মেসেজ বা প্রস্তাবটিতে কিছু সন্দেহজনক লক্ষণ রয়েছে। টাকা লেনদেন বা সিদ্ধান্ত নেওয়ার আগে অফিসিয়াল মাধ্যমে যাচাই করা জরুরি।`;
  } else {
    shortSummary = `প্রাথমিক পরীক্ষায় বড় কোনো প্রতারণার লক্ষণ ধরা পড়েনি, তবে অনলাইনে কখনোই ১০০% নিরাপদ ধরে নেওয়া উচিত নয়। অফিসিয়াল চ্যানেলে যাচাই করে নিন।`;
  }

  const riskScore10 = toTenPointRiskScore(riskScore);
  const riskScore10Bn = String(riskScore10).replace(/\d/g, (d) => '০১২৩৪৫৬৭৮৯'[Number(d)]);
  const justificationBn =
    matchedPatterns.length > 0
      ? `১–১০ স্কেলে এই প্রস্তাব/চুক্তির ঝুঁকি স্কোর ${riskScore10Bn}/১০। কারণ এখানে ${matchedPatterns
          .slice(0, 3)
          .join(', ')}—এ ধরনের ঝুঁকিপূর্ণ লক্ষণ পাওয়া গেছে। কোনো টাকা পাঠানোর আগে অফিসিয়াল নিবন্ধন ও শর্ত যাচাই করা জরুরি।`
      : hasImage
        ? `ছবির স্ক্রিনশটের সাথে পর্যাপ্ত লেখা না থাকলে ঝুঁকি পুরোপুরি বোঝা কঠিন; প্রাথমিক স্কোর ${riskScore10Bn}/১০। স্ক্রিনশটের পাশাপাশি চুক্তির মূল লেখা বা প্রস্তাবের বিবরণ পেস্ট করলে আরও নিখুঁত বিশ্লেষণ পাবেন।`
        : `প্রাথমিক বিশ্লেষণে সুস্পষ্ট প্রতারণার শব্দ পাওয়া যায়নি (স্কোর ${riskScore10Bn}/১০)। তবুও যেকোনো আর্থিক লেনদেন বা চুক্তির আগে প্রতিষ্ঠানের অফিসিয়াল নিবন্ধন যাচাই করুন।`;

  return sanitizeAiVerdict({
    verdict,
    risk_score: riskScore,
    risk_score_10: riskScore10,
    justification_bn: justificationBn,
    confidence,
    short_summary: shortSummary,
    red_flags: redFlags.length > 0 ? redFlags : ['সুস্পষ্ট স্ক্যাম প্যাটার্ন পাওয়া যায়নি, তবে লেনদেনের আগে প্রাপকের পরিচয় নিশ্চিত করুন।'],
    do_now: Array.from(doNowSet),
    dont_do: Array.from(dontDoSet),
    needs_more_info:
      verdict === 'low_risk'
        ? ['যদি ফোনে অন্য কোনো প্রতিশ্রুতি দেওয়া হয়ে থাকে তবে সেটিও লিখে আবার চেক করুন।']
        : [],
    matched_patterns: matchedPatterns,
    report_matches: reportMatches,
  });
}

/**
 * M2: Investment Due-Diligence & Red-Flag Calculator
 */
export interface InvestmentAssessmentInput {
  promisedMonthlyReturnPct: number;
  isGuaranteedClaim: boolean;
  isUrgentPressure: boolean;
  demandsCashOrPersonalMfs: boolean;
  noPrincipalReturnClause: boolean;
  verifiedRjsc: boolean;
  verifiedBsecOrBb: boolean;
  checkedBankStatement: boolean;
  calledPastInvestors: boolean;
}

export interface InvestmentAssessmentOutput {
  riskScore: number;
  verdictBn: string;
  level: 'high' | 'medium' | 'low';
  warnings: string[];
  nextSteps: string[];
}

export function evaluateInvestmentDueDiligence(input: InvestmentAssessmentInput): InvestmentAssessmentOutput {
  let score = 20;
  const warnings: string[] = [];
  const nextSteps: string[] = [];

  if (input.promisedMonthlyReturnPct >= 5) {
    score += input.promisedMonthlyReturnPct >= 10 ? 32 : 20;
    warnings.push(
      `মাসে ${input.promisedMonthlyReturnPct}% (বছরে ${input.promisedMonthlyReturnPct * 12}%) মুনাফার প্রতিশ্রুতি স্বাভাবিক ব্যাংকিং বা ব্যবসার তুলনায় অস্বাভাবিক বেশি।`
    );
  }
  if (input.isGuaranteedClaim) {
    score += 22;
    warnings.push('ব্যবসায় লাভ-ক্ষতি উভয়ই থাকে; "গ্যারান্টেড প্রফিট" বা "কোনো ঝুঁকি নেই" বলা একটি বড় লাল পতাকা।');
  }
  if (input.isUrgentPressure) {
    score += 14;
    warnings.push('"আজই শেষ সুযোগ" বা দ্রুত টাকা দেওয়ার চাপ যাচাই প্রক্রিয়া এড়ানোর কৌশল হতে পারে।');
  }
  if (input.demandsCashOrPersonalMfs) {
    score += 18;
    warnings.push('কোম্পানির নামের ব্যাংক একাউন্ট ছাড়া নগদে বা ব্যক্তিগত বিকাশ/নগদে টাকা নেওয়া ঝুঁকিপূর্ণ।');
  }
  if (input.noPrincipalReturnClause) {
    score += 16;
    warnings.push('চুক্তিতে মূলধন ফেরতের সুস্পষ্ট সময়সীমা ও ক্ষতিপূরণের ধারা না থাকলে আইনি সুরক্ষা দুর্বল হয়।');
  }

  // Due diligence deductions (protective steps completed)
  if (input.verifiedRjsc) score -= 8;
  else nextSteps.push('RJSC অফিসিয়াল ওয়েবসাইটে (roc.gov.bd) কোম্পানির নিবন্ধন নম্বর নিজে মিলিয়ে দেখুন।');

  if (input.verifiedBsecOrBb) score -= 8;
  else nextSteps.push('জনসাধারণের কাছ থেকে তহবিল সংগ্রহের জন্য BSEC বা বাংলাদেশ ব্যাংকের অনুমোদন আছে কি না যাচাই করুন।');

  if (input.checkedBankStatement) score -= 6;
  else nextSteps.push('কোম্পানির নামের ব্যাংক একাউন্টের গত ৬-১২ মাসের আসল স্টেটমেন্ট দেখুন।');

  if (input.calledPastInvestors) score -= 6;
  else nextSteps.push('আগের অন্তত ২-৩ জন বিনিয়োগকারীর সাথে সরাসরি কথা বলে তাদের অভিজ্ঞতা জানুন।');

  const finalScore = Math.max(10, Math.min(98, score));
  const level = finalScore >= 65 ? 'high' : finalScore >= 40 ? 'medium' : 'low';
  const verdictBn =
    level === 'high'
      ? 'উচ্চ বিনিয়োগ ঝুঁকি — এখনই টাকা বিনিয়োগ করবেন না'
      : level === 'medium'
        ? 'মাঝারি ঝুঁকি — সব কাগজপত্র ও রেফারেন্স যাচাই না করে এগোবেন না'
        : 'প্রাথমিক যাচাই ইতিবাচক — তবু নিবন্ধিত আইনজীবীর মাধ্যমে চুক্তি রিভিউ করান';

  return {
    riskScore: finalScore,
    verdictBn,
    level,
    warnings,
    nextSteps,
  };
}

/**
 * M3: Facebook Page / Seller Public Signal Evaluator (Zero private scraping)
 */
export interface FbPageSignalInput {
  pageAgeMonths: number;
  nameChangeCount: number;
  adminsOutsideBdOrHidden: boolean;
  demandsFullAdvancePayment: boolean;
  hasMismatchReviews: boolean;
  reportDbMatchCount: number;
}

export function evaluateFbPageSignals(input: FbPageSignalInput): {
  level: 'red' | 'yellow' | 'green';
  levelBn: string;
  score: number;
  reasons: string[];
} {
  let score = 12;
  const reasons: string[] = [];

  if (input.pageAgeMonths < 3) {
    score += 28;
    reasons.push('পেজটি খুব নতুন (৩ মাসের কম বয়সী) — মৌসুমি অফার বা প্রতারণার জন্য নতুন পেজ খোলা হতে পারে।');
  } else if (input.pageAgeMonths < 12) {
    score += 12;
    reasons.push('পেজটির বয়স ১ বছরের কম।');
  }

  if (input.nameChangeCount >= 2) {
    score += 25;
    reasons.push(`পেজটির নাম ${input.nameChangeCount} বার পরিবর্তন করা হয়েছে — পুরোনো পেজ কিনে বা পরিচয় বদলে চালানো হতে পারে।`);
  } else if (input.nameChangeCount === 1) {
    score += 10;
    reasons.push('পেজটির নাম আগে ১ বার পরিবর্তন করা হয়েছে।');
  }

  if (input.adminsOutsideBdOrHidden) {
    score += 18;
    reasons.push('Page Transparency অনুযায়ী অ্যাডমিনের অবস্থান অস্পষ্ট বা দেশের বাইরে।');
  }

  if (input.demandsFullAdvancePayment) {
    score += 22;
    reasons.push('ক্যাশ অন ডেলিভারি (COD) না দিয়ে পুরো টাকা বা বড় অগ্রিম দাবি করছে।');
  }

  if (input.hasMismatchReviews) {
    score += 20;
    reasons.push('ক্রেতাদের কমেন্টে "ভিডিওর সাথে পণ্য মেলেনি" বা রিফান্ড না পাওয়ার অভিযোগ রয়েছে।');
  }

  if (input.reportDbMatchCount > 0) {
    score += Math.min(40, input.reportDbMatchCount * 20);
    reasons.unshift(`স্ক্যাম চেক ডাটাবেসে এই পেজের বিরুদ্ধে ${input.reportDbMatchCount}টি অভিযোগ রয়েছে।`);
  }

  const clamped = Math.max(8, Math.min(97, score));
  const level = clamped >= 65 ? 'red' : clamped >= 35 ? 'yellow' : 'green';
  const levelBn =
    level === 'red'
      ? 'লাল সতর্কতা (উচ্চ ঝুঁকি — অগ্রিম টাকা পাঠাবেন না)'
      : level === 'yellow'
        ? 'হলুদ সতর্কতা (সন্দেহজনক — ক্যাশ অন ডেলিভারিতে পণ্য খুলে দেখে নিন)'
        : 'সবুজ সংকেত (পাবলিক তথ্য স্বাভাবিক, তবু COD-তে যাচাই করে নিন)';

  return {
    level,
    levelBn,
    score: clamped,
    reasons:
      reasons.length > 0
        ? reasons
        : ['পাবলিক তথ্যে বড় কোনো অসংগতি দেখা যায়নি, তবু ডেলিভারিম্যানের সামনে প্যাকেট খুলে পণ্য যাচাই করুন।'],
  };
}

export interface CheckHistoryItem {
  id?: string;
  mode: string;
  verdict: string;
  riskScore: number;
}

export interface RiskDistributionBucket {
  rangeBn: string;
  shortLabelBn: string;
  count: number;
  percentage: number;
  fill: string;
  bgSoft: string;
}

export interface RiskDistributionSummary {
  buckets: RiskDistributionBucket[];
  totalChecks: number;
  avgRiskScore: number;
  highRiskCount: number;
  suspiciousCount: number;
  lowRiskCount: number;
}

/**
 * Pure helper to aggregate user's past check risk scores into 4 distribution buckets for Recharts.
 */
export function aggregateCheckRiskDistribution(
  checks: CheckHistoryItem[]
): RiskDistributionSummary {
  const counts = [0, 0, 0, 0]; // 0-25, 26-50, 51-75, 76-100
  let sumScore = 0;
  let highRiskCount = 0;
  let suspiciousCount = 0;
  let lowRiskCount = 0;

  for (const item of checks) {
    const s = Math.max(0, Math.min(100, Math.round(Number(item.riskScore) || 0)));
    sumScore += s;
    if (s <= 25) {
      counts[0] += 1;
      lowRiskCount += 1;
    } else if (s <= 50) {
      counts[1] += 1;
    } else if (s <= 75) {
      counts[2] += 1;
      suspiciousCount += 1;
    } else {
      counts[3] += 1;
      highRiskCount += 1;
    }
  }

  const totalChecks = checks.length;
  const avgRiskScore = totalChecks > 0 ? Math.round(sumScore / totalChecks) : 0;
  const pct = (c: number) => (totalChecks > 0 ? Math.round((c / totalChecks) * 100) : 0);

  const buckets: RiskDistributionBucket[] = [
    {
      rangeBn: '০–২৫ (কম ঝুঁকি)',
      shortLabelBn: '০–২৫',
      count: counts[0],
      percentage: pct(counts[0]),
      fill: '#067647',
      bgSoft: '#E8F7EE',
    },
    {
      rangeBn: '২৬–৫০ (অস্পষ্ট/মাঝারি)',
      shortLabelBn: '২৬–৫০',
      count: counts[1],
      percentage: pct(counts[1]),
      fill: '#5B7CFA',
      bgSoft: '#EEF2FF',
    },
    {
      rangeBn: '৫১–৭৫ (সন্দেহজনক)',
      shortLabelBn: '৫১–৭৫',
      count: counts[2],
      percentage: pct(counts[2]),
      fill: '#B54708',
      bgSoft: '#FFF4E5',
    },
    {
      rangeBn: '৭৬–১০০ (উচ্চ ঝুঁকি)',
      shortLabelBn: '৭৬–১০০',
      count: counts[3],
      percentage: pct(counts[3]),
      fill: '#B42318',
      bgSoft: '#FDECEC',
    },
  ];

  return {
    buckets,
    totalChecks,
    avgRiskScore,
    highRiskCount,
    suspiciousCount,
    lowRiskCount,
  };
}

export type ShieldSectorType = 'ngo' | 'insurance' | 'visa' | 'loan_app';

export interface SectorChecklistQuestion {
  id: string;
  questionBn: string;
  isProtective: boolean; // true = answering Yes reduces risk; false = answering Yes is a red flag
  weight: number;
  warningBn: string;
  actionBn: string;
}

export const SECTOR_SHIELD_QUESTIONS: Record<ShieldSectorType, SectorChecklistQuestion[]> = {
  ngo: [
    {
      id: 'ngo_demands_advance_savings',
      questionBn: 'ঋণ ছাড় হওয়ার আগেই কি বিকাশ/নগদে "সঞ্চয় জামানত", "বীমা ফি" বা "সদস্য ফরম ফি" চাইছে?',
      isProtective: false,
      weight: 38,
      warningBn: 'ঋণ বিতরণের আগে মোবাইল ব্যাংকিংয়ে সঞ্চয় বা ফরম ফি চাওয়া ভুয়া এনজিও প্রতারণার সবচেয়ে বড় লক্ষণ।',
      actionBn: 'কোনো অবস্থাতেই ঋণ হাতে পাওয়ার আগে বিকাশ/নগদে সঞ্চয় বা বীমা ফি পাঠাবেন না।',
    },
    {
      id: 'ngo_online_only_no_branch',
      questionBn: 'এনজিওটি কি শুধুমাত্র ফেসবুক পেজ/হোয়াটসঅ্যাপে কার্যক্রম চালাচ্ছে (আপনার এলাকায় স্থায়ী অফিস নেই)?',
      isProtective: false,
      weight: 26,
      warningBn: 'MRA নিবন্ধিত ক্ষুদ্রঋণ প্রতিষ্ঠানের অনুমোদিত মাঠ পর্যায়ের শাখা অফিস থাকে; শুধু ফেসবুকে লোন দেওয়া হয় না।',
      actionBn: 'সরাসরি শাখা অফিসে গিয়ে ব্যবস্থাপকের পরিচয় ও সাইনবোর্ড যাচাই করুন।',
    },
    {
      id: 'ngo_verified_mra',
      questionBn: 'আপনি কি মাইক্রোক্রেডিট রেগুলেটরি অথরিটির (mra.gov.bd) তালিকায় এনজিওটির নাম ও সনদ নম্বর মিলিয়ে দেখেছেন?',
      isProtective: true,
      weight: 18,
      warningBn: 'MRA বা NGOAB সনদ নম্বর যাচাই না করে লেনদেন করলে প্রতারিত হওয়ার ঝুঁকি থাকে।',
      actionBn: 'mra.gov.bd ওয়েবসাইটে গিয়ে লাইসেন্সপ্রাপ্ত এনজিওর তালিকা চেক করুন।',
    },
    {
      id: 'ngo_unrealistic_low_interest',
      questionBn: 'বিনা জামানতে ১-২% সুদে বা সরকারি অনুদানের নামে কি বড় অংকের ঋণের প্রলোভন দিচ্ছে?',
      isProtective: false,
      weight: 22,
      warningBn: 'অস্বাভাবিক কম সুদে বা সরকারি অনুদানের নামে তাৎক্ষণিক ঋণের অফার সাধারণত অগ্রিম ফি হাতিয়ে নেওয়ার ফাঁদ।',
      actionBn: 'MRA নির্ধারিত সুদের হার ও আনুষ্ঠানিক পাসবই ছাড়া কোনো মৌখিক প্রস্তাবে বিশ্বাস করবেন না।',
    },
  ],
  insurance: [
    {
      id: 'ins_double_in_short_term',
      questionBn: 'এজেন্ট কি ২ থেকে ৪ বছরের মধ্যে জমানো টাকা "দ্বিগুণ বা তিনগুণ" হওয়ার গ্যারান্টি দিচ্ছে?',
      isProtective: false,
      weight: 34,
      warningBn: 'কোনো বৈধ জীবন বীমা বা সাধারণ বীমা কোম্পানিতে ২-৪ বছরে টাকা দ্বিগুণ হওয়ার স্কিম থাকে না।',
      actionBn: 'কোম্পানির মুদ্রিত অফিসিয়াল প্রসপেক্টাস ও IDRA অনুমোদিত পলিসি চার্ট দেখুন।',
    },
    {
      id: 'ins_bonus_advance_fee',
      questionBn: 'পলিসির বোনাস, মেয়াদপূর্তি বা লটারির টাকা ছাড় করার নামে কি অগ্রিম ভ্যাট/চার্জ বিকাশে চাইছে?',
      isProtective: false,
      weight: 38,
      warningBn: 'বীমা দাবির টাকা বা বোনাস পেতে কখনো অগ্রিম বিকাশ চার্জ দিতে হয় না — এটি একটি সংঘবদ্ধ প্রতারণা চক্র।',
      actionBn: 'বীমা কোম্পানির প্রধান কার্যালয়ের কাস্টমার কেয়ারে সরাসরি কল করে পলিসি স্ট্যাটাস জানুন।',
    },
    {
      id: 'ins_handwritten_receipt_only',
      questionBn: 'প্রিমিয়াম জমার পর কি অফিসিয়াল SMS বা ই-রিসিপ্ট (UMP) না দিয়ে শুধু কাঁচা রশিদ দিচ্ছে?',
      isProtective: false,
      weight: 26,
      warningBn: 'IDRA-এর নিয়ম অনুযায়ী প্রিমিয়াম জমা হলে গ্রাহকের ফোনে অফিসিয়াল ই-রিসিপ্ট ও মেসেজ আসার কথা।',
      actionBn: 'IDRA UMP পোর্টাল বা কোম্পানির অ্যাপে আপনার পলিসি নম্বর দিয়ে জমার হিসাব চেক করুন।',
    },
    {
      id: 'ins_verified_idra',
      questionBn: 'কোম্পানিটি কি বীমা উন্নয়ন ও নিয়ন্ত্রণ কর্তৃপক্ষের (idra.org.bd) অনুমোদিত তালিকায় রয়েছে?',
      isProtective: true,
      weight: 18,
      warningBn: 'IDRA অনুমোদনহীন সমবায় বা মাল্টিপারপাস সোসাইটির নামে বীমা পলিসি খোলা সম্পূর্ণ অবৈধ।',
      actionBn: 'idra.org.bd ওয়েবসাইটে অনুমোদিত লাইফ ও নন-লাইফ ইন্স্যুরেন্স কোম্পানির তালিকা দেখুন।',
    },
  ],
  visa: [
    {
      id: 'visa_tourist_as_work',
      questionBn: 'ট্যুরিস্ট বা ভিজিট ভিসায় বিদেশে পাঠিয়ে সেখানে গিয়ে "ওয়ার্ক পারমিট/ফ্রি ভিসা" করে দেওয়ার কথা বলছে?',
      isProtective: false,
      weight: 36,
      warningBn: 'ট্যুরিস্ট ভিসায় গিয়ে বৈধ কাজের ভিসা না পেয়ে হাজারো প্রবাসী বিদেশে বিপদে পড়েন ও নিঃস্ব হন।',
      actionBn: 'শুধুমাত্র বৈধ এমপ্লয়মেন্ট (Work) ভিসা এবং চুক্তিপত্র দেখে যাত্রা করুন।',
    },
    {
      id: 'visa_no_bmet_rl',
      questionBn: 'এজেন্সির কি বৈধ রিক্রুটিং লাইসেন্স (RL নম্বর) নেই অথবা বিএমইটি (BMET) স্মার্টকার্ড ছাড়া পাঠাতে চাইছে?',
      isProtective: false,
      weight: 34,
      warningBn: 'BMET বহির্গমন ছাড়পত্র ও বৈধ RL এজেন্সি ছাড়া বিদেশে কাজের উদ্দেশ্যে যাওয়া ঝুঁকিপূর্ণ ও বেআইনি।',
      actionBn: 'আমি প্রবাসী (Ami Probashi) অ্যাপ বা bmet.gov.bd-তে RL নম্বর ও ভিসা যাচাই করুন।',
    },
    {
      id: 'visa_personal_payment',
      questionBn: 'ভিসা বা টিকিটের টাকা কি এজেন্সির ব্যাংক একাউন্টের বদলে দালালের ব্যক্তিগত বিকাশ বা নগদ ক্যাশে চাইছে?',
      isProtective: false,
      weight: 24,
      warningBn: 'রশিদ ও ব্যাংক লেনদেন ছাড়া দালালের হাতে নগদে টাকা দিলে প্রতারণার পর আইনি প্রমাণ পাওয়া যায় না।',
      actionBn: 'সরকার নির্ধারিত অভিবাসন ব্যয় শুধুমাত্র নিবন্ধিত রিক্রুটিং এজেন্সির ব্যাংক একাউন্টে জমা দিন।',
    },
    {
      id: 'visa_verified_embassy',
      questionBn: 'আপনি কি সংশ্লিষ্ট দেশের দূতাবাস বা সরকারি ভিসা পোর্টালে পাসপোর্ট নম্বর দিয়ে ভিসা চেক করেছেন?',
      isProtective: true,
      weight: 18,
      warningBn: 'ফটোশপ করা নকল ভিসা পেপার বা ভুয়া জব অফার লেটার দিয়ে প্রায়ই টাকা হাতিয়ে নেওয়া হয়।',
      actionBn: 'সংশ্লিষ্ট দেশের অফিসিয়াল ই-ভিসা পোর্টালে (যেমন সৌদি Enjaz/Musaned, মালয়েশিয়া FWCMS) ভিসা নম্বর যাচাই করুন।',
    },
  ],
  loan_app: [
    {
      id: 'loan_contacts_permission',
      questionBn: 'লোন অ্যাপটি কি আপনার ফোনের কন্টাক্ট লিস্ট (Contacts), গ্যালারি ও মেসেজের পারমিশন চাইছে?',
      isProtective: false,
      weight: 40,
      warningBn: 'অবৈধ লোন অ্যাপ কন্টাক্ট লিস্ট ও ছবি চুরি করে পরবর্তীতে আত্মীয়দের কাছে মানহানিকর মেসেজ পাঠিয়ে ব্ল্যাকমেইল করে।',
      actionBn: 'সাথে সাথে অ্যাপটির পারমিশন রিমুভ করে আনইনস্টল করুন।',
    },
    {
      id: 'loan_7day_high_interest',
      questionBn: 'লোন পরিশোধের মেয়াদ কি মাত্র ৭–১৪ দিন এবং কাটা হচ্ছে ৩০%–৪০% সার্ভিস চার্জ?',
      isProtective: false,
      weight: 34,
      warningBn: '৭ দিনের চড়া সুদের অ্যাপগুলো বাংলাদেশ ব্যাংকের অনুমোদনহীন এবং এগুলো সাইবার ব্ল্যাকমেইল চক্রের ফাঁদ।',
      actionBn: 'এমন অ্যাপ থেকে টাকা নেবেন না; ইতিমধ্যে হয়রানির শিকার হলে পুলিশ সাইবার সাপোর্টে রিপোর্ট করুন।',
    },
    {
      id: 'loan_apk_or_telegram',
      questionBn: 'অ্যাপটি কি গুগল প্লে-স্টোরের বাইরে (হোয়াটসঅ্যাপ/টেলিগ্রাম APK লিংক) থেকে ডাউনলোড করতে বলা হয়েছে?',
      isProtective: false,
      weight: 28,
      warningBn: 'অপরিচিত APK ফাইলে স্পাইওয়্যার থাকে যা আপনার ব্যাংক ও বিকাশ ওটিপি চুরি করতে পারে।',
      actionBn: 'ফোন থেকে অপরিচিত APK মুছে ফেলুন এবং মোবাইল ব্যাংকিং পিন পরিবর্তন করুন।',
    },
    {
      id: 'loan_verified_bb',
      questionBn: 'প্রতিষ্ঠানটি কি বাংলাদেশ ব্যাংকের তফসিলি ব্যাংক বা অনুমোদিত আর্থিক প্রতিষ্ঠানের (NBFI) তালিকাভুক্ত?',
      isProtective: true,
      weight: 18,
      warningBn: 'বাংলাদেশ ব্যাংক বা MRA-এর অনুমোদন ছাড়া কোনো অ্যাপের মাধ্যমে ক্ষুদ্রঋণ বা ডিজিটাল লোন দেওয়া অবৈধ।',
      actionBn: 'bb.org.bd ওয়েবসাইটে অনুমোদিত ব্যাংক ও আর্থিক প্রতিষ্ঠানের তালিকা মিলিয়ে নিন।',
    },
  ],
};

export interface SectorVerificationResult {
  sector: ShieldSectorType;
  riskScore: number;
  level: 'high' | 'medium' | 'low';
  verdictBn: string;
  redFlags: string[];
  actionSteps: string[];
  officialPortalNameBn: string;
  officialPortalUrl: string;
  hotlineBn: string;
}

export function evaluateSectorVerification(
  sector: ShieldSectorType,
  checkedIds: Record<string, boolean>,
  registrationOrLicenseText = ''
): SectorVerificationResult {
  const questions = SECTOR_SHIELD_QUESTIONS[sector];
  let score = 20;
  const redFlags: string[] = [];
  const actionSteps: string[] = [];

  for (const q of questions) {
    const isChecked = Boolean(checkedIds[q.id]);
    if (!q.isProtective && isChecked) {
      score += q.weight;
      redFlags.push(q.warningBn);
      actionSteps.push(q.actionBn);
    } else if (q.isProtective && isChecked) {
      score -= q.weight;
    } else if (q.isProtective && !isChecked) {
      actionSteps.push(q.actionBn);
    }
  }

  const regTrim = registrationOrLicenseText.trim();
  if (regTrim.length > 0) {
    if (sector === 'ngo' && /mra|এমআরএ|[0-9]{3,}/i.test(regTrim)) {
      score -= 6;
    } else if (sector === 'visa' && /^rl[-\s]?[0-9]{3,5}$/i.test(regTrim)) {
      score -= 8;
    }
  } else {
    score += 8;
    redFlags.push('প্রতিষ্ঠানটির কোনো নিবন্ধন বা লাইসেন্স নম্বর প্রদান করা হয়নি।');
  }

  const clampedScore = Math.max(8, Math.min(97, score));
  const level: 'high' | 'medium' | 'low' =
    clampedScore >= 65 ? 'high' : clampedScore >= 38 ? 'medium' : 'low';

  const portalMeta: Record<
    ShieldSectorType,
    { name: string; url: string; hotline: string; highMsg: string; medMsg: string; lowMsg: string }
  > = {
    ngo: {
      name: 'মাইক্রোক্রেডিট রেগুলেটরি অথরিটি (MRA) ও NGOAB',
      url: 'https://mra.gov.bd',
      hotline: 'MRA অফিসিয়াল পোর্টাল (mra.gov.bd) / জাতীয় হেল্পলাইন ৯৯৯',
      highMsg: 'উচ্চ ঝুঁকি — এটি ভুয়া এনজিও বা অগ্রিম সঞ্চয় হাতানোর ফাঁদ হওয়ার প্রবল আশঙ্কা রয়েছে!',
      medMsg: 'সন্দেহজনক এনজিও প্রস্তাব — MRA সনদ ও স্থায়ী শাখা যাচাই ছাড়া টাকা দেবেন না।',
      lowMsg: 'প্রাথমিক তথ্য ইতিবাচক — তবু MRA ওয়েবসাইটে লাইসেন্স মিলিয়ে শাখা অফিসে লেনদেন করুন।',
    },
    insurance: {
      name: 'বীমা উন্নয়ন ও নিয়ন্ত্রণ কর্তৃপক্ষ (IDRA)',
      url: 'https://idra.org.bd',
      hotline: 'IDRA হেল্পলাইন ১৬১৩০ (idra.org.bd)',
      highMsg: 'উচ্চ ঝুঁকি — ভুয়া ইন্স্যুরেন্স বোনাস কল বা অনুমোদনহীন পলিসির জোরালো লক্ষণ!',
      medMsg: 'সন্দেহজনক বীমা প্রস্তাব — IDRA নিবন্ধন ও অফিসিয়াল ই-রিসিপ্ট ছাড়া প্রিমিয়াম দেবেন না।',
      lowMsg: 'প্রাথমিক যাচাই ইতিবাচক — প্রিমিয়াম জমার পর UMP ই-রিসিপ্ট SMS নিশ্চিত করুন।',
    },
    visa: {
      name: 'জনশক্তি কর্মসংস্থান ও প্রশিক্ষণ ব্যুরো (BMET / আমি প্রবাসী)',
      url: 'https://bmet.gov.bd',
      hotline: 'প্রবাস বন্ধু কল সেন্টার ১৬১৩৫ (bmet.gov.bd)',
      highMsg: 'উচ্চ ঝুঁকি — ভুয়া ভিসা বা অবৈধ মানবপাচার/দালাল চক্রের প্রবল লক্ষণ!',
      medMsg: 'সন্দেহজনক ভিসা অফার — BMET ক্লিয়ারেন্স ও RL এজেন্সির ব্যাংক একাউন্ট ছাড়া টাকা দেবেন না।',
      lowMsg: 'প্রাথমিক যাচাই ইতিবাচক — যাত্রার আগে BMET স্মার্টকার্ড ও দূতাবাসের ভিসা পোর্টালে মিলিয়ে নিন।',
    },
    loan_app: {
      name: 'বাংলাদেশ ব্যাংক গ্রাহক স্বার্থ সংরক্ষণ কেন্দ্র (BFIU / CIPC)',
      url: 'https://bb.org.bd',
      hotline: 'বাংলাদেশ ব্যাংক হেল্পলাইন ১৬২৩৬ / সাইবার পুলিশ ০১৩২০০০০৮৮৮',
      highMsg: 'উচ্চ ঝুঁকি — এটি অনুমোদনহীন প্রিডেটরি লোন অ্যাপ ও সাইবার ব্ল্যাকমেইল ফাঁদ!',
      medMsg: 'সন্দেহজনক ডিজিটাল লোন অফার — কন্টাক্ট পারমিশন বা অগ্রিম প্রসেসিং ফি দেবেন না।',
      lowMsg: 'প্রাথমিক যাচাই ইতিবাচক — শুধুমাত্র বাংলাদেশ ব্যাংক অনুমোদিত ব্যাংকের অফিশিয়াল অ্যাপ ব্যবহার করুন।',
    },
  };

  const meta = portalMeta[sector];
  const verdictBn =
    level === 'high' ? meta.highMsg : level === 'medium' ? meta.medMsg : meta.lowMsg;

  return {
    sector,
    riskScore: clampedScore,
    level,
    verdictBn,
    redFlags:
      redFlags.length > 0
        ? redFlags
        : ['কোনো বড় লাল পতাকা চিহ্নিত হয়নি, তবে সরকারি পোর্টালে নিবন্ধন নম্বর মিলিয়ে নেওয়া আবশ্যক।'],
    actionSteps:
      actionSteps.length > 0
        ? Array.from(new Set(actionSteps))
        : [`${meta.name}-এর ওয়েবসাইটে (${meta.url}) চূড়ান্ত যাচাই সম্পন্ন করুন।`],
    officialPortalNameBn: meta.name,
    officialPortalUrl: meta.url,
    hotlineBn: meta.hotline,
  };
}

export interface PoliceGdDraftInput {
  victimName: string;
  victimPhone: string;
  policeStation: string;
  district: string;
  scamTypeBn: string;
  incidentDate: string;
  scammerIdentifier: string;
  amountBdt: string;
  transactionId: string;
  extraDetails: string;
}

export function generatePoliceGdDraft(input: PoliceGdDraftInput): string {
  const name = input.victimName.trim() || '[আপনার পূর্ণ নাম]';
  const phone = input.victimPhone.trim() || '[আপনার মোবাইল নম্বর]';
  const thana = input.policeStation.trim() || '[থানার নাম]';
  const district = input.district.trim() || '[জেলার নাম]';
  const scamType = input.scamTypeBn.trim() || 'অনলাইন আর্থিক ও সাইবার প্রতারণা';
  const dateStr = input.incidentDate.trim() || new Date().toLocaleDateString('bn-BD');
  const scammerId = input.scammerIdentifier.trim() || '[প্রতারকের মোবাইল নম্বর / পেজ লিংক]';
  const amount = input.amountBdt.trim() || '[টাকার পরিমাণ]';
  const trx = input.transactionId.trim() || 'প্রযোজ্য নয় / স্ক্রিনশটে সংযুক্ত';
  const details =
    input.extraDetails.trim() ||
    'অভিযুক্ত ব্যক্তি/প্রতিষ্ঠান কৌশলে মিথ্যা প্রলোভন ও ভুল তথ্য দিয়ে আমার কাছ থেকে উক্ত অর্থ হাতিয়ে নিয়েছে এবং বর্তমানে যোগাযোগ বন্ধ করে দিয়েছে।';

  return `বরাবর,
ভারপ্রাপ্ত কর্মকর্তা (OC)
${thana} থানা, ${district}।

বিষয়: ${scamType}-এর মাধ্যমে অর্থ আত্মসাৎ ও প্রতারণা প্রসঙ্গে সাধারণ ডায়েরি (GD) অন্তর্ভুক্তির আবেদন।

জনাব,
বিনীত নিবেদন এই যে, আমি নিম্নস্বাক্ষরকারী ${name}, মোবাইল নম্বর: ${phone}। গত ${dateStr} তারিখে আমি একটি সংঘবদ্ধ চক্রের মাধ্যমে "${scamType}"-এর শিকার হয়েছি।

ঘটনার বিবরণ:
১. প্রতারণার ধরন: ${scamType}
২. প্রতারকের ব্যবহৃত নম্বর / পেজ / পরিচয়: ${scammerId}
৩. ক্ষতিগ্রস্ত বা প্রতারিত অর্থের পরিমাণ: ${amount} টাকা
৪. লেনদেনের ট্রানজেকশন আইডি (TrxID) / মাধ্যম: ${trx}
৫. বিস্তারিত ঘটনা: ${details}

উক্ত ঘটনার স্বপক্ষে আমার কাছে কল রেকর্ড/মেসেজের স্ক্রিনশট এবং আর্থিক লেনদেনের প্রমাণাদি সংরক্ষিত আছে। এমতাবস্থায়, উক্ত বিষয়টি আপনার থানার সাধারণ ডায়েরিভুক্ত (GD) করে প্রতারক চক্রকে শনাক্তকরণ ও আমার অর্থ উদ্ধারে প্রয়োজনীয় আইনানুগ ব্যবস্থা গ্রহণ করতে মর্জি হয়।

বিনীত নিবেদক,
নাম: ${name}
মোবাইল: ${phone}
তারিখ: ${new Date().toLocaleDateString('bn-BD')}`;
}

export interface LiveScamRadarAlert {
  id: string;
  titleBn: string;
  sectorBn: string;
  severity: 'critical' | 'high' | 'elevated';
  trendPctBn: string;
  trapMechanismBn: string;
  verifyRuleBn: string;
  modeTarget: ShieldSectorType | 'message' | 'investment';
}

export const LIVE_SCAM_RADAR_ALERTS: LiveScamRadarAlert[] = [
  {
    id: 'radar-ngo',
    titleBn: 'ভুয়া এনজিও ক্ষুদ্রঋণ ও অগ্রিম সঞ্চয় জামানত ফাঁদ',
    sectorBn: 'এনজিও ও মাইক্রোক্রেডিট (MRA)',
    severity: 'critical',
    trendPctBn: '+৪২% রিপোর্ট বৃদ্ধি',
    trapMechanismBn:
      'ফেসবুক বা হোয়াটসঅ্যাপে নামী এনজিওর লোগো ব্যবহার করে ২ লক্ষ টাকা ঋণের প্রলোভন দেখায় এবং লোন ছাড়ের আগে বিকাশে ১০% সঞ্চয় ও বীমা ফি চায়।',
    verifyRuleBn: 'mra.gov.bd-তে লাইসেন্স যাচাই করুন; কোনো বৈধ এনজিও বিকাশে অগ্রিম সঞ্চয় নেয় না।',
    modeTarget: 'ngo',
  },
  {
    id: 'radar-insurance',
    titleBn: 'ইন্স্যুরেন্স পলিসি বোনাস কল ও ৩ বছরে দ্বিগুণ স্কিম',
    sectorBn: 'বীমা ও ইন্স্যুরেন্স (IDRA)',
    severity: 'critical',
    trendPctBn: '+৩৬% রিপোর্ট বৃদ্ধি',
    trapMechanismBn:
      'বীমা অফিসের কর্মকর্তা সেজে ফোন করে বলে আপনার পলিসির বড় বোনাস চেক রেডি, আজই পেতে সরকারি ভ্যাট/চার্জ বিকাশে পাঠান।',
    verifyRuleBn: 'IDRA হেল্পলাইন ১৬১৩০ বা UMP ই-রিসিপ্ট পোর্টালে পলিসি নম্বর মিলিয়ে নিন।',
    modeTarget: 'insurance',
  },
  {
    id: 'radar-visa',
    titleBn: 'বিএমইটি (BMET) ছাড়া ইউরোপ/মধ্যপ্রাচ্যের ফ্রি ভিসা প্রতারণা',
    sectorBn: 'প্রবাসী ভিসা ও কর্মসংস্থান',
    severity: 'high',
    trendPctBn: '+৩১% রিপোর্ট বৃদ্ধি',
    trapMechanismBn:
      'ট্যুরিস্ট ভিসাকে ওয়ার্ক পারমিট বলে চালিয়ে দেওয়া এবং নকল ফ্লাইট টিকিট ও মেডিকেল রিপোর্ট দেখিয়ে দালালের ব্যক্তিগত একাউন্টে টাকা নেওয়া।',
    verifyRuleBn: 'আমি প্রবাসী অ্যাপ ও bmet.gov.bd-তে রিক্রুটিং লাইসেন্স (RL) যাচাই করুন।',
    modeTarget: 'visa',
  },
  {
    id: 'radar-loan-app',
    titleBn: '৭ দিনের অনুমোদনহীন লোন অ্যাপ ও কন্টাক্ট ব্ল্যাকমেইল',
    sectorBn: 'ডিজিটাল লোন ও সাইবার ক্রাইম',
    severity: 'critical',
    trendPctBn: '+৪৮% রিপোর্ট বৃদ্ধি',
    trapMechanismBn:
      'অ্যাপ ইনস্টলের সময় ফোনের সব কন্টাক্ট ও গ্যালারি চুরি করে; পরে ৩ হাজার টাকার লোনের বিপরীতে ১০ হাজার টাকা দাবি করে আত্মীয়দের কল দেয়।',
    verifyRuleBn: 'বাংলাদেশ ব্যাংক অনুমোদনহীন কোনো লোন অ্যাপ ফোনে ইনস্টল বা কন্টাক্ট পারমিশন দেবেন না।',
    modeTarget: 'loan_app',
  },
  {
    id: 'radar-customs',
    titleBn: 'বিদেশি বন্ধু বা এয়ারপোর্ট কাস্টমস পার্সেল ক্লিয়ারেন্স স্ক্যাম',
    sectorBn: 'আন্তর্জাতিক ও গ্লোবাল স্ক্যাম',
    severity: 'high',
    trendPctBn: '+২৫% রিপোর্ট বৃদ্ধি',
    trapMechanismBn:
      'সোশ্যাল মিডিয়ায় বিদেশি পরিচয়ে বন্ধুত্ব করে দামি আইফোন বা ডলারের পার্সেল পাঠানোর কথা বলে এবং এয়ারপোর্ট কাস্টমস ফি দাবি করে।',
    verifyRuleBn: 'কাস্টমস কখনো ব্যক্তিগত বিকাশ বা ব্যাংক একাউন্টে পার্সেল শুল্ক গ্রহণ করে না।',
    modeTarget: 'message',
  },
  {
    id: 'radar-telegram-task',
    titleBn: 'টেলিগ্রাম ইউটিউব লাইক ও ভিআইপি প্রিপেইড টাস্ক',
    sectorBn: 'অনলাইন জব ও টাস্ক স্ক্যাম',
    severity: 'elevated',
    trendPctBn: '+৩৯% রিপোর্ট বৃদ্ধি',
    trapMechanismBn:
      'প্রথমে ১-২টি ভিডিও লাইক করালে ১৫০-৩০০ টাকা বিকাশে পাঠায়; বিশ্বাস অর্জনের পর "VIP টাস্ক" আনলক করতে হাজার হাজার টাকা রিচার্জ করায়।',
    verifyRuleBn: 'কাজ করার জন্য যেখানে উল্টো টাকা ডিপোজিট করতে হয় সেটি নিশ্চিত প্রতারণা।',
    modeTarget: 'message',
  },
];

export interface KnownMraNgoEntry {
  canonicalBn: string;
  aliases: RegExp;
  mraCodeExample: string;
}

export const KNOWN_MRA_LICENSED_NGOS: KnownMraNgoEntry[] = [
  { canonicalBn: 'ব্র্যাক (BRAC)', aliases: /(?:brac|ব্র্যাক)/i, mraCodeExample: '00002-00064-00018' },
  { canonicalBn: 'আশা (ASA)', aliases: /(?:\basa\b|আশা)/i, mraCodeExample: '00043-00238-00015' },
  { canonicalBn: 'বুরো বাংলাদেশ (BURO Bangladesh)', aliases: /(?:buro|বুরো\s*বাংলাদেশ|বুরো)/i, mraCodeExample: '00008-00595-00013' },
  { canonicalBn: 'টিএমএসএস (TMSS)', aliases: /(?:tmss|টিএমএসএস|ঠেঙ্গামারা)/i, mraCodeExample: '00037-00230-00022' },
  { canonicalBn: 'শক্তি ফাউন্ডেশন (Shakti Foundation)', aliases: /(?:shakti|শক্তি\s*ফাউন্ডেশন)/i, mraCodeExample: '00031-00009-00060' },
  { canonicalBn: 'জাগরণী চক্র ফাউন্ডেশন (JCF)', aliases: /(?:jcf|জাগরণী\s*চক্র|jagorani)/i, mraCodeExample: '00038-00161-00065' },
  { canonicalBn: 'পদক্ষেপ মানবিক উন্নয়ন কেন্দ্র (Padakhep)', aliases: /(?:padakhep|পদক্ষেপ)/i, mraCodeExample: '00116-00547-00115' },
  { canonicalBn: 'সোসাইটি ফর সোশ্যাল সার্ভিস (SSS)', aliases: /(?:\bsss\b|সোসাইটি\s*ফর\s*সোশ্যাল\s*সার্ভিস)/i, mraCodeExample: '00017-00704-00072' },
  { canonicalBn: 'সাজেদা ফাউন্ডেশন (Sajida Foundation)', aliases: /(?:sajida|সাজেদা\s*ফাউন্ডেশন)/i, mraCodeExample: '00249-00087-00185' },
  { canonicalBn: 'উদ্দীপন (UDDIPAN)', aliases: /(?:uddipan|উদ্দীপন)/i, mraCodeExample: '00035-00220-00041' },
  { canonicalBn: 'আরডিআরএস বাংলাদেশ (RDRS)', aliases: /(?:rdrs|আরডিআরএস)/i, mraCodeExample: '00014-00195-00084' },
  { canonicalBn: 'কোস্ট ফাউন্ডেশন (COAST Foundation)', aliases: /(?:coast\s*foundation|কোস্ট\s*ফাউন্ডেশন)/i, mraCodeExample: '00027-00051-00012' },
];

export interface NgoVerifyInput {
  ngoName: string;
  registrationNumber: string;
  contactIdentifier?: string;
  demandsAdvanceMobileMoney?: boolean;
  onlineOnlyNoBranch?: boolean;
  communityWarningCount?: number;
}

export interface MraGuidelineCheckItem {
  id: string;
  titleBn: string;
  status: 'pass' | 'warn' | 'fail';
  detailBn: string;
}

export interface NgoMraVerificationReport {
  status:
    | 'mra_compliant_verify_branch'
    | 'impersonation_or_high_risk'
    | 'unverified_caution'
    | 'insufficient_input';
  statusBadgeBn: string;
  riskScore: number;
  matchedKnownNgoBn: string | null;
  mraLicenseFormatValid: boolean;
  mraFormatStatusBn: string;
  communityWarningCount: number;
  communityWarningSummaryBn: string;
  cloningAlertBn: string | null;
  mraGuidelineChecks: MraGuidelineCheckItem[];
  recommendedActionsBn: string[];
  officialMraUrl: string;
}

const MRA_STANDARD_CERT_REGEX = /^(?:mra[-\s]?)?\d{3,5}[-\s]\d{3,5}[-\s]\d{3,5}$/i;
const MRA_SHORT_CERT_REGEX = /^(?:mra|এমআরএ|ngoab)[-\s:/]*[0-9০-৯]{3,10}$/i;

export function verifyNgoWithMraGuidelines(
  input: NgoVerifyInput
): NgoMraVerificationReport {
  const nameTrim = input.ngoName.trim();
  const regTrim = input.registrationNumber.trim();
  const warningCount = Math.max(0, input.communityWarningCount ?? 0);
  const demandsAdvance = Boolean(input.demandsAdvanceMobileMoney);
  const onlineOnly = Boolean(input.onlineOnlyNoBranch);

  if (!nameTrim && !regTrim) {
    return {
      status: 'insufficient_input',
      statusBadgeBn: 'তথ্য প্রয়োজন',
      riskScore: 35,
      matchedKnownNgoBn: null,
      mraLicenseFormatValid: false,
      mraFormatStatusBn: 'এনজিওর নাম অথবা MRA সনদ নম্বর প্রদান করা হয়নি।',
      communityWarningCount: warningCount,
      communityWarningSummaryBn:
        'যাচাই শুরু করতে এনজিওর নাম বা MRA নিবন্ধন নম্বর লিখুন।',
      cloningAlertBn: null,
      mraGuidelineChecks: [],
      recommendedActionsBn: [
        'প্রস্তাবিত এনজিওর সম্পূর্ণ নাম এবং MRA সনদ নম্বর (যেমন: 00002-00064-00018) লিখুন।',
      ],
      officialMraUrl: 'https://mra.gov.bd',
    };
  }

  const matchedNgo =
    KNOWN_MRA_LICENSED_NGOS.find((item) => item.aliases.test(nameTrim)) || null;

  const isStandardMraCert = MRA_STANDARD_CERT_REGEX.test(regTrim);
  const isShortMraCert = MRA_SHORT_CERT_REGEX.test(regTrim);
  const mraLicenseFormatValid = isStandardMraCert || isShortMraCert;

  let riskScore = 24;

  // Evaluate MRA 5-point guidelines
  const guidelineChecks: MraGuidelineCheckItem[] = [];

  // 1. MRA License Format & Registration Check
  if (isStandardMraCert) {
    riskScore -= 8;
    guidelineChecks.push({
      id: 'mra_cert_format',
      titleBn: 'MRA সনদ নম্বর ফরম্যাট (ধারা ১)',
      status: 'pass',
      detailBn: `প্রদত্ত সনদ নম্বর (${regTrim}) MRA-এর ৩-খণ্ডের স্ট্যান্ডার্ড সনদ ফরম্যাটের সাথে সামঞ্জস্যপূর্ণ।`,
    });
  } else if (isShortMraCert) {
    riskScore -= 4;
    guidelineChecks.push({
      id: 'mra_cert_format',
      titleBn: 'MRA সনদ নম্বর ফরম্যাট (ধারা ১)',
      status: 'warn',
      detailBn: `আংশিক নিবন্ধন নম্বর (${regTrim}) দেওয়া হয়েছে। MRA-এর পূর্ণাঙ্গ সনদ সাধারণত ০০xxx-০xxxx-০xxxx ফরম্যাটে হয়।`,
    });
  } else if (regTrim.length > 0) {
    riskScore += 18;
    guidelineChecks.push({
      id: 'mra_cert_format',
      titleBn: 'MRA সনদ নম্বর ফরম্যাট (ধারা ১)',
      status: 'fail',
      detailBn: `প্রদত্ত নম্বরটি (${regTrim}) মাইক্রোক্রেডিট রেগুলেটরি অথরিটির (MRA) স্বীকৃত সনদ কাঠামোর সাথে মিলছে না।`,
    });
  } else {
    riskScore += 14;
    guidelineChecks.push({
      id: 'mra_cert_format',
      titleBn: 'MRA সনদ নম্বর ফরম্যাট (ধারা ১)',
      status: 'warn',
      detailBn: 'কোনো MRA সনদ নম্বর উল্লেখ করা হয়নি — বৈধ এনজিও তাদের রশিদ ও সাইনবোর্ডে MRA সনদ নম্বর প্রদর্শন করে।',
    });
  }

  // 2. Recognized NGO Directory Check
  if (matchedNgo) {
    riskScore -= 6;
    guidelineChecks.push({
      id: 'mra_directory_match',
      titleBn: 'জাতীয় MRA তালিকাভুক্ত নাম যাচাই (ধারা ২)',
      status: demandsAdvance || onlineOnly ? 'warn' : 'pass',
      detailBn: `"${matchedNgo.canonicalBn}" বাংলাদেশে পরিচিত নিবন্ধিত সংস্থা (নমুনা MRA কোড: ${matchedNgo.mraCodeExample})। তবে অনলাইনে নাম ও লোগো নকল করে প্রতারণার বিষয়ে সতর্ক থাকুন।`,
    });
  } else {
    riskScore += 10;
    guidelineChecks.push({
      id: 'mra_directory_match',
      titleBn: 'জাতীয় MRA তালিকাভুক্ত নাম যাচাই (ধারা ২)',
      status: 'warn',
      detailBn: `"${nameTrim || 'প্রদত্ত নাম'}" শীর্ষ তালিকাভুক্ত এনজিওর সাথে সরাসরি মেলেনি — mra.gov.bd পোর্টালে পূর্ণ তালিকা থেকে সনদ মিলিয়ে নিন।`,
    });
  }

  // 3. Advance Savings / Insurance Fee via Personal Mobile Money (Strict MRA Prohibition)
  if (demandsAdvance) {
    riskScore += 44;
    guidelineChecks.push({
      id: 'mra_no_advance_mfs',
      titleBn: 'অগ্রিম সঞ্চয়/বীমা ফি নিষেধাজ্ঞা (ধারা ৩)',
      status: 'fail',
      detailBn:
        'গুরুতর লঙ্ঘন: MRA বিধিমালা অনুযায়ী ঋণ বিতরণের আগে বিকাশ/নগদে সঞ্চয় জামানত, বীমা বা ফরম ফি আদায় সম্পূর্ণ অবৈধ।',
    });
  } else {
    guidelineChecks.push({
      id: 'mra_no_advance_mfs',
      titleBn: 'অগ্রিম সঞ্চয়/বীমা ফি নিষেধাজ্ঞা (ধারা ৩)',
      status: 'pass',
      detailBn: 'ঋণ ছাড়ের আগে ব্যক্তিগত মোবাইল ব্যাংকিংয়ে অগ্রিম সঞ্চয় বা ফরম ফি দাবি করা হয়নি।',
    });
  }

  // 4. Physical Branch & Passbook Requirement
  if (onlineOnly) {
    riskScore += 24;
    guidelineChecks.push({
      id: 'mra_branch_presence',
      titleBn: 'স্থায়ী শাখা অফিস ও পাসবই বাধ্যবাধকতা (ধারা ৪)',
      status: 'fail',
      detailBn:
        'শুধুমাত্র ফেসবুক পেজ, মেসেঞ্জার বা হোয়াটসঅ্যাপে ক্ষুদ্রঋণ অনুমোদন MRA নীতিমালার পরিপন্থী।',
    });
  } else {
    guidelineChecks.push({
      id: 'mra_branch_presence',
      titleBn: 'স্থায়ী শাখা অফিস ও পাসবই বাধ্যবাধকতা (ধারা ৪)',
      status: 'pass',
      detailBn: 'লোন গ্রহণের পূর্বে অবশ্যই স্থানীয় শাখা অফিসে সশরীরে গিয়ে পাসবই ও ব্যবস্থাপকের পরিচয় নিশ্চিত করুন।',
    });
  }

  // 5. Community Warning Cross-Reference
  if (warningCount > 0) {
    riskScore += Math.min(36, warningCount * 18);
    guidelineChecks.push({
      id: 'mra_community_warnings',
      titleBn: 'কমিউনিটি সতর্কতা ক্রস-রেফারেন্স (ধারা ৫)',
      status: 'fail',
      detailBn: `স্ক্যাম চেক কমিউনিটি ডাটাবেসে এই নাম/নম্বরের সাথে সংশ্লিষ্ট ${warningCount}টি প্রকাশিত অভিযোগ পাওয়া গেছে!`,
    });
  } else {
    guidelineChecks.push({
      id: 'mra_community_warnings',
      titleBn: 'কমিউনিটি সতর্কতা ক্রস-রেফারেন্স (ধারা ৫)',
      status: 'pass',
      detailBn: 'কমিউনিটি ডাটাবেসে এই সুনির্দিষ্ট শনাক্তকারীর বিরুদ্ধে এখনো কোনো প্রত্যক্ষ অভিযোগ পাওয়া যায়নি।',
    });
  }

  // Check for Impersonation / Cloning Trap (Real NGO name used with scam behavior)
  let cloningAlertBn: string | null = null;
  if (matchedNgo && (demandsAdvance || onlineOnly || warningCount > 0)) {
    cloningAlertBn = `সতর্কতা (Impersonation Alert): প্রতারক চক্র "${matchedNgo.canonicalBn}"-এর আসল নাম বা লোগো ব্যবহার করলেও ঋণ ছাড়ের আগে বিকাশে টাকা চাওয়া বা অনলাইনে লোন দেওয়ার দাবি প্রমাণ করে এটি নাম নকলকারী ভুয়া চক্র!`;
  }

  const clampedScore = Math.max(8, Math.min(97, riskScore));

  let status: NgoMraVerificationReport['status'] = 'unverified_caution';
  let statusBadgeBn = 'সতর্ক যাচাই প্রয়োজন';

  if (clampedScore >= 62 || demandsAdvance || warningCount > 0) {
    status = 'impersonation_or_high_risk';
    statusBadgeBn = cloningAlertBn
      ? 'নাম নকলকারী প্রতারণা ঝুঁকি (Impersonation)'
      : 'উচ্চ ঝুঁকি — MRA নীতিমালা লঙ্ঘন';
  } else if (clampedScore <= 30 && (matchedNgo || mraLicenseFormatValid)) {
    status = 'mra_compliant_verify_branch';
    statusBadgeBn = 'প্রাথমিক MRA কাঠামো ইতিবাচক (শাখা যাচাই করুন)';
  }

  const mraFormatStatusBn = isStandardMraCert
    ? 'MRA ৩-খণ্ডের স্ট্যান্ডার্ড সনদ ফরম্যাট যাচাইকৃত'
    : isShortMraCert
      ? 'আংশিক নিবন্ধন কোড — পূর্ণ সনদ মিলিয়ে নিন'
      : regTrim
        ? 'অপ্রমিত বা সন্দেহজনক সনদ নম্বর ফরম্যাট'
        : 'সনদ নম্বর প্রদান করা হয়নি';

  const communityWarningSummaryBn =
    warningCount > 0
      ? `সতর্কতা: কমিউনিটি রিপোর্ট ডাটাবেসে ${warningCount}টি সক্রিয় সতর্কতা/অভিযোগ পাওয়া গেছে।`
      : 'কমিউনিটি রিপোর্ট ডাটাবেসে কোনো ম্যাচিং অভিযোগ পাওয়া যায়নি।';

  const recommendedActionsBn: string[] = [
    'মাইক্রোক্রেডিট রেগুলেটরি অথরিটির অফিসিয়াল পোর্টালে (mra.gov.bd) লাইসেন্সকৃত এনজিওর তালিকায় নাম ও সনদ নম্বর মিলিয়ে দেখুন।',
    'ঋণের টাকা হাতে পাওয়ার আগে কোনো ফিল্ড অফিসারের ব্যক্তিগত বিকাশ/নগদ নম্বরে ১ টাকাও সঞ্চয় বা বীমা ফি পাঠাবেন না।',
    'অনলাইন মেসেজের ওপর নির্ভর না করে আপনার উপজেলা বা জেলার স্থায়ী শাখা অফিসে সরাসরি গিয়ে কথা বলুন।',
  ];

  return {
    status,
    statusBadgeBn,
    riskScore: clampedScore,
    matchedKnownNgoBn: matchedNgo ? matchedNgo.canonicalBn : null,
    mraLicenseFormatValid,
    mraFormatStatusBn,
    communityWarningCount: warningCount,
    communityWarningSummaryBn,
    cloningAlertBn,
    mraGuidelineChecks: guidelineChecks,
    recommendedActionsBn,
    officialMraUrl: 'https://mra.gov.bd',
  };
}

/* ============================================================================
 * 10) Investor Gmail & Business Email Real-Time Forensics Engine
 * ========================================================================== */

export interface EmailPlatformFootprintItem {
  id: string;
  platformNameBn: string;
  categoryBn: string;
  status: 'active' | 'not_found' | 'warning' | 'verified';
  statusLabelBn: string;
  detailBn: string;
  sourceTypeBn: string;
}

export type ExposedSiteRiskTag = 'gambling_casino' | 'adult_unethical' | 'financial_crypto' | 'general';

export interface ExposedSiteInput {
  name: string;
  domain: string;
  industry: string;
  year: string;
  dataTypes: string;
}

export interface ExposedSiteClassified extends ExposedSiteInput {
  riskTag: ExposedSiteRiskTag;
  riskTagBn: string;
}

export interface EmailForensicsInput {
  email: string;
  claimsRegisteredCompany?: boolean;
  mxRecords?: string[];
  hasSpf?: boolean;
  spfRecord?: string | null;
  hasDmarc?: boolean;
  dmarcRecord?: string | null;
  hasLiveWebsiteDns?: boolean;
  gravatarActive?: boolean;
  githubUsername?: string | null;
  communityReportCount?: number;
  communityGamblingOrBlackmailMatchCount?: number;
  verifiedTrustBadgeName?: string | null;
  verifiedCreationIso?: string | null;
  verifiedLastSignInIso?: string | null;
  verifiedProviderIds?: string[];
  verifiedPhoneNumber?: string | null;
  breachLookupStatus?: 'found' | 'not_found' | 'unavailable';
  exposedSites?: ExposedSiteInput[];
}

export interface EmailForensicsReport {
  isValidEmail: boolean;
  normalizedEmail: string;
  localPart: string;
  domain: string;
  providerTypeBn: string;
  isFreeMailProvider: boolean;
  isDisposableDomain: boolean;
  riskScore: number;
  verdict: VerdictType;
  verdictBadgeBn: string;
  ageStatus: 'oauth_verified' | 'estimated_from_handle' | 'unknown_unverified';
  exactAgeDays: number | null;
  ageSummaryBn: string;
  ageDetailBn: string;
  creationDateFormattedBn: string | null;
  breachLookupStatus: 'found' | 'not_found' | 'unavailable';
  exposedSites: ExposedSiteClassified[];
  unethicalSiteCount: number;
  backupPhoneStatus: 'oauth_verified_phone' | 'exposed_in_breach_meta' | 'private_consent_required';
  backupPhoneSummaryBn: string;
  backupPhoneDetailBn: string;
  privacyBoundaryNoticeBn: string;
  platformChecks: EmailPlatformFootprintItem[];
  redFlagsBn: string[];
  investorAdviceBn: string[];
}

const DISPOSABLE_EMAIL_DOMAINS = new Set([
  'tempmail.com',
  '10minutemail.com',
  'guerrillamail.com',
  'mailinator.com',
  'yopmail.com',
  'trashmail.com',
  'sharklasers.com',
  'getnada.com',
  'temp-mail.org',
  ' dropmail.me',
]);

const FREE_EMAIL_PROVIDERS: Record<string, string> = {
  'gmail.com': 'Google Gmail (ব্যক্তিগত ফ্রি অ্যাকাউন্ট)',
  'googlemail.com': 'Google Gmail (ব্যক্তিগত ফ্রি অ্যাকাউন্ট)',
  'yahoo.com': 'Yahoo Mail (ব্যক্তিগত ফ্রি অ্যাকাউন্ট)',
  'ymail.com': 'Yahoo Mail (ব্যক্তিগত ফ্রি অ্যাকাউন্ট)',
  'outlook.com': 'Microsoft Outlook (ব্যক্তিগত ফ্রি অ্যাকাউন্ট)',
  'hotmail.com': 'Microsoft Hotmail (ব্যক্তিগত ফ্রি অ্যাকাউন্ট)',
  'live.com': 'Microsoft Live (ব্যক্তিগত ফ্রি অ্যাকাউন্ট)',
  'icloud.com': 'Apple iCloud Mail (ব্যক্তিগত অ্যাকাউন্ট)',
  'proton.me': 'ProtonMail (এনক্রিপ্টেড ব্যক্তিগত অ্যাকাউন্ট)',
  'protonmail.com': 'ProtonMail (এনক্রিপ্টেড ব্যক্তিগত অ্যাকাউন্ট)',
};

export function classifyExposedSiteRisk(site: ExposedSiteInput): ExposedSiteClassified {
  const hay = `${site.name} ${site.domain} ${site.industry}`.toLowerCase();
  if (/(?:casino|gambl|betting|poker|slot|lottery|1xbet|melbet|bet365|wager|jackpot|roulette|sportbook)/i.test(hay)) {
    return {
      ...site,
      riskTag: 'gambling_casino',
      riskTagBn: 'ক্যাসিনো / বেটিং / জুয়া ঝুঁকি',
    };
  }
  if (/(?:adult|porn|xxx|erotic|escort|dating|cam|nsfw|onlyfans|ashley\s*madison|hentai)/i.test(hay)) {
    return {
      ...site,
      riskTag: 'adult_unethical',
      riskTagBn: 'অ্যাডাল্ট / আনএথিক্যাল সাইট ঝুঁকি',
    };
  }
  if (/(?:crypto|forex|trading|wallet|binance|coin|bitcoin|exchange|binary|broker|finance|bank)/i.test(hay)) {
    return {
      ...site,
      riskTag: 'financial_crypto',
      riskTagBn: 'ফাইন্যান্স / ক্রিপ্টো / ট্রেডিং প্ল্যাটফর্ম',
    };
  }
  return {
    ...site,
    riskTag: 'general',
    riskTagBn: site.industry ? `সাধারণ (${site.industry})` : 'সাধারণ ওয়েব সার্ভিস',
  };
}

export function analyzeEmailForensics(input: EmailForensicsInput): EmailForensicsReport {
  const raw = (input.email || '').trim().toLowerCase();
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  const defaultPrivacyNotice =
    'গুগলের প্রাইভেসি ও নিরাপত্তা নীতির কারণে কোনো ওয়েবসাইটই শুধু ইমেইল ঠিকানা পেস্ট করে অন্য ব্যক্তির ব্যক্তিগত Gmail রিকভারি/ব্যাকআপ মোবাইল নম্বর বা ব্যক্তিগত ক্যাসিনো/অ্যাডাল্ট লগইন ইতিহাস সরাসরি দেখতে পারে না। এখানে কেবল রিয়েল-টাইম পাবলিক OSINT ডাটা ব্রিচ, DNS, প্রোফাইল API এবং কমিউনিটি স্ক্যাম রিপোর্ট দেখানো হয় — কোনো ডেমো বা কাল্পনিক ডেটা তৈরি করা হয় না।';

  if (!emailRegex.test(raw)) {
    return {
      isValidEmail: false,
      normalizedEmail: raw,
      localPart: '',
      domain: '',
      providerTypeBn: 'অবৈধ ইমেইল ফরম্যাট',
      isFreeMailProvider: false,
      isDisposableDomain: false,
      riskScore: 50,
      verdict: 'unclear',
      verdictBadgeBn: 'সঠিক জিমেইল/ইমেইল ঠিকানা প্রয়োজন',
      ageStatus: 'unknown_unverified',
      exactAgeDays: null,
      ageSummaryBn: 'ইমেইল ঠিকানা সঠিক নয়',
      ageDetailBn: 'যাচাই করার জন্য একটি সম্পূর্ণ ইমেইল ঠিকানা (যেমন: example@gmail.com) প্রদান করুন।',
      creationDateFormattedBn: null,
      breachLookupStatus: 'unavailable',
      exposedSites: [],
      unethicalSiteCount: 0,
      backupPhoneStatus: 'private_consent_required',
      backupPhoneSummaryBn: 'সঠিক ইমেইল প্রয়োজন',
      backupPhoneDetailBn: 'প্রথমে একটি বৈধ জিমেইল/ইমেইল ঠিকানা দিন।',
      privacyBoundaryNoticeBn: defaultPrivacyNotice,
      platformChecks: [],
      redFlagsBn: ['প্রদত্ত ইমেইল ঠিকানাটির ফরম্যাট সঠিক নয়।'],
      investorAdviceBn: ['প্রস্তাবকের সঠিক ও সম্পূর্ণ জিমেইল বা অফিশিয়াল ইমেইল ঠিকানা কপি করে পেস্ট করুন।'],
    };
  }

  const [localPart, domain] = raw.split('@');
  const mxList = input.mxRecords || [];
  const hasMx = mxList.length > 0;
  const hasSpf = Boolean(input.hasSpf);
  const hasDmarc = Boolean(input.hasDmarc);
  const hasWebsite = Boolean(input.hasLiveWebsiteDns);
  const gravatarActive = Boolean(input.gravatarActive);
  const githubUser = input.githubUsername || null;
  const reportCount = Math.max(0, input.communityReportCount ?? 0);
  const claimsCompany = Boolean(input.claimsRegisteredCompany);

  const isDisposable = DISPOSABLE_EMAIL_DOMAINS.has(domain);
  const isFreeMail = Boolean(FREE_EMAIL_PROVIDERS[domain]);

  let providerTypeBn = FREE_EMAIL_PROVIDERS[domain] || 'কাস্টম বিজনেস ডোমেইন ইমেইল';
  if (isDisposable) {
    providerTypeBn = 'অস্থায়ী / ওয়ান-টাইম ডিসপোজেবল ইমেইল (উচ্চ ঝুঁকি)';
  } else if (!isFreeMail) {
    const mxJoined = mxList.join(' ').toLowerCase();
    if (mxJoined.includes('google.com') || mxJoined.includes('googlemail.com')) {
      providerTypeBn = 'Google Workspace (ভেরিফায়েড বিজনেস ডোমেইন)';
    } else if (mxJoined.includes('outlook.com') || mxJoined.includes('protection.outlook.com')) {
      providerTypeBn = 'Microsoft 365 (বিজনেস ডোমেইন ইমেইল)';
    } else if (mxJoined.includes('zoho.com')) {
      providerTypeBn = 'Zoho Workplace (বিজনেস ডোমেইন ইমেইল)';
    }
  }

  let riskScore = 22;
  const redFlagsBn: string[] = [];
  const investorAdviceBn: string[] = [];

  // 1. Disposable or Missing Mail Server Check
  if (isDisposable) {
    riskScore += 55;
    redFlagsBn.push(
      `ইমেইলটি একটি অস্থায়ী ডিসপোজেবল ডোমেইন (${domain}) ব্যবহার করছে — প্রতারকরা পরিচয় গোপন করতে এ ধরনের মেইল ব্যবহার করে।`
    );
  }
  if (!hasMx) {
    riskScore += 35;
    redFlagsBn.push(
      `ডোমেইনটির (${domain}) কোনো সক্রিয় মেইল সার্ভার (MX Record) পাওয়া যায়নি — এই ইমেইলে চিঠি আদান-প্রদান অসম্ভব বা ভুয়া।`
    );
  }

  // 2. Corporate Claim vs Free Gmail Check
  const corporateKeywordsInLocal =
    /(?:ltd|limited|company|corp|group|agro|invest|bsec|rjsc|bank|ngo|mra|official|finance|bdloan|fund)/i.test(
      localPart
    );
  if (isFreeMail && (claimsCompany || corporateKeywordsInLocal)) {
    riskScore += 24;
    redFlagsBn.push(
      `নিবন্ধিত কোম্পানি বা প্রাতিষ্ঠানিক নাম দাবি করলেও অফিশিয়াল ডোমেইনের বদলে ফ্রি ব্যক্তিগত মেইল (@${domain}) ব্যবহার করা হচ্ছে।`
    );
    investorAdviceBn.push(
      'বৈধ লিমিটেড কোম্পানি বা বড় প্রজেক্টের নিজস্ব ওয়েবসাইট ডোমেইন মেইল (যেমন: info@company.com.bd) থাকে; ব্যক্তিগত জিমেইলে কোটি টাকার বিনিয়োগ চুক্তিতে সতর্ক থাকুন।'
    );
  }

  // 3. Username Pattern & Burner Heuristic Analysis
  const trailingDigitsMatch = localPart.match(/(\d{4,})$/);
  const recentYearMatch = localPart.match(/(202[4-9])$/);
  const olderYearMatch = localPart.match(/(19[7-9]\d|200\d|201\d|202[0-2])$/);

  if (trailingDigitsMatch && !olderYearMatch) {
    riskScore += 14;
    redFlagsBn.push(
      `ইউজারনেমের শেষে দীর্ঘ সংখ্যার সিরিজ (${trailingDigitsMatch[1]}) রয়েছে — অনেক সময় নতুন বা অস্থায়ী উদ্দেশ্যে খোলা জিমেইলে এমন প্যাটার্ন দেখা যায়।`
    );
  }

  // 4. Community Scam Reports
  if (reportCount > 0) {
    riskScore += Math.min(45, reportCount * 22);
    redFlagsBn.unshift(
      `সতর্কতা: স্ক্যাম চেক কমিউনিটি ডাটাবেসে এই ইমেইল ঠিকানার বিরুদ্ধে ${reportCount}টি প্রতারণার অভিযোগ পাওয়া গেছে!`
    );
  }

  // 5. Positive Trust & Public Footprint Signals
  if (gravatarActive) {
    riskScore -= 5;
  }
  if (githubUser) {
    riskScore -= 6;
  }
  if (input.verifiedTrustBadgeName) {
    riskScore -= 10;
  }
  if (!isFreeMail && hasMx && hasSpf && hasDmarc) {
    riskScore -= 8;
  }

  // 6. Account Age Calculation (Real OAuth Metadata vs Handle Forensics)
  let ageStatus: EmailForensicsReport['ageStatus'] = 'unknown_unverified';
  let exactAgeDays: number | null = null;
  let ageSummaryBn = 'সরাসরি ওঅথ (OAuth) যাচাই ছাড়া ব্যক্তিগত জিমেইলের সঠিক বয়স গোপন থাকে';
  let ageDetailBn =
    'গুগলের সিকিউরিটি নীতিমালা অনুযায়ী শুধু ইমেইল ঠিকানা পেস্ট করে অন্য ব্যক্তির জিমেইল তৈরির গোপন তারিখ জানা যায় না। তবে প্রস্তাবক নিচে "Google দিয়ে বয়স ও মালিকানা প্রমাণ করুন" বাটনে লগইন করলে তাৎক্ষণিক সঠিক বয়স (কত দিনের পুরাতন) চলে আসবে।';
  let creationDateFormattedBn: string | null = null;

  if (input.verifiedCreationIso) {
    const createdDate = new Date(input.verifiedCreationIso);
    if (!Number.isNaN(createdDate.getTime())) {
      ageStatus = 'oauth_verified';
      const diffMs = Math.max(0, Date.now() - createdDate.getTime());
      exactAgeDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
      creationDateFormattedBn = createdDate.toLocaleDateString('bn-BD', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      });

      const years = Math.floor(exactAgeDays / 365);
      const months = Math.floor((exactAgeDays % 365) / 30);
      const durationParts: string[] = [];
      if (years > 0) durationParts.push(`${years} বছর`);
      if (months > 0) durationParts.push(`${months} মাস`);
      const durationText =
        durationParts.length > 0
          ? `${durationParts.join(' ')} (${exactAgeDays} দিন পুরাতন)`
          : `${exactAgeDays} দিন পুরাতন`;

      ageSummaryBn = `ভেরিফায়েড বয়স: ${durationText}`;
      ageDetailBn = `অ্যাকাউন্টটি ${creationDateFormattedBn} তারিখে নিবন্ধিত হয়েছে (লাইভ অথেনটিকেশন মেটাডেটা দ্বারা যাচাইকৃত)।`;

      if (exactAgeDays < 30) {
        riskScore += 22;
        redFlagsBn.push(
          `অ্যাকাউন্টটি মাত্র ${exactAgeDays} দিন আগে খোলা হয়েছে — বিনিয়োগ প্রস্তাবের জন্য একেবারে নতুন অ্যাকাউন্ট ঝুঁকিপূর্ণ।`
        );
      } else if (exactAgeDays > 365) {
        riskScore -= 8;
      }
    }
  } else if (recentYearMatch) {
    ageStatus = 'estimated_from_handle';
    ageSummaryBn = `সাম্প্রতিক হ্যান্ডেল সংকেত (${recentYearMatch[1]} সাল উল্লেখিত)`;
    ageDetailBn = `ইমেইল হ্যান্ডেলে সাম্প্রতিক বছর (${recentYearMatch[1]}) যুক্ত রয়েছে, যা নতুন খোলা অ্যাকাউন্টের ইঙ্গিত হতে পারে। প্রস্তাবককে সরাসরি Google ভেরিফিকেশনের মাধ্যমে প্রকৃত বয়স প্রমাণের অনুরোধ করুন।`;
  } else if (olderYearMatch) {
    ageStatus = 'estimated_from_handle';
    ageSummaryBn = `পুরাতন হ্যান্ডেল প্যাটার্ন (${olderYearMatch[1]} উল্লেখিত — ওঅথ যাচাই আবশ্যক)`;
    ageDetailBn = `ইমেইল হ্যান্ডেলে ${olderYearMatch[1]} সংখ্যাটি থাকলেও প্রকৃত নিবন্ধনের তারিখ নিশ্চিত করতে প্রস্তাবকের লাইভ ওঅথ (OAuth) যাচাই সম্পন্ন করুন।`;
  }

  // 7. Build Real-Time Platform & Service Footprint Matrix
  const platformChecks: EmailPlatformFootprintItem[] = [
    {
      id: 'mail_server_mx',
      platformNameBn: isFreeMail
        ? 'Google Gmail / মেইল সার্ভার (MX)'
        : 'ডোমেইন মেইল সার্ভার ও ওয়ার্কস্পেস (MX)',
      categoryBn: 'ইমেইল ইনফ্রাস্ট্রাকচার',
      status: hasMx ? 'active' : 'warning',
      statusLabelBn: hasMx ? 'সক্রিয় ও যাচাইকৃত' : 'মেইল সার্ভার নেই',
      detailBn: hasMx
        ? `লাইভ DNS MX সার্ভার: ${mxList.slice(0, 2).join(', ')}`
        : 'Google Public DNS-এ কোনো সক্রিয় মেইল এক্সচেঞ্জ (MX) রেকর্ড পাওয়া যায়নি।',
      sourceTypeBn: 'Google DNS Live',
    },
    {
      id: 'spf_dmarc_security',
      platformNameBn: 'SPF ও DMARC অ্যান্টি-স্পুফিং শিল্ড',
      categoryBn: 'ইমেইল নিরাপত্তা প্রোটোকল',
      status: hasSpf && hasDmarc ? 'verified' : hasSpf ? 'active' : 'warning',
      statusLabelBn:
        hasSpf && hasDmarc
          ? 'SPF + DMARC সক্রিয়'
          : hasSpf
            ? 'শুধু SPF সক্রিয়'
            : 'নিরাপত্তা রেকর্ড অনুপস্থিত',
      detailBn:
        hasSpf && hasDmarc
          ? 'ডোমেইনটিতে ভুয়া ইমেইল জালিয়াতি রোধে SPF এবং DMARC উভয় প্রোটোকল সক্রিয় আছে।'
          : 'ডোমেইনটিতে পূর্ণাঙ্গ DMARC/SPF সুরক্ষা নেই — ইমেইল স্পুফিংয়ের ঝুঁকি থাকতে পারে।',
      sourceTypeBn: 'DNS TXT Live',
    },
    {
      id: 'gravatar_profile',
      platformNameBn: 'Gravatar (WordPress / গ্লোবাল প্রোফাইল সার্ভিস)',
      categoryBn: 'পাবলিক প্রোফাইল ও ওয়েব টুল',
      status: gravatarActive ? 'active' : 'not_found',
      statusLabelBn: gravatarActive ? 'লগইন/প্রোফাইল সংযুক্ত' : 'পাবলিক প্রোফাইল নেই',
      detailBn: gravatarActive
        ? 'এই জিমেইল/ইমেইল ঠিকানার সাথে একটি সক্রিয় Gravatar গ্লোবাল প্রোফাইল/অ্যাভাটার সংযুক্ত রয়েছে।'
        : 'Gravatar ডিরেক্টরিতে এই ইমেইলের কোনো পাবলিক প্রোফাইল নিবন্ধিত পাওয়া যায়নি।',
      sourceTypeBn: 'SHA-256 হ্যাশ চেক',
    },
    {
      id: 'github_account',
      platformNameBn: 'GitHub (ডেভেলপার ও টেক অর্গানাইজেশন টুল)',
      categoryBn: 'সফটওয়্যার ও ওয়েব প্ল্যাটফর্ম',
      status: githubUser ? 'active' : 'not_found',
      statusLabelBn: githubUser ? `@${githubUser} সংযুক্ত` : 'পাবলিক অ্যাকাউন্ট নেই',
      detailBn: githubUser
        ? `এই ইমেইলের সাথে পাবলিক GitHub প্রোফাইল (@${githubUser}) সংযুক্ত রয়েছে।`
        : 'GitHub পাবলিক ডিরেক্টরিতে এই ইমেইলের কোনো সরাসরি পাবলিক প্রোফাইল পাওয়া যায়নি।',
      sourceTypeBn: 'GitHub Live API',
    },
    {
      id: 'domain_web_host',
      platformNameBn: isFreeMail
        ? 'অফিশিয়াল কোম্পানি ডোমেইন ও ওয়েবসাইট'
        : `ওয়েবসাইট হোস্টিং (${domain})`,
      categoryBn: 'বিজনেস ওয়েবসাইট উপস্থিতি',
      status: !isFreeMail && hasWebsite ? 'verified' : isFreeMail ? 'warning' : 'not_found',
      statusLabelBn:
        !isFreeMail && hasWebsite
          ? 'কাস্টম ওয়েবসাইট সক্রিয়'
          : isFreeMail
            ? 'ব্যক্তিগত ফ্রি ডোমেইন'
            : 'ওয়েবসাইট পাওয়া যায়নি',
      detailBn:
        !isFreeMail && hasWebsite
          ? `প্রস্তাবকের নিজস্ব ব্যবসায়িক ডোমেইন (${domain}) ও লাইভ ওয়েব সার্ভার সক্রিয় রয়েছে।`
          : isFreeMail
            ? `এটি একটি ফ্রি সার্ভিস (@${domain}) — কোনো নিজস্ব প্রাতিষ্ঠানিক ওয়েবসাইট ডোমেইন নয়।`
            : `ডোমেইনটিতে (${domain}) কোনো সক্রিয় ওয়েব সার্ভার (A Record) পাওয়া যায়নি।`,
      sourceTypeBn: 'DNS A-Record Live',
    },
    {
      id: 'scam_check_community',
      platformNameBn: 'স্ক্যাম চেক কমিউনিটি ও ট্রাস্ট ডাটাবেজ',
      categoryBn: 'বাংলাদেশ প্রতারণা প্রতিরোধ নেটওয়ার্ক',
      status:
        reportCount > 0
          ? 'warning'
          : input.verifiedTrustBadgeName
            ? 'verified'
            : 'active',
      statusLabelBn:
        reportCount > 0
          ? `${reportCount}টি অভিযোগ রেকর্ডকৃত!`
          : input.verifiedTrustBadgeName
            ? 'ভেরিফায়েড ট্রাস্ট প্রোফাইল'
            : 'কোনো বিরূপ রিপোর্ট নেই',
      detailBn:
        reportCount > 0
          ? `সতর্কতা: কমিউনিটি ডাটাবেসে এই ইমেইলের বিরুদ্ধে ${reportCount}টি রিপোর্ট পাওয়া গেছে।`
          : input.verifiedTrustBadgeName
            ? `এই ইমেইল/প্রস্তাবক "${input.verifiedTrustBadgeName}" নামে ভেরিফায়েড ট্রাস্ট ব্যাজধারী।`
            : 'স্ক্যাম চেক পাবলিক ডাটাবেসে এই ইমেইলের বিরুদ্ধে এখনো কোনো প্রতারণার অভিযোগ জমা পড়েনি।',
      sourceTypeBn: 'Firestore Live',
    },
  ];

  const breachLookupStatus: 'found' | 'not_found' | 'unavailable' =
    input.breachLookupStatus || 'unavailable';
  const exposedSites = (input.exposedSites || []).map(classifyExposedSiteRisk);
  const unethicalSites = exposedSites.filter(
    (s) => s.riskTag === 'gambling_casino' || s.riskTag === 'adult_unethical'
  );
  const gamblingOrBlackmailReports = Math.max(0, input.communityGamblingOrBlackmailMatchCount ?? 0);
  const unethicalSiteCount = unethicalSites.length + gamblingOrBlackmailReports;

  if (unethicalSites.length > 0) {
    riskScore += Math.min(35, unethicalSites.length * 18);
    redFlagsBn.push(
      `পাবলিক ডাটা ব্রিচ রেকর্ডে এই ইমেইলটি ${unethicalSites.length}টি উচ্চ-ঝুঁকিপূর্ণ (ক্যাসিনো/বেটিং/অ্যাডাল্ট) প্ল্যাটফর্মে (${unethicalSites
        .slice(0, 3)
        .map((s) => s.name)
        .join(', ')}) নিবন্ধিত ছিল বলে পাওয়া গেছে।`
    );
  }
  if (gamblingOrBlackmailReports > 0) {
    riskScore += 24;
    redFlagsBn.push(
      `কমিউনিটি রিপোর্টে এই ইমেইলের সাথে জুয়া/ক্যাসিনো বা অনৈতিক ব্ল্যাকমেইল সংক্রান্ত ${gamblingOrBlackmailReports}টি অভিযোগের উল্লেখ পাওয়া গেছে।`
    );
  }

  // Real-time Breach & Backup Phone Privacy Status
  const phoneExposedSite = exposedSites.find((s) => /phone|mobile|sms/i.test(s.dataTypes));
  let backupPhoneStatus: 'oauth_verified_phone' | 'exposed_in_breach_meta' | 'private_consent_required' =
    'private_consent_required';
  let backupPhoneSummaryBn = 'মালিকের সম্মতি ছাড়া প্রাইভেট রিকভারি নম্বর অ্যাক্সেসযোগ্য নয়';
  let backupPhoneDetailBn =
    'Google Privacy নীতি অনুযায়ী কোনো তৃতীয় পক্ষের অ্যাপ শুধুমাত্র ইমেইল লিখে কারো গোপন ব্যাকআপ/রিকভারি মোবাইল নম্বর পড়তে পারে না (এখানে কোনো ভুয়া বা ডেমো নম্বর দেখানো হয় না)।';

  if (input.verifiedPhoneNumber && input.verifiedPhoneNumber.trim()) {
    backupPhoneStatus = 'oauth_verified_phone';
    backupPhoneSummaryBn = `যাচাইকৃত ফোন যুক্ত: ${input.verifiedPhoneNumber.trim()}`;
    backupPhoneDetailBn =
      'সাইন-ইন করা Google/Firebase অথেনটিকেশন সেশন থেকে সরাসরি এই ভেরিফায়েড ফোন নম্বরটি পাওয়া গেছে।';
  } else if (phoneExposedSite) {
    backupPhoneStatus = 'exposed_in_breach_meta';
    backupPhoneSummaryBn = 'বহিরাগত সাইটের ব্রিচে ফোন নম্বর এক্সপোজড ছিল (নম্বর গোপন রাখা হয়েছে)';
    backupPhoneDetailBn = `পাবলিক ডাটা ব্রিচ রেকর্ডে (${phoneExposedSite.name}) এই ইমেইলের সাথে "${phoneExposedSite.dataTypes}" ডেটা এক্সপোজড হওয়ার তথ্য রয়েছে। তবে Google-এর মূল রিকভারি নম্বর কেবল অ্যাকাউন্টের মালিক নিজের Google Security পেজ থেকেই দেখাতে পারবেন।`;
  }

  if (breachLookupStatus === 'found' && exposedSites.length > 0) {
    platformChecks.unshift({
      id: 'xposedornot_breach_footprint',
      platformNameBn: `পাবলিক ডাটা ব্রিচ ও সংযুক্ত ওয়েবসাইট (${exposedSites.length}টি সাইট)`,
      categoryBn: 'OSINT লাইভ ওয়েবসাইট ফুটপ্রিন্ট',
      status: unethicalSites.length > 0 ? 'warning' : 'active',
      statusLabelBn:
        unethicalSites.length > 0
          ? `${unethicalSites.length}টি ক্যাসিনো/অ্যাডাল্ট ঝুঁকি শনাক্ত`
          : `${exposedSites.length}টি প্রকৃত সাইট শনাক্ত`,
      detailBn: `XposedOrNot রিয়েল-টাইম OSINT ডাটাবেসে এই ইমেইলটি যেসব সাইটে পাওয়া গেছে: ${exposedSites
        .slice(0, 4)
        .map((s) => `${s.name} (${s.year || 'N/A'})`)
        .join(', ')}${exposedSites.length > 4 ? ` এবং আরও ${exposedSites.length - 4}টি` : ''}।`,
      sourceTypeBn: 'XposedOrNot OSINT Live',
    });
  } else {
    platformChecks.push({
      id: 'xposedornot_breach_footprint',
      platformNameBn: 'পাবলিক ডাটা ব্রিচ ও এক্সপোজড ওয়েবসাইট (OSINT)',
      categoryBn: 'ক্যাসিনো / অ্যাডাল্ট / তৃতীয় পক্ষের ব্রিচ স্ক্যান',
      status: breachLookupStatus === 'not_found' ? 'verified' : 'not_found',
      statusLabelBn:
        breachLookupStatus === 'not_found'
          ? 'কোনো পাবলিক ব্রিচে পাওয়া যায়নি'
          : 'লাইভ API সাময়িক সীমিত',
      detailBn:
        breachLookupStatus === 'not_found'
          ? 'XposedOrNot পাবলিক ব্রিচ ডাটাবেসে এই ইমেইলের নামে কোনো ক্যাসিনো, অ্যাডাল্ট বা তৃতীয় পক্ষের ফাঁস হওয়া অ্যাকাউন্ট পাওয়া যায়নি (কোনো ডেমো ডেটা যোগ করা হয়নি)।'
          : 'পাবলিক OSINT ব্রিচ API এই মুহূর্তে সাড়া দেয়নি; তাই কোনো অনুমাননির্ভর তালিকা দেখানো হয়নি।',
      sourceTypeBn: 'XposedOrNot OSINT Live',
    });
  }

  if (input.verifiedProviderIds && input.verifiedProviderIds.length > 0) {
    platformChecks.unshift({
      id: 'google_oauth_session',
      platformNameBn: 'Google OAuth 2.0 ও Firebase Verified Session',
      categoryBn: 'প্রমাণিত লগইন ও মালিকানা',
      status: 'verified',
      statusLabelBn: 'মালিকানা ও বয়স প্রমাণিত',
      detailBn: `লগইন প্রোভাইডার (${input.verifiedProviderIds.join(', ')}) দ্বারা সরাসরি মালিকানা ও নিবন্ধনের তারিখ যাচাইকৃত।`,
      sourceTypeBn: 'OAuth 2.0 Live',
    });
  }

  investorAdviceBn.push(
    'গুগল বা অন্য কোনো কোম্পানির প্রাইভেসি আইনের কারণে শুধুমাত্র ইমেইল অ্যাড্রেস দিয়ে কারো ব্যক্তিগত লগইন সেশন (ক্যাসিনো, অ্যাডাল্ট সাইট, ব্যাংক) বা গোপন রিকভারি মোবাইল নম্বর দেখা সম্ভব নয় এবং তা আইনত নিষিদ্ধ।'
  );
  investorAdviceBn.push(
    'বিনিয়োগের আগে প্রস্তাবকের সাথে সরাসরি বা স্ক্রিন-শেয়ারে তার Google Account -> Security (Recovery Phone) এবং Connections (myaccount.google.com/connections) যাচাই করুন এবং আমাদের "Google দিয়ে বয়স প্রমাণ করুন" ফিচারটি ব্যবহার করুন।'
  );

  const clampedScore = Math.max(8, Math.min(97, riskScore));
  let verdict: VerdictType = 'low_risk';
  let verdictBadgeBn = 'কম ঝুঁকি — পাবলিক ডোমেইন ও রেকর্ড স্বাভাবিক';

  if (clampedScore >= 65 || reportCount > 0 || isDisposable || !hasMx || unethicalSiteCount > 0) {
    verdict = 'scam';
    verdictBadgeBn =
      unethicalSiteCount > 0
        ? 'উচ্চ ঝুঁকি — ক্যাসিনো/অনৈতিক সংযোগ বা অভিযোগ শনাক্ত!'
        : 'উচ্চ ঝুঁকি — বিনিয়োগের আগে চূড়ান্ত সতর্কতা আবশ্যক';
  } else if (clampedScore >= 38 || (isFreeMail && (claimsCompany || corporateKeywordsInLocal))) {
    verdict = 'suspicious';
    verdictBadgeBn = 'সন্দেহজনক সংকেত — প্রাতিষ্ঠানিক ডোমেইন ও মালিকানা যাচাই করুন';
  }

  return {
    isValidEmail: true,
    normalizedEmail: raw,
    localPart,
    domain,
    providerTypeBn,
    isFreeMailProvider: isFreeMail,
    isDisposableDomain: isDisposable,
    riskScore: clampedScore,
    verdict,
    verdictBadgeBn,
    ageStatus,
    exactAgeDays,
    ageSummaryBn,
    ageDetailBn,
    creationDateFormattedBn,
    breachLookupStatus,
    exposedSites,
    unethicalSiteCount,
    backupPhoneStatus,
    backupPhoneSummaryBn,
    backupPhoneDetailBn,
    privacyBoundaryNoticeBn: defaultPrivacyNotice,
    platformChecks,
    redFlagsBn,
    investorAdviceBn,
  };
}

/**
 * Online Product, Food & Clothing Delivery Scam & Company Report Verification Engine
 */
export type EcommerceProductCategory = 'clothing' | 'food' | 'electronics' | 'general';

export interface EcommerceDeliveryInput {
  companyName: string;
  contactOrUrl?: string;
  productCategory: EcommerceProductCategory;
  demandsAdvancePayment: boolean;
  allowsOpenBoxInspection: boolean;
  hasDbidOrTradeLicense: boolean;
  hasFoodSafetyOrBsti: boolean;
  hasClearReturnPolicy: boolean;
  unrealisticDiscount: boolean;
  matchedReportsCount?: number;
  liveWebsiteResolved?: boolean | null;
  liveWebsiteHasHttps?: boolean | null;
}

export interface EcommerceDeliveryReport {
  riskScore: number;
  riskScore10: number;
  verdict: VerdictType;
  verdictBadgeBn: string;
  deliveryReliabilityBn: string;
  companyReportSummaryBn: string;
  redFlagsBn: string[];
  doNowBn: string[];
  officialPortals: Array<{ code: string; nameBn: string; url: string }>;
}

export function evaluateEcommerceDeliveryRisk(
  input: EcommerceDeliveryInput
): EcommerceDeliveryReport {
  let score = 14;
  const redFlagsBn: string[] = [];
  const doNowBn: string[] = [];
  const company = input.companyName.trim() || 'এই প্রতিষ্ঠান';
  const contact = (input.contactOrUrl || '').trim().toLowerCase();
  const reports = Math.max(0, input.matchedReportsCount ?? 0);

  if (reports > 0) {
    score += Math.min(48, 28 + reports * 10);
    redFlagsBn.push(
      `স্ক্যাম চেক কমিউনিটি ডাটাবেসে "${company}" বা এর নম্বর/পেজের বিরুদ্ধে ${reports}টি প্রকাশিত অভিযোগ পাওয়া গেছে।`
    );
  }

  if (input.demandsAdvancePayment) {
    score += 24;
    redFlagsBn.push(
      'পণ্য ডেলিভারির আগেই অগ্রিম টাকা বা ডেলিভারি চার্জ বিকাশ/নগদে চাওয়া হচ্ছে — পণ্য না পাঠানো বা ভুল/নষ্ট পণ্য দেওয়ার প্রধান ফাঁদ।'
    );
  }

  if (!input.allowsOpenBoxInspection) {
    score += 18;
    redFlagsBn.push(
      'ডেলিভারিম্যানের সামনে পার্সেল খুলে দেখে টাকা দেওয়ার (Open-Box COD) সুযোগ না দিলে ছেঁড়া কাপড়, ইট বা ভিন্ন পণ্য দেওয়ার ঝুঁকি থাকে।'
    );
  } else {
    score -= 6;
  }

  if (!input.hasDbidOrTradeLicense) {
    score += 14;
    redFlagsBn.push(
      'সরকারি DBID (Digital Business ID) বা বৈধ ট্রেড লাইসেন্স উল্লেখ না থাকলে প্রতারণার পর বিক্রেতাকে খুঁজে পাওয়া কঠিন।'
    );
  } else {
    score -= 6;
  }

  if (input.productCategory === 'food') {
    if (!input.hasFoodSafetyOrBsti) {
      score += 22;
      redFlagsBn.push(
        'খাদ্যদ্রব্য/অর্গানিক ফুডের ক্ষেত্রে BSTI বা বাংলাদেশ নিরাপদ খাদ্য কর্তৃপক্ষ (BFSA) অনুমোদন, উৎপাদন ও মেয়াদোত্তীর্ণের তারিখ না থাকা মারাত্মক স্বাস্থ্য ও প্রতারণার ঝুঁকি।'
      );
    }
    doNowBn.push(
      'খাদ্যপণ্য গ্রহণের আগে প্যাকেটে BSTI লোগো, উৎপাদন তারিখ, মেয়াদ এবং উৎপাদনকারীর পূর্ণ ঠিকানা যাচাই করুন।'
    );
  }

  if (input.productCategory === 'clothing') {
    doNowBn.push(
      'পোশাক অর্ডারের আগে মডেল/ক্যাটালগ ছবির বদলে আসল কাপড়ের লাইভ ভিডিও বা ইন-হ্যান্ড রিভিউ দেখুন এবং ডেলিভারিম্যানের সামনে সাইজ ও সেলাই মিলিয়ে টাকা দিন।'
    );
  }

  if (!input.hasClearReturnPolicy) {
    score += 10;
    redFlagsBn.push('ত্রুটিপূর্ণ বা ভিন্ন সাইজ/মানের পণ্য এলে রিটার্ন ও রিফান্ড নীতিমালা স্পষ্ট নয়।');
  }

  if (input.unrealisticDiscount) {
    score += 20;
    redFlagsBn.push('বাজারমূল্যের তুলনায় অস্বাভাবিক ৫০%-৮০% ছাড়ের অফার সাধারণত ভুয়া পেজের কৌশল।');
  }

  if (contact && /\.(?:xyz|top|club|work|click|vip)/i.test(contact)) {
    score += 18;
    redFlagsBn.push('সন্দেহজনক ডোমেইন এক্সটেনশন (.xyz/.vip/.top) ব্যবহার করা হয়েছে।');
  }

  if (input.liveWebsiteResolved === false) {
    score += 16;
    redFlagsBn.push('প্রদত্ত ওয়েবসাইট ডোমেইনটি লাইভ DNS-এ সক্রিয় পাওয়া যায়নি।');
  } else if (input.liveWebsiteResolved === true && input.liveWebsiteHasHttps === false) {
    score += 10;
    redFlagsBn.push('ওয়েবসাইটটিতে নিরাপদ HTTPS SSL সার্টিফিকেট সক্রিয় নেই।');
  }

  doNowBn.push(
    'অর্ডার করার আগে বাণিজ্য মন্ত্রণালয়ের DBID পোর্টালে (dbid.gov.bd) ফেসবুক শপ/কোম্পানির নিবন্ধন নম্বর মিলিয়ে দেখুন।'
  );
  doNowBn.push(
    'ত্রুটিপূর্ণ পণ্য বা টাকা ফেরত না পেলে ১৬১২১ নম্বরে জাতীয় ভোক্তা অধিকার সংরক্ষণ অধিদপ্তরে (DNCRP) স্ক্রিনশট ও রশিদসহ অভিযোগ করুন।'
  );

  const riskScore = Math.max(8, Math.min(97, score));
  const riskScore10 = toTenPointRiskScore(riskScore);

  let verdict: VerdictType = 'low_risk';
  let verdictBadgeBn = 'ডেলিভারি ঝুঁকি তুলনামূলক কম (তবে খুলে দেখে টাকা দিন)';
  let deliveryReliabilityBn = 'মৌলিক ডেলিভারি ও যাচাই শর্ত তুলনামূলক ভালো';

  if (riskScore >= 68 || reports > 0) {
    verdict = 'scam';
    verdictBadgeBn = 'উচ্চ প্রতারণা ঝুঁকি — অগ্রিম টাকা পাঠাবেন না';
    deliveryReliabilityBn = 'সঠিক পণ্য ডেলিভারি পাওয়ার নিশ্চয়তা অত্যন্ত ঝুঁকিপূর্ণ';
  } else if (riskScore >= 38) {
    verdict = 'suspicious';
    verdictBadgeBn = 'সন্দেহজনক শর্ত — সতর্কতার সাথে Open-Box COD ছাড়া অর্ডার করবেন না';
    deliveryReliabilityBn = 'ডেলিভারি ও মান নিয়ে সন্দেহ রয়েছে; যাচাই আবশ্যক';
  }

  const officialPortals = [
    { code: 'DBID', nameBn: 'বাণিজ্য মন্ত্রণালয় ডিজিটাল বিজনেস আইডি (DBID)', url: 'https://dbid.gov.bd' },
    { code: 'DNCRP', nameBn: 'জাতীয় ভোক্তা অধিকার সংরক্ষণ (হেল্পলাইন ১৬১২১)', url: 'https://dncrp.gov.bd' },
  ];
  if (input.productCategory === 'food') {
    officialPortals.push(
      { code: 'BSTI', nameBn: 'বিএসটিআই অনুমোদিত খাদ্যপণ্য যাচাই', url: 'https://bsti.gov.bd' },
      { code: 'BFSA', nameBn: 'বাংলাদেশ নিরাপদ খাদ্য কর্তৃপক্ষ', url: 'https://bfsa.gov.bd' }
    );
  }

  return {
    riskScore,
    riskScore10,
    verdict,
    verdictBadgeBn,
    deliveryReliabilityBn,
    companyReportSummaryBn:
      reports > 0
        ? `সতর্কতা: লাইভ কমিউনিটি ডাটাবেসে "${company}"-এর সাথে সম্পর্কিত ${reports}টি অভিযোগ পাওয়া গেছে।`
        : `লাইভ কমিউনিটি ডাটাবেসে "${company}"-এর নামে এখনো কোনো প্রকাশিত অভিযোগ পাওয়া যায়নি।`,
    redFlagsBn,
    doNowBn,
    officialPortals,
  };
}

/**
 * Pure Telecom & Caller-ID Companion Helper (Zero fabricated NID or owner data)
 */
export type CallerTagType = 'business' | 'service' | 'personal_verified' | 'spam_alert';

export interface TelecomNumberMetadata {
  isValid: boolean;
  normalizedLocal: string;
  normalizedE164: string;
  maskedPhone: string;
  operatorBn: string;
  numberKindBn: string;
  countryBn: string;
}

export function inspectTelecomNumberMetadata(rawPhone: string): TelecomNumberMetadata {
  const digits = rawPhone.replace(/\D/g, '');
  let local = digits;
  let e164 = digits;

  if (digits.startsWith('880') && digits.length >= 13) {
    local = `0${digits.slice(3)}`;
    e164 = `+${digits}`;
  } else if (digits.length === 10 && digits.startsWith('1')) {
    local = `0${digits}`;
    e164 = `+880${digits}`;
  } else if (digits.startsWith('01') && digits.length === 11) {
    local = digits;
    e164 = `+88${digits}`;
  } else if (digits.startsWith('096') && digits.length === 11) {
    local = digits;
    e164 = `+88${digits}`;
  } else if (digits.length >= 7) {
    e164 = `+${digits}`;
  }

  let operatorBn = 'অজানা / আন্তর্জাতিক অপারেটর';
  let numberKindBn = 'সাধারণ নম্বর';
  let countryBn = 'আন্তর্জাতিক';
  let isValid = digits.length >= 7 && digits.length <= 15;

  if (/^01[3-9]\d{8}$/.test(local)) {
    countryBn = 'বাংলাদেশ (+880)';
    numberKindBn = 'বাংলাদেশি মোবাইল নম্বর';
    isValid = true;
    const prefix = local.slice(0, 3);
    if (prefix === '017' || prefix === '013') operatorBn = 'গ্রামীণফোন (Grameenphone)';
    else if (prefix === '018') operatorBn = 'রবি (Robi)';
    else if (prefix === '016') operatorBn = 'এয়ারটেল (Airtel)';
    else if (prefix === '019' || prefix === '014') operatorBn = 'বাংলালিংক (Banglalink)';
    else if (prefix === '015') operatorBn = 'টেলিটক (Teletalk)';
  } else if (/^096\d{8}$/.test(local)) {
    countryBn = 'বাংলাদেশ (+880)';
    operatorBn = 'বিটিআরসি অনুমোদিত আইপিটিএসপি (IP Telephony / 096)';
    numberKindBn = 'কর্পোরেট/আইপি কলিং নম্বর';
    isValid = true;
  } else if (/^(999|16121|16130|16135|16236|109|106)$/.test(digits)) {
    countryBn = 'বাংলাদেশ';
    operatorBn = 'জাতীয় জরুরি/সরকারি হেল্পলাইন';
    numberKindBn = 'সরকারি শর্ট-কোড';
    isValid = true;
  } else if (digits.startsWith('91') && digits.length === 12) {
    countryBn = 'ভারত (+91)';
    operatorBn = 'ভারতীয় মোবাইল অপারেটর';
  } else if (digits.startsWith('1') && digits.length === 11) {
    countryBn = 'যুক্তরাষ্ট্র / কানাডা (+1)';
    operatorBn = 'উত্তর আমেরিকা অপারেটর';
  } else if (digits.startsWith('44') && digits.length >= 11) {
    countryBn = 'যুক্তরাজ্য (+44)';
    operatorBn = 'ইউকে অপারেটর';
  } else if (digits.startsWith('971') && digits.length >= 11) {
    countryBn = 'সংযুক্ত আরব আমিরাত (+971)';
    operatorBn = 'ইউএই অপারেটর';
  } else if (digits.startsWith('966') && digits.length >= 11) {
    countryBn = 'সৌদি আরব (+966)';
    operatorBn = 'সৌদি অপারেটর';
  } else if (digits.startsWith('60') && digits.length >= 10) {
    countryBn = 'মালয়েশিয়া (+60)';
    operatorBn = 'মালয়েশিয়া অপারেটর';
  }

  const maskedPhone =
    local.length >= 6 ? `${local.slice(0, 3)}••••••${local.slice(-2)}` : local || '••••';

  return {
    isValid,
    normalizedLocal: local,
    normalizedE164: e164,
    maskedPhone,
    operatorBn,
    numberKindBn,
    countryBn,
  };
}

export type CallerClassification =
  | 'HIGH_RISK_SCAMMER'
  | 'LIKELY_SPAMMER'
  | 'VERIFIED_BUSINESS'
  | 'COMMUNITY_NAMED'
  | 'UNKNOWN_NEUTRAL';

export type CallerRecommendedAction =
  | 'AUTO_REJECT'
  | 'SILENCE_AND_WARN'
  | 'SHOW_WARNING'
  | 'ALLOW_VERIFIED'
  | 'ALLOW_NORMAL';

export interface CallerCommunityVotes {
  scammer: number;
  spammer: number;
  safe: number;
  total: number;
}

export interface CallerRiskSummaryInput {
  phoneMetadata: TelecomNumberMetadata;
  communityTag: {
    callerName: string;
    tagType: CallerTagType;
    businessNote?: string;
  } | null;
  reportCount: number;
  latestReportCategoriesBn?: string[];
  communityVotes?: {
    scammer: number;
    spammer: number;
    safe: number;
  } | null;
  crowdSuggestedNameBn?: string | null;
}

export interface CallerRiskEvaluation {
  resolvedDisplayNameBn: string;
  hasRegisteredCallerName: boolean;
  callerBadgeBn: string;
  callerClass: CallerClassification;
  callerClassLabelBn: string;
  recommendedAction: CallerRecommendedAction;
  recommendedActionBn: string;
  confidencePct: number;
  communityVotes: CallerCommunityVotes;
  crowdSuggestedNameBn: string | null;
  riskScore: number;
  riskScore10: number;
  verdict: VerdictType;
  nidPrivacyNoticeBn: string;
  adviceBn: string[];
}

export function evaluateCallerRiskSummary(
  input: CallerRiskSummaryInput
): CallerRiskEvaluation {
  const reports = Math.max(0, input.reportCount);
  const scammerVotes = Math.max(0, Math.floor(input.communityVotes?.scammer ?? 0));
  const spammerVotes = Math.max(0, Math.floor(input.communityVotes?.spammer ?? 0));
  const safeVotes = Math.max(0, Math.floor(input.communityVotes?.safe ?? 0));
  const totalVotes = scammerVotes + spammerVotes + safeVotes;
  const communityVotes: CallerCommunityVotes = {
    scammer: scammerVotes,
    spammer: spammerVotes,
    safe: safeVotes,
    total: totalVotes,
  };

  let riskScore = 18;
  const adviceBn: string[] = [];

  const registeredTagName = input.communityTag?.callerName?.trim() || '';
  const crowdName = input.crowdSuggestedNameBn?.trim() || '';
  const hasRegisteredCallerName = Boolean(registeredTagName || crowdName);
  const resolvedDisplayNameBn = registeredTagName
    ? registeredTagName
    : crowdName
      ? `${crowdName} (কমিউনিটি প্রস্তাবিত নাম)`
      : 'ডিরেক্টরিতে নাম নিবন্ধিত নেই (অজানা কলার)';

  let callerBadgeBn = 'কমিউনিটি ডিরেক্টরিতে এখনো নাম যুক্ত হয়নি';
  let callerClass: CallerClassification = 'UNKNOWN_NEUTRAL';
  let callerClassLabelBn = 'অজানা নম্বর — যাচাই করে কথা বলুন';
  let recommendedAction: CallerRecommendedAction = 'ALLOW_NORMAL';
  let recommendedActionBn = 'স্বাভাবিক কল — তবে পিন/ওটিপি বা অগ্রিম টাকা চাইলে কল কাটুন';
  let confidencePct = 34;

  const scamSignalWeight = reports * 3 + scammerVotes * 2;
  const spamSignalWeight = spammerVotes * 2 + (input.communityTag?.tagType === 'spam_alert' ? 3 : 0);
  const netNegative = scamSignalWeight + spamSignalWeight - safeVotes;

  if (reports > 0 || (scammerVotes >= 2 && scammerVotes > safeVotes)) {
    riskScore = Math.min(97, 68 + reports * 9 + scammerVotes * 5 - Math.min(12, safeVotes * 3));
    callerClass = 'HIGH_RISK_SCAMMER';
    callerClassLabelBn = 'স্ক্যামার সতর্কতা (Scammer Alert)';
    recommendedAction = reports >= 2 || scammerVotes >= 3 ? 'AUTO_REJECT' : 'SHOW_WARNING';
    recommendedActionBn =
      recommendedAction === 'AUTO_REJECT'
        ? 'অটো-ব্লক / কল কেটে দেওয়ার সুপারিশ (একাধিক স্ক্যাম প্রমাণ)'
        : 'লাল সতর্কতা দেখান — কোনো পিন, ওটিপি বা টাকা পাঠাবেন না';
    callerBadgeBn =
      reports > 0
        ? `স্ক্যাম সতর্কতা — ${reports}টি কমিউনিটি অভিযোগ${scammerVotes > 0 ? ` ও ${scammerVotes}টি স্ক্যামার ভোট` : ''}`
        : `কমিউনিটি স্ক্যামার সতর্কতা — ${scammerVotes} জন ব্যবহারকারী স্ক্যামার হিসেবে চিহ্নিত করেছেন`;
    confidencePct = Math.min(98, 62 + reports * 11 + scammerVotes * 7);
    adviceBn.push(
      'এই নম্বরের বিরুদ্ধে কমিউনিটি ডাটাবেসে প্রতারণার অভিযোগ রয়েছে — কল রিসিভ করলেও কোনো পিন, ওটিপি বা অগ্রিম টাকা পাঠাবেন না।'
    );
  } else if (
    input.communityTag?.tagType === 'spam_alert' ||
    (spammerVotes >= 1 && spammerVotes >= safeVotes) ||
    scammerVotes === 1
  ) {
    riskScore = Math.min(82, 54 + spammerVotes * 7 + scammerVotes * 10);
    callerClass = 'LIKELY_SPAMMER';
    callerClassLabelBn = 'সম্ভাব্য স্প্যামার / বিরক্তিকর কল';
    recommendedAction = spamSignalWeight >= 3 ? 'SILENCE_AND_WARN' : 'SHOW_WARNING';
    recommendedActionBn =
      recommendedAction === 'SILENCE_AND_WARN'
        ? 'সাইলেন্ট মোড ও স্প্যাম সতর্কতা ব্যানার দেখানোর সুপারিশ'
        : 'স্প্যাম/টেলিমার্কেটিং কল হতে পারে — ব্যক্তিগত তথ্য দেবেন না';
    callerBadgeBn =
      spammerVotes > 0
        ? `কমিউনিটি স্প্যাম সতর্কতা — ${spammerVotes}টি স্প্যাম ভোট পাওয়া গেছে`
        : scammerVotes === 1
          ? 'সন্দেহজনক কল — ১ জন ব্যবহারকারী স্ক্যামার হিসেবে ফ্ল্যাগ করেছেন'
          : 'কমিউনিটি স্প্যাম / সন্দেহজনক ট্যাগ';
    confidencePct = Math.min(92, 52 + spammerVotes * 10 + scammerVotes * 12);
    adviceBn.push('ব্যবহারকারীরা এই নম্বরটিকে স্প্যাম, টেলিমার্কেটিং বা অবাঞ্ছিত কল হিসেবে চিহ্নিত করেছেন।');
  } else if (
    input.communityTag?.tagType === 'business' ||
    input.communityTag?.tagType === 'service' ||
    input.communityTag?.tagType === 'personal_verified'
  ) {
    riskScore = Math.max(8, 16 - Math.min(6, safeVotes * 2));
    callerClass =
      input.communityTag.tagType === 'personal_verified' ? 'COMMUNITY_NAMED' : 'VERIFIED_BUSINESS';
    callerClassLabelBn =
      input.communityTag.tagType === 'business'
        ? 'ভেরিফায়েড ব্যবসা / প্রতিষ্ঠান'
        : input.communityTag.tagType === 'service'
          ? 'ডেলিভারি / কাস্টমার সার্ভিস'
          : 'কমিউনিটি পরিচিত কলার';
    recommendedAction = 'ALLOW_VERIFIED';
    recommendedActionBn = 'ডিরেক্টরিতে নিবন্ধিত পরিচিত নাম — স্বাভাবিক কল';
    callerBadgeBn =
      input.communityTag.tagType === 'business'
        ? 'স্বেচ্ছা-নিবন্ধিত ব্যবসা / প্রতিষ্ঠান'
        : input.communityTag.tagType === 'service'
          ? 'ডেলিভারি / কাস্টমার সার্ভিস নম্বর'
          : 'ভেরিফায়েড ইউজার-নিবন্ধিত কলার';
    confidencePct = Math.min(94, 68 + safeVotes * 6);
    if (input.communityTag.tagType === 'business') {
      adviceBn.push('ব্যবসা বা প্রতিষ্ঠানের নাম কমিউনিটি কর্তৃক যুক্ত; তবু লেনদেনের আগে DBID ও মূল অফিসে যাচাই করুন।');
    }
  } else if (crowdName || safeVotes >= 2) {
    riskScore = Math.max(10, 22 - Math.min(10, safeVotes * 3));
    callerClass = 'COMMUNITY_NAMED';
    callerClassLabelBn = 'কমিউনিটি পরিচিত কলার';
    recommendedAction = 'ALLOW_NORMAL';
    recommendedActionBn = 'কমিউনিটি নিরাপদ ভোট রয়েছে — তবু পিন/ওটিপি গোপন রাখুন';
    callerBadgeBn =
      safeVotes > 0
        ? `কমিউনিটি নিরাপদ রেটিং (${safeVotes}টি নিরাপদ ভোট)`
        : 'কমিউনিটি প্রস্তাবিত কলার নাম পাওয়া গেছে';
    confidencePct = Math.min(86, 48 + safeVotes * 9);
  } else if (netNegative > 0) {
    riskScore = 44;
    callerClass = 'LIKELY_SPAMMER';
    callerClassLabelBn = 'সন্দেহজনক কলার';
    recommendedAction = 'SHOW_WARNING';
    recommendedActionBn = 'সতর্কতার সাথে কল রিসিভ করুন';
    confidencePct = 50;
  }

  if (input.phoneMetadata.operatorBn.includes('096')) {
    if (callerClass === 'UNKNOWN_NEUTRAL') {
      riskScore = Math.max(riskScore, 30);
    }
    adviceBn.push(
      '০৯৬ কোডের আইপি নম্বর থেকে ব্যাংক বা বিকাশ পরিচয়ে কল করলে অফিশিয়াল শর্ট-কোড (যেমন ১৬২৪৭) ছাড়া পিন/ওটিপি বলবেন না।'
    );
  }

  if (input.latestReportCategoriesBn && input.latestReportCategoriesBn.length > 0) {
    adviceBn.push(
      `শনাক্তকৃত অভিযোগের ধরন: ${Array.from(new Set(input.latestReportCategoriesBn)).slice(0, 3).join(', ')}।`
    );
  }

  if (adviceBn.length === 0) {
    adviceBn.push(
      'নতুন বা অপরিচিত নম্বর থেকে জরুরি টাকা, লোন বোনাস বা লটারির কথা বললে কল কেটে অফিশিয়াল হেল্পলাইনে যাচাই করুন।'
    );
  }

  const clamped = Math.max(8, Math.min(97, Math.round(riskScore)));
  const riskScore10 = toTenPointRiskScore(clamped);
  const verdict: VerdictType =
    clamped >= 68 ? 'scam' : clamped >= 38 ? 'suspicious' : 'low_risk';

  return {
    resolvedDisplayNameBn,
    hasRegisteredCallerName,
    callerBadgeBn,
    callerClass,
    callerClassLabelBn,
    recommendedAction,
    recommendedActionBn,
    confidencePct,
    communityVotes,
    crowdSuggestedNameBn: crowdName || null,
    riskScore: clamped,
    riskScore10,
    verdict,
    nidPrivacyNoticeBn:
      'আইনি ও নিরাপত্তা সীমাবদ্ধতা: বাংলাদেশে সিমের NID ও বায়োমেট্রিক মালিকানা কেবল BTRC, টেলিকম অপারেটর ও আইন-শৃঙ্খলা বাহিনীর কাছে সংরক্ষিত থাকে। কোনো তৃতীয় পক্ষের অ্যাপে রিয়েল-টাইম NID তথ্য পাওয়া যায় না — এখানে শুধুমাত্র রিয়েল-টাইম স্ক্যাম রিপোর্ট, কমিউনিটি কনসেনসাস ভোট ও স্বেচ্ছা-নিবন্ধিত কলার নাম দেখানো হয়।',
    adviceBn,
  };
}

/**
 * bKash Scammer Shield: Researched Scam Typologies, Official Channels,
 * Golden Hour Recovery Wizard, SMS/Sender/TrxID Analyzer & Complaint Generator
 */
export interface BkashScamTypology {
  id: string;
  titleBn: string;
  severity: 'critical' | 'high' | 'medium';
  tacticSummaryBn: string;
  redFlagBn: string;
  defenseBn: string;
  exampleBaitBn: string;
}

export const BKASH_SCAM_TYPOLOGIES: BkashScamTypology[] = [
  {
    id: 'wrong_send_money_sms',
    titleBn: 'ভুয়া "ভুল করে টাকা গেছে" ও ব্যক্তিগত নম্বর থেকে SMS ফাঁদ',
    severity: 'critical',
    tacticSummaryBn:
      'প্রতারক অফিসিয়াল "bKash" সেন্ডার আইডির বদলে ব্যক্তিগত ১১ সংখ্যার নম্বর থেকে অবিকল ক্যাশ-ইন/সেন্ড মানির মতো নকল SMS পাঠিয়ে কল করে এবং মা/রোগী অসুস্থ বলে দ্রুত টাকা ফেরত চায়।',
    redFlagBn:
      'SMS-টি "bKash" নামে না এসে 017../018.. নম্বর থেকে আসে এবং বিকাশ অ্যাপের মূল ব্যালেন্স আসলে বাড়ে না।',
    defenseBn:
      'SMS দেখে কখনো টাকা ফেরত দেবেন না। সরাসরি অফিসিয়াল bKash অ্যাপ খুলে ব্যালেন্স ও ইনবক্স স্টেটমেন্ট দেখুন। আসলেই টাকা এলে নিজে না পাঠিয়ে ১৬২৪৭-এ কল করে রিভার্সালের অনুরোধ করুন।',
    exampleBaitBn:
      '"Cash In Tk 5,000.00 successful... TrxID BKH92..." — কিন্তু সেন্ডার একটি সাধারণ 018XXXXXXXX নম্বর!',
  },
  {
    id: 'fake_customer_care_otp',
    titleBn: 'ভুয়া বিকাশ কাস্টমার কেয়ার কল — পিন (PIN) ও ৬ সংখ্যার OTP চুরি',
    severity: 'critical',
    tacticSummaryBn:
      'প্রতারক বিকাশ হেড অফিস, এজেন্ট বা বাংলাদেশ ব্যাংকের কর্মকর্তা সেজে কল করে বলে "সন্দেহজনক লেনদেনের কারণে আপনার অ্যাকাউন্ট ব্লক হচ্ছে" — এরপর সচল করার কথা বলে আপনার পিন ও ৬ সংখ্যার OTP চায়।',
    redFlagBn:
      '১৬২৪৭ ছাড়া অন্য যেকোনো মোবাইল/096 নম্বর থেকে কল করে তাড়াহুড়ো সৃষ্টি করা এবং ফোনের মেসেজে আসা ৬ সংখ্যার ভেরিফিকেশন কোড চাওয়া।',
    defenseBn:
      'বিকাশের কোনো কর্মকর্তা, ম্যানেজার বা পুলিশ কখনোই পিন (PIN) বা ওটিপি (OTP) চান না। এমন কল এলেই সাথে সাথে কেটে দিন এবং ১৬২৪৭-এ যাচাই করুন।',
    exampleBaitBn:
      '"আপনার বিকাশ অ্যাকাউন্ট ১০ মিনিটে বন্ধ হবে, সচল রাখতে ফোনে আসা ৬ সংখ্যার কোডটি বলুন।"',
  },
  {
    id: 'ussd_247_trap',
    titleBn: '*247# USSD মেনু ডায়াল করিয়ে কৌশলে টাকা পাঠানো',
    severity: 'critical',
    tacticSummaryBn:
      'প্রতারক ফোনে কথা বলতে বলতে আপনাকে *247# ডায়াল করে "অমুক কোড চাপুন, আপনার বোনাস/রিভার্সাল চালু হবে" বলে — আসলে সেই ধাপগুলোতে নিজের অজান্তেই প্রতারকের নম্বরে Send Money বা Cash Out অনুমোদন করিয়ে নেয়।',
    redFlagBn:
      'ফোনে কল চালু থাকা অবস্থায় অপরিচিত কেউ *247# ডায়াল করে একের পর এক সংখ্যা (1, 2, পিন) চাপতে নির্দেশ দেয়।',
    defenseBn:
      'অন্য কারো কথায় ও ফোনের লাইনে থাকা অবস্থায় কখনো *247# মেনু বা বিকাশ অ্যাপে পিন টাইপ করবেন না। স্ক্রিনে লেখা "Send Money / Cash Out / To" নিজে পড়ে নিশ্চিত হোন।',
    exampleBaitBn:
      '"অফারটি অ্যাক্টিভ করতে *247# ডায়াল করে ১ চাপুন, তারপর আমাদের রেফারেন্স নম্বর এবং পিন দিন।"',
  },
  {
    id: 'prize_lottery_phishing',
    titleBn: 'লটারি, ঈদ বোনাস, সরকারি ভাতা ও ফিশিং লিংক প্রতারণা',
    severity: 'high',
    tacticSummaryBn:
      'বিকাশের লোগো নকল করে ভুয়া ওয়েবসাইট (.xyz, .top, .vip) বা ফেসবুক পোস্টে ক্যাশব্যাক/সরকারি অনুদানের ফরম পূরণের নামে বিকাশ নম্বর, পিন ও ওটিপি ইনপুট নেয়।',
    redFlagBn:
      'ওয়েবসাইটের ঠিকানা bkash.com না হয়ে অন্য অদ্ভুত ডোমেইন (bkash-bonus-bd.xyz) হয় এবং পুরস্কার ছাড়তে অগ্রিম চার্জ চায়।',
    defenseBn:
      'অফিশিয়াল bkash.com ও ভেরিফায়েড bKash অ্যাপের অফার সেকশন ছাড়া কোনো লিংকে বিকাশ নম্বর, পিন বা OTP দেবেন না।',
    exampleBaitBn:
      '"বিকাশ ১০ বছর পূর্তি উপলক্ষে ৫,০০০ টাকা বোনাস পেতে bkash-gift.xyz লিংকে নম্বর ও পিন দিন।"',
  },
  {
    id: 'remote_app_apk_hijack',
    titleBn: 'AnyDesk / TeamViewer রিমোট অ্যাপ ও ভুয়া APK স্ক্রিন হ্যাকিং',
    severity: 'critical',
    tacticSummaryBn:
      'ভুয়া লোন অ্যাপ, কাস্টমার কেয়ার বা ফ্রিল্যান্সিং পেমেন্টের অজুহাতে ফোনে AnyDesk, TeamViewer বা অচেনা .apk ফাইল ইনস্টল করিয়ে স্ক্রিন দেখে OTP ও বিকাশ অ্যাকাউন্ট দখল করে নেয়।',
    redFlagBn:
      'বিকাশ লেনদেনের সাহায্য বা লোন অনুমোদনের জন্য ফোনে স্ক্রিন-শেয়ারিং অ্যাপের ৯ সংখ্যার কোড চাওয়া।',
    defenseBn:
      'অপরিচিত কারো কথায় কখনো রিমোট অ্যাক্সেস অ্যাপ বা Play Store-এর বাইরের .apk ফাইল ইনস্টল করবেন না। সন্দেহ হলে সাথে সাথে ফোনের ইন্টারনেট বন্ধ করুন।',
    exampleBaitBn:
      '"আপনার ৫০,০০০ টাকা লোন পাস করতে AnyDesk ডাউনলোড করে কোড দিন।"',
  },
  {
    id: 'sim_swap_hijack',
    titleBn: 'সিম সোয়াপ (SIM Swap) বা সিম রিপ্লেসমেন্ট জালিয়াতি',
    severity: 'high',
    tacticSummaryBn:
      'প্রতারক আগে থেকেই আপনার জন্মতারিখ, NID বা ব্যক্তিগত তথ্য জেনে অথবা ভুয়া কল-রিপোর্টের মাধ্যমে আপনার সিমটি ব্লক/রিপ্লেস করে OTP নিজের ফোনে নিয়ে নেয়।',
    redFlagBn:
      'হঠাৎ আপনার ফোনের সিম নেটওয়ার্ক সম্পূর্ণ চলে যাওয়া ("No Service / Emergency Calls Only"), অথচ ওই এলাকায় অন্যদের নেটওয়ার্ক আছে।',
    defenseBn:
      'হঠাৎ সিম নেটওয়ার্ক গায়েব হয়ে গেলে এক মুহূর্ত দেরি না করে অন্য ফোন থেকে আপনার টেলিকম অপারেটর কাস্টমার কেয়ার এবং ১৬২৪৭-এ কল করে বিকাশ ওয়ালেট সাময়িক লক করুন।',
    exampleBaitBn:
      'সাময়িকভাবে সিম নেটওয়ার্ক হারানো ও কল ফরওয়ার্ডিং (*21*...) কোড ডায়াল করানো।',
  },
  {
    id: 'advance_fee_ngo_job_ecom',
    titleBn: 'ভুয়া এনজিও লোন, চাকরি, ভিসা ও ই-কমার্স অগ্রিম পেমেন্ট',
    severity: 'high',
    tacticSummaryBn:
      'অনলাইন শপ, ভুয়া চাকরি, টেলিগ্রাম ভিআইপি টাস্ক বা এনজিও ঋণ মঞ্জুরের কথা বলে "সঞ্চয় জামানত / ডেলিভারি চার্জ / ফরম ফি" পার্সোনাল বিকাশ নম্বরে Send Money করিয়ে নম্বর ব্লক করে দেওয়া।',
    redFlagBn:
      'প্রতিষ্ঠানের পেমেন্টের বদলে ব্যক্তিগত পার্সোনাল নম্বরে "Send Money" করতে বলা এবং Open-Box ডেলিভারি বা সরাসরি অফিস ঠিকানা না থাকা।',
    defenseBn:
      'যাচাই ছাড়া অপরিচিত কাউকে Send Money করবেন না। পণ্যের ক্ষেত্রে হাতে পেয়ে Open-Box COD এবং প্রতিষ্ঠানের ক্ষেত্রে DBID/MRA/BMET লাইসেন্স মিলিয়ে নিন।',
    exampleBaitBn:
      '"লোন ছাড় করতে ফরম ফি ১,২৫০ টাকা এই পার্সোনাল বিকাশে Send Money করুন।"',
  },
  {
    id: 'fake_merchant_screenshot',
    titleBn: 'দোকানদার ও অনলাইন সেলারের জন্য এডিট করা ভুয়া পেমেন্ট স্ক্রিনশট',
    severity: 'medium',
    tacticSummaryBn:
      'ক্রেতা সেজে প্রতারক ফটোশপ বা নকল অ্যাপ দিয়ে তৈরি ভুয়া "Payment Successful" স্ক্রিনশট দেখিয়ে পণ্য নিয়ে যায় বা ডেলিভারি বুক করতে চায়, কিন্তু সেলারের অ্যাকাউন্টে টাকা আসে না।',
    redFlagBn:
      'ক্রেতা স্ক্রিনশট দিলেও আপনার বিকাশ অ্যাপের ইনবক্স/স্টেটমেন্ট বা অফিসিয়াল bKash SMS-এ কোনো ক্রেডিট দেখা যায় না।',
    defenseBn:
      'ক্রেতার পাঠানো স্ক্রিনশটের ওপর নির্ভর না করে সর্বদা নিজের বিকাশ অ্যাপে ঢুকে ব্যালেন্স ও TrxID যাচাই করে তবেই পণ্য হস্তান্তর করুন।',
    exampleBaitBn:
      '"আমি ৫,২০০ টাকা পেমেন্ট করে স্ক্রিনশট পাঠিয়েছি, সার্ভার ডাউন তাই আপনার মেসেজ আসতে দেরি হচ্ছে।"',
  },
];

export interface BkashOfficialChannel {
  titleBn: string;
  contact: string;
  type: 'tel' | 'email' | 'url';
  href: string;
  roleBn: string;
}

export const BKASH_OFFICIAL_CHANNELS: BkashOfficialChannel[] = [
  {
    titleBn: 'বিকাশ ২৪/৭ অফিসিয়াল হেল্পলাইন',
    contact: '16247',
    type: 'tel',
    href: 'tel:16247',
    roleBn: 'পিন/ওটিপি ফাঁস বা ভুল নম্বরে টাকা গেলে সাথে সাথে কল করে অ্যাকাউন্ট ফ্রিজ ও কমপ্লেইন রেফারেন্স নম্বর নিন।',
  },
  {
    titleBn: 'বিকাশ বিকল্প ল্যান্ডলাইন ও ইমেইল',
    contact: '02-55663001 · support@bkash.com',
    type: 'tel',
    href: 'tel:0255663001',
    roleBn: '১৬২৪৭ ব্যস্ত থাকলে ল্যান্ডলাইনে কল করুন অথবা TrxID ও স্ক্রিনশটসহ support@bkash.com-এ লিখুন।',
  },
  {
    titleBn: 'বাংলাদেশ ব্যাংক অভিযোগ সেল (CIPC)',
    contact: '16236 · bb.cipc@bb.org.bd',
    type: 'tel',
    href: 'tel:16236',
    roleBn: 'মোবাইল ব্যাংকিং প্রতারণার অভিযোগ এমএফএস পর্যায়ে সমাধান না হলে বাংলাদেশ ব্যাংকে আপিল করুন।',
  },
  {
    titleBn: 'পুলিশ সাইবার সাপোর্ট ও জরুরি সেবা',
    contact: '999 · 01320-000888 · 01320-010148',
    type: 'tel',
    href: 'tel:999',
    roleBn: 'থানায় জিডি, সিআইডি সাইবার পুলিশ সেন্টার ও জরুরি পুলিশি সহায়তার জন্য যোগাযোগ করুন।',
  },
  {
    titleBn: 'বাংলাদেশ পুলিশ অনলাইন জিডি পোর্টাল',
    contact: 'gd.police.gov.bd',
    type: 'url',
    href: 'https://gd.police.gov.bd',
    roleBn: 'NID ও TrxID দিয়ে ঘরে বসে বা নিকটস্থ থানায় দ্রুত সাধারণ ডায়েরি (GD) দাখিল করুন।',
  },
];

export type BkashEmergencyScenarioId =
  | 'pin_otp_leaked'
  | 'money_sent_scam'
  | 'fake_wrong_sms'
  | 'sim_swap_suspected';

export interface BkashRecoveryPlan {
  id: BkashEmergencyScenarioId;
  titleBn: string;
  urgencyBadgeBn: string;
  summaryBn: string;
  stepsBn: string[];
  neverDoBn: string[];
}

export const BKASH_RECOVERY_PLANS: BkashRecoveryPlan[] = [
  {
    id: 'pin_otp_leaked',
    titleBn: 'ভুলে পিন (PIN) বা ওটিপি (OTP) দিয়ে ফেলেছি!',
    urgencyBadgeBn: 'প্রথম ২–৫ মিনিট (অতি জরুরি)',
    summaryBn:
      'প্রতারক যেকোনো মুহূর্তে আপনার অ্যাকাউন্ট থেকে টাকা সরিয়ে নিতে পারে। এক সেকেন্ডও দেরি না করে নিচের ধাপগুলো করুন:',
    stepsBn: [
      'এক্ষুনি নিজের ফোনে *247# ডায়াল করে (অথবা bKash App -> Settings -> Change PIN) নতুন ৫ সংখ্যার পিন সেট করুন (জন্মসাল বা ধারাবাহিক সংখ্যা দেবেন না)।',
      'সাথে সাথে 16247 অথবা 02-55663001-এ কল করে জানান যে আপনার PIN/OTP বেহাত হয়েছে — অ্যাকাউন্টটি সাময়িকভাবে ফ্রিজ/লক (Suspend) করে দিন।',
      'ফোনে যদি AnyDesk, TeamViewer বা অচেনা কোনো .apk অ্যাপ ইনস্টল করে থাকেন, এখনি ফোনের Wi-Fi ও Mobile Data বন্ধ করে অ্যাপটি Uninstall করুন।',
      'কলারের নম্বর, কল টাইম এবং কোনো লেনদেন হয়ে থাকলে তার TrxID ও স্ক্রিনশট সংরক্ষণ করে থানায় জিডি (GD) করুন।',
    ],
    neverDoBn: [
      'প্রতারককে আর কল ব্যাক করবেন না বা দ্বিতীয় কোনো কোড শেয়ার করবেন না।',
      'ফোনের SMS ইনবক্স বা কল লগ ডিলিট করবেন না — পুলিশ ও বিকাশ তদন্তে এগুলো প্রমাণ হিসেবে লাগবে।',
    ],
  },
  {
    id: 'money_sent_scam',
    titleBn: 'প্রতারককে টাকা পাঠিয়ে ফেলেছি / ভুল নম্বরে টাকা গেছে!',
    urgencyBadgeBn: 'গোল্ডেন আওয়ার: প্রথম ১৫–৩০ মিনিট',
    summaryBn:
      'প্রতারক এজেন্টের মাধ্যমে ক্যাশ-আউট করার আগেই টাকা আটকাতে দ্রুত অফিসিয়াল চ্যানেলে রিপোর্ট করা জরুরি:',
    stepsBn: [
      'অবিলম্বে 16247-এ কল করুন (বা বিকাশ অ্যাপের Live Chat-এ যান) এবং প্রাপকের নম্বর, টাকার পরিমাণ ও সঠিক TrxID দিয়ে প্রতারণার অভিযোগ (Complaint Ticket / Reference Number) নিন।',
      'যে নম্বরে টাকা গেছে সেটি নন-বিকাশ নম্বর হলে বিন্দুমাত্র দেরি না করে অফিসিয়াল bKash App -> Statements থেকে "Cancel Non-bKash Send Money" অপশন আছে কি না দেখুন।',
      'বিকাশ অ্যাপের স্টেটমেন্ট, প্রতারকের নম্বর, ফেসবুক পেজ/চ্যাট ও কল লগের স্ক্রিনশট নিয়ে রাখুন।',
      '২৪ ঘণ্টার মধ্যে নিকটস্থ থানায় (অথবা gd.police.gov.bd) একটি সাধারণ ডায়েরি (GD) করুন এবং জিডি কপি, NID ও ১৬২৪৭ রেফারেন্স নম্বর নিয়ে নিকটস্থ bKash Customer Care Centre-এ জমা দিন।',
      'প্রয়োজনে বাংলাদেশ ব্যাংক হেল্পলাইন 16236 (bb.cipc@bb.org.bd) ও পুলিশ সাইবার সাপোর্ট (01320-000888 / 999)-এ কপি পাঠান।',
    ],
    neverDoBn: [
      '"টাকা ফেরত এনে দেবো" — এমন কোনো তৃতীয় পক্ষ, ফেসবুক হ্যাকার বা ভুয়া এজেন্টকে আবারও কোনো ফি দেবেন না।',
    ],
  },
  {
    id: 'fake_wrong_sms',
    titleBn: 'অপরিচিত নম্বর থেকে "ভুল করে টাকা গেছে" SMS ও কল এসেছে',
    urgencyBadgeBn: 'সতর্কতা যাচাই (টাকা পাঠাবেন না)',
    summaryBn:
      'বাংলাদেশে এটি সবচেয়ে প্রচলিত ফাঁদগুলোর একটি। আবেগপ্রবণ গল্প শুনে কখনো যাচাই ছাড়া টাকা ফেরত পাঠাবেন না:',
    stepsBn: [
      'প্রথমে SMS-টির সেন্ডার নাম দেখুন: আসল বিকাশ SMS সবসময় "bKash" নামে আসে, কখনো 017.. বা 018.. ব্যক্তিগত নম্বর থেকে আসে না।',
      'কলটি কেটে বা হোল্ডে রেখে সরাসরি আপনার bKash অ্যাপে লগইন করে ব্যালেন্স ও Inbox -> Transactions দেখুন আপনার অ্যাকাউন্টে আসলেই টাকা এসেছে কি না।',
      'যদি ব্যালেন্স না বাড়ে, তবে নিশ্চিত থাকুন এটি ভুয়া SMS প্রতারণা — কলারকে ব্লক করুন ও এখানে রিপোর্ট করুন।',
      'যদি সত্যিই আপনার ব্যালেন্সে অপরিচিত টাকা আসে, নিজে ক্যাশ-আউট করে অন্য নম্বরে পাঠাবেন না; কলারকে বলুন 16247-এ কল করে অফিসিয়াল রিভার্সাল রিকোয়েস্ট করতে।',
    ],
    neverDoBn: [
      'কলারের পাঠানো কোনো স্ক্রিনশট বা সাধারণ মোবাইল নম্বর থেকে আসা SMS দেখে টাকা ফেরত পাঠাবেন না।',
    ],
  },
  {
    id: 'sim_swap_suspected',
    titleBn: 'হঠাৎ ফোনের সিম নেটওয়ার্ক বন্ধ / SIM Swap সন্দেহ হচ্ছে',
    urgencyBadgeBn: 'অবিলম্বে সিম ও ওয়ালেট লক করুন',
    summaryBn:
      'অন্য কারো দ্বারা আপনার সিম রিপ্লেস হয়ে গেলে তারা আপনার বিকাশ OTP পেয়ে যেতে পারে:',
    stepsBn: [
      'অন্য কোনো ফোন থেকে অবিলম্বে আপনার মোবাইল অপারেটরের কাস্টমার কেয়ারে (GP 121, Robi 121, Banglalink 121, Teletalk 121) কল করে অস্থায়ীভাবে সিমটি বন্ধ/লক করুন।',
      'সাথে সাথে 16247-এ কল করে জানান আপনার সিম হারানো/সোয়াপ হয়েছে এবং বিকাশ অ্যাকাউন্ট তৎক্ষণাৎ Suspend করান।',
      'আপনার মূল NID কার্ড নিয়ে অপারেটরের অফিসিয়াল কাস্টমার কেয়ার সেন্টার থেকে বায়োমেট্রিক যাচাইয়ের মাধ্যমে সিম পুনরুদ্ধার করুন এবং থানায় জিডি করুন।',
    ],
    neverDoBn: [
      'কল ফরওয়ার্ডিং বা অজানা USSD কোড (*21*, *67*) কারো কথায় ডায়াল করবেন না।',
    ],
  },
];

export interface BkashSmsAnalysisInput {
  senderId?: string;
  trxId?: string;
  messageText: string;
}

export interface BkashSmsAnalysisResult {
  riskScore: number;
  riskScore10: number;
  verdict: VerdictType;
  verdictBn: string;
  senderStatus: 'official' | 'personal_spoof' | 'unknown';
  senderVerdictBn: string;
  trxIdStatus: 'valid_format' | 'invalid_or_fake' | 'not_provided';
  trxIdVerdictBn: string;
  detectedTacticsBn: string[];
  immediateActionsBn: string[];
  dontDoBn: string[];
  disclaimer: string;
}

export function analyzeBkashSmsAndSender(
  input: BkashSmsAnalysisInput
): BkashSmsAnalysisResult {
  const sender = (input.senderId || '').trim();
  const trx = (input.trxId || '').trim().toUpperCase();
  const text = (input.messageText || '').trim();

  let score = 15;
  const detectedTacticsBn: string[] = [];
  const immediateActionsBn: string[] = [];
  const dontDoBn: string[] = [
    'কারো সাথে বিকাশের ৫ সংখ্যার পিন (PIN) বা ৬ সংখ্যার OTP কোড শেয়ার করবেন না।',
    'শুধু SMS-এর লেখার ওপর ভরসা করে কাউকে টাকা ফেরত বা ক্যাশ-আউট করবেন না।',
  ];

  // 1. Sender ID forensics
  let senderStatus: BkashSmsAnalysisResult['senderStatus'] = 'unknown';
  let senderVerdictBn = 'সেন্ডার আইডি দেওয়া হয়নি — আসল বিকাশ SMS সবসময় "bKash" বা "16247" থেকে আসে।';
  const senderDigits = sender.replace(/\D/g, '');
  if (sender) {
    if (/^(?:bkash|16247)$/i.test(sender)) {
      senderStatus = 'official';
      senderVerdictBn =
        'সেন্ডার নাম অফিসিয়াল ("bKash"/"16247") দেখাচ্ছে — তবুও মেসেজে কোনো সন্দেহজনক লিংক বা পিন/OTP চাওয়া থাকলে বিশ্বাস করবেন না এবং মূল অ্যাপে ব্যালেন্স দেখুন।';
    } else if (/^(?:880)?0?1[3-9]\d{8}$/.test(senderDigits) || /^096\d{8}$/.test(senderDigits)) {
      senderStatus = 'personal_spoof';
      score += 55;
      senderVerdictBn =
        'মারাত্মক প্রতারণার সংকেত! একটি ব্যক্তিগত/সাধারণ মোবাইল নম্বর থেকে বিকাশ লেনদেনের SMS এসেছে। আসল বিকাশ লেনদেনের মেসেজ কখনো ব্যক্তিগত নম্বর থেকে আসে না।';
      detectedTacticsBn.push('ব্যক্তিগত মোবাইল নম্বর থেকে ভুয়া বিকাশ SMS স্পুফিং');
    } else {
      senderStatus = 'unknown';
      score += 22;
      senderVerdictBn = `অপরিচিত সেন্ডার ("${sender}") — এটি অফিসিয়াল "bKash" শর্টকোড নয়, অত্যন্ত সতর্ক থাকুন।`;
    }
  }

  // 2. TrxID validation
  let trxIdStatus: BkashSmsAnalysisResult['trxIdStatus'] = 'not_provided';
  let trxIdVerdictBn = 'TrxID দেওয়া হয়নি। আসল লেনদেন যাচাই করতে বিকাশ অ্যাপের Statements থেকে TrxID মিলিয়ে নিন।';
  if (trx) {
    if (/^[A-Z0-9]{10}$/.test(trx) && /[A-Z]/.test(trx) && /\d/.test(trx)) {
      trxIdStatus = 'valid_format';
      trxIdVerdictBn =
        'TrxID ফরম্যাটটি ১০ অক্ষরের আলফানিউমেরিক, তবে প্রতারকরা পুরোনো বা নকল TrxID কপি করে SMS-এ বসাতে পারে — অবশ্যই নিজের bKash App Statements-এ খুঁজুন।';
    } else {
      trxIdStatus = 'invalid_or_fake';
      score += 30;
      trxIdVerdictBn =
        'সন্দেহজনক বা ভুল TrxID ফরম্যাট! আসল বিকাশ TrxID সাধারণত ১০ অক্ষরের ইংরেজি বড় হাতের অক্ষর ও সংখ্যার সমন্বয়ে হয় (যেমন: BKH8A92K1M)।';
      detectedTacticsBn.push('ত্রুটিপূর্ণ বা বানানো Transaction ID (TrxID)');
    }
  }

  // 3. Pattern check on messageText
  if (text) {
    const patternRes = analyzeInputWithPatterns(text, '', 0, false);
    score = Math.max(score, patternRes.risk_score);
    if (senderStatus === 'personal_spoof') {
      score = Math.max(score, 88);
    }

    if (/(?:ভুল\s*করে|ভুলে|wrong|hospital|হাসপাতাল|অসুস্থ|ফেরত\s*দিন|send\s*back|cash\s*out\s*করে)/i.test(text)) {
      score = Math.max(score, senderStatus === 'personal_spoof' ? 95 : 74);
      detectedTacticsBn.push('ভুল করে টাকা যাওয়ার ভুয়া দাবি / আবেগপ্রবণ ফাঁদ');
    }
    if (/(?:\*247#|ডায়াল\s*করুন|ডায়াল\s*করুন|কোড\s*চাপুন)/i.test(text)) {
      score = Math.max(score, 82);
      detectedTacticsBn.push('*247# USSD মেনু ডায়াল করিয়ে কৌশলে টাকা নেওয়ার চেষ্টা');
    }
    if (/(?:otp|ওটিপি|পিন|pin|ভেরিফিকেশন\s*কোড|৬\s*সংখ্যার)/i.test(text)) {
      score = Math.max(score, 92);
      detectedTacticsBn.push('ভুয়া কাস্টমার কেয়ারের নামে PIN বা OTP কোড চুরি');
    }
    if (/(?:বোনাস|লটারি|জিতেছেন|ঈদ\s*উপহার|অনুদান|ফরম\s*পূরণ|bkash-|\.xyz|\.top|\.vip|bit\.ly)/i.test(text)) {
      score = Math.max(score, 84);
      detectedTacticsBn.push('বোনাস/লটারি বা নকল বিকাশ ফিশিং লিংক');
    }
    if (/(?:anydesk|teamviewer|apk|স্ক্রিন\s*শেয়ার)/i.test(text)) {
      score = Math.max(score, 94);
      detectedTacticsBn.push('রিমোট অ্যাক্সেস অ্যাপ / APK-এর মাধ্যমে অ্যাকাউন্ট হাইজ্যাক');
    }
    for (const pat of patternRes.matched_patterns) {
      if (!detectedTacticsBn.includes(pat)) {
        detectedTacticsBn.push(pat);
      }
    }
    for (const d of patternRes.do_now) {
      if (!immediateActionsBn.includes(d)) immediateActionsBn.push(d);
    }
    for (const dn of patternRes.dont_do) {
      if (!dontDoBn.includes(dn)) dontDoBn.push(dn);
    }
  }

  if (immediateActionsBn.length === 0) {
    immediateActionsBn.push(
      'অফিশিয়াল bKash অ্যাপে লগইন করে সরাসরি আপনার অ্যাকাউন্ট ব্যালেন্স ও Statements যাচাই করুন।',
      'সন্দেহ হলে সাথে সাথে বিকাশ হেল্পলাইন 16247-এ কল করুন এবং নম্বরটি কমিউনিটিতে রিপোর্ট করুন।'
    );
  }

  const clampedScore = Math.max(5, Math.min(98, Math.round(score)));
  const riskScore10 = toTenPointRiskScore(clampedScore);
  const verdict: VerdictType =
    clampedScore >= 68 ? 'scam' : clampedScore >= 38 ? 'suspicious' : 'low_risk';
  const verdictBn =
    verdict === 'scam'
      ? 'উচ্চ বিকাশ প্রতারণা ঝুঁকি'
      : verdict === 'suspicious'
        ? 'সন্দেহজনক — যাচাই ছাড়া লেনদেন করবেন না'
        : 'তাৎক্ষণিক বড় ঝুঁকি শনাক্ত হয়নি (অ্যাপে যাচাই করুন)';

  return {
    riskScore: clampedScore,
    riskScore10,
    verdict,
    verdictBn,
    senderStatus,
    senderVerdictBn,
    trxIdStatus,
    trxIdVerdictBn,
    detectedTacticsBn: detectedTacticsBn.slice(0, 6),
    immediateActionsBn: immediateActionsBn.slice(0, 5),
    dontDoBn: dontDoBn.slice(0, 4),
    disclaimer: MANDATORY_DISCLAIMER,
  };
}

export interface BkashFraudComplaintInput {
  victimName: string;
  victimBkashNumber: string;
  scammerNumber: string;
  transactionId: string;
  amountBdt: string;
  incidentDate: string;
  scamSubtypeBn: string;
  bkashRefId?: string;
  policeStation?: string;
  district?: string;
  extraDetails?: string;
}

export interface BkashFraudComplaintOutput {
  policeGdDraftBn: string;
  bkashBankComplaintEmailBn: string;
}

export function generateBkashFraudGdAndComplaint(
  input: BkashFraudComplaintInput
): BkashFraudComplaintOutput {
  const victim = input.victimName.trim() || '[আপনার পূর্ণ নাম]';
  const vPhone = input.victimBkashNumber.trim() || '[আপনার বিকাশ নম্বর]';
  const sPhone = input.scammerNumber.trim() || '[প্রতারকের বিকাশ/কল নম্বর]';
  const trx = input.transactionId.trim() || '[TrxID নম্বর]';
  const amount = input.amountBdt.trim() || '[টাকার পরিমাণ]';
  const dateStr = input.incidentDate.trim() || new Date().toISOString().slice(0, 10);
  const subtype = input.scamSubtypeBn.trim() || 'বিকাশ প্রতারণা / প্রতারণামূলক অর্থ আত্মসাৎ';
  const ref16247 = input.bkashRefId?.trim() || '১৬২৪৭-এ কল করে সংগ্রহীত টিকিট নম্বর';
  const thana = input.policeStation?.trim() || '[থানার নাম]';
  const dist = input.district?.trim() || '[জেলার নাম]';
  const extra = input.extraDetails?.trim()
    ? `\nঅতিরিক্ত বিবরণ: ${input.extraDetails.trim()}`
    : '';

  const policeGdDraftBn = `বরাবর,
অফিসার ইনচার্জ (ওসি),
${thana} থানা, জেলা: ${dist}।

বিষয়: বিকাশ (bKash) মোবাইল ব্যাংকিংয়ের মাধ্যমে প্রতারণামূলকভাবে অর্থ আত্মসাৎ ও অ্যাকাউন্ট সুরক্ষার জন্য সাধারণ ডায়েরি (GD) করার আবেদন।

মহোদয়,
বিনীত নিবেদন এই যে, আমি ${victim}, আমার ব্যবহৃত বিকাশ নম্বর ${vPhone}। গত ${dateStr} তারিখে আমি "${subtype}" ধরনের প্রতারণার শিকার হয়েছি।

প্রতারকের বিবরণ ও লেনদেন তথ্য:
১) প্রতারকের ব্যবহৃত নম্বর: ${sPhone}
২) বিকাশ Transaction ID (TrxID): ${trx}
৩) প্রতারণাকৃত টাকার পরিমাণ: ${amount} টাকা
৪) ১৬২৪৭ (bKash হেল্পলাইন) অভিযোগ রেফারেন্স: ${ref16247}${extra}

এমতাবস্থায়, প্রাপক বিকাশ অ্যাকাউন্টে থাকা অর্থ স্থগিত/তদন্ত এবং ভবিষ্যৎ আইনি নিরাপত্তা নিশ্চিত করার লক্ষ্যে বিষয়টি আপনার থানায় সাধারণ ডায়েরি (GD) হিসেবে লিপিবদ্ধ করে প্রয়োজনীয় আইনানুগ ব্যবস্থা গ্রহণের জন্য সবিনয় অনুরোধ জানাচ্ছি।

বিনীত,
নাম: ${victim}
মোবাইল নম্বর: ${vPhone}
তারিখ: ${dateStr}
সংযুক্তি: জাতীয় পরিচয়পত্রের কপি, বিকাশ অ্যাপের TrxID স্টেটমেন্ট স্ক্রিনশট ও কল লগ।`;

  const bkashBankComplaintEmailBn = `প্রতি: support@bkash.com
সিসি (প্রয়োজনে): bb.cipc@bb.org.bd (বাংলাদেশ ব্যাংক CIPC হেল্পলাইন: ১৬২৩৬)
বিষয়: জরুরি প্রতারণা অভিযোগ — অ্যাকাউন্ট/লেনদেন ফ্রিজ ও তদন্ত আবেদন (TrxID: ${trx})

সম্মানিত কর্তৃপক্ষ (bKash Fraud Management & Customer Care),
আমি একজন বিকাশ গ্রাহক (নাম: ${victim}, আমার বিকাশ নম্বর: ${vPhone})। গত ${dateStr} তারিখে "${subtype}"-এর মাধ্যমে আমার কাছ থেকে প্রতারণামূলকভাবে ${amount} টাকা হাতিয়ে নেওয়া হয়েছে।

প্রমাণ ও লেনদেনের তথ্যসমূহ:
• প্রতারকের নম্বর / প্রাপক নম্বর: ${sPhone}
• Transaction ID (TrxID): ${trx}
• টাকার পরিমাণ: ${amount} টাকা
• ১৬২৪৭ কল রেফারেন্স (যদি থাকে): ${ref16247}${extra}

অনুরোধ:
১) অনুগ্রহ করে প্রাপকের বিকাশ অ্যাকাউন্টের ওপর অবিলম্বে প্রতারণামূলক লেনদেন তদন্ত (Fraud Flag / Temporary Hold) কার্যকর করুন এবং ক্যাশ-আউট না হয়ে থাকলে অর্থ পুনরুদ্ধারে সহায়তা করুন।
২) আমার নিজের বিকাশ অ্যাকাউন্টের নিরাপত্তা নিশ্চিত করতে প্রয়োজনীয় পদক্ষেপ গ্রহণ করুন।
আমি নিকটস্থ ${thana} থানায় জিডি (GD) প্রক্রিয়া সম্পন্ন করে কপি সংযুক্ত করছি।

ধন্যবাদান্তে,
${victim}
যোগাযোগ নম্বর: ${vPhone}`;

  return {
    policeGdDraftBn,
    bkashBankComplaintEmailBn,
  };
}

export interface BkashQuickReportInput {
  reportType: 'phone' | 'trxid';
  identifier: string;
  secondaryRef?: string;
  scamSubtypeBn: string;
  amountBdt?: string;
  description: string;
}

export type BkashQuickReportValidation =
  | {
      ok: true;
      identifierType: 'phone' | 'other';
      normalizedIdentifier: string;
      maskedDisplay: string;
      formattedDescription: string;
    }
  | {
      ok: false;
      errorBn: string;
    };

export function validateAndFormatBkashQuickReport(
  input: BkashQuickReportInput
): BkashQuickReportValidation {
  const rawId = (input.identifier || '').trim();
  const rawDesc = (input.description || '').trim();
  const secondary = (input.secondaryRef || '').trim();
  const amount = (input.amountBdt || '').trim();
  const subtype = (input.scamSubtypeBn || '').trim() || 'বিকাশ প্রতারণা';

  let identifierType: 'phone' | 'other' = 'phone';
  let normalizedIdentifier = '';
  let maskedDisplay = '';

  if (input.reportType === 'phone') {
    const meta = inspectTelecomNumberMetadata(rawId);
    if (!meta.isValid || !/^01[3-9]\d{8}$/.test(meta.normalizedLocal)) {
      return {
        ok: false,
        errorBn: 'অনুগ্রহ করে সঠিক ১১ ডিজিটের বাংলাদেশি বিকাশ/মোবাইল নম্বর লিখুন (যেমন: 01712345678)।',
      };
    }
    identifierType = 'phone';
    normalizedIdentifier = meta.normalizedLocal;
    maskedDisplay = meta.maskedPhone;
  } else {
    const cleanTrx = rawId.toUpperCase().replace(/\s+/g, '');
    if (!/^[A-Z0-9]{6,20}$/.test(cleanTrx) || !/[A-Z]/.test(cleanTrx) || !/\d/.test(cleanTrx)) {
      return {
        ok: false,
        errorBn: 'অনুগ্রহ করে সঠিক বিকাশ Transaction ID (TrxID) লিখুন (কমপক্ষে ৬–২০ অক্ষরের ইংরেজি বর্ণ ও সংখ্যা, যেমন: BKH8A92K1M)।',
      };
    }
    identifierType = 'other';
    normalizedIdentifier = `TRX:${cleanTrx}`;
    maskedDisplay =
      cleanTrx.length <= 6
        ? `TrxID: ${cleanTrx.slice(0, 3)}•••`
        : `TrxID: ${cleanTrx.slice(0, 4)}•••${cleanTrx.slice(-3)}`;
  }

  if (rawDesc.length < 30) {
    return {
      ok: false,
      errorBn: 'প্রতারণার ঘটনার বিবরণ কমপক্ষে ৩০ অক্ষরে বিস্তারিতভাবে লিখুন।',
    };
  }
  if (rawDesc.length > 1700) {
    return {
      ok: false,
      errorBn: 'বিবরণ সর্বোচ্চ ১৭০০ অক্ষরের মধ্যে রাখুন।',
    };
  }

  const metaParts = [`[বিকাশ দ্রুত রিপোর্ট · ${subtype}]`];
  if (input.reportType === 'trxid') {
    metaParts.push(`TrxID রেফারেন্স`);
  }
  if (secondary) {
    metaParts.push(
      input.reportType === 'phone' ? `সংশ্লিষ্ট TrxID/তথ্য: ${secondary.slice(0, 60)}` : `সংশ্লিষ্ট নম্বর: ${secondary.slice(0, 40)}`
    );
  }
  if (amount) {
    metaParts.push(`ক্ষতির পরিমাণ: ${amount.slice(0, 30)} টাকা`);
  }

  const formattedDescription = `${metaParts.join(' | ')}\n${rawDesc}`.slice(0, 2000);

  return {
    ok: true,
    identifierType,
    normalizedIdentifier,
    maskedDisplay,
    formattedDescription,
  };
}

/**
 * Shared SSRF Protection Guards (IPv4/IPv6 private, loopback, link-local, metadata, internal hosts)
 */
export function isPrivateOrReservedIp(ip: string): boolean {
  const clean = ip.trim().toLowerCase().replace(/^\[|\]$/g, '');
  if (!clean) return true;

  // IPv4 check
  const ipv4Match = clean.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4Match) {
    const [a, b, c, d] = ipv4Match.slice(1).map(Number);
    if ([a, b, c, d].some((n) => n < 0 || n > 255)) return true;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true; // Cloud metadata / link-local
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT
    if (a >= 224) return true; // Multicast / reserved
    return false;
  }

  // IPv6 check (loopback ::1, link-local fe80:, unique-local fc00:/fd00:, IPv4-mapped ::ffff:)
  if (clean.includes(':')) {
    if (clean === '::' || clean === '::1') return true;
    if (clean.startsWith('fe80:') || clean.startsWith('fc') || clean.startsWith('fd')) return true;
    if (clean.startsWith('::ffff:')) {
      return isPrivateOrReservedIp(clean.slice('::ffff:'.length));
    }
    return false;
  }

  return false;
}

export function isBlockedSsrfHost(hostname: string): boolean {
  const host = hostname.trim().toLowerCase().replace(/\.$/, '').replace(/^\[|\]$/g, '');
  if (!host) return true;
  if (
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host === 'metadata.google.internal' ||
    host === 'metadata' ||
    host === '0.0.0.0'
  ) {
    return true;
  }
  if (/^\d+$/.test(host) || /^0x[0-9a-f]+$/i.test(host)) {
    return true; // Decimal or hex-encoded IP bypass attempts
  }
  if (/^(\d{1,3}\.){3}\d{1,3}$/.test(host) || host.includes(':')) {
    return isPrivateOrReservedIp(host);
  }
  return false;
}

export interface PhishingUrlAnalysisInput {
  rawUrl: string;
  finalUrl?: string;
  redirectChain?: string[];
  dnsResolved?: boolean | null;
  hasHttps?: boolean | null;
}

export interface PhishingUrlAnalysisResult {
  isValidUrl: boolean;
  normalizedUrl: string;
  hostname: string;
  finalHostname: string;
  isShortener: boolean;
  riskScore: number;
  riskScore10: number;
  verdict: VerdictType;
  verdictBn: string;
  flagsBn: string[];
  safeActionsBn: string[];
}

const KNOWN_SHORTENER_HOSTS = new Set([
  'bit.ly',
  'tinyurl.com',
  't.co',
  'goo.gl',
  'cutt.ly',
  'rb.gy',
  'is.gd',
  'shorturl.at',
  'rebrand.ly',
  'tiny.cc',
  'ow.ly',
  'ln.run',
  's.id',
  't.ly',
  'short.gy',
  'tiny.one',
  'clck.ru',
  'v.gd',
  'gg.gg',
  'dlvr.it',
  'buff.ly',
  'lnk.to',
  'u.to',
  'kutt.it',
  'x.co',
  'han.gl',
  'c11.kr',
  'me-qr.com',
  'qrfy.io',
]);

const RISKY_PHISHING_TLDS = ['.xyz', '.top', '.vip', '.tk', '.ml', '.ga', '.cf', '.gq', '.click', '.loan', '.buzz', '.work', '.cfd', '.sbs', '.run', '.win', '.bet', '.casino', '.club', '.live', '.cc'];

const OFFICIAL_BD_BRAND_RULES: Array<{ keyword: string; labelBn: string; officialDomains: string[] }> = [
  { keyword: 'bkash', labelBn: 'বিকাশ (bKash)', officialDomains: ['bkash.com'] },
  { keyword: 'nagad', labelBn: 'নগদ (Nagad)', officialDomains: ['nagad.com.bd'] },
  { keyword: 'rocket', labelBn: 'রকেট (DBBL)', officialDomains: ['dutchbanglabank.com'] },
  { keyword: 'upay', labelBn: 'উপায় (Upay)', officialDomains: ['upaybd.com'] },
  { keyword: 'mra', labelBn: 'MRA (মাইক্রোক্রেডিট অথরিটি)', officialDomains: ['mra.gov.bd'] },
  { keyword: 'idra', labelBn: 'IDRA (বীমা কর্তৃপক্ষ)', officialDomains: ['idra.org.bd'] },
  { keyword: 'bmet', labelBn: 'BMET (প্রবাসী কল্যাণ)', officialDomains: ['bmet.gov.bd'] },
  { keyword: 'nidw', labelBn: 'জাতীয় পরিচয়পত্র (NID)', officialDomains: ['nidw.gov.bd'] },
  { keyword: 'daraz', labelBn: 'দারাজ (Daraz)', officialDomains: ['daraz.com.bd', 'daraz.com'] },
  { keyword: 'grameenphone', labelBn: 'গ্রামীণফোন', officialDomains: ['grameenphone.com'] },
];

function isSubdomainOrExact(host: string, official: string): boolean {
  return host === official || host.endsWith(`.${official}`);
}

export function analyzeSuspiciousUrl(
  input: PhishingUrlAnalysisInput
): PhishingUrlAnalysisResult {
  const raw = (input.rawUrl || '').trim();
  const candidate = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
  let parsed: URL;
  try {
    parsed = new URL(candidate);
    if (!['http:', 'https:'].includes(parsed.protocol) || !parsed.hostname.includes('.')) {
      throw new Error('invalid');
    }
  } catch {
    return {
      isValidUrl: false,
      normalizedUrl: raw,
      hostname: '',
      finalHostname: '',
      isShortener: false,
      riskScore: 45,
      riskScore10: 5,
      verdict: 'unclear',
      verdictBn: 'সঠিক ওয়েব লিংক পাওয়া যায়নি',
      flagsBn: ['প্রদত্ত টেক্সটটি একটি পূর্ণাঙ্গ বৈধ URL নয়।'],
      safeActionsBn: ['সম্পূর্ণ লিংকটি (যেমন: https://example.com) পেস্ট করে আবার যাচাই করুন।'],
    };
  }

  const host = parsed.hostname.toLowerCase().replace(/^www\./, '');
  let finalHost = host;
  if (input.finalUrl) {
    try {
      finalHost = new URL(input.finalUrl).hostname.toLowerCase().replace(/^www\./, '');
    } catch {
      finalHost = host;
    }
  }

  let score = 14;
  const flagsBn: string[] = [];
  const safeActionsBn: string[] = [];

  const isShortener = KNOWN_SHORTENER_HOSTS.has(host);
  if (isShortener) {
    score += 24;
    flagsBn.push(`লিংক শর্টনার (${host}) ব্যবহার করে মূল গন্তব্য আড়াল করা হয়েছে।`);
  }

  if (parsed.username || raw.includes('@')) {
    score += 36;
    flagsBn.push('লিংকের ভেতর "@" প্রতীক ব্যবহার করে আসল ডোমেইন লুকানোর ফিশিং কৌশল শনাক্ত হয়েছে।');
  }

  if (host.startsWith('xn--') || finalHost.startsWith('xn--') || host.includes('.xn--')) {
    score += 38;
    flagsBn.push('Punycode / হোমোগ্রাফ ছদ্মবেশী ডোমেইন শনাক্ত — দেখতে আসল সাইটের মতো হলেও এটি নকল হতে পারে।');
  }

  if (/^(\d{1,3}\.){3}\d{1,3}$/.test(finalHost)) {
    score += 42;
    flagsBn.push('ডোমেইনের বদলে সরাসরি IP অ্যাড্রেস ব্যবহার করা হয়েছে — ফিশিং বা ম্যালওয়্যারের বড় লক্ষণ।');
  }

  for (const brand of OFFICIAL_BD_BRAND_RULES) {
    const targetsHost = host.includes(brand.keyword) || finalHost.includes(brand.keyword);
    const isOfficial = brand.officialDomains.some((dom) => isSubdomainOrExact(finalHost, dom));
    if (targetsHost && !isOfficial) {
      score += 54;
      flagsBn.push(
        `নকল ব্র্যান্ড ছদ্মবেশ! ডোমেইনে "${brand.keyword}" নাম থাকলেও এটি ${brand.labelBn}-এর অফিসিয়াল ওয়েবসাইট (${brand.officialDomains[0]}) নয়।`
      );
      break;
    }
  }

  if (RISKY_PHISHING_TLDS.some((tld) => finalHost.endsWith(tld) || host.endsWith(tld))) {
    score += 28;
    flagsBn.push('অত্যন্ত ঝুঁকিপূর্ণ ও সস্তা ডোমেইন এক্সটেনশন (.xyz/.top/.vip/.tk ইত্যাদি) ব্যবহৃত হয়েছে।');
  }

  if (/(?:bonus|gift|offer|claim|verify|kyc|unlock|free-loan|lottery|cashback|eid-gift|login-update|withdraw|credited|reward|prize|spin|jackpot)/i.test(parsed.href)) {
    score += 24;
    flagsBn.push('লিংকে বোনাস, গিফট, উইথড্র, ভেরিফাই বা লটারি প্রলোভনের শব্দ যুক্ত রয়েছে।');
  }

  if (/(?:casino|bet|1xbet|melbet|jeetbuzz|baji|krikya|nagad88|babu88|ck444|tk999|jili|slot|rummy|teenpatti|mostbet|linebet|megapari)/i.test(finalHost + parsed.pathname)) {
    score += 44;
    flagsBn.push('লিংকটি অনলাইন বেটিং, ক্যাসিনো বা অবৈধ জুয়ার সাইটের সাথে জড়িত বলে শনাক্ত হয়েছে।');
  }

  if (/\.apk(\?|$)/i.test(parsed.href) || (input.finalUrl && /\.apk(\?|$)/i.test(input.finalUrl))) {
    score += 46;
    flagsBn.push('লিংকটি সরাসরি ক্ষতিকর Android APK ফাইল ডাউনলোড করানোর চেষ্টা করছে — ফোন হ্যাক ও SMS/OTP চুরির মারাত্মক ঝুঁকি!');
  }

  if (finalHost.split('.').length >= 4 && !finalHost.endsWith('.gov.bd') && !finalHost.endsWith('.com.bd')) {
    score += 16;
    flagsBn.push('অস্বাভাবিকভাবে একাধিক সাব-ডোমেইন ব্যবহার করে বিভ্রান্তি তৈরির চেষ্টা।');
  }

  if (raw.toLowerCase().startsWith('http://') || input.hasHttps === false) {
    score += 18;
    flagsBn.push('লিংকটি নিরাপদ HTTPS এনক্রিপশন ছাড়া কাজ করছে।');
  }

  if (input.dnsResolved === false) {
    score += 22;
    flagsBn.push('এই ডোমেইনের কোনো সক্রিয় লাইভ DNS সার্ভার পাওয়া যায়নি (সদ্য বন্ধ বা ভুয়া ডোমেইন)।');
  }

  if (input.redirectChain && input.redirectChain.length > 1) {
    flagsBn.push(`লিংকটি ${input.redirectChain.length}টি ধাপে রিডাইরেক্ট হয়ে "${finalHost}"-এ পৌঁছাচ্ছে।`);
  }

  const clamped = Math.max(8, Math.min(98, Math.round(score)));
  const riskScore10 = toTenPointRiskScore(clamped);
  const verdict: VerdictType =
    clamped >= 68 ? 'scam' : clamped >= 38 ? 'suspicious' : 'low_risk';

  const verdictBn =
    verdict === 'scam'
      ? 'উচ্চ ফিশিং ও প্রতারণার ঝুঁকি — এই লিংকে ক্লিক বা তথ্য দেবেন না!'
      : verdict === 'suspicious'
        ? 'সন্দেহজনক লিংক — পিন, পাসওয়ার্ড বা ওটিপি দেওয়া থেকে বিরত থাকুন'
        : 'তাৎক্ষণিক ফিশিং সংকেত পাওয়া যায়নি (তবু লগইনের আগে ডোমেইন যাচাই করুন)';

  if (verdict !== 'low_risk') {
    safeActionsBn.push(
      'এই লিংকে বিকাশ/ব্যাংক পিন, ওটিপি, এনআইডি বা ফেসবুক পাসওয়ার্ড কখনোই লিখবেন না।',
      'ভুলে ক্লিক করে কোনো APK ডাউনলোড হয়ে থাকলে সেটি ইনস্টল না করে সাথে সাথে ডিলিট করুন।'
    );
  } else {
    safeActionsBn.push(
      'অফিশিয়াল অ্যাপ বা সরাসরি ব্রাউজারে টাইপ করে (যেমন bkash.com, mra.gov.bd) লেনদেন করা সবচেয়ে নিরাপদ।'
    );
  }

  return {
    isValidUrl: true,
    normalizedUrl: parsed.href,
    hostname: host,
    finalHostname: finalHost,
    isShortener,
    riskScore: clamped,
    riskScore10,
    verdict,
    verdictBn,
    flagsBn:
      flagsBn.length > 0
        ? flagsBn
        : ['ডোমেইনে পরিচিত ব্র্যান্ড নকল বা উচ্চ-ঝুঁকির এক্সটেনশন শনাক্ত হয়নি।'],
    safeActionsBn,
  };
}



