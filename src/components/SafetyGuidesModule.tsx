import React, { useState } from 'react';
import {
  Globe,
  ShieldAlert,
  ShieldCheck,
  AlertTriangle,
  PackageCheck,
  Coins,
  PhoneCall,
  ExternalLink,
  Trash2,
} from 'lucide-react';
import {
  evaluateFbPageSignals,
  normalizeIdentifier,
  MANDATORY_DISCLAIMER,
  type FbPageSignalInput,
} from '../utils/scamEngine';
import { OFFICIAL_HELPLINES, type SeedReportItem } from '../data/seedData';

interface SafetyGuidesModuleProps {
  reports: SeedReportItem[];
  onClearLocalUserData: () => void;
  dataClearedNotice: boolean;
}

export const SafetyGuidesModule: React.FC<SafetyGuidesModuleProps> = ({
  reports,
  onClearLocalUserData,
  dataClearedNotice,
}) => {
  const [activeGuideTab, setActiveGuideTab] = useState<'fb_page' | 'usdt_crypto' | 'ecommerce_cod' | 'helplines'>('fb_page');

  // M3: Facebook Page Public Signal Checker state
  const [pageUrlInput, setPageUrlInput] = useState<string>('facebook.com/gadget-flash-sale-dhaka');
  const [fbSignals, setFbSignals] = useState<FbPageSignalInput>({
    pageAgeMonths: 2,
    nameChangeCount: 2,
    adminsOutsideBdOrHidden: true,
    demandsFullAdvancePayment: true,
    hasMismatchReviews: true,
    reportDbMatchCount: 0,
  });

  const matchedPageReports = reports.reduce((acc, r) => {
    const norm = normalizeIdentifier(pageUrlInput);
    if (norm && r.identifierHash.toLowerCase().includes(norm)) {
      return acc + r.reportCount;
    }
    return acc;
  }, 0);

  const fbEvaluation = evaluateFbPageSignals({
    ...fbSignals,
    reportDbMatchCount: matchedPageReports,
  });

  // M5: USDT / Dollar Seller Safety Lookup state
  const [usdtIdentifier, setUsdtIdentifier] = useState<string>('TQrY8899ScamWalletTRX991122');
  const matchedUsdtReports = reports.filter((r) => {
    const norm = normalizeIdentifier(usdtIdentifier);
    return norm && r.identifierHash.toLowerCase().includes(norm);
  });

  // M6: E-Commerce & COD Checklist state
  const [codChecks, setCodChecks] = useState<Record<string, boolean>>({
    no_advance_delivery: false,
    check_real_video_reviews: false,
    unbox_on_camera: false,
    verify_return_policy: false,
  });

  const completedCodCount = Object.values(codChecks).filter(Boolean).length;

  return (
    <div className="space-y-8">
      <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 shadow-xs space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-slate-100">
          <div>
            <p className="text-xs font-medium text-teal-800">
              মডিউল ৩, ৫, ৬ ও হেল্পলাইন · পেজ যাচাই, USDT সেফটি, ই-কমার্স COD ও জরুরি নম্বর
            </p>
            <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 mt-1">
              অনলাইন কেনাকাটা, ফেসবুক পেজ ও ডিজিটাল লেনদেনের সুরক্ষা হাব
            </h1>
          </div>

          <div
            role="tablist"
            aria-label="সুরক্ষা হাব ট্যাব"
            className="flex flex-wrap gap-1.5 p-1.5 bg-slate-100 rounded-xl shrink-0"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeGuideTab === 'fb_page'}
              onClick={() => setActiveGuideTab('fb_page')}
              className={`min-h-[42px] px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                activeGuideTab === 'fb_page'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              M3: ফেসবুক পেজ চেক
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeGuideTab === 'usdt_crypto'}
              onClick={() => setActiveGuideTab('usdt_crypto')}
              className={`min-h-[42px] px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                activeGuideTab === 'usdt_crypto'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              M5: USDT / ডলার সেফটি
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeGuideTab === 'ecommerce_cod'}
              onClick={() => setActiveGuideTab('ecommerce_cod')}
              className={`min-h-[42px] px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                activeGuideTab === 'ecommerce_cod'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              M6: ই-কমার্স ও COD
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeGuideTab === 'helplines'}
              onClick={() => setActiveGuideTab('helplines')}
              className={`min-h-[42px] px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                activeGuideTab === 'helplines'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              অফিসিয়াল হেল্পলাইন ও নীতি
            </button>
          </div>
        </div>

        {/* M3: FACEBOOK PAGE / SELLER PUBLIC SIGNAL CHECKER */}
        {activeGuideTab === 'fb_page' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 pt-2">
            <div className="lg:col-span-7 space-y-5">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  ফেসবুক পেজের পাবলিক তথ্য থেকে সতর্কতা স্তর যাচাই (কোনো গোপন স্ক্র্যাপিং ছাড়া)
                </h2>
                <p className="text-xs text-slate-600 mt-1">
                  ফেসবুক পেজের <strong>&ldquo;About → Page Transparency&rdquo;</strong> অপশনে গিয়ে পাবলিক তথ্যগুলো দেখে নিচের বক্সে মেলান:
                </p>
              </div>

              <div>
                <label htmlFor="fb-page-url" className="block text-xs font-semibold text-slate-800 mb-1">
                  ফেসবুক পেজ লিংক বা নাম (রিপোর্ট ডাটাবেস ম্যাচের জন্য):
                </label>
                <input
                  id="fb-page-url"
                  type="text"
                  value={pageUrlInput}
                  onChange={(e) => setPageUrlInput(e.target.value)}
                  placeholder="যেমন: facebook.com/gadget-flash-sale-dhaka"
                  className="w-full min-h-[42px] px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm font-mono"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl">
                  <label htmlFor="fb-page-age" className="block text-xs font-semibold text-slate-800 mb-1">
                    পেজ খোলার বয়স (কত মাস আগে খোলা?):
                  </label>
                  <input
                    id="fb-page-age"
                    type="number"
                    min={0}
                    max={240}
                    value={fbSignals.pageAgeMonths}
                    onChange={(e) =>
                      setFbSignals({ ...fbSignals, pageAgeMonths: Number(e.target.value) })
                    }
                    className="w-full min-h-[40px] px-3 py-1.5 bg-white border border-slate-200 rounded-lg text-sm font-mono tabular-nums"
                  />
                </div>

                <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl">
                  <label htmlFor="fb-name-changes" className="block text-xs font-semibold text-slate-800 mb-1">
                    নাম পরিবর্তনের ইতিহাস (কতবার নাম বদলেছে?):
                  </label>
                  <input
                    id="fb-name-changes"
                    type="number"
                    min={0}
                    max={50}
                    value={fbSignals.nameChangeCount}
                    onChange={(e) =>
                      setFbSignals({ ...fbSignals, nameChangeCount: Number(e.target.value) })
                    }
                    className="w-full min-h-[40px] px-3 py-1.5 bg-white border border-slate-200 rounded-lg text-sm font-mono tabular-nums"
                  />
                </div>
              </div>

              <div className="space-y-2.5">
                {[
                  {
                    key: 'adminsOutsideBdOrHidden' as const,
                    label: 'Page Transparency-তে অ্যাডমিনদের দেশ বাংলাদেশ নয় অথবা গোপন রাখা হয়েছে',
                  },
                  {
                    key: 'demandsFullAdvancePayment' as const,
                    label: 'ক্যাশ অন ডেলিভারি (COD) না দিয়ে ইনবক্সে বিকাশ/নগদে অগ্রিম টাকা দাবি করছে',
                  },
                  {
                    key: 'hasMismatchReviews' as const,
                    label: 'কমেন্ট সেকশনে Angry রিয়্যাক্ট বেশি বা "ভিডিওর সাথে পণ্য মেলেনি" অভিযোগ আছে',
                  },
                ].map((item) => (
                  <label
                    key={item.key}
                    className="flex items-start gap-3 p-3.5 bg-slate-50 border border-slate-200 rounded-xl cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={fbSignals[item.key]}
                      onChange={(e) =>
                        setFbSignals({ ...fbSignals, [item.key]: e.target.checked })
                      }
                      className="mt-1 w-4 h-4 accent-teal-800 rounded shrink-0"
                    />
                    <span className="text-sm text-slate-800">{item.label}</span>
                  </label>
                ))}
              </div>
            </div>

            <div className="lg:col-span-5">
              <div
                className={`p-6 rounded-2xl border space-y-4 ${
                  fbEvaluation.level === 'red'
                    ? 'bg-rose-50/70 border-rose-200 text-rose-950'
                    : fbEvaluation.level === 'yellow'
                      ? 'bg-amber-50/70 border-amber-200 text-amber-950'
                      : 'bg-emerald-50/70 border-emerald-200 text-emerald-950'
                }`}
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-center gap-2.5">
                    <Globe className="w-6 h-6 shrink-0" />
                    <div>
                      <p className="text-xs font-medium opacity-80">পেজ সতর্কতা-স্তর (M3)</p>
                      <h3 className="text-lg font-bold mt-0.5">{fbEvaluation.levelBn}</h3>
                    </div>
                  </div>
                  <span className="text-2xl font-bold font-mono tabular-nums">
                    {fbEvaluation.score}/100
                  </span>
                </div>

                <div className="text-xs font-mono tabular-nums pt-2 border-t border-black/10">
                  ক্রাউডসোর্সড ডাটাবেসে এই পেজের বিরুদ্ধে অভিযোগ: {matchedPageReports}টি
                </div>

                <ul className="space-y-2 text-xs leading-relaxed">
                  {fbEvaluation.reasons.map((r, i) => (
                    <li key={i} className="p-3 bg-white/80 rounded-xl border border-black/5">
                      • {r}
                    </li>
                  ))}
                </ul>

                <p className="text-xs opacity-75 pt-2 border-t border-black/10">
                  {MANDATORY_DISCLAIMER}
                </p>
              </div>
            </div>
          </div>
        )}

        {/* M5: USDT / DOLLAR SELLER SAFETY */}
        {activeGuideTab === 'usdt_crypto' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 pt-2">
            <div className="lg:col-span-6 space-y-5">
              <div className="flex items-center gap-2.5">
                <Coins className="w-5 h-5 text-teal-800" />
                <h2 className="text-lg font-bold text-slate-900">
                  USDT / ডলার বিক্রেতার নম্বর বা ওয়ালেট রিপোর্ট ম্যাচ (M5)
                </h2>
              </div>

              <div>
                <label htmlFor="usdt-wallet-input" className="block text-xs font-semibold text-slate-800 mb-1.5">
                  বিক্রেতার মোবাইল নম্বর, টেলিগ্রাম আইডি বা ওয়ালেট অ্যাড্রেস সার্চ করুন:
                </label>
                <input
                  id="usdt-wallet-input"
                  type="text"
                  value={usdtIdentifier}
                  onChange={(e) => setUsdtIdentifier(e.target.value)}
                  placeholder="যেমন: TQrY8899ScamWalletTRX991122 বা 017..."
                  className="w-full min-h-[44px] px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-mono"
                />
              </div>

              {matchedUsdtReports.length > 0 ? (
                <div className="p-5 bg-rose-50 border border-rose-200 rounded-xl space-y-3">
                  <div className="flex items-center gap-2 text-rose-900 font-bold text-sm">
                    <ShieldAlert className="w-5 h-5 text-rose-700 shrink-0" />
                    <span>
                      সতর্কতা! এই ওয়ালেট/নম্বরের বিরুদ্ধে {matchedUsdtReports[0].reportCount}টি অভিযোগ পাওয়া গেছে
                    </span>
                  </div>
                  {matchedUsdtReports.map((rep) => (
                    <p key={rep.id} className="text-xs text-rose-950 leading-relaxed">
                      • {rep.description} (TrxID: <span className="font-mono">{rep.trxId}</span>)
                    </p>
                  ))}
                </div>
              ) : (
                <div className="p-5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-700 space-y-1">
                  <p className="font-semibold text-slate-900">
                    ডাটাবেসে এই ওয়ালেট/নম্বরের বিরুদ্ধে এখনো কোনো রিপোর্ট জমা পড়েনি।
                  </p>
                  <p>
                    তবু কখনোই অপরিচিত ব্যক্তির কাছে সরাসরি ইনবক্সে আগে টাকা পাঠাবেন না।
                  </p>
                </div>
              )}
            </div>

            <div className="lg:col-span-6 space-y-4">
              <div className="p-6 bg-slate-50 border border-slate-200 rounded-2xl space-y-3">
                <h3 className="text-base font-bold text-slate-900">
                  ডলার / ডিজিটাল অ্যাসেট লেনদেনে ৪টি জরুরি সতর্কতা
                </h3>
                <ul className="space-y-2.5 text-xs text-slate-700 leading-relaxed">
                  <li className="p-3 bg-white border border-slate-200 rounded-xl">
                    <strong>১. আগে টাকা পাঠাবেন না:</strong> ফেসবুক বা টেলিগ্রাম ইনবক্সে &ldquo;জরুরি টাকা দরকার তাই কম রেটে দিচ্ছি&rdquo; — এটি সবচেয়ে প্রচলিত প্রতারণার ফাঁদ।
                  </li>
                  <li className="p-3 bg-white border border-slate-200 rounded-xl">
                    <strong>২. মধ্যস্থতাকারী (Escrow) ছাড়া ডিল নয়:</strong> ভেরিফায়েড প্ল্যাটফর্মের এসক্রো ছাড়া সরাসরি ব্যক্তিগত বিকাশ/নগদে টাকা পাঠালে টাকা ফেরত পাওয়া প্রায় অসম্ভব।
                  </li>
                  <li className="p-3 bg-white border border-slate-200 rounded-xl">
                    <strong>৩. থার্ড-পার্টি পেমেন্ট প্রতারণা (Triangulation Scam):</strong> প্রতারক অন্য কোনো ভুক্তভোগীর কাছ থেকে আপনার বিকাশে টাকা পাঠিয়ে ডলার নিয়ে নিতে পারে, যার ফলে আপনার একাউন্ট ব্লক বা আইনি জটিলতায় পড়তে পারে।
                  </li>
                  <li className="p-3 bg-white border border-slate-200 rounded-xl">
                    <strong>৪. বাংলাদেশ ব্যাংক নীতিমালা:</strong> অনুমোদনহীন বৈদেশিক মুদ্রা বা ক্রিপ্টো লেনদেন বাংলাদেশে বৈদেশিক মুদ্রা নিয়ন্ত্রণ আইনের পরিপন্থী হতে পারে — সর্বদা বৈধ ব্যাংকিং চ্যানেল ব্যবহার করুন।
                  </li>
                </ul>
              </div>
            </div>
          </div>
        )}

        {/* M6: E-COMMERCE & COD CHECKLIST */}
        {activeGuideTab === 'ecommerce_cod' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 pt-2">
            <div className="lg:col-span-7 space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <PackageCheck className="w-5 h-5 text-teal-800" />
                  <h2 className="text-lg font-bold text-slate-900">
                    ই-কমার্স অর্ডার ও ক্যাশ অন ডেলিভারি (COD) সুরক্ষা চেকলিস্ট
                  </h2>
                </div>
                <span className="text-xs font-mono tabular-nums text-teal-800 font-semibold">
                  সম্পন্ন: {completedCodCount}/4
                </span>
              </div>

              <div className="space-y-3">
                {[
                  {
                    id: 'no_advance_delivery',
                    title: 'অপরিচিত পেজে অগ্রিম ডেলিভারি চার্জ না দেওয়া',
                    desc: 'নতুন বা অচেনা পেজে ১৫০-৫০০ টাকা অগ্রিম ডেলিভারি চার্জ পাঠানোর পর ব্লক করে দেওয়ার ঘটনা ব্যাপক। সম্পূর্ণ ক্যাশ অন ডেলিভারিতে অর্ডার করুন।',
                  },
                  {
                    id: 'check_real_video_reviews',
                    title: 'বিজ্ঞাপনের ভিডিওর সাথে আসল ক্রেতাদের ছবির রিভিউ মেলানো',
                    desc: 'বিদেশি চমকপ্রদ ভিডিও চুরি করে বিজ্ঞাপন চালানো হয়। পেজের রিভিউ ট্যাবে আসল ক্রেতাদের তোলা ছবি আছে কি না দেখুন।',
                  },
                  {
                    id: 'unbox_on_camera',
                    title: 'ডেলিভারিম্যানের সামনে আনবক্সিং ভিডিও ধারণ করা',
                    desc: 'পার্সেল হাতে পেয়ে টাকা দেওয়ার সময় ডেলিভারিম্যানের সামনেই মোবাইলে ভিডিও চালু রেখে প্যাকেট খুলুন যাতে "ভিডিওর সাথে পণ্য না মিললে" প্রমাণ থাকে।',
                  },
                  {
                    id: 'verify_return_policy',
                    title: 'কুরিয়ার ইনভয়েসে বিক্রেতার আসল ঠিকানা ও ফোন নম্বর যাচাই',
                    desc: 'পার্সেলের গায়ে সেলারের পূর্ণ ঠিকানা ও সচল নম্বর না থাকলে পার্সেল রিসিভ করবেন না।',
                  },
                ].map((item) => (
                  <label
                    key={item.id}
                    className="flex items-start gap-3.5 p-4 bg-slate-50 border border-slate-200 rounded-xl cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={Boolean(codChecks[item.id])}
                      onChange={(e) =>
                        setCodChecks({ ...codChecks, [item.id]: e.target.checked })
                      }
                      className="mt-1 w-4 h-4 accent-teal-800 rounded shrink-0"
                    />
                    <div>
                      <p className="text-sm font-bold text-slate-900">{item.title}</p>
                      <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">{item.desc}</p>
                    </div>
                  </label>
                ))}
              </div>
            </div>

            <div className="lg:col-span-5">
              <div className="p-6 bg-slate-50 border border-slate-200 rounded-2xl space-y-4">
                <h3 className="text-base font-bold text-slate-900">
                  পণ্য না মিললে বা প্রতারিত হলে কী করবেন?
                </h3>
                <p className="text-xs text-slate-700 leading-relaxed">
                  ১. ডেলিভারিম্যান উপস্থিত থাকা অবস্থায় পণ্য নকল বা ভিন্ন হলে সাথে সাথে রিটার্ন পলিসি অনুযায়ী ফেরত দিন।
                </p>
                <p className="text-xs text-slate-700 leading-relaxed">
                  ২. পেমেন্টের রিসিট, ইনবক্স চ্যাট ও আনবক্সিং ভিডিও সংরক্ষণ করে <strong>জাতীয় ভোক্তা অধিকার সংরক্ষণ অধিদপ্তরে (১৬১২১ / dncrp.gov.bd)</strong> ৩০ দিনের মধ্যে অভিযোগ করুন।
                </p>
                <p className="text-xs text-slate-700 leading-relaxed">
                  ৩. অন্য ক্রেতাদের বাঁচাতে স্ক্যাম চেকের <strong>রিপোর্ট ডাটাবেসে</strong> প্রমাণসহ পেজটির লিংক যুক্ত করুন।
                </p>
              </div>
            </div>
          </div>
        )}

        {/* OFFICIAL HELPLINES & PRIVACY / DATA DELETION POLICY */}
        {activeGuideTab === 'helplines' && (
          <div className="space-y-8 pt-2">
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                বাংলাদেশের অফিসিয়াল জরুরি হেল্পলাইন ও যাচাই পোর্টাল (PRD §10 ও §15)
              </h2>
              <p className="text-xs text-slate-600 mt-1">
                টাকা পাঠানোর আগে বা প্রতারণার শিকার হলে শুধুমাত্র নিচের অফিসিয়াল নম্বরে যোগাযোগ করুন (গুগল বা ফেসবুক কমেন্ট থেকে পাওয়া অচেনা কাস্টমার কেয়ার নম্বরে কল করবেন না):
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mt-4">
                {OFFICIAL_HELPLINES.map((item, idx) => (
                  <div
                    key={idx}
                    className="p-4 bg-slate-50 border border-slate-200 rounded-xl flex flex-col justify-between space-y-3"
                  >
                    <div>
                      <p className="text-xs font-bold text-slate-900">{item.org}</p>
                      <p className="text-xl font-bold text-teal-900 font-mono tabular-nums mt-1 flex items-center gap-1.5">
                        <PhoneCall className="w-4 h-4 text-teal-700 shrink-0" />
                        <span>{item.number}</span>
                      </p>
                      <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">{item.desc}</p>
                    </div>
                    <a
                      href={item.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs font-semibold text-teal-800 hover:underline flex items-center gap-1 pt-2 border-t border-slate-200/70"
                    >
                      <span>অফিসিয়াল ওয়েবসাইট</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                ))}
              </div>
            </div>

            {/* Privacy, Anti-Defamation & Right to Erasure Controls */}
            <div className="p-6 bg-slate-50 border border-slate-200 rounded-2xl flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
              <div className="space-y-1.5 max-w-2xl">
                <h3 className="text-base font-bold text-slate-900">
                  প্রাইভেসি, ডেটা মিনিমাইজেশন ও আপনার তথ্য মুছে ফেলার অধিকার
                </h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  স্ক্যাম চেক আপনার পেস্ট করা মেসেজের মূল টেক্সট ডিফল্টভাবে সংরক্ষণ করে না। আপনার ব্রাউজারে থাকা লোকাল চেক কাউন্টার এবং আপনার জমা দেওয়া স্বেচ্ছা ভেরিফিকেশন তথ্য যেকোনো সময় নিচের বাটনে ক্লিক করে মুছে ফেলতে পারেন।
                </p>
                {dataClearedNotice && (
                  <p className="text-xs font-semibold text-emerald-800">
                    আপনার ব্রাউজারে সংরক্ষিত লোকাল সেশন ও ভেরিফিকেশন ডেটা সফলভাবে মুছে ফেলা হয়েছে।
                  </p>
                )}
              </div>

              <button
                type="button"
                onClick={onClearLocalUserData}
                className="min-h-[44px] px-4 py-2.5 bg-rose-50 hover:bg-rose-100 text-rose-900 border border-rose-200 text-xs font-semibold rounded-xl flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
                <span>আমার সংরক্ষিত ডেটা মুছে ফেলুন</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
