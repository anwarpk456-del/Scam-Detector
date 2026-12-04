import React, { useState } from 'react';
import { motion } from 'motion/react';
import {
  ShieldAlert,
  Building2,
  Umbrella,
  Plane,
  Smartphone,
  CheckCircle2,
  AlertTriangle,
  ExternalLink,
  RefreshCw,
  FileSearch,
  PhoneCall,
  CheckSquare,
  Square,
  Search,
  Database,
  ShieldCheck,
  AlertOctagon,
} from 'lucide-react';
import {
  SECTOR_SHIELD_QUESTIONS,
  evaluateSectorVerification,
  verifyNgoWithMraGuidelines,
  type ShieldSectorType,
  type NgoMraVerificationReport,
} from '../utils/scamEngine';
import { runCheck, type CheckResult } from '../lib/ai';
import { hashIdentifier } from '../lib/identifier';
import {
  saveCheckSummary,
  crossReferenceNgoWarnings,
  type PublicReportDoc,
} from '../lib/db';
import { ResultCard } from './ResultCard';
import { useSubscription } from '../lib/SubscriptionContext';

interface SectorShieldScreenProps {
  currentUserId?: string | null;
  initialSector?: ShieldSectorType;
  onNavigateHash: (hash: string) => void;
}

const SECTOR_TABS: {
  id: ShieldSectorType;
  label: string;
  badge: string;
  authorityBn: string;
  authorityUrl: string;
  icon: React.FC<{ className?: string }>;
  placeholderReg: string;
}[] = [
  {
    id: 'ngo',
    label: 'এনজিও ও ক্ষুদ্রঋণ',
    badge: 'MRA / NGOAB',
    authorityBn: 'মাইক্রোক্রেডিট রেগুলেটরি অথরিটি (MRA)',
    authorityUrl: 'https://mra.gov.bd',
    icon: Building2,
    placeholderReg: 'MRA সনদ নম্বর অথবা এনজিওর নাম লিখুন...',
  },
  {
    id: 'insurance',
    label: 'ইন্স্যুরেন্স ও বীমা',
    badge: 'IDRA (১৬১৩০)',
    authorityBn: 'বীমা উন্নয়ন ও নিয়ন্ত্রণ কর্তৃপক্ষ (IDRA)',
    authorityUrl: 'https://idra.org.bd',
    icon: Umbrella,
    placeholderReg: 'পলিসি নম্বর বা বীমা কোম্পানির নাম লিখুন...',
  },
  {
    id: 'visa',
    label: 'প্রবাসী ভিসা ও চাকরি',
    badge: 'BMET / RL',
    authorityBn: 'জনশক্তি কর্মসংস্থান ও প্রশিক্ষণ ব্যুরো (BMET)',
    authorityUrl: 'https://bmet.gov.bd',
    icon: Plane,
    placeholderReg: 'রিক্রুটিং লাইসেন্স (RL) নম্বর বা এজেন্সির নাম লিখুন...',
  },
  {
    id: 'loan_app',
    label: 'ভুয়া লোন অ্যাপ ও পার্সেল',
    badge: 'Bangladesh Bank',
    authorityBn: 'বাংলাদেশ ব্যাংক (BFIU / ১৬২৩৬)',
    authorityUrl: 'https://bb.org.bd',
    icon: Smartphone,
    placeholderReg: 'লোন অ্যাপের নাম বা কাস্টমস পার্সেল প্রেরকের নম্বর লিখুন...',
  },
];

export const SectorShieldScreen: React.FC<SectorShieldScreenProps> = ({
  currentUserId,
  initialSector = 'ngo',
  onNavigateHash,
}) => {
  const { guardAction } = useSubscription();
  const [activeSector, setActiveSector] = useState<ShieldSectorType>(initialSector);
  const [checkedMap, setCheckedMap] = useState<Record<string, boolean>>({});
  const [regInput, setRegInput] = useState('');
  const [aiOfferText, setAiOfferText] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiResult, setAiResult] = useState<CheckResult | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);

  // Dedicated NGO Verification Module (MRA Guidelines + Community Cross-Reference) state
  const [ngoNameInput, setNgoNameInput] = useState('');
  const [ngoRegNoInput, setNgoRegNoInput] = useState('');
  const [ngoContactInput, setNgoContactInput] = useState('');
  const [ngoDemandsAdvance, setNgoDemandsAdvance] = useState(false);
  const [ngoOnlineOnly, setNgoOnlineOnly] = useState(false);
  const [ngoVerifyLoading, setNgoVerifyLoading] = useState(false);
  const [ngoVerifyError, setNgoVerifyError] = useState<string | null>(null);
  const [ngoReportResult, setNgoReportResult] =
    useState<NgoMraVerificationReport | null>(null);
  const [matchedCommunityReports, setMatchedCommunityReports] = useState<
    PublicReportDoc[]
  >([]);
  const [recentNgoReports, setRecentNgoReports] = useState<PublicReportDoc[]>([]);

  const activeMeta =
    SECTOR_TABS.find((t) => t.id === activeSector) || SECTOR_TABS[0];
  const questions = SECTOR_SHIELD_QUESTIONS[activeSector];
  const evaluation = evaluateSectorVerification(activeSector, checkedMap, regInput);

  const toggleQuestion = (id: string) => {
    setCheckedMap((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleSectorChange = (sector: ShieldSectorType) => {
    setActiveSector(sector);
    setAiResult(null);
    setAiError(null);
  };

  const handleRunNgoVerification = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ngoNameInput.trim() && !ngoRegNoInput.trim() && !ngoContactInput.trim()) {
      return;
    }

    const allowed = await guardAction('sector_check');
    if (!allowed) return;

    setNgoVerifyLoading(true);
    setNgoVerifyError(null);
    try {
      let contactHash: string | null = null;
      const rawContact = ngoContactInput.trim();
      if (rawContact) {
        const isUrlOrPage = /facebook\.com|fb\.com|https?:\/\//i.test(rawContact);
        contactHash = await hashIdentifier(
          isUrlOrPage ? 'facebook_page' : 'phone',
          rawContact
        );
      }

      const crossRef = await crossReferenceNgoWarnings({
        ngoName: ngoNameInput,
        registrationNumber: ngoRegNoInput,
        contactHash,
      });

      const mraReport = verifyNgoWithMraGuidelines({
        ngoName: ngoNameInput,
        registrationNumber: ngoRegNoInput,
        contactIdentifier: rawContact,
        demandsAdvanceMobileMoney: ngoDemandsAdvance,
        onlineOnlyNoBranch: ngoOnlineOnly,
        communityWarningCount: crossRef.matchedCount,
      });

      setNgoReportResult(mraReport);
      setMatchedCommunityReports(crossRef.matchedReports);
      setRecentNgoReports(crossRef.recentNgoSectorReports);

      // Sync with user's real-time check activity history
      const mappedVerdict =
        mraReport.riskScore >= 65
          ? 'scam'
          : mraReport.riskScore >= 38
            ? 'suspicious'
            : 'low_risk';
      await saveCheckSummary(currentUserId, 'ngo', mappedVerdict, mraReport.riskScore);
    } catch {
      setNgoVerifyError('এনজিও যাচাই করতে সাময়িক সমস্যা হয়েছে। অনুগ্রহ করে আবার চেষ্টা করুন।');
    } finally {
      setNgoVerifyLoading(false);
    }
  };

  const handleRunSectorAi = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!aiOfferText.trim()) return;
    const allowed = await guardAction('sector_check');
    if (!allowed) return;
    setAiLoading(true);
    setAiError(null);
    try {
      const fullInput = regInput.trim()
        ? `[নিবন্ধন/লাইসেন্স তথ্য: ${regInput.trim()}]\n${aiOfferText.trim()}`
        : aiOfferText.trim();
      const res = await runCheck(activeSector, fullInput);
      setAiResult(res);
      await saveCheckSummary(currentUserId, activeSector, res.verdict, res.risk_score);
    } catch {
      setAiError('বিশ্লেষণ করতে সাময়িক সমস্যা হয়েছে। অনুগ্রহ করে আবার চেষ্টা করুন।');
    } finally {
      setAiLoading(false);
    }
  };

  const scoreBadgeStyle =
    evaluation.level === 'high'
      ? 'bg-[#FDECEC] text-[#B42318] border-[#F9CECE]'
      : evaluation.level === 'medium'
        ? 'bg-[#FFF4E5] text-[#B54708] border-[#FCD9B6]'
        : 'bg-[#E8F7EE] text-[#067647] border-[#BDE5CE]';

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22 }}
      className="space-y-6"
      data-testid="sector-shield-screen"
    >
      {/* Header Banner */}
      <div className="card-soft p-5 sm:p-7 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5 max-w-2xl">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md bg-[#EEF2FF] text-[#3B5BDB] text-xs font-semibold border border-[#D8E2FF]">
              <ShieldAlert className="w-3.5 h-3.5" />
              <span>বাংলাদেশ ও গ্লোবাল সেক্টর ভেরিফিকেশন শিল্ড</span>
            </span>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
              এনজিও, ইন্স্যুরেন্স, ভিসা ও লোন অ্যাপ যাচাই হাব
            </h1>
            <p className="text-sm text-[#667085] leading-relaxed">
              ভুয়া এনজিওর অগ্রিম সঞ্চয় ফাঁদ, ইন্স্যুরেন্স বোনাস কল, দালালের ভুয়া প্রবাসী ভিসা এবং ব্ল্যাকমেইল লোন অ্যাপ থেকে বাঁচতে সরকারি রেগুলেটরি মানদণ্ডে তাৎক্ষণিক পরীক্ষা করুন।
            </p>
          </div>

          <a
            href="#/emergency"
            onClick={(e) => {
              e.preventDefault();
              onNavigateHash('#/emergency');
            }}
            className="min-h-[42px] px-4 py-2 rounded-xl bg-[#FDECEC] text-[#B42318] border border-[#F9CECE] text-xs font-semibold inline-flex items-center gap-2 hover:opacity-90 transition-opacity shrink-0"
          >
            <PhoneCall className="w-4 h-4" />
            <span>প্রতারিত হলে জিডি ড্রাফট ও হেল্পলাইন</span>
          </a>
        </div>

        {/* 4 Sector Selector Cards */}
        <div
          role="tablist"
          aria-label="সেক্টর নির্বাচন"
          className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 pt-1"
        >
          {SECTOR_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeSector === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => handleSectorChange(tab.id)}
                className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between gap-2 ${
                  active
                    ? 'bg-[#EEF2FF] border-[#5B7CFA] text-[#1B2430] shadow-xs'
                    : 'surface-subtle border-[#E6E8EC] text-[#667085] hover:border-[#5B7CFA]/50'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div
                    className={`w-8 h-8 rounded-lg flex items-center justify-center ${
                      active
                        ? 'bg-[#5B7CFA] text-white'
                        : 'bg-[#FFFFFF] text-[#5B7CFA] border border-[#E6E8EC]'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                  </div>
                  <span className="text-[10px] font-mono font-semibold px-2 py-0.5 rounded bg-[#FFFFFF] border border-[#E6E8EC] text-[#475467]">
                    {tab.badge}
                  </span>
                </div>
                <div>
                  <p className="text-xs sm:text-sm font-bold text-[#1B2430]">{tab.label}</p>
                  <p className="text-[11px] text-[#667085] truncate">{tab.authorityBn}</p>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* DEDICATED NGO VERIFICATION MODULE (MRA Guidelines + Community Warning Cross-Reference) */}
      {activeSector === 'ngo' && (
        <div
          data-testid="ngo-verification-module"
          className="card-soft p-5 sm:p-7 space-y-6 border border-blue-500/30"
        >
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#E6E8EC] pb-4">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded bg-[#EEF2FF] text-[#3B5BDB] text-xs font-bold">
                  <Building2 className="w-3.5 h-3.5" />
                  <span>NGO Verification Module (MRA)</span>
                </span>
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded bg-[#E8F7EE] text-[#067647] text-[11px] font-semibold">
                  <Database className="w-3 h-3" />
                  <span>কমিউনিটি সতর্কতা ক্রস-রেফারেন্স যুক্ত</span>
                </span>
              </div>
              <h2 className="text-lg sm:text-xl font-bold text-[#1B2430] pt-1">
                এনজিওর নাম ও MRA নিবন্ধন নম্বর যাচাই এবং কমিউনিটি সতর্কতা ক্রস-রেফারেন্স
              </h2>
              <p className="text-xs sm:text-sm text-[#667085]">
                এনজিওর নাম, মাইক্রোক্রেডিট রেগুলেটরি অথরিটি (MRA) সনদ নম্বর এবং এজেন্টের নম্বর/পেজ লিখে MRA বিধিমালা ও কমিউনিটি রিপোর্ট ডাটাবেসের সাথে মিলিয়ে দেখুন।
              </p>
            </div>

            <a
              href="https://mra.gov.bd"
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[38px] px-3.5 py-1.5 rounded-xl surface-subtle border border-[#E6E8EC] hover:border-[#5B7CFA] text-xs font-semibold text-[#1B2430] inline-flex items-center gap-1.5 shrink-0"
            >
              <span>MRA পোর্টাল (mra.gov.bd)</span>
              <ExternalLink className="w-3.5 h-3.5 text-[#5B7CFA]" />
            </a>
          </div>

          <form onSubmit={handleRunNgoVerification} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label
                  htmlFor="ngo-verify-name"
                  className="block text-xs font-semibold text-[#1B2430] mb-1"
                >
                  এনজিও বা ক্ষুদ্রঋণ প্রতিষ্ঠানের নাম *
                </label>
                <input
                  id="ngo-verify-name"
                  data-testid="ngo-verify-name-input"
                  type="text"
                  value={ngoNameInput}
                  onChange={(e) => setNgoNameInput(e.target.value)}
                  placeholder="যেমন: ব্র্যাক, আশা, টিএমএসএস বা প্রস্তাবিত এনজিওর নাম"
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-[#E6E8EC] bg-[#FFFFFF] text-sm text-[#1B2430] focus:outline-none focus:ring-2 focus:ring-[#5B7CFA]"
                />
              </div>

              <div>
                <label
                  htmlFor="ngo-verify-reg"
                  className="block text-xs font-semibold text-[#1B2430] mb-1"
                >
                  MRA সনদ বা নিবন্ধন নম্বর
                </label>
                <input
                  id="ngo-verify-reg"
                  data-testid="ngo-verify-reg-input"
                  type="text"
                  value={ngoRegNoInput}
                  onChange={(e) => setNgoRegNoInput(e.target.value)}
                  placeholder="যেমন: 00002-00064-00018 বা MRA নম্বর"
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-[#E6E8EC] bg-[#FFFFFF] text-sm text-[#1B2430] font-mono focus:outline-none focus:ring-2 focus:ring-[#5B7CFA]"
                />
              </div>

              <div>
                <label
                  htmlFor="ngo-verify-contact"
                  className="block text-xs font-semibold text-[#1B2430] mb-1"
                >
                  ফিল্ড অফিসারের নম্বর / ফেসবুক পেজ (ঐচ্ছিক)
                </label>
                <input
                  id="ngo-verify-contact"
                  data-testid="ngo-verify-contact-input"
                  type="text"
                  value={ngoContactInput}
                  onChange={(e) => setNgoContactInput(e.target.value)}
                  placeholder="যেমন: 017XXXXXXXX বা facebook.com/..."
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-[#E6E8EC] bg-[#FFFFFF] text-sm text-[#1B2430] focus:outline-none focus:ring-2 focus:ring-[#5B7CFA]"
                />
              </div>
            </div>

            {/* MRA Quick Behavior Toggles */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="p-3.5 rounded-xl surface-subtle border border-[#E6E8EC] flex items-start gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={ngoDemandsAdvance}
                  onChange={(e) => setNgoDemandsAdvance(e.target.checked)}
                  data-testid="ngo-advance-fee-checkbox"
                  className="mt-1 w-4 h-4 accent-[#B42318] rounded shrink-0"
                />
                <div>
                  <p className="text-xs sm:text-sm font-semibold text-[#1B2430]">
                    ঋণ ছাড়ের আগে বিকাশ/নগদে সঞ্চয় জামানত বা বীমা ফি চাচ্ছে
                  </p>
                  <p className="text-[11px] text-[#667085]">
                    MRA গাইডলাইন অনুযায়ী লোন বিতরণের পূর্বে মোবাইল ব্যাংকিংয়ে ফি নেওয়া নিষিদ্ধ
                  </p>
                </div>
              </label>

              <label className="p-3.5 rounded-xl surface-subtle border border-[#E6E8EC] flex items-start gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={ngoOnlineOnly}
                  onChange={(e) => setNgoOnlineOnly(e.target.checked)}
                  data-testid="ngo-online-only-checkbox"
                  className="mt-1 w-4 h-4 accent-[#B42318] rounded shrink-0"
                />
                <div>
                  <p className="text-xs sm:text-sm font-semibold text-[#1B2430]">
                    এলাকায় স্থায়ী শাখা অফিস নেই (শুধু ফেসবুক/হোয়াটসঅ্যাপে যোগাযোগ)
                  </p>
                  <p className="text-[11px] text-[#667085]">
                    অনুমোদিত ক্ষুদ্রঋণ প্রতিষ্ঠানের মাঠ পর্যায়ে নিবন্ধিত শাখা ও পাসবই থাকে
                  </p>
                </div>
              </label>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <p className="text-xs text-[#667085]">
                যাচাই বাটনে ক্লিক করলে MRA গাইডলাইন ইঞ্জিন এবং ফায়ারস্টোর কমিউনিটি রিপোর্ট একসাথে চেক হবে।
              </p>
              <button
                type="submit"
                disabled={
                  ngoVerifyLoading ||
                  (!ngoNameInput.trim() && !ngoRegNoInput.trim() && !ngoContactInput.trim())
                }
                data-testid="ngo-verify-submit-btn"
                className="min-h-[46px] px-6 py-2.5 rounded-xl bg-[#5B7CFA] hover:bg-[#4A6AE8] disabled:bg-[#E6E8EC] disabled:text-[#667085] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2 cursor-pointer disabled:cursor-not-allowed transition-all"
              >
                {ngoVerifyLoading ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>MRA ও কমিউনিটি ডাটাবেস যাচাই হচ্ছে...</span>
                  </>
                ) : (
                  <>
                    <Search className="w-4 h-4" />
                    <span>MRA গাইডলাইন ও কমিউনিটি সতর্কতা যাচাই করুন</span>
                  </>
                )}
              </button>
            </div>
            {ngoVerifyError && (
              <p className="text-xs font-semibold text-[#B42318] bg-[#FDECEC] p-3 rounded-lg">
                {ngoVerifyError}
              </p>
            )}
          </form>

          {/* NGO Verification & Community Cross-Reference Output */}
          {ngoReportResult && (
            <motion.div
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              data-testid="ngo-verification-result"
              className="pt-4 border-t border-[#E6E8EC] space-y-5"
            >
              {/* Status Summary Banner */}
              <div
                className={`p-4 sm:p-5 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                  ngoReportResult.status === 'impersonation_or_high_risk'
                    ? 'bg-[#FDECEC] border-[#F9CECE] text-[#B42318]'
                    : ngoReportResult.status === 'mra_compliant_verify_branch'
                      ? 'bg-[#E8F7EE] border-[#BDE5CE] text-[#067647]'
                      : 'bg-[#FFF4E5] border-[#FCD9B6] text-[#B54708]'
                }`}
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="px-2.5 py-0.5 rounded-full bg-[#FFFFFF] text-xs font-bold">
                      {ngoReportResult.statusBadgeBn}
                    </span>
                    <span className="text-xs font-mono font-semibold">
                      {ngoReportResult.mraFormatStatusBn}
                    </span>
                  </div>
                  <p className="text-sm sm:text-base font-bold pt-0.5">
                    {ngoReportResult.matchedKnownNgoBn
                      ? `শনাক্তকৃত নিবন্ধিত নাম: ${ngoReportResult.matchedKnownNgoBn}`
                      : `যাচাইকৃত নাম/সনদ: ${ngoNameInput || ngoRegNoInput}`}
                  </p>
                  <p className="text-xs opacity-90">
                    {ngoReportResult.communityWarningSummaryBn}
                  </p>
                </div>

                <div className="text-left sm:text-right shrink-0">
                  <span className="text-[11px] uppercase tracking-wider block opacity-80">
                    MRA ঝুঁকি স্কোর
                  </span>
                  <span className="text-2xl sm:text-3xl font-bold font-mono tabular-nums">
                    {ngoReportResult.riskScore}/১০০
                  </span>
                </div>
              </div>

              {/* Impersonation / Clone Alert if a known NGO name is used in a scam */}
              {ngoReportResult.cloningAlertBn && (
                <div className="p-4 rounded-xl bg-[#FDECEC] border-2 border-[#B42318]/40 flex items-start gap-3">
                  <AlertOctagon className="w-5 h-5 text-[#B42318] shrink-0 mt-0.5" />
                  <p className="text-xs sm:text-sm font-bold text-[#B42318] leading-relaxed">
                    {ngoReportResult.cloningAlertBn}
                  </p>
                </div>
              )}

              {/* 2-Column Breakdown: Left = 5 MRA Guideline Checks | Right = Community Warnings Cross-Reference */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                <div className="lg:col-span-7 space-y-3">
                  <h3 className="text-sm font-bold text-[#1B2430] flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-[#5B7CFA]" />
                    <span>MRA (মাইক্রোক্রেডিট রেগুলেটরি অথরিটি) ৫-দফা বিধিমালা যাচাই</span>
                  </h3>
                  <div className="space-y-2.5">
                    {ngoReportResult.mraGuidelineChecks.map((chk) => {
                      const badgeStyle =
                        chk.status === 'pass'
                          ? 'bg-[#E8F7EE] text-[#067647] border-[#BDE5CE]'
                          : chk.status === 'fail'
                            ? 'bg-[#FDECEC] text-[#B42318] border-[#F9CECE]'
                            : 'bg-[#FFF4E5] text-[#B54708] border-[#FCD9B6]';
                      const labelText =
                        chk.status === 'pass'
                          ? 'সামঞ্জস্যপূর্ণ'
                          : chk.status === 'fail'
                            ? 'লঙ্ঘন / ঝুঁকি'
                            : 'যাচাই প্রয়োজন';

                      return (
                        <div
                          key={chk.id}
                          className="p-3.5 rounded-xl surface-subtle border border-[#E6E8EC] space-y-1"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold text-[#1B2430]">
                              {chk.titleBn}
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded text-[10px] font-bold border ${badgeStyle}`}
                            >
                              {labelText}
                            </span>
                          </div>
                          <p className="text-xs text-[#667085] leading-relaxed">
                            {chk.detailBn}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Right: Community Warnings Cross-Reference */}
                <div className="lg:col-span-5 space-y-3 flex flex-col justify-between">
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-sm font-bold text-[#1B2430] flex items-center gap-2">
                        <Database className="w-4 h-4 text-[#B42318]" />
                        <span>কমিউনিটি সতর্কতা ক্রস-রেফারেন্স</span>
                      </h3>
                      <span className="px-2 py-0.5 rounded bg-[#EEF2FF] text-[#5B7CFA] text-[11px] font-mono font-semibold">
                        ম্যাচ: {matchedCommunityReports.length}টি
                      </span>
                    </div>

                    {matchedCommunityReports.length > 0 ? (
                      <div className="space-y-2.5">
                        <p className="text-xs font-semibold text-[#B42318]">
                          এই এনজিও নাম বা নম্বরের সাথে সরাসরি মিলে যাওয়া কমিউনিটি অভিযোগ:
                        </p>
                        {matchedCommunityReports.map((rep) => (
                          <div
                            key={rep.id}
                            className="p-3 rounded-xl bg-[#FDECEC]/60 border border-[#F9CECE] space-y-1"
                          >
                            <div className="flex items-center justify-between text-[11px]">
                              <span className="font-mono font-bold text-[#B42318]">
                                {rep.identifierDisplay}
                              </span>
                              <span className="text-[#B42318] font-semibold">
                                এনজিও অভিযোগ
                              </span>
                            </div>
                            <p className="text-xs text-[#1B2430] leading-relaxed">
                              {rep.description}
                            </p>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="p-4 rounded-xl surface-subtle border border-[#E6E8EC] space-y-2">
                        <p className="text-xs font-semibold text-[#1B2430]">
                          প্রদত্ত নাম বা নম্বরের বিরুদ্ধে এখনো প্রত্যক্ষ কমিউনিটি রিপোর্ট জমা পড়েনি।
                        </p>
                        <p className="text-[11px] text-[#667085] leading-relaxed">
                          প্রতারকরা প্রতিদিন নতুন নতুন বিকাশ নম্বর ও ফেসবুক পেজ খোলে। তাই রিপোর্ট না থাকলেও অগ্রিম টাকা পাঠাবেন না।
                        </p>
                      </div>
                    )}

                    {recentNgoReports.length > 0 && matchedCommunityReports.length === 0 && (
                      <div className="space-y-2 pt-1">
                        <p className="text-xs font-bold text-[#667085]">
                          এনজিও ক্যাটাগরির সাম্প্রতিক কমিউনিটি সতর্কতা:
                        </p>
                        {recentNgoReports.slice(0, 2).map((rep) => (
                          <div
                            key={rep.id}
                            className="p-3 rounded-xl surface-subtle border border-[#E6E8EC] space-y-1"
                          >
                            <span className="text-[11px] font-mono font-bold text-[#5B7CFA]">
                              {rep.identifierDisplay}
                            </span>
                            <p className="text-xs text-[#1B2430] line-clamp-2">
                              {rep.description}
                            </p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Recommended Actions & Report Button */}
                  <div className="p-4 rounded-xl bg-[#EEF2FF]/60 border border-[#5B7CFA]/20 space-y-2.5">
                    <p className="text-xs font-bold text-[#1B2430]">করণীয় নির্দেশনা:</p>
                    <ul className="space-y-1 text-xs text-[#1B2430]">
                      {ngoReportResult.recommendedActionsBn.map((act, i) => (
                        <li key={i}>• {act}</li>
                      ))}
                    </ul>
                    <div className="pt-2 flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => onNavigateHash('#/report/new')}
                        className="min-h-[36px] px-3.5 py-1.5 rounded-lg bg-[#5B7CFA] text-white text-xs font-semibold cursor-pointer"
                      >
                        ভুয়া এনজিও রিপোর্ট করুন
                      </button>
                      <button
                        type="button"
                        onClick={() => onNavigateHash('#/reports')}
                        className="min-h-[36px] px-3 py-1.5 rounded-lg bg-[#FFFFFF] border border-[#E6E8EC] text-xs font-semibold text-[#1B2430] cursor-pointer"
                      >
                        সব কমিউনিটি রিপোর্ট দেখুন
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </motion.div>
          )}
        </div>
      )}

      {/* Two-Column Inspector Grid: Left = Checklist & License Input | Right = Real-Time Regulatory Verdict */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 card-soft p-5 sm:p-6 space-y-5">
          <div className="flex items-center justify-between gap-2 border-b border-[#E6E8EC] pb-3.5">
            <div>
              <h2 className="text-base sm:text-lg font-bold">
                ১. {activeMeta.label} — রেগুলেটরি রেড-ফ্ল্যাগ চেকলিস্ট
              </h2>
              <p className="text-xs text-[#667085]">
                নিচের প্রশ্নগুলোর মধ্যে যেগুলো আপনার প্রস্তাবের সাথে মিলে যায় সেগুলোতে টিক দিন
              </p>
            </div>
            <span className="text-xs font-mono font-semibold px-2.5 py-1 rounded-md bg-[#F2F4F7] text-[#475467]">
              {activeMeta.badge}
            </span>
          </div>

          {/* Registration / License Number Input */}
          <div className="space-y-1.5">
            <label
              htmlFor="sector-reg-input"
              className="block text-xs font-semibold text-[#1B2430]"
            >
              প্রতিষ্ঠানের নাম বা লাইসেন্স নম্বর (যদি জানা থাকে)
            </label>
            <input
              id="sector-reg-input"
              type="text"
              value={regInput}
              onChange={(e) => setRegInput(e.target.value)}
              placeholder={activeMeta.placeholderReg}
              className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-[#E6E8EC] bg-[#FFFFFF] text-sm text-[#1B2430] focus:outline-none focus:ring-2 focus:ring-[#5B7CFA]"
            />
          </div>

          {/* Interactive Questions */}
          <div className="space-y-2.5">
            {questions.map((q) => {
              const checked = Boolean(checkedMap[q.id]);
              return (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => toggleQuestion(q.id)}
                  className={`w-full p-3.5 rounded-xl border text-left flex items-start gap-3 transition-all cursor-pointer ${
                    checked
                      ? q.isProtective
                        ? 'bg-[#E8F7EE]/70 border-[#067647]/40'
                        : 'bg-[#FDECEC]/70 border-[#B42318]/40'
                      : 'surface-subtle border-[#E6E8EC] hover:border-[#5B7CFA]/40'
                  }`}
                >
                  <span className="mt-0.5 shrink-0">
                    {checked ? (
                      <CheckSquare
                        className={`w-4 h-4 ${
                          q.isProtective ? 'text-[#067647]' : 'text-[#B42318]'
                        }`}
                      />
                    ) : (
                      <Square className="w-4 h-4 text-[#667085]" />
                    )}
                  </span>
                  <div className="space-y-1">
                    <p className="text-xs sm:text-sm font-semibold text-[#1B2430] leading-snug">
                      {q.questionBn}
                    </p>
                    <span
                      className={`inline-block text-[11px] font-medium ${
                        q.isProtective ? 'text-[#067647]' : 'text-[#B42318]'
                      }`}
                    >
                      {q.isProtective ? '✓ সুরক্ষা যাচাই ধাপ' : '⚠ প্রতারণার ঝুঁকি সংকেত'}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Right Column: Instant Regulatory Assessment */}
        <div className="lg:col-span-5 card-soft p-5 sm:p-6 space-y-5 flex flex-col justify-between">
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-3 border-b border-[#E6E8EC] pb-3.5">
              <div>
                <p className="text-xs text-[#667085] font-medium">সেক্টর ঝুঁকি মিটার</p>
                <h3 className="text-base font-bold text-[#1B2430]">{activeMeta.label} মূল্যায়ন</h3>
              </div>
              <div className="text-right">
                <span
                  data-testid="sector-risk-score"
                  className="text-2xl font-bold font-mono tabular-nums text-[#1B2430]"
                >
                  {evaluation.riskScore}/১০০
                </span>
              </div>
            </div>

            <div className={`p-3.5 rounded-xl border text-xs sm:text-sm font-semibold ${scoreBadgeStyle}`}>
              {evaluation.verdictBn}
            </div>

            {/* Red Flags */}
            <div className="space-y-2">
              <p className="text-xs font-bold text-[#B42318] flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5" />
                <span>শনাক্তকৃত ঝুঁকি ও সতর্কতা:</span>
              </p>
              <ul className="space-y-1.5 text-xs text-[#1B2430]">
                {evaluation.redFlags.map((flag, i) => (
                  <li
                    key={i}
                    className="p-2.5 rounded-lg bg-[#FDECEC]/50 border border-[#F9CECE] leading-relaxed"
                  >
                    • {flag}
                  </li>
                ))}
              </ul>
            </div>

            {/* Regulatory Action Steps */}
            <div className="space-y-2">
              <p className="text-xs font-bold text-[#067647] flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>অফিসিয়াল যাচাই নির্দেশনা:</span>
              </p>
              <ul className="space-y-1.5 text-xs text-[#1B2430]">
                {evaluation.actionSteps.map((step, i) => (
                  <li
                    key={i}
                    className="p-2.5 rounded-lg bg-[#E8F7EE]/50 border border-[#BDE5CE] leading-relaxed"
                  >
                    ✓ {step}
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Official Government Portal Card */}
          <div className="p-4 rounded-xl surface-subtle border border-[#E6E8EC] space-y-2.5 mt-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-[#1B2430]">
                সরকারি নিবন্ধন যাচাই পোর্টাল
              </span>
              <span className="text-[11px] font-mono text-[#5B7CFA] font-semibold">
                অফিসিয়াল লিংক
              </span>
            </div>
            <p className="text-xs text-[#667085]">{evaluation.officialPortalNameBn}</p>
            <p className="text-xs font-medium text-[#1B2430]">{evaluation.hotlineBn}</p>
            <div className="flex flex-wrap gap-2 pt-1">
              <a
                href={evaluation.officialPortalUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[38px] px-3.5 py-2 rounded-lg bg-[#5B7CFA] text-white text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-[#4A6AE8] transition-colors"
              >
                <span>সরকারি ওয়েবসাইটে যাচাই করুন</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
              <button
                type="button"
                onClick={() => onNavigateHash('#/report/new')}
                className="min-h-[38px] px-3 py-2 rounded-lg bg-[#FFFFFF] border border-[#E6E8EC] text-xs font-semibold text-[#1B2430] hover:opacity-85 cursor-pointer"
              >
                রিপোর্ট জমা দিন
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom AI Deep Analyzer for the selected Sector */}
      <div className="card-soft p-5 sm:p-7 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base sm:text-lg font-bold flex items-center gap-2">
              <FileSearch className="w-5 h-5 text-[#5B7CFA]" />
              <span>২. {activeMeta.label} — মেসেজ, রশিদ বা বিজ্ঞাপনের গভীর এআই বিশ্লেষণ</span>
            </h2>
            <p className="text-xs text-[#667085]">
              এনজিও অফিসার, বীমা এজেন্ট বা ভিসা দালাল আপনাকে যে মেসেজ বা শর্ত পাঠিয়েছে তা নিচে পেস্ট করুন
            </p>
          </div>
        </div>

        <form onSubmit={handleRunSectorAi} className="space-y-3">
          <textarea
            rows={4}
            value={aiOfferText}
            onChange={(e) => setAiOfferText(e.target.value)}
            placeholder={`${activeMeta.label} সংক্রান্ত মেসেজ, শর্তাবলী বা রশিদের লেখা এখানে পেস্ট করুন...`}
            className="w-full p-3.5 rounded-xl border border-[#E6E8EC] bg-[#FFFFFF] text-sm text-[#1B2430] focus:outline-none focus:ring-2 focus:ring-[#5B7CFA]"
          />

          {aiError && (
            <p className="text-xs font-semibold text-[#B42318] bg-[#FDECEC] p-3 rounded-lg">
              {aiError}
            </p>
          )}

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={aiLoading || !aiOfferText.trim()}
              className="min-h-[44px] px-6 py-2.5 rounded-xl bg-[#5B7CFA] hover:bg-[#4A6AE8] disabled:bg-[#E6E8EC] disabled:text-[#667085] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2 cursor-pointer disabled:cursor-not-allowed"
            >
              {aiLoading ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>বিশ্লেষণ চলছে...</span>
                </>
              ) : (
                <>
                  <ShieldAlert className="w-4 h-4" />
                  <span>{activeMeta.label} প্রস্তাব চেক করুন</span>
                </>
              )}
            </button>
          </div>
        </form>

        {aiResult && (
          <div className="pt-3">
            <ResultCard
              result={aiResult}
              onReset={() => {
                setAiResult(null);
                setAiOfferText('');
              }}
              onReportNavigate={() => onNavigateHash('#/report/new')}
            />
          </div>
        )}
      </div>
    </motion.div>
  );
};
