import React, { useState } from 'react';
import {
  Search,
  FileWarning,
  ShieldAlert,
  Scale,
  CheckCircle2,
  AlertTriangle,
  X,
  ShieldCheck,
} from 'lucide-react';
import {
  normalizeIdentifier,
  maskIdentifierDisplay,
  MANDATORY_DISCLAIMER,
} from '../utils/scamEngine';
import type { SeedReportItem } from '../data/seedData';

interface ReportsDatabaseModuleProps {
  reports: SeedReportItem[];
  mySubmissions: SeedReportItem[];
  isModerator: boolean;
  prefillIdentifier?: string;
  prefillDescription?: string;
  onAddReportSubmission: (newReport: {
    category: 'investment' | 'ecommerce' | 'mfs' | 'crypto' | 'job' | 'other';
    identifierType: 'phone' | 'facebook_page' | 'wallet' | 'url' | 'other';
    rawIdentifier: string;
    description: string;
    evidence: string[];
  }) => Promise<void>;
  onModeratorPublishSubmission: (submission: SeedReportItem) => Promise<void>;
  onSubmitDispute: (reportId: string, responderContact: string, statement: string) => Promise<void>;
}

export const ReportsDatabaseModule: React.FC<ReportsDatabaseModuleProps> = ({
  reports,
  mySubmissions,
  isModerator,
  prefillIdentifier = '',
  prefillDescription = '',
  onAddReportSubmission,
  onModeratorPublishSubmission,
  onSubmitDispute,
}) => {
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [categoryFilter, setCategoryFilter] = useState<
    'all' | 'mfs' | 'investment' | 'ecommerce' | 'crypto' | 'job'
  >('all');

  // New Report Submission Form state (/reportSubmissions/{uid}_{identifierHash})
  const [category, setCategory] = useState<
    'investment' | 'ecommerce' | 'mfs' | 'crypto' | 'job' | 'other'
  >('mfs');
  const [identifierType, setIdentifierType] = useState<
    'phone' | 'facebook_page' | 'wallet' | 'url' | 'other'
  >('phone');
  const [rawIdentifier, setRawIdentifier] = useState<string>(prefillIdentifier);
  const [description, setDescription] = useState<string>(prefillDescription);
  const [trxId, setTrxId] = useState<string>('');
  const [evidenceSummary, setEvidenceSummary] = useState<string>('');
  const [formError, setFormError] = useState<string | null>(null);
  const [formSuccess, setFormSuccess] = useState<string | null>(null);

  // Dispute / Appeal Modal state (/disputes/{did})
  const [disputingReport, setDisputingReport] = useState<SeedReportItem | null>(null);
  const [responderContact, setResponderContact] = useState<string>('');
  const [disputeStatement, setDisputeStatement] = useState<string>('');
  const [disputeError, setDisputeError] = useState<string | null>(null);

  const filteredReports = reports.filter((r) => {
    if (categoryFilter !== 'all' && r.category !== categoryFilter) {
      return false;
    }
    if (!searchQuery.trim()) return true;
    const normQ = normalizeIdentifier(searchQuery);
    const rawQ = searchQuery.trim().toLowerCase();
    return (
      (normQ && r.identifierHash.toLowerCase().includes(normQ)) ||
      r.identifierDisplay.toLowerCase().includes(rawQ) ||
      r.description.toLowerCase().includes(rawQ) ||
      r.trxId.toLowerCase().includes(rawQ)
    );
  });

  const handleReportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setFormSuccess(null);

    if (!rawIdentifier.trim() || rawIdentifier.trim().length < 3) {
      setFormError('অনুগ্রহ করে অভিযুক্ত নম্বর, পেজ লিংক বা ওয়ালেট অ্যাড্রেস সঠিকভাবে লিখুন।');
      return;
    }
    if (!trxId.trim() || trxId.trim().length < 3) {
      setFormError(
        'প্রমাণ ছাড়া কোনো রিপোর্ট গ্রহণ করা হয় না — অনুগ্রহ করে ট্রানজেকশন আইডি (TrxID) বা রিসিট নম্বর দিন।'
      );
      return;
    }
    if (!evidenceSummary.trim() || evidenceSummary.trim().length < 3) {
      setFormError('অনুগ্রহ করে সংযুক্ত প্রমাণের বিবরণ দিন (যেমন: বিকাশ স্টেটমেন্ট স্ক্রিনশট বা চ্যাট লগ)।');
      return;
    }
    // Security rules mandate: description.size() >= 30 && description.size() <= 2000
    const cleanDesc = description.trim();
    if (cleanDesc.length < 30 || cleanDesc.length > 2000) {
      setFormError(
        `ঘটনার বিবরণ ন্যূনতম ৩০ অক্ষর এবং সর্বোচ্চ ২০০০ অক্ষরের মধ্যে হতে হবে (বর্তমানে ${cleanDesc.length} অক্ষর)।`
      );
      return;
    }

    const evidenceList = [
      `TrxID: ${trxId.trim().slice(0, 100)}`,
      evidenceSummary.trim().slice(0, 300),
    ];

    await onAddReportSubmission({
      category,
      identifierType,
      rawIdentifier: rawIdentifier.trim(),
      description: cleanDesc,
      evidence: evidenceList,
    });

    const masked = maskIdentifierDisplay(rawIdentifier.trim(), identifierType);
    setRawIdentifier('');
    setDescription('');
    setTrxId('');
    setEvidenceSummary('');
    setFormSuccess(
      `আপনার রিপোর্টটি (${masked}) প্রাইভেট সাবমিশন কিউতে (status: 'pending') জমা হয়েছে। মডারেটর যাচাই শেষে রিপোর্টার আইডি গোপন রেখে পাবলিক ডাটাবেসে প্রকাশ করবেন।`
    );
  };

  const handleDisputeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!disputingReport) return;
    setDisputeError(null);

    const cleanContact = responderContact.trim();
    const cleanStatement = disputeStatement.trim();

    if (!cleanContact || cleanContact.length < 3 || cleanContact.length > 200) {
      setDisputeError('অনুগ্রহ করে যোগাযোগের মাধ্যম ও প্রমাণের রেফারেন্স (৩–২০০ অক্ষর) লিখুন।');
      return;
    }
    // Security rules mandate: statement.size() >= 20 && statement.size() <= 2000
    if (cleanStatement.length < 20 || cleanStatement.length > 2000) {
      setDisputeError(
        `আপনার জবাব বা আপিলের বিবরণ ন্যূনতম ২০ অক্ষর এবং সর্বোচ্চ ২০০০ অক্ষরের মধ্যে হতে হবে (বর্তমানে ${cleanStatement.length} অক্ষর)।`
      );
      return;
    }

    await onSubmitDispute(disputingReport.id, cleanContact, cleanStatement);
    setResponderContact('');
    setDisputeStatement('');
    setDisputingReport(null);
  };

  return (
    <div className="space-y-8">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Column: Published Public Reports (/publicReports) & Pending Queue (7 cols) */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 shadow-xs space-y-6">
          <div className="pb-5 border-b border-slate-100">
            <p className="text-xs font-medium text-teal-800">
              মডিউল ৪ · ক্রাউডসোর্সড প্রমাণভিত্তিক রিপোর্ট ডাটাবেস (`publicReports` ও `reportSubmissions`)
            </p>
            <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 mt-1">
              টাকা পাঠানোর আগে নম্বর, পেজ বা ওয়ালেটের বিরুদ্ধে অভিযোগ খুঁজুন
            </h1>
            <p className="text-xs text-slate-600 mt-1.5">
              প্রকাশ নীতি: রিপোর্টারের জমা দেওয়া রিপোর্ট প্রথমে প্রাইভেট <code>reportSubmissions</code> কালেকশনে (status: pending) যায়। মডারেটর যাচাই করার পর রিপোর্টারের আইডি বাদ দিয়ে <code>publicReports</code>-এ প্রকাশিত হয়।
            </p>
          </div>

          {/* Search Input */}
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-4 top-3.5" />
            <input
              type="text"
              aria-label="অভিযুক্ত নম্বর বা পেজ খুঁজুন"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="নম্বর (যেমন 01711998877), পেজ লিংক বা ওয়ালেট দিয়ে সার্চ করুন..."
              className="w-full min-h-[44px] pl-11 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-700 focus:bg-white font-mono"
            />
          </div>

          {/* Interactive Category Filter Tabs */}
          <div className="flex flex-wrap gap-1.5 p-1.5 bg-slate-100 rounded-xl">
            {[
              { id: 'all', label: 'সব অভিযোগ' },
              { id: 'mfs', label: 'MFS (বিকাশ/নগদ)' },
              { id: 'investment', label: 'ইনভেস্টমেন্ট' },
              { id: 'ecommerce', label: 'ই-কমার্স ও শপ' },
              { id: 'crypto', label: 'USDT / ক্রিপ্টো' },
              { id: 'job', label: 'চাকরি / টাস্ক' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() =>
                  setCategoryFilter(
                    tab.id as 'all' | 'mfs' | 'investment' | 'ecommerce' | 'crypto' | 'job'
                  )
                }
                className={`min-h-[38px] px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                  categoryFilter === tab.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* User's Pending Submissions / Moderator Queue (/reportSubmissions) */}
          {mySubmissions.length > 0 && (
            <div className="p-4 bg-teal-50/60 border border-teal-200 rounded-xl space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-bold text-teal-950">
                  প্রাইভেট সাবমিশন ও মডারেশন কিউ (`reportSubmissions` · {mySubmissions.length}টি)
                </h2>
                <span className="text-xs text-teal-800">
                  শুধুমাত্র রিপোর্টার ও মডারেটর দেখতে পান
                </span>
              </div>
              <div className="space-y-2.5">
                {mySubmissions.map((sub) => (
                  <div
                    key={sub.id}
                    className="p-3.5 bg-white border border-teal-100 rounded-lg flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 text-xs text-slate-600 font-mono">
                        <span className="font-bold text-slate-900">{sub.identifierDisplay}</span>
                        <span aria-hidden="true">·</span>
                        <span>স্ট্যাটাস: {sub.status}</span>
                      </div>
                      <p className="text-xs text-slate-700">{sub.description}</p>
                    </div>
                    {sub.status === 'pending' && isModerator && (
                      <button
                        type="button"
                        onClick={() => onModeratorPublishSubmission(sub)}
                        className="min-h-[38px] px-3 py-1.5 bg-teal-800 hover:bg-teal-900 text-white text-xs font-semibold rounded-lg flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <ShieldCheck className="w-3.5 h-3.5" />
                        <span>পাবলিশ করুন (`publicReports`)</span>
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Public Reports List (/publicReports) */}
          <div className="space-y-4" data-testid="reports-list">
            {filteredReports.length === 0 ? (
              <div className="p-8 text-center bg-slate-50 border border-slate-200 rounded-xl space-y-2">
                <p className="text-sm font-semibold text-slate-800">
                  এই শনাক্তকারীর বিরুদ্ধে কোনো প্রকাশিত অভিযোগ পাওয়া যায়নি।
                </p>
                <p className="text-xs text-slate-500">
                  অভিযোগ না থাকা মানেই শতভাগ নিরাপদ নয় — লেনদেনের আগে অফিসিয়াল চ্যানেলে যাচাই করুন।
                </p>
              </div>
            ) : (
              filteredReports.map((rep) => (
                <article
                  key={rep.id}
                  className="p-5 bg-slate-50 border border-slate-200 rounded-xl space-y-3"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <h2 className="text-base font-bold text-slate-900 font-mono">
                        {rep.identifierDisplay}
                      </h2>
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mt-0.5">
                        <span>{rep.categoryBn}</span>
                        <span aria-hidden="true">·</span>
                        <span>অভিযোগ (প্রমাণসহ)</span>
                        <span aria-hidden="true">·</span>
                        <span>{rep.createdAtLabel}</span>
                      </div>
                    </div>

                    <div className="text-right text-xs font-mono tabular-nums">
                      {rep.reportCount >= 3 ? (
                        <span className="font-bold text-rose-800 flex items-center gap-1">
                          <ShieldAlert className="w-4 h-4 text-rose-700 shrink-0" />
                          <span>একাধিক অভিযোগ ({rep.reportCount}টি রিপোর্ট)</span>
                        </span>
                      ) : (
                        <span className="text-slate-600">মোট অভিযোগ: {rep.reportCount}টি</span>
                      )}
                    </div>
                  </div>

                  <p className="text-sm text-slate-800 leading-relaxed">{rep.description}</p>

                  {rep.disputeNote && (
                    <div className="p-3 bg-amber-50/80 border border-amber-200 rounded-lg text-xs text-amber-950">
                      <strong>অভিযুক্ত পক্ষের জবাব (`disputes` · status: open):</strong> {rep.disputeNote}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-200/80 text-xs text-slate-500">
                    <div className="flex flex-wrap items-center gap-2 font-mono">
                      <span>{rep.evidence?.[0] || `TrxID: ${rep.trxId}`}</span>
                      {rep.evidence?.[1] && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-sans">{rep.evidence[1]}</span>
                        </>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setDisputingReport(rep);
                        setDisputeError(null);
                      }}
                      className="text-teal-800 hover:underline font-semibold flex items-center gap-1 cursor-pointer"
                    >
                      <Scale className="w-3.5 h-3.5" />
                      <span>আপত্তি বা জবাব দিন (Dispute)</span>
                    </button>
                  </div>
                </article>
              ))
            )}
          </div>
        </div>

        {/* Right Column: Submit New Evidence-Backed Report Submission (/reportSubmissions) */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 shadow-xs space-y-5">
          <div className="pb-4 border-b border-slate-100">
            <div className="flex items-center gap-2 text-rose-800">
              <FileWarning className="w-5 h-5" />
              <h2 className="text-lg font-bold text-slate-900">প্রতারিত হয়েছেন? প্রমাণসহ রিপোর্ট করুন</h2>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              সিকিউরিটি রুল অনুযায়ী প্রতিটি ইউজার একটি শনাক্তকারীর বিরুদ্ধে একটিই প্রাইভেট সাবমিশন (<code>uid_identifierHash</code>) জমা দিতে পারেন।
            </p>
          </div>

          <form onSubmit={handleReportSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="report-category" className="block text-xs font-semibold text-slate-800 mb-1">
                  প্রতারণার ধরন (`category`)
                </label>
                <select
                  id="report-category"
                  value={category}
                  onChange={(e) =>
                    setCategory(
                      e.target.value as
                        | 'investment'
                        | 'ecommerce'
                        | 'mfs'
                        | 'crypto'
                        | 'job'
                        | 'other'
                    )
                  }
                  className="w-full min-h-[42px] px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900"
                >
                  <option value="mfs">MFS (বিকাশ / নগদ / রকেট)</option>
                  <option value="investment">ইনভেস্টমেন্ট / ব্যবসা প্রস্তাব</option>
                  <option value="ecommerce">ই-কমার্স / ফেসবুক শপ</option>
                  <option value="crypto">USDT / ক্রিপ্টো ট্রেডিং</option>
                  <option value="job">ভুয়া চাকরি / টেলিগ্রাম টাস্ক</option>
                  <option value="other">অন্যান্য প্রতারণা</option>
                </select>
              </div>

              <div>
                <label htmlFor="report-id-type" className="block text-xs font-semibold text-slate-800 mb-1">
                  শনাক্তকারীর ধরন (`identifierType`)
                </label>
                <select
                  id="report-id-type"
                  value={identifierType}
                  onChange={(e) =>
                    setIdentifierType(
                      e.target.value as 'phone' | 'facebook_page' | 'wallet' | 'url' | 'other'
                    )
                  }
                  className="w-full min-h-[42px] px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900"
                >
                  <option value="phone">মোবাইল নম্বর (phone)</option>
                  <option value="facebook_page">ফেসবুক পেজ (facebook_page)</option>
                  <option value="wallet">ক্রিপ্টো ওয়ালেট (wallet)</option>
                  <option value="url">ওয়েবসাইট লিংক (url)</option>
                  <option value="other">অন্যান্য (other)</option>
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="report-identifier-val" className="block text-xs font-semibold text-slate-800 mb-1">
                অভিযুক্ত নম্বর, পেজ লিংক বা ওয়ালেট অ্যাড্রেস *
              </label>
              <input
                id="report-identifier-val"
                type="text"
                value={rawIdentifier}
                onChange={(e) => setRawIdentifier(e.target.value)}
                placeholder="যেমন: 01711998877 অথবা facebook.com/shop-name"
                className="w-full min-h-[42px] px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm font-mono"
              />
            </div>

            <div>
              <label htmlFor="report-trx-id" className="block text-xs font-semibold text-slate-800 mb-1">
                প্রমাণ ১: লেনদেনের ট্রানজেকশন আইডি (TrxID) / রিসিট নম্বর *
              </label>
              <input
                id="report-trx-id"
                type="text"
                value={trxId}
                onChange={(e) => setTrxId(e.target.value)}
                placeholder="যেমন: BKS991122AA বা STEADFAST-4411"
                className="w-full min-h-[42px] px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm font-mono"
              />
            </div>

            <div>
              <label htmlFor="report-evidence-summary" className="block text-xs font-semibold text-slate-800 mb-1">
                প্রমাণ ২: স্ক্রিনশট বা নথির বিবরণ (সর্বোচ্চ ৩টি প্রমাণ সংযুক্ত করা যায়) *
              </label>
              <input
                id="report-evidence-summary"
                type="text"
                value={evidenceSummary}
                onChange={(e) => setEvidenceSummary(e.target.value)}
                placeholder="যেমন: বিকাশ সেন্ড মানি স্ক্রিনশট ও ইনবক্স চ্যাট রেকর্ড"
                className="w-full min-h-[42px] px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label htmlFor="report-desc" className="block text-xs font-semibold text-slate-800">
                  ঘটনার বিস্তারিত বিবরণ (৩০–২০০০ অক্ষর বাধ্যতামূলক) *
                </label>
                <span className="text-[11px] font-mono tabular-nums text-slate-500">
                  {description.trim().length}/2000 অক্ষর (ন্যূনতম ৩০)
                </span>
              </div>
              <textarea
                id="report-desc"
                rows={4}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="কী প্রতিশ্রুতি দেওয়া হয়েছিল, কবে এবং কীভাবে প্রতারণা হয়েছে তা কমপক্ষে ৩০ অক্ষরে বস্তুনিষ্ঠভাবে লিখুন..."
                className="w-full p-3.5 bg-slate-50 border border-slate-200 rounded-xl text-xs"
              />
            </div>

            {formError && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-800 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 text-rose-700" />
                <span>{formError}</span>
              </div>
            )}

            {formSuccess && (
              <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-900 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-700" />
                <span>{formSuccess}</span>
              </div>
            )}

            <button
              type="submit"
              className="w-full min-h-[46px] px-5 py-2.5 bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold rounded-xl transition-colors cursor-pointer"
            >
              প্রমাণসহ রিপোর্ট সাবমিট করুন
            </button>

            <p className="text-xs text-slate-500 leading-relaxed">
              নীতিমালা (PRD §11): টাকার বিনিময়ে কোনো রিপোর্ট মুছে ফেলা বা ব্যাজ কেনার সুযোগ স্ক্যাম চেক অ্যাপে নেই। তবে ভুল প্রমাণিত হলে আপিলের মাধ্যমে দ্রুত অপসারণ করা হয়।
            </p>
          </form>
        </div>
      </div>

      {/* Dispute / Appeal Dialog Modal (/disputes/{did}) */}
      {disputingReport && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="dispute-modal-title"
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="bg-white border border-slate-200 rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-medium text-teal-800">মানহানি সুরক্ষা ও আত্মপক্ষ সমর্থন (`disputes`)</p>
                <h3 id="dispute-modal-title" className="text-lg font-bold text-slate-900 mt-0.5">
                  অভিযোগের বিরুদ্ধে জবাব বা আপিল জমা দিন ({disputingReport.identifierDisplay})
                </h3>
              </div>
              <button
                type="button"
                aria-label="আপিল উইন্ডো বন্ধ করুন"
                onClick={() => setDisputingReport(null)}
                className="min-h-[36px] min-w-[36px] rounded-lg hover:bg-slate-100 flex items-center justify-center text-slate-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleDisputeSubmit} className="space-y-4">
              <div>
                <label htmlFor="dispute-contact" className="block text-xs font-semibold text-slate-800 mb-1">
                  আপনার যোগাযোগের তথ্য ও ডেলিভারি/রিফান্ড প্রমাণ রেফারেন্স (`responderContact`, সর্বোচ্চ ২০০ অক্ষর) *
                </label>
                <input
                  id="dispute-contact"
                  type="text"
                  value={responderContact}
                  onChange={(e) => setResponderContact(e.target.value)}
                  placeholder="যেমন: 017XXXXXXX, Refund TrxID: BKS112233"
                  className="w-full min-h-[42px] px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label htmlFor="dispute-statement" className="block text-xs font-semibold text-slate-800">
                    আপনার বক্তব্য বা ব্যাখ্যা (`statement`, ২০–২০০০ অক্ষর বাধ্যতামূলক) *
                  </label>
                  <span className="text-[11px] font-mono tabular-nums text-slate-500">
                    {disputeStatement.trim().length}/2000 অক্ষর
                  </span>
                </div>
                <textarea
                  id="dispute-statement"
                  rows={3}
                  value={disputeStatement}
                  onChange={(e) => setDisputeStatement(e.target.value)}
                  placeholder="লেনদেনটি সম্পর্কে আপনার পূর্ণাঙ্গ ব্যাখ্যা কমপক্ষে ২০ অক্ষরে লিখুন..."
                  className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs"
                />
              </div>

              {disputeError && <p className="text-xs text-rose-700 font-medium">{disputeError}</p>}

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setDisputingReport(null)}
                  className="min-h-[42px] px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 rounded-xl"
                >
                  বাতিল করুন
                </button>
                <button
                  type="submit"
                  className="min-h-[42px] px-5 py-2 bg-teal-800 hover:bg-teal-900 text-white text-xs font-semibold rounded-xl cursor-pointer"
                >
                  আপিল জমা দিন (`status: open`)
                </button>
              </div>
            </form>

            <p className="text-xs text-slate-500 border-t border-slate-100 pt-3">{MANDATORY_DISCLAIMER}</p>
          </div>
        </div>
      )}
    </div>
  );
};
