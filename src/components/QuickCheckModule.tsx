import React, { useState, useRef } from 'react';
import {
  ShieldAlert,
  ShieldCheck,
  HelpCircle,
  AlertTriangle,
  Upload,
  Share2,
  Copy,
  Check,
  ThumbsUp,
  ThumbsDown,
  FileWarning,
  Search,
  Lock,
  RefreshCw,
} from 'lucide-react';
import {
  SCAM_SAMPLE_PRESETS,
  MANDATORY_DISCLAIMER,
  normalizeIdentifier,
  analyzeInputWithPatterns,
  type ScamAnalysisResult,
  type ScamSamplePreset,
} from '../utils/scamEngine';
import type { SeedReportItem } from '../data/seedData';

interface QuickCheckModuleProps {
  reports: SeedReportItem[];
  dailyChecksUsed: number;
  onCheckCompleted: (result: ScamAnalysisResult, inputType: 'text' | 'screenshot' | 'link' | 'phone') => void;
  onFeedbackGiven: (rating: 'accurate' | 'inaccurate') => void;
  onReportIdentifier: (identifier: string, prefillDesc: string) => void;
}

export const QuickCheckModule: React.FC<QuickCheckModuleProps> = ({
  reports,
  dailyChecksUsed,
  onCheckCompleted,
  onFeedbackGiven,
  onReportIdentifier,
}) => {
  const [inputMode, setInputMode] = useState<'text' | 'screenshot' | 'link'>('text');
  const [inputText, setInputText] = useState<string>(SCAM_SAMPLE_PRESETS[0].content);
  const [identifierInput, setIdentifierInput] = useState<string>(SCAM_SAMPLE_PRESETS[0].identifier || '');
  const [selectedPresetId, setSelectedPresetId] = useState<string>(SCAM_SAMPLE_PRESETS[0].id);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [imageMimeType, setImageMimeType] = useState<string>('image/png');
  const [imageFileName, setImageFileName] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [result, setResult] = useState<ScamAnalysisResult | null>(() =>
    analyzeInputWithPatterns(SCAM_SAMPLE_PRESETS[0].content, SCAM_SAMPLE_PRESETS[0].identifier || '', 5, false)
  );
  const [copiedShare, setCopiedShare] = useState<boolean>(false);
  const [feedbackState, setFeedbackState] = useState<'unrated' | 'accurate' | 'inaccurate'>('unrated');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const countMatchingReports = (idStr: string, bodyStr: string): number => {
    const normId = normalizeIdentifier(idStr);
    let total = 0;
    for (const r of reports) {
      if (normId && r.identifierHash.includes(normId)) {
        total += r.reportCount;
      } else if (bodyStr && bodyStr.toLowerCase().includes(r.identifierHash.toLowerCase())) {
        total += r.reportCount;
      }
    }
    return total;
  };

  const handleSelectPreset = (preset: ScamSamplePreset) => {
    setSelectedPresetId(preset.id);
    setInputText(preset.content);
    setIdentifierInput(preset.identifier || '');
    setErrorMsg(null);
    setFeedbackState('unrated');
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setErrorMsg('অনুগ্রহ করে শুধুমাত্র ছবির ফাইল (PNG, JPG, WEBP) আপলোড করুন।');
      return;
    }
    if (file.size > 4 * 1024 * 1024) {
      setErrorMsg('ছবির আকার ৪ মেগাবাইটের (4MB) নিচে হতে হবে।');
      return;
    }

    setErrorMsg(null);
    setImageFileName(file.name);
    setImageMimeType(file.type);

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setImagePreview(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleRunCheck = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();

    if (!inputText.trim() && !identifierInput.trim() && !imagePreview) {
      setErrorMsg('অনুগ্রহ করে সন্দেহজনক মেসেজ, লিংক, ফোন নম্বর লিখুন অথবা স্ক্রিনশট আপলোড করুন।');
      return;
    }

    setErrorMsg(null);
    setLoading(true);
    setFeedbackState('unrated');

    const reportMatches = countMatchingReports(identifierInput, inputText);

    try {
      const response = await fetch('/api/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: inputText,
          identifier: identifierInput,
          reportMatches,
          imageBase64: imagePreview || '',
          imageMimeType,
        }),
      });

      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        throw new Error(errData.error || 'বিশ্লেষণ করতে সমস্যা হয়েছে।');
      }

      const data = (await response.json()) as ScamAnalysisResult;
      setResult(data);
      const effectiveType = imagePreview ? 'screenshot' : inputMode === 'link' ? 'link' : 'text';
      onCheckCompleted(data, effectiveType);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'বিশ্লেষণ করতে সমস্যা হয়েছে।');
    } finally {
      setLoading(false);
    }
  };

  const handleCopyShareText = () => {
    if (!result) return;
    const shareText = `সতর্কবার্তা (স্ক্যাম চেক অ্যাপ):\nফলাফল: ${result.verdict_bn}\nঝুঁকি স্কোর: ${result.risk_score}/100\nসারাংশ: ${result.short_summary}\nকরণীয়: ${result.do_now[0] || ''}\n(${MANDATORY_DISCLAIMER})`;
    navigator.clipboard?.writeText(shareText);
    setCopiedShare(true);
    setTimeout(() => setCopiedShare(false), 2500);
  };

  const handleWhatsAppShare = () => {
    if (!result) return;
    const shareText = encodeURIComponent(
      `*স্ক্যাম চেক সতর্কবার্তা*\nফলাফল: ${result.verdict_bn} (ঝুঁকি স্কোর: ${result.risk_score}/100)\nসারাংশ: ${result.short_summary}\nএখনই করণীয়: ${result.do_now[0] || ''}\n_টাকা পাঠানোর আগে যাচাই করুন_`
    );
    const waUrl = `https://wa.me/?text=${shareText}`;
    navigator.clipboard?.writeText(decodeURIComponent(shareText));
    setCopiedShare(true);
    setTimeout(() => setCopiedShare(false), 2500);
    // Avoid window.open in iframe environment; provide direct link fallback via anchor
    const linkEl = document.getElementById('wa-share-anchor') as HTMLAnchorElement | null;
    if (linkEl) {
      linkEl.href = waUrl;
    }
  };

  const handleFeedback = (rating: 'accurate' | 'inaccurate') => {
    setFeedbackState(rating);
    onFeedbackGiven(rating);
  };

  return (
    <div className="space-y-8">
      {/* Hero / Primary Workspace Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Column: Input & Preset Selector (7 cols) */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-slate-100">
            <div>
              <p className="text-xs font-medium text-teal-800">
                মডিউল ১ · মেসেজ, স্ক্রিনশট, লিংক ও নম্বর যাচাই
              </p>
              <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 mt-1">
                টাকা পাঠানোর আগে ৩০ সেকেন্ডে ঝুঁকি যাচাই করুন
              </h1>
            </div>
            <div className="text-xs text-slate-500 font-mono tabular-nums">
              আজকের ফ্রি চেক: {Math.min(5, dailyChecksUsed)}/5 ব্যবহৃত
            </div>
          </div>

          {/* Input Mode Segmented Control (Interactive buttons allowed per design system) */}
          <div
            role="tablist"
            aria-label="ইনপুট মাধ্যম নির্বাচন"
            className="grid grid-cols-3 gap-1.5 p-1.5 bg-slate-100 rounded-xl mt-6"
          >
            <button
              type="button"
              role="tab"
              aria-selected={inputMode === 'text'}
              onClick={() => setInputMode('text')}
              className={`min-h-[44px] px-3 py-2 text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                inputMode === 'text'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              মেসেজ বা প্রস্তাব
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={inputMode === 'link'}
              onClick={() => setInputMode('link')}
              className={`min-h-[44px] px-3 py-2 text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                inputMode === 'link'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              লিংক / ফোন নম্বর
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={inputMode === 'screenshot'}
              onClick={() => setInputMode('screenshot')}
              className={`min-h-[44px] px-3 py-2 text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                inputMode === 'screenshot'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              স্ক্রিনশট আপলোড
            </button>
          </div>

          {/* Real-world Bangladesh Scam Sample Presets */}
          <div className="mt-6">
            <label className="block text-xs font-medium text-slate-500 mb-2.5">
              বাস্তব উদাহরণ দিয়ে টেস্ট করুন (এক ক্লিকে নমুনা লোড হবে):
            </label>
            <div className="flex flex-wrap gap-2">
              {SCAM_SAMPLE_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => handleSelectPreset(preset)}
                  className={`min-h-[40px] px-3.5 py-2 text-xs font-medium rounded-lg border transition-colors text-left ${
                    selectedPresetId === preset.id
                      ? 'bg-teal-950 text-white border-teal-950'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {preset.title}
                </button>
              ))}
            </div>
          </div>

          {/* Main Input Form */}
          <form onSubmit={handleRunCheck} className="mt-6 space-y-5">
            <div>
              <label
                htmlFor="scam-identifier-input"
                className="block text-sm font-medium text-slate-800 mb-1.5"
              >
                সন্দেহজনক নম্বর, ফেসবুক পেজ লিংক বা ওয়ালেট অ্যাড্রেস (ঐচ্ছিক কিন্তু প্রস্তাবিত)
              </label>
              <div className="relative">
                <input
                  id="scam-identifier-input"
                  type="text"
                  value={identifierInput}
                  onChange={(e) => setIdentifierInput(e.target.value)}
                  placeholder="যেমন: 01711998877, facebook.com/page-name, অথবা TRC20 ওয়ালেট"
                  className="w-full min-h-[44px] px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-700 focus:bg-white font-mono"
                />
              </div>
              <p className="text-xs text-slate-500 mt-1">
                এই শনাক্তকারীটি আমাদের ক্রাউডসোর্সড রিপোর্ট ডাটাবেসের সাথে স্বয়ংক্রিয়ভাবে মিলিয়ে দেখা হবে।
              </p>
            </div>

            {inputMode === 'screenshot' && (
              <div className="p-5 bg-slate-50 border border-dashed border-slate-300 rounded-xl text-center">
                <input
                  ref={fileInputRef}
                  id="screenshot-file-input"
                  type="file"
                  accept="image/*"
                  onChange={handleImageUpload}
                  className="hidden"
                />
                <div className="flex flex-col items-center gap-2">
                  <Upload className="w-6 h-6 text-slate-500" />
                  <p className="text-sm font-medium text-slate-800">
                    মেসেজ, পেমেন্ট রিসিট বা স্ট্যাম্প চুক্তির স্ক্রিনশট নির্বাচন করুন
                  </p>
                  <p className="text-xs text-slate-500">PNG, JPG বা WEBP (সর্বোচ্চ ৪ মেগাবাইট)</p>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="mt-2 min-h-[44px] px-4 py-2 bg-white border border-slate-300 rounded-lg text-xs font-semibold text-slate-800 hover:bg-slate-100 transition-colors"
                  >
                    ছবি ব্রাউজ করুন
                  </button>
                  {imagePreview && (
                    <div className="mt-3 w-full max-w-xs mx-auto text-left bg-white p-3 rounded-lg border border-slate-200">
                      <div className="flex items-center justify-between text-xs text-slate-600 mb-2">
                        <span className="truncate font-mono">{imageFileName || 'screenshot.png'}</span>
                        <button
                          type="button"
                          onClick={() => {
                            setImagePreview(null);
                            setImageFileName('');
                          }}
                          className="text-rose-700 font-medium hover:underline ml-2"
                        >
                          মুছুন
                        </button>
                      </div>
                      <img
                        src={imagePreview}
                        alt="Uploaded screenshot preview"
                        referrerPolicy="no-referrer"
                        className="w-full h-28 object-cover rounded border border-slate-100"
                      />
                    </div>
                  )}
                </div>
              </div>
            )}

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label htmlFor="scam-message-textarea" className="block text-sm font-medium text-slate-800">
                  সন্দেহজনক মেসেজ, কল বা বিনিয়োগ প্রস্তাবের বিবরণ লিখুন
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setInputText('');
                    setIdentifierInput('');
                    setSelectedPresetId('');
                    setResult(null);
                  }}
                  className="text-xs text-slate-500 hover:text-slate-800 underline"
                >
                  মুছে নতুন লিখুন
                </button>
              </div>
              <textarea
                id="scam-message-textarea"
                rows={4}
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                placeholder="এখানে মেসেজ কপি-পেস্ট করুন বা ফোনে আপনাকে কী বলা হয়েছে তা সহজ বাংলায় লিখুন..."
                className="w-full p-4 bg-slate-50 border border-slate-200 rounded-xl text-base text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-700 focus:bg-white"
              />
            </div>

            {errorMsg && (
              <div
                role="alert"
                className="p-3.5 bg-rose-50 border border-rose-200 rounded-xl text-sm text-rose-800 flex items-center gap-2.5"
              >
                <AlertTriangle className="w-4 h-4 shrink-0 text-rose-700" />
                <span>{errorMsg}</span>
              </div>
            )}

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 pt-2">
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <Lock className="w-3.5 h-3.5 shrink-0 text-teal-700" />
                <span>প্রাইভেসি সুরক্ষা: আপনার পেস্ট করা মূল মেসেজ ডিফল্টভাবে সংরক্ষিত হয় না।</span>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="min-h-[48px] px-6 py-3 bg-teal-800 hover:bg-teal-900 disabled:bg-slate-400 text-white font-semibold text-base rounded-xl transition-colors flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
              >
                {loading ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>ঝুঁকি বিশ্লেষণ চলছে...</span>
                  </>
                ) : (
                  <>
                    <Search className="w-4 h-4" />
                    <span>এখনই যাচাই করুন</span>
                  </>
                )}
              </button>
            </div>
          </form>
        </div>

        {/* Right Column: Verdict & Actionable Output Panel (5 cols) */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 shadow-xs">
          {!result ? (
            <div className="py-8 text-center space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-teal-50 border border-teal-100 flex items-center justify-center mx-auto text-teal-800">
                <ShieldCheck className="w-6 h-6" />
              </div>
              <div className="space-y-2 max-w-sm mx-auto">
                <h2 className="text-lg font-bold text-slate-900">
                  বিশ্লেষণের ফলাফল এখানে দেখা যাবে
                </h2>
                <p className="text-sm text-slate-600">
                  বাম পাশের বক্সে যেকোনো সন্দেহজনক মেসেজ, লিংক বা স্ক্রিনশট দিয়ে{' '}
                  <strong className="font-semibold text-slate-800">"এখনই যাচাই করুন"</strong> বাটনে চাপুন।
                </p>
              </div>
              <div className="pt-4 border-t border-slate-100 text-left space-y-2 text-xs text-slate-500">
                <p className="font-semibold text-slate-700">স্ক্যাম চেক যা যা পরীক্ষা করে:</p>
                <p>১. বিকাশ/নগদ কাস্টমার কেয়ার, ওটিপি ও পিন ফিশিং প্যাটার্ন</p>
                <p>২. অস্বাভাবিক মাসিক মুনাফা ও স্ট্যাম্প পেপার বিনিয়োগ প্রতারণা</p>
                <p>৩. ক্রাউডসোর্সড ডাটাবেসে পূর্ববর্তী অভিযোগের মিল</p>
              </div>
            </div>
          ) : (
            <div className="space-y-6" data-testid="analysis-result-panel">
              {/* Verdict Header */}
              <div
                className={`p-5 rounded-xl border ${
                  result.verdict === 'scam'
                    ? 'bg-rose-50/70 border-rose-200 text-rose-950'
                    : result.verdict === 'suspicious'
                      ? 'bg-amber-50/70 border-amber-200 text-amber-950'
                      : result.verdict === 'low_risk'
                        ? 'bg-emerald-50/70 border-emerald-200 text-emerald-950'
                        : 'bg-slate-100 border-slate-200 text-slate-900'
                }`}
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-center gap-2.5">
                    {result.verdict === 'scam' && <ShieldAlert className="w-6 h-6 text-rose-700 shrink-0" />}
                    {result.verdict === 'suspicious' && (
                      <AlertTriangle className="w-6 h-6 text-amber-700 shrink-0" />
                    )}
                    {result.verdict === 'low_risk' && (
                      <ShieldCheck className="w-6 h-6 text-emerald-700 shrink-0" />
                    )}
                    {result.verdict === 'unclear' && (
                      <HelpCircle className="w-6 h-6 text-slate-700 shrink-0" />
                    )}
                    <div>
                      <p className="text-xs font-medium opacity-80">
                        AI ও প্যাটার্ন ভার্ডিক্ট · {result.confidence_bn}
                      </p>
                      <h2 className="text-xl font-bold mt-0.5">{result.verdict_bn}</h2>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <span className="text-xs block opacity-75">ঝুঁকি স্কোর</span>
                    <span className="text-2xl font-bold font-mono tabular-nums">
                      {result.risk_score}
                      <span className="text-sm font-normal opacity-75">/100</span>
                    </span>
                  </div>
                </div>

                {/* Risk Meter Bar */}
                <div className="w-full h-2 bg-white/80 rounded-full overflow-hidden mt-4 border border-black/5">
                  <div
                    className={`h-full transition-transform duration-200 origin-left ${
                      result.verdict === 'scam'
                        ? 'bg-rose-600'
                        : result.verdict === 'suspicious'
                          ? 'bg-amber-500'
                          : result.verdict === 'low_risk'
                            ? 'bg-emerald-600'
                            : 'bg-slate-500'
                    }`}
                    style={{ transform: `scaleX(${result.risk_score / 100})` }}
                  />
                </div>

                <p className="text-sm mt-3.5 leading-relaxed">{result.short_summary}</p>

                {/* Unboxed Metadata Line (Zero-Pill Discipline) */}
                <div className="flex flex-wrap items-center gap-2 text-xs mt-3 pt-3 border-t border-black/10 opacity-85 font-mono tabular-nums">
                  <span>পূর্ববর্তী রিপোর্ট ম্যাচ: {result.report_matches}টি</span>
                  <span aria-hidden="true">·</span>
                  <span>শনাক্তকৃত প্যাটার্ন: {result.matched_patterns.length}টি</span>
                </div>
              </div>

              {/* Red Flags (লাল পতাকা) */}
              <div>
                <h3 className="text-sm font-bold text-slate-900 mb-2.5">
                  কেন এটি ঝুঁকিপূর্ণ (লাল পতাকা):
                </h3>
                <ul className="space-y-2 text-sm text-slate-700">
                  {result.red_flags.map((flag, idx) => (
                    <li
                      key={idx}
                      className="p-3 bg-slate-50 border border-slate-200/80 rounded-xl leading-relaxed"
                    >
                      <span className="font-semibold text-rose-800 mr-1.5 font-mono tabular-nums">
                        {String(idx + 1).padStart(2, '0')}.
                      </span>
                      {flag}
                    </li>
                  ))}
                </ul>
              </div>

              {/* Actionable Do Now & Don't Do */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-100">
                <div>
                  <h3 className="text-sm font-bold text-emerald-900 mb-2">
                    এখনই যা করবেন:
                  </h3>
                  <ul className="space-y-2 text-xs text-slate-700">
                    {result.do_now.map((step, i) => (
                      <li key={i} className="leading-relaxed">
                        • {step}
                      </li>
                    ))}
                  </ul>
                </div>

                <div>
                  <h3 className="text-sm font-bold text-rose-900 mb-2">
                    যা কখনোই করবেন না:
                  </h3>
                  <ul className="space-y-2 text-xs text-slate-700">
                    {result.dont_do.map((step, i) => (
                      <li key={i} className="leading-relaxed">
                        • {step}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              {/* Needs More Info (when unclear) */}
              {result.needs_more_info.length > 0 && (
                <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-700 space-y-1">
                  <p className="font-semibold text-slate-900">আরও নিশ্চিত হতে যা জানা প্রয়োজন:</p>
                  {result.needs_more_info.map((info, idx) => (
                    <p key={idx}>• {info}</p>
                  ))}
                </div>
              )}

              {/* Family Guard Share & Report Actions (M7 & M4 integration) */}
              <div className="pt-4 border-t border-slate-200 space-y-3">
                <p className="text-xs font-semibold text-slate-700">
                  ফ্যামিলি গার্ড: পরিবারের সদস্যদের সতর্ক করতে ফলাফলটি শেয়ার করুন
                </p>
                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={handleCopyShareText}
                    className="min-h-[44px] px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium rounded-lg flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
                  >
                    {copiedShare ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                    <span>{copiedShare ? 'সতর্কবার্তা কপি হয়েছে!' : 'বাংলা সতর্কবার্তা কপি করুন'}</span>
                  </button>

                  <a
                    id="wa-share-anchor"
                    href={`https://wa.me/?text=${encodeURIComponent(
                      `স্ক্যাম চেক সতর্কবার্তা: ${result.verdict_bn} (স্কোর ${result.risk_score}/100) — ${result.short_summary}`
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={handleWhatsAppShare}
                    className="min-h-[44px] px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-medium rounded-lg flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
                  >
                    <Share2 className="w-4 h-4" />
                    <span>WhatsApp-এ পাঠান</span>
                  </a>

                  <button
                    type="button"
                    onClick={() => onReportIdentifier(identifierInput, inputText)}
                    className="min-h-[44px] px-4 py-2 bg-rose-50 hover:bg-rose-100 text-rose-900 border border-rose-200 text-xs font-semibold rounded-lg flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
                  >
                    <FileWarning className="w-4 h-4" />
                    <span>প্রমাণসহ রিপোর্ট জমা দিন</span>
                  </button>
                </div>
              </div>

              {/* Eval Accuracy Feedback Loop (PRD §12 & §13) */}
              <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-4 text-xs text-slate-600">
                <span>এই বিশ্লেষণটি কি আপনার কাছে সঠিক মনে হয়েছে?</span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleFeedback('accurate')}
                    className={`min-h-[38px] px-3 py-1.5 rounded-lg border flex items-center gap-1.5 transition-colors ${
                      feedbackState === 'accurate'
                        ? 'bg-teal-900 text-white border-teal-900'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <ThumbsUp className="w-3.5 h-3.5" />
                    <span>সঠিক</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleFeedback('inaccurate')}
                    className={`min-h-[38px] px-3 py-1.5 rounded-lg border flex items-center gap-1.5 transition-colors ${
                      feedbackState === 'inaccurate'
                        ? 'bg-rose-800 text-white border-rose-800'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <ThumbsDown className="w-3.5 h-3.5" />
                    <span>ভুল মনে হয়েছে</span>
                  </button>
                </div>
              </div>

              {/* Mandatory Disclaimer on Screen */}
              <p className="text-xs text-slate-500 pt-2 border-t border-slate-100 leading-relaxed">
                <strong>ডিসক্লেইমার:</strong> {result.disclaimer}
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Bottom Proof & Pattern Coverage Strip (4-Column Full-Width Row below Hero Split) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs text-slate-500">MFS ও মোবাইল ব্যাংকিং সুরক্ষা</p>
          <p className="text-lg font-bold text-slate-900 mt-1 font-mono tabular-nums">
            ৬.৩% গ্রাহক ও ১৭% এজেন্ট ঝুঁকিতে
          </p>
          <p className="text-xs text-slate-600 mt-1">
            বিকাশ/নগদ ওটিপি ফিশিং, ভুয়া ক্যাশ-ইন SMS এবং AnyDesk স্ক্রিন-শেয়ার প্রতারণা শনাক্তকরণ (সূত্র: Observer BD, ২০২৬)।
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs text-slate-500">ইনভেস্টমেন্ট ও স্ট্যাম্প চুক্তি</p>
          <p className="text-lg font-bold text-slate-900 mt-1">
            RJSC ও BSEC যাচাই গাইড
          </p>
          <p className="text-xs text-slate-600 mt-1">
            ৩০০ টাকার স্ট্যাম্প মানেই শতভাগ নিরাপত্তা নয় — কোম্পানির নিবন্ধন, ব্যাংক স্টেটমেন্ট ও চুক্তির ঝুঁকিপূর্ণ ধারা যাচাই।
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs text-slate-500">ক্রাউডসোর্সড প্রমাণভিত্তিক ডাটাবেস</p>
          <p className="text-lg font-bold text-slate-900 mt-1 font-mono tabular-nums">
            ৩+ অভিযোগে বিশেষ সতর্কতা
          </p>
          <p className="text-xs text-slate-600 mt-1">
            প্রমাণ ও ট্রানজেকশন আইডি ছাড়া কোনো রিপোর্ট প্রকাশ হয় না এবং অভিযুক্তের আত্মপক্ষ সমর্থনের আপিল সুবিধা রয়েছে।
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs text-slate-500">প্রাইভেসি ও ডেটা মিনিমাইজেশন</p>
          <p className="text-lg font-bold text-slate-900 mt-1">
            ০% গোপন নজরদারি বা স্ক্র্যাপিং
          </p>
          <p className="text-xs text-slate-600 mt-1">
            ব্যক্তিগত ইমেইল বা সোশ্যাল মিডিয়া স্ক্র্যাপ করা হয় না এবং পাবলিক রিপোর্টে ব্যক্তিগত নম্বর মাস্ক (ঢাকা) থাকে।
          </p>
        </div>
      </div>
    </div>
  );
};
