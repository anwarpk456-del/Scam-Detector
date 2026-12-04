import React, { useState } from 'react';
import {
  FileText,
  CheckCircle2,
  AlertTriangle,
  ExternalLink,
  UserCheck,
  Trash2,
  Copy,
  Check,
  Search,
  RefreshCw,
  Send,
} from 'lucide-react';
import {
  evaluateInvestmentDueDiligence,
  MANDATORY_DISCLAIMER,
  type InvestmentAssessmentInput,
} from '../utils/scamEngine';
import {
  SAMPLE_CONTRACTS,
  type SeedTrustProfile,
} from '../data/seedData';

interface ContractReviewClause {
  clause_quote: string;
  risk_level: 'high' | 'medium' | 'safe';
  explanation_bn: string;
  recommendation_bn: string;
}

interface ContractReviewResponse {
  overall_risk_score: number;
  summary_bn: string;
  highlighted_clauses: ContractReviewClause[];
  missing_protections_bn: string[];
  disclaimer: string;
}

interface InvestmentModuleProps {
  trustProfiles: SeedTrustProfile[];
  onCreateTrustProfile: (profile: {
    businessName: string;
    headline: string;
    docs: string[];
  }) => Promise<void>;
  onSubmitDraftForReview: (id: string) => Promise<void>;
  onModeratorVerifyProfile?: (profile: SeedTrustProfile) => Promise<void>;
  onLookupBadgeOrShareLink?: (tokenOrId: string) => Promise<string | null>;
  onDeleteTrustProfile: (id: string) => Promise<void>;
  currentUserId?: string | null;
  isModerator?: boolean;
}

export const InvestmentModule: React.FC<InvestmentModuleProps> = ({
  trustProfiles,
  onCreateTrustProfile,
  onSubmitDraftForReview,
  onModeratorVerifyProfile,
  onLookupBadgeOrShareLink,
  onDeleteTrustProfile,
  currentUserId,
  isModerator = false,
}) => {
  const [subTab, setSubTab] = useState<'checklist' | 'contract' | 'trust_portal'>('checklist');

  // Sub-tab 1: Due-Diligence & Red-Flag state
  const [ddInput, setDdInput] = useState<InvestmentAssessmentInput>({
    promisedMonthlyReturnPct: 12,
    isGuaranteedClaim: true,
    isUrgentPressure: true,
    demandsCashOrPersonalMfs: true,
    noPrincipalReturnClause: false,
    verifiedRjsc: false,
    verifiedBsecOrBb: false,
    checkedBankStatement: false,
    calledPastInvestors: false,
  });

  const ddResult = evaluateInvestmentDueDiligence(ddInput);

  // Sub-tab 2: Contract Review state
  const [contractText, setContractText] = useState<string>(SAMPLE_CONTRACTS[0].text);
  const [selectedContractId, setSelectedContractId] = useState<string>(SAMPLE_CONTRACTS[0].id);
  const [contractLoading, setContractLoading] = useState<boolean>(false);
  const [contractResult, setContractResult] = useState<ContractReviewResponse | null>(null);
  const [contractError, setContractError] = useState<string | null>(null);

  // Sub-tab 3: Consent-based Trust Profile Portal state (/trustProfiles, /verifiedBadges, /shareLinks)
  const [tokenSearch, setTokenSearch] = useState<string>('');
  const [businessName, setBusinessName] = useState<string>('');
  const [headline, setHeadline] = useState<string>('');
  const [docInputText, setDocInputText] = useState<string>('');
  const [consentGiven, setConsentGiven] = useState<boolean>(false);
  const [portalMsg, setPortalMsg] = useState<string | null>(null);
  const [portalError, setPortalError] = useState<string | null>(null);
  const [copiedToken, setCopiedToken] = useState<string | null>(null);

  const handleRunContractReview = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!contractText.trim()) {
      setContractError('অনুগ্রহ করে স্ট্যাম্প পেপার বা চুক্তির ধারাগুলো বক্সে পেস্ট করুন।');
      return;
    }
    setContractError(null);
    setContractLoading(true);

    try {
      const res = await fetch('/api/review-contract', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ contractText }),
      });
      if (!res.ok) {
        throw new Error('চুক্তি বিশ্লেষণ করতে সমস্যা হয়েছে।');
      }
      const data = (await res.json()) as ContractReviewResponse;
      setContractResult(data);
    } catch (err: unknown) {
      setContractError(err instanceof Error ? err.message : 'চুক্তি বিশ্লেষণ করতে সমস্যা হয়েছে।');
    } finally {
      setContractLoading(false);
    }
  };

  const handleSubmitTrustProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setPortalError(null);
    setPortalMsg(null);

    if (!businessName.trim() || businessName.trim().length < 2 || businessName.trim().length > 120) {
      setPortalError('অনুগ্রহ করে প্রতিষ্ঠানের সঠিক নাম লিখুন (২–১২০ অক্ষর)।');
      return;
    }
    if (!headline.trim() || headline.trim().length < 2 || headline.trim().length > 200) {
      setPortalError(
        'অনুগ্রহ করে প্রতিষ্ঠানের নিবন্ধন ও পরিচিতি শিরোনাম (`headline`, সর্বোচ্চ ২০০ অক্ষর) লিখুন।'
      );
      return;
    }
    const docsList = docInputText
      .split(/[\n,]/)
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 10);

    if (docsList.length === 0) {
      setPortalError('আপনি কী কী নথি (NID, ব্যাংক স্টেটমেন্ট, রেফারেন্স) সংযুক্ত করছেন তার অন্তত ১টি নাম দিন।');
      return;
    }
    if (!consentGiven) {
      setPortalError('স্বেচ্ছা ভেরিফিকেশন প্রোফাইল তৈরি করতে সম্মতি বক্সে টিক দেওয়া বাধ্যতামূলক।');
      return;
    }

    await onCreateTrustProfile({
      businessName: businessName.trim(),
      headline: headline.trim(),
      docs: docsList,
    });

    setBusinessName('');
    setHeadline('');
    setDocInputText('');
    setConsentGiven(false);
    setPortalMsg(
      'আপনার ট্রাস্ট প্রোফাইল খসড়া (`status: draft`) হিসেবে তৈরি হয়েছে এবং শেয়ার লিংক (`shareLinks`) যুক্ত হয়েছে। আপনি চাইলে এখন এটি রিভিউতে (`in_review`) পাঠাতে পারেন।'
    );
  };

  const filteredProfiles = trustProfiles.filter((tp) => {
    if (!tokenSearch.trim()) return true;
    const q = tokenSearch.trim().toLowerCase();
    return (
      tp.shareToken.toLowerCase().includes(q) ||
      tp.businessName.toLowerCase().includes(q) ||
      tp.headline.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-8">
      <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 shadow-xs">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-slate-100">
          <div>
            <p className="text-xs font-medium text-teal-800">
              মডিউল ২ · ইনভেস্টমেন্ট ডিউ-ডিলিজেন্স, চুক্তি রিভিউ ও স্বেচ্ছা ভেরিফিকেশন
            </p>
            <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 mt-1">
              ব্যবসায় বা ফেসবুক প্রজেক্টে টাকা দেওয়ার আগে প্রমাণভিত্তিক যাচাই
            </h1>
          </div>

          <div
            role="tablist"
            aria-label="ইনভেস্টমেন্ট মডিউল ট্যাব"
            className="flex flex-wrap gap-1.5 p-1.5 bg-slate-100 rounded-xl shrink-0"
          >
            <button
              type="button"
              role="tab"
              aria-selected={subTab === 'checklist'}
              onClick={() => setSubTab('checklist')}
              className={`min-h-[42px] px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                subTab === 'checklist'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              ১. চেকলিস্ট ও রেড-ফ্ল্যাগ
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={subTab === 'contract'}
              onClick={() => setSubTab('contract')}
              className={`min-h-[42px] px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                subTab === 'contract'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              ২. স্ট্যাম্প ও চুক্তি রিভিউ
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={subTab === 'trust_portal'}
              onClick={() => setSubTab('trust_portal')}
              className={`min-h-[42px] px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                subTab === 'trust_portal'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              ৩. স্বেচ্ছা ভেরিফিকেশন পোর্টাল
            </button>
          </div>
        </div>

        {/* SUB-TAB 1: CHECKLIST & RED-FLAG CALCULATOR */}
        {subTab === 'checklist' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 pt-6">
            <div className="lg:col-span-7 space-y-6">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  ক. প্রস্তাবিত মুনাফা ও রেড-ফ্ল্যাগ পরীক্ষা করুন
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  উদ্যোক্তা বা পেজ আপনাকে যে শর্তগুলো বলছে সেগুলো নির্বাচন করুন:
                </p>
              </div>

              <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-3">
                <div className="flex items-center justify-between">
                  <label htmlFor="monthly-return-slider" className="text-sm font-semibold text-slate-800">
                    প্রতিশ্রুত মাসিক মুনাফার হার (শতাংশে):
                  </label>
                  <span className="text-base font-bold text-teal-900 font-mono tabular-nums">
                    মাসে {ddInput.promisedMonthlyReturnPct}% (বছরে {ddInput.promisedMonthlyReturnPct * 12}%)
                  </span>
                </div>
                <input
                  id="monthly-return-slider"
                  type="range"
                  min={1}
                  max={30}
                  value={ddInput.promisedMonthlyReturnPct}
                  onChange={(e) =>
                    setDdInput({ ...ddInput, promisedMonthlyReturnPct: Number(e.target.value) })
                  }
                  className="w-full accent-teal-800 cursor-pointer"
                />
                <div className="flex justify-between text-xs text-slate-500 font-mono tabular-nums">
                  <span>১% (স্বাভাবিক)</span>
                  <span>৫% (সতর্কতা)</span>
                  <span>১৫%+ (অস্বাভাবিক ঝুঁকি)</span>
                </div>
              </div>

              <div className="space-y-2.5">
                {[
                  {
                    key: 'isGuaranteedClaim' as const,
                    label: '"গ্যারান্টেড প্রফিট" বা "কোনো লোকসানের ঝুঁকি নেই" বলে দাবি করেছে',
                  },
                  {
                    key: 'isUrgentPressure' as const,
                    label: '"আজই শেষ সিট" বা তাড়াহুড়ো করে টাকা পাঠানোর চাপ দিচ্ছে',
                  },
                  {
                    key: 'demandsCashOrPersonalMfs' as const,
                    label: 'কোম্পানির ব্যাংক একাউন্টের বদলে নগদে বা ব্যক্তিগত বিকাশ/নগদে টাকা চাচ্ছে',
                  },
                  {
                    key: 'noPrincipalReturnClause' as const,
                    label: 'চুক্তিতে আসল টাকা (মূলধন) কবে ও কীভাবে ফেরত দেবে তার স্পষ্ট শর্ত নেই',
                  },
                ].map((item) => (
                  <label
                    key={item.key}
                    className="flex items-start gap-3 p-3.5 bg-slate-50 hover:bg-slate-100/80 border border-slate-200 rounded-xl cursor-pointer transition-colors"
                  >
                    <input
                      type="checkbox"
                      checked={ddInput[item.key]}
                      onChange={(e) => setDdInput({ ...ddInput, [item.key]: e.target.checked })}
                      className="mt-1 w-4 h-4 accent-rose-700 rounded shrink-0"
                    />
                    <span className="text-sm text-slate-800">{item.label}</span>
                  </label>
                ))}
              </div>

              <div className="pt-4 border-t border-slate-100">
                <h2 className="text-lg font-bold text-slate-900">
                  খ. বাধ্যতামূলক ডিউ-ডিলিজেন্স চেকলিস্ট (অফিসিয়াল লিংকসহ)
                </h2>
                <p className="text-xs text-slate-500 mt-0.5 mb-3">
                  আপনি নিজে নিচের যে ধাপগুলো সম্পন্ন করেছেন সেগুলোতে টিক দিন:
                </p>

                <div className="space-y-2.5">
                  <div className="p-3.5 bg-white border border-slate-200 rounded-xl flex items-start justify-between gap-3">
                    <label className="flex items-start gap-3 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={ddInput.verifiedRjsc}
                        onChange={(e) => setDdInput({ ...ddInput, verifiedRjsc: e.target.checked })}
                        className="mt-1 w-4 h-4 accent-teal-800 rounded shrink-0"
                      />
                      <span className="text-sm text-slate-800">
                        কোম্পানিটি RJSC-তে নিবন্ধিত কি না তা অফিসিয়াল সাইটে নাম মিলিয়ে দেখেছি
                      </span>
                    </label>
                    <a
                      href="https://roc.gov.bd"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs font-semibold text-teal-800 hover:underline flex items-center gap-1 whitespace-nowrap shrink-0"
                    >
                      <span>roc.gov.bd</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>

                  <div className="p-3.5 bg-white border border-slate-200 rounded-xl flex items-start justify-between gap-3">
                    <label className="flex items-start gap-3 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={ddInput.verifiedBsecOrBb}
                        onChange={(e) => setDdInput({ ...ddInput, verifiedBsecOrBb: e.target.checked })}
                        className="mt-1 w-4 h-4 accent-teal-800 rounded shrink-0"
                      />
                      <span className="text-sm text-slate-800">
                        পাবলিক ডিপোজিট বা ফান্ড নেওয়ার জন্য BSEC / বাংলাদেশ ব্যাংকের অনুমোদন যাচাই করেছি
                      </span>
                    </label>
                    <a
                      href="https://sec.gov.bd"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs font-semibold text-teal-800 hover:underline flex items-center gap-1 whitespace-nowrap shrink-0"
                    >
                      <span>sec.gov.bd</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>

                  <label className="flex items-start gap-3 p-3.5 bg-white border border-slate-200 rounded-xl cursor-pointer">
                    <input
                      type="checkbox"
                      checked={ddInput.checkedBankStatement}
                      onChange={(e) => setDdInput({ ...ddInput, checkedBankStatement: e.target.checked })}
                      className="mt-1 w-4 h-4 accent-teal-800 rounded shrink-0"
                    />
                    <span className="text-sm text-slate-800">
                      কোম্পানির নামের ব্যাংক একাউন্টের গত ৬-১২ মাসের স্টেটমেন্ট ও প্রকল্পের আসল কাগজ দেখেছি
                    </span>
                  </label>

                  <label className="flex items-start gap-3 p-3.5 bg-white border border-slate-200 rounded-xl cursor-pointer">
                    <input
                      type="checkbox"
                      checked={ddInput.calledPastInvestors}
                      onChange={(e) => setDdInput({ ...ddInput, calledPastInvestors: e.target.checked })}
                      className="mt-1 w-4 h-4 accent-teal-800 rounded shrink-0"
                    />
                    <span className="text-sm text-slate-800">
                      আগের অন্তত ২-৩ জন ইনভেস্টরের সাথে সরাসরি ফোনে বা দেখা করে রেফারেন্স যাচাই করেছি
                    </span>
                  </label>
                </div>
              </div>
            </div>

            <div className="lg:col-span-5">
              <div
                className={`p-6 rounded-2xl border space-y-5 ${
                  ddResult.level === 'high'
                    ? 'bg-rose-50/70 border-rose-200 text-rose-950'
                    : ddResult.level === 'medium'
                      ? 'bg-amber-50/70 border-amber-200 text-amber-950'
                      : 'bg-emerald-50/70 border-emerald-200 text-emerald-950'
                }`}
              >
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-xs font-medium opacity-80">ইনভেস্টমেন্ট ঝুঁকি মূল্যায়ন</p>
                    <h3 className="text-xl font-bold mt-1">{ddResult.verdictBn}</h3>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="text-xs block opacity-75">ঝুঁকি সূচক</span>
                    <span className="text-2xl font-bold font-mono tabular-nums">
                      {ddResult.riskScore}/100
                    </span>
                  </div>
                </div>

                {ddResult.warnings.length > 0 && (
                  <div className="space-y-2 pt-3 border-t border-black/10">
                    <p className="text-xs font-bold uppercase tracking-wider opacity-80">
                      শনাক্তকৃত লাল পতাকা ({ddResult.warnings.length}টি):
                    </p>
                    <ul className="space-y-2 text-xs leading-relaxed">
                      {ddResult.warnings.map((w, i) => (
                        <li key={i} className="bg-white/80 p-3 rounded-xl border border-black/5">
                          • {w}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {ddResult.nextSteps.length > 0 && (
                  <div className="space-y-2 pt-3 border-t border-black/10">
                    <p className="text-xs font-bold opacity-85">টাকা পাঠানোর আগে যা করা বাকি আছে:</p>
                    <ul className="space-y-1.5 text-xs leading-relaxed">
                      {ddResult.nextSteps.map((s, i) => (
                        <li key={i}>
                          <span className="font-mono tabular-nums font-semibold">{i + 1}.</span> {s}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                <div className="pt-3 border-t border-black/10">
                  <button
                    type="button"
                    onClick={() => setSubTab('contract')}
                    className="w-full min-h-[44px] px-4 py-2.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-xl transition-colors"
                  >
                    স্ট্যাম্প পেপারের চুক্তি রিভিউ করুন →
                  </button>
                </div>

                <p className="text-xs opacity-75 leading-relaxed">{MANDATORY_DISCLAIMER}</p>
              </div>
            </div>
          </div>
        )}

        {/* SUB-TAB 2: STAMP PAPER & CONTRACT REVIEW */}
        {subTab === 'contract' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 pt-6">
            <div className="lg:col-span-6 space-y-5">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  স্ট্যাম্প পেপার বা চুক্তির সহজ বাংলা বিশ্লেষণ
                </h2>
                <p className="text-xs text-slate-600 mt-1">
                  চুক্তিপত্রের লেখা পেস্ট করুন বা নিচের নমুনা নির্বাচন করুন — অ্যাপ ঝুঁকিপূর্ণ ধারাগুলো হাইলাইট করে সহজ বাংলায় বুঝিয়ে দেবে।
                </p>
              </div>

              <div className="flex flex-wrap gap-2">
                {SAMPLE_CONTRACTS.map((sc) => (
                  <button
                    key={sc.id}
                    type="button"
                    onClick={() => {
                      setSelectedContractId(sc.id);
                      setContractText(sc.text);
                      setContractResult(null);
                    }}
                    className={`min-h-[40px] px-3.5 py-2 text-xs font-medium rounded-lg border transition-colors text-left ${
                      selectedContractId === sc.id
                        ? 'bg-teal-950 text-white border-teal-950'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {sc.title}
                  </button>
                ))}
              </div>

              <form onSubmit={handleRunContractReview} className="space-y-4">
                <div>
                  <label htmlFor="contract-text-input" className="block text-sm font-medium text-slate-800 mb-1.5">
                    চুক্তিপত্রের শর্তাবলী (স্ট্যাম্প পেপারের লেখা):
                  </label>
                  <textarea
                    id="contract-text-input"
                    rows={7}
                    value={contractText}
                    onChange={(e) => setContractText(e.target.value)}
                    placeholder="এখানে স্ট্যাম্প পেপারের শর্তাবলী কপি-পেস্ট করুন..."
                    className="w-full p-4 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-700 focus:bg-white leading-relaxed"
                  />
                </div>

                {contractError && (
                  <p className="text-xs text-rose-700 font-medium">{contractError}</p>
                )}

                <button
                  type="submit"
                  disabled={contractLoading}
                  className="min-h-[46px] px-6 py-2.5 bg-teal-800 hover:bg-teal-900 text-white text-sm font-semibold rounded-xl transition-colors flex items-center gap-2 cursor-pointer"
                >
                  {contractLoading ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      <span>চুক্তির ধারা বিশ্লেষণ হচ্ছে...</span>
                    </>
                  ) : (
                    <>
                      <FileText className="w-4 h-4" />
                      <span>ঝুঁকিপূর্ণ ধারা চিহ্নিত করুন</span>
                    </>
                  )}
                </button>
              </form>
            </div>

            <div className="lg:col-span-6">
              {!contractResult ? (
                <div className="p-8 bg-slate-50 border border-slate-200 rounded-2xl text-center space-y-3">
                  <FileText className="w-8 h-8 text-slate-400 mx-auto" />
                  <h3 className="text-base font-bold text-slate-900">
                    চুক্তির ঝুঁকিপূর্ণ ধারাগুলো এখানে সহজ বাংলায় দেখা যাবে
                  </h3>
                  <p className="text-xs text-slate-600 max-w-md mx-auto">
                    বাম পাশের <strong className="font-semibold">&ldquo;ঝুঁকিপূর্ণ ধারা চিহ্নিত করুন&rdquo;</strong> বাটনে চাপলে কোন ধারাটি আপনার মূলধন ফেরতের পথে বাধা হতে পারে তা দেখানো হবে।
                  </p>
                </div>
              ) : (
                <div className="p-6 bg-slate-50 border border-slate-200 rounded-2xl space-y-5" data-testid="contract-review-output">
                  <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-200">
                    <div>
                      <p className="text-xs text-slate-500">চুক্তিপত্র ঝুঁকি সারাংশ</p>
                      <h3 className="text-lg font-bold text-slate-900 mt-0.5">
                        {contractResult.overall_risk_score >= 65
                          ? 'উচ্চ ঝুঁকিপূর্ণ চুক্তি — স্বাক্ষরের আগে সংশোধন জরুরি'
                          : 'মাঝারি/ভারসাম্যপূর্ণ খসড়া — আইনজীবীর মাধ্যমে যাচাই করুন'}
                      </h3>
                    </div>
                    <span className="text-2xl font-bold font-mono tabular-nums text-rose-800">
                      {contractResult.overall_risk_score}/100
                    </span>
                  </div>

                  <p className="text-sm text-slate-700 leading-relaxed">{contractResult.summary_bn}</p>

                  <div className="space-y-3">
                    <h4 className="text-xs font-bold text-slate-900">চিহ্নিত ধারা ও সহজ বাংলা ব্যাখ্যা:</h4>
                    {contractResult.highlighted_clauses.map((c, idx) => (
                      <div key={idx} className="p-4 bg-white border border-slate-200 rounded-xl space-y-1.5">
                        <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                          <span className="font-semibold text-slate-900">{c.clause_quote}</span>
                          <span>
                            {c.risk_level === 'high'
                              ? 'উচ্চ ঝুঁকি'
                              : c.risk_level === 'medium'
                                ? 'সতর্কতা'
                                : 'ইতিবাচক ধারা'}
                          </span>
                        </div>
                        <p className="text-xs text-slate-700 leading-relaxed">{c.explanation_bn}</p>
                        <p className="text-xs font-medium text-teal-900 pt-1">
                          করণীয়: {c.recommendation_bn}
                        </p>
                      </div>
                    ))}
                  </div>

                  {contractResult.missing_protections_bn.length > 0 && (
                    <div className="p-4 bg-amber-50/70 border border-amber-200 rounded-xl space-y-1.5">
                      <p className="text-xs font-bold text-amber-950">চুক্তিতে যে সুরক্ষাগুলো অনুপস্থিত:</p>
                      {contractResult.missing_protections_bn.map((m, i) => (
                        <p key={i} className="text-xs text-amber-900">
                          • {m}
                        </p>
                      ))}
                    </div>
                  )}

                  <p className="text-xs text-slate-500 pt-2 border-t border-slate-200">
                    <strong>ডিসক্লেইমার:</strong> {contractResult.disclaimer}
                  </p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* SUB-TAB 3: CONSENT-BASED INVESTEE TRUST PORTAL (/trustProfiles, /verifiedBadges, /shareLinks) */}
        {subTab === 'trust_portal' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 pt-6">
            {/* Left: Verify Badge by Direct Token Lookup & View Profiles */}
            <div className="lg:col-span-7 space-y-5">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  স্বেচ্ছা ভেরিফিকেশন পোর্টাল (`trustProfiles`, `verifiedBadges` ও `shareLinks`)
                </h2>
                <p className="text-xs text-slate-600 mt-1">
                  সিকিউরিটি রুল অনুযায়ী <code>verifiedBadges</code> কালেকশন কেউ একসাথে লিস্ট (scrape) করতে পারে না — শুধুমাত্র নির্দিষ্ট টোকেন বা ব্যাজ আইডি জানলে <code>get</code> করে দেখা যায়।
                </p>
              </div>

              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                <input
                  type="text"
                  value={tokenSearch}
                  onChange={(e) => setTokenSearch(e.target.value)}
                  placeholder="শেয়ার টোকেন (যেমন: TR-BARAKA-2026) বা প্রতিষ্ঠানের নাম দিয়ে যাচাই করুন..."
                  className="w-full min-h-[44px] pl-10 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-700 focus:bg-white"
                />
              </div>

              <div className="space-y-4">
                {filteredProfiles.map((tp) => (
                  <div
                    key={tp.id}
                    className="p-5 bg-slate-50 border border-slate-200 rounded-xl space-y-3"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <h3 className="text-base font-bold text-slate-900">{tp.businessName}</h3>
                        <p className="text-xs text-slate-600 mt-0.5">{tp.headline}</p>
                        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mt-1">
                          <span>স্ট্যাটাস: {tp.status}</span>
                          <span aria-hidden="true">·</span>
                          <span>{tp.updatedAtLabel}</span>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 text-xs font-semibold">
                        {tp.status === 'verified' ? (
                          <span className="text-emerald-800 flex items-center gap-1">
                            <CheckCircle2 className="w-4 h-4 text-emerald-700" />
                            <span>Verified (মেয়াদ: {tp.badgeExpiresAt})</span>
                          </span>
                        ) : tp.status === 'in_review' ? (
                          <span className="text-amber-800 flex items-center gap-1">
                            <AlertTriangle className="w-4 h-4 text-amber-700" />
                            <span>রিভিউ প্রক্রিয়াধীন (`in_review`)</span>
                          </span>
                        ) : (
                          <span className="text-slate-700">খসড়া (`draft`)</span>
                        )}
                      </div>
                    </div>

                    <div className="text-xs text-slate-700 space-y-1">
                      <p className="font-semibold text-slate-900">স্ব-আপলোডকৃত নথির তালিকা (`docs`):</p>
                      <p>{tp.docs.join(' · ')}</p>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-200/80 text-xs">
                      <div className="flex items-center gap-2">
                        <span className="text-slate-500">শেয়ার লিংক টোকেন:</span>
                        <code className="font-mono font-semibold text-slate-900">{tp.shareToken}</code>
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard?.writeText(tp.shareToken);
                            setCopiedToken(tp.id);
                            setTimeout(() => setCopiedToken(null), 2000);
                          }}
                          className="text-teal-800 hover:underline flex items-center gap-1"
                        >
                          {copiedToken === tp.id ? (
                            <>
                              <Check className="w-3.5 h-3.5" />
                              <span>কপি হয়েছে</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3.5 h-3.5" />
                              <span>কপি</span>
                            </>
                          )}
                        </button>
                      </div>

                      <div className="flex items-center gap-3">
                        {tp.status === 'draft' && (
                          <button
                            type="button"
                            onClick={() => onSubmitDraftForReview(tp.id)}
                            className="text-teal-800 hover:underline flex items-center gap-1 font-semibold cursor-pointer"
                          >
                            <Send className="w-3.5 h-3.5" />
                            <span>রিভিউতে পাঠান (`in_review`)</span>
                          </button>
                        )}
                        {isModerator && tp.status === 'in_review' && onModeratorVerifyProfile && (
                          <button
                            type="button"
                            onClick={() => onModeratorVerifyProfile(tp)}
                            className="text-emerald-800 hover:underline flex items-center gap-1 font-semibold cursor-pointer"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>ভেরিফাই ও ব্যাজ ইস্যু করুন (`verifiedBadges`)</span>
                          </button>
                        )}
                        {(tp.investeeId === currentUserId || tp.id.startsWith('tp_')) && (
                          <button
                            type="button"
                            onClick={() => onDeleteTrustProfile(tp.id)}
                            className="text-rose-700 hover:underline flex items-center gap-1 font-medium cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>তথ্য মুছুন</span>
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Right: Create New Draft Trust Profile (/trustProfiles/{pid}) */}
            <div className="lg:col-span-5">
              <form
                onSubmit={handleSubmitTrustProfile}
                className="p-6 bg-slate-50 border border-slate-200 rounded-2xl space-y-4"
              >
                <div className="flex items-center gap-2">
                  <UserCheck className="w-5 h-5 text-teal-800" />
                  <h3 className="text-base font-bold text-slate-900">
                    উদ্যোক্তা হিসেবে স্বেচ্ছা ভেরিফিকেশন খসড়া তৈরি (`status: draft`)
                  </h3>
                </div>

                <div>
                  <label htmlFor="tp-business-name" className="block text-xs font-semibold text-slate-800 mb-1">
                    প্রতিষ্ঠানের নাম (`businessName`) *
                  </label>
                  <input
                    id="tp-business-name"
                    type="text"
                    value={businessName}
                    onChange={(e) => setBusinessName(e.target.value)}
                    placeholder="যেমন: আলফা অ্যাগ্রো অ্যান্ড ফুডস লিমিটেড"
                    className="w-full min-h-[42px] px-3.5 py-2 bg-white border border-slate-200 rounded-xl text-sm"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label htmlFor="tp-headline" className="block text-xs font-semibold text-slate-800">
                      সংক্ষিপ্ত পরিচিতি ও নিবন্ধন শিরোনাম (`headline`, সর্বোচ্চ ২০০ অক্ষর) *
                    </label>
                    <span className="text-[11px] font-mono tabular-nums text-slate-500">
                      {headline.trim().length}/200
                    </span>
                  </div>
                  <input
                    id="tp-headline"
                    type="text"
                    value={headline}
                    onChange={(e) => setHeadline(e.target.value)}
                    placeholder="যেমন: RJSC প্রাইভেট লিমিটেড কোম্পানি (C-194*** / 2024)"
                    className="w-full min-h-[42px] px-3.5 py-2 bg-white border border-slate-200 rounded-xl text-xs"
                  />
                </div>

                <div>
                  <label htmlFor="tp-doc-summary" className="block text-xs font-semibold text-slate-800 mb-1">
                    দাখিলকৃত নথির তালিকা (`docs[]`, কমা দিয়ে লিখুন) *
                  </label>
                  <textarea
                    id="tp-doc-summary"
                    rows={3}
                    value={docInputText}
                    onChange={(e) => setDocInputText(e.target.value)}
                    placeholder="যেমন: RJSC সার্টিফিকেট, ৬ মাসের কোম্পানি ব্যাংক স্টেটমেন্ট, ২ জন বিনিয়োগকারীর রেফারেন্স"
                    className="w-full p-3 bg-white border border-slate-200 rounded-xl text-xs"
                  />
                </div>

                <label className="flex items-start gap-2.5 cursor-pointer pt-1">
                  <input
                    type="checkbox"
                    checked={consentGiven}
                    onChange={(e) => setConsentGiven(e.target.checked)}
                    className="mt-1 w-4 h-4 accent-teal-800 rounded shrink-0"
                  />
                  <span className="text-xs text-slate-700 leading-relaxed">
                    <strong>স্পষ্ট সম্মতি (PRD §10):</strong> আমি স্বেচ্ছায় এই তথ্য প্রদান করছি। শুধুমাত্র আমার প্রদত্ত তথ্যের সারাংশ শেয়ারযোগ্য লিংকে (`shareLinks`) দেখা যাবে এবং আমি যেকোনো সময় আমার সব তথ্য মুছে ফেলার অধিকার রাখি।
                  </span>
                </label>

                {portalError && <p className="text-xs text-rose-700 font-medium">{portalError}</p>}
                {portalMsg && <p className="text-xs text-emerald-800 font-medium">{portalMsg}</p>}

                <button
                  type="submit"
                  className="w-full min-h-[44px] px-4 py-2.5 bg-teal-800 hover:bg-teal-900 text-white text-xs font-semibold rounded-xl transition-colors cursor-pointer"
                >
                  ট্রাস্ট প্রোফাইল খসড়া তৈরি করুন
                </button>
              </form>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
