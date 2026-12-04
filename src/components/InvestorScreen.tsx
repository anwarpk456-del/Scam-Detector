import React, { useState, useRef } from 'react';
import { motion } from 'motion/react';
import {
  Briefcase,
  FileText,
  ExternalLink,
  CheckSquare,
  Upload,
  X,
  RefreshCw,
  Send,
  ShieldCheck,
  Mail,
  Clock,
  Globe,
  Server,
  ShieldAlert,
  CheckCircle2,
  AlertTriangle,
  ClipboardPaste,
  Code2,
  UserCheck,
  Database,
  Lock,
  Phone,
  Shield,
  Check,
} from 'lucide-react';
import { signInWithPopup } from 'firebase/auth';
import { auth, googleProvider } from '../lib/firebase';
import { runCheck, type CheckResult } from '../lib/ai';
import { resizeImageToBase64 } from '../lib/identifier';
import { saveCheckSummary } from '../lib/db';
import { runRealtimeEmailVerification } from '../lib/emailChecker';
import type { EmailForensicsReport } from '../utils/scamEngine';
import { ResultCard } from './ResultCard';
import { GoogleLogoSvg } from './AuthBottomSheet';
import { emitShieldState } from './BrandShieldLogo';
import { useSubscription } from '../lib/SubscriptionContext';

interface InvestorScreenProps {
  currentUserId?: string | null;
  onNavigateHash: (hash: string) => void;
}

export const GmailInvestorCheckerModule: React.FC<{
  currentUserId?: string | null;
  embedded?: boolean;
}> = ({ currentUserId, embedded = false }) => {
  const { guardAction } = useSubscription();
  const [gmailInput, setGmailInput] = useState('');
  const [claimsCompany, setClaimsCompany] = useState(true);
  const [gmailLoading, setGmailLoading] = useState(false);
  const [oauthVerifyLoading, setOauthVerifyLoading] = useState(false);
  const [gmailError, setGmailError] = useState<string | null>(null);
  const [emailReport, setEmailReport] = useState<EmailForensicsReport | null>(null);

  const handlePasteGmail = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text) {
        setGmailInput(text.trim());
        setGmailError(null);
      }
    } catch {
      setGmailError(
        'ক্লিপবোর্ড থেকে পেস্ট করা যায়নি। অনুগ্রহ করে বক্সে সরাসরি পেস্ট (Ctrl+V) করুন।'
      );
    }
  };

  const handleRunGmailCheck = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = gmailInput.trim();
    if (!trimmed) {
      setGmailError('অনুগ্রহ করে প্রস্তাবকের জিমেইল বা ইমেইল অ্যাড্রেস পেস্ট করুন।');
      return;
    }
    const allowed = await guardAction('gmail_forensics');
    if (!allowed) return;
    setGmailError(null);
    setGmailLoading(true);
    emitShieldState('scanning');

    try {
      const report = await runRealtimeEmailVerification(trimmed, {
        claimsRegisteredCompany: claimsCompany,
      });
      setEmailReport(report);
      emitShieldState(report.verdict === 'scam' ? 'high_risk' : 'idle');
      if (report.isValidEmail) {
        await saveCheckSummary(currentUserId, 'investment', report.verdict, report.riskScore);
      }
    } catch {
      emitShieldState('idle');
      setGmailError('ইমেইল যাচাই করতে সাময়িক সমস্যা হয়েছে। অনুগ্রহ করে আবার চেষ্টা করুন।');
    } finally {
      setGmailLoading(false);
    }
  };

  const handleLiveGoogleOauthAgeVerify = async () => {
    setGmailError(null);
    setOauthVerifyLoading(true);
    emitShieldState('scanning');
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      const verifiedEmail = (cred.user.email || '').trim().toLowerCase();
      if (verifiedEmail) {
        setGmailInput(verifiedEmail);
        const providerIds =
          cred.user.providerData?.map((p) => p.providerId).filter(Boolean) || ['google.com'];
        const report = await runRealtimeEmailVerification(verifiedEmail, {
          claimsRegisteredCompany: claimsCompany,
          oauthVerifiedMeta: {
            email: verifiedEmail,
            creationTime: cred.user.metadata?.creationTime || null,
            lastSignInTime: cred.user.metadata?.lastSignInTime || null,
            providerIds,
            phoneNumber: cred.user.phoneNumber || null,
          },
        });
        setEmailReport(report);
        emitShieldState(report.verdict === 'scam' ? 'high_risk' : 'idle');
      } else {
        emitShieldState('idle');
      }
    } catch (err: unknown) {
      emitShieldState('idle');
      const msg = err instanceof Error ? err.message : String(err);
      if (!msg.includes('popup-closed-by-user')) {
        setGmailError('Google ওঅথ (OAuth) যাচাই সম্পন্ন হয়নি। আবার চেষ্টা করুন।');
      }
    } finally {
      setOauthVerifyLoading(false);
    }
  };

  const renderPlatformLogo = (id: string) => {
    switch (id) {
      case 'google_oauth_session':
      case 'mail_server_mx':
        return <GoogleLogoSvg className="w-4 h-4" />;
      case 'spf_dmarc_security':
        return <Lock className="w-4 h-4 text-blue-600 dark:text-sky-400" />;
      case 'gravatar_profile':
        return <UserCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />;
      case 'github_account':
        return <Code2 className="w-4 h-4 text-slate-900 dark:text-slate-100" />;
      case 'domain_web_host':
        return <Globe className="w-4 h-4 text-blue-600 dark:text-sky-400" />;
      case 'xposedornot_breach_footprint':
        return <ShieldAlert className="w-4 h-4 text-amber-600 dark:text-amber-400" />;
      case 'scam_check_community':
      default:
        return <Database className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />;
    }
  };

  return (
    <div
      data-testid="investor-gmail-checker"
      className={
        embedded
          ? 'relative space-y-5'
          : 'relative overflow-hidden card-soft p-5 sm:p-7 space-y-5 border border-blue-500/30 dark:border-blue-400/25'
      }
    >
      {/* Active Radar Laser Beam when Gmail check is running */}
      {gmailLoading && (
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-20 overflow-hidden rounded-2xl">
          <div className="radar-scan-beam w-full h-24 bg-gradient-to-b from-transparent via-blue-500/20 to-emerald-400/25 border-b border-emerald-400/70" />
        </div>
      )}

      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200/80 dark:border-white/[0.08] pb-4">
        <div className="flex items-start gap-3">
          <div className="w-11 h-11 rounded-2xl bg-white dark:bg-white/[0.08] border border-slate-200 dark:border-white/10 flex items-center justify-center shrink-0 shadow-xs">
            <GoogleLogoSvg className="w-6 h-6" />
          </div>
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-blue-600 dark:text-sky-300">
              <span>ইনভেস্টমেন্ট স্ক্যাম · জিমেইল চেকিং (Gmail Real-Time Check)</span>
            </div>
            <h2 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white leading-snug">
              জিমেইল অ্যাড্রেস পেস্ট করে সংযুক্ত টুলস, ওয়েবসাইট ও অ্যাকাউন্টের বয়স দেখুন
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
              আপনি যার বিজনেসে ইনভেস্ট করতে চাচ্ছেন (অনলাইন বা অফলাইন), তার জিমেইল অ্যাড্রেসটি এখানে পেস্ট করে রান করুন — রিয়েল-টাইমে কোন কোন সার্ভভার/টুলসে সংযুক্ত এবং কত দিনের পুরাতন তা চলে আসবে।
            </p>
          </div>
        </div>

        {auth.currentUser?.email && (
          <button
            type="button"
            onClick={() => {
              setGmailInput(auth.currentUser?.email || '');
              setGmailError(null);
            }}
            className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-white dark:bg-white/[0.05] border border-blue-500/30 hover:border-blue-500 text-xs font-semibold text-blue-600 dark:text-sky-300 inline-flex items-center gap-1.5 cursor-pointer shrink-0 active:scale-[0.98] transition-all"
          >
            <GoogleLogoSvg className="w-3.5 h-3.5" />
            <span>আমার নিজের জিমেইল দিয়ে টেস্ট করুন</span>
          </button>
        )}
      </div>

      <form onSubmit={handleRunGmailCheck} className="space-y-4">
        <div>
          <label
            htmlFor="investor-gmail-input"
            className="flex items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-slate-200 mb-1.5"
          >
            <Mail className="w-3.5 h-3.5 text-blue-600 dark:text-sky-400" />
            <span>প্রস্তাবকের জিমেইল বা বিজনেস ইমেইল অ্যাড্রেস পেস্ট করুন *</span>
          </label>
          <div className="flex flex-col sm:flex-row gap-2">
            <div className="relative flex-1">
              <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
              <input
                id="investor-gmail-input"
                data-testid="input-investor-gmail"
                type="email"
                value={gmailInput}
                onChange={(e) => setGmailInput(e.target.value)}
                placeholder="এখানে জিমেইল পেস্ট করুন (যেমন: example@gmail.com)"
                className="w-full min-h-[48px] pl-10 pr-3.5 py-2 rounded-xl border border-slate-200 dark:border-white/[0.1] bg-white dark:bg-[#070C18] text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <button
              type="button"
              onClick={handlePasteGmail}
              className="min-h-[48px] px-4 py-2 rounded-xl border border-slate-200 dark:border-white/[0.1] bg-slate-50 dark:bg-white/[0.04] hover:bg-blue-50 dark:hover:bg-white/[0.08] text-xs font-semibold text-slate-800 dark:text-slate-200 inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer active:scale-[0.98] transition-all"
            >
              <ClipboardPaste className="w-4 h-4 text-blue-600 dark:text-sky-400" />
              <span>কপি করা জিমেইল পেস্ট করুন</span>
            </button>
          </div>
        </div>

        <label className="flex items-start gap-2.5 p-3.5 rounded-xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200/80 dark:border-white/[0.08] cursor-pointer">
          <input
            type="checkbox"
            checked={claimsCompany}
            onChange={(e) => setClaimsCompany(e.target.checked)}
            className="mt-0.5 w-4 h-4 accent-blue-600 rounded shrink-0"
          />
          <span className="text-xs text-slate-800 dark:text-slate-200 leading-relaxed">
            ওই ব্যক্তি দাবি করছেন এটি একটি <strong>নিবন্ধিত কোম্পানি / লিমিটেড প্রতিষ্ঠান / অনুমোদিত ব্যবসা</strong>
          </span>
        </label>

        {gmailError && (
          <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/25 text-red-700 dark:text-red-300 text-xs font-semibold">
            {gmailError}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="submit"
            disabled={gmailLoading}
            data-testid="btn-run-gmail-check"
            className="min-h-[48px] px-6 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-blue-600 hover:from-emerald-400 hover:to-blue-500 text-white text-sm font-semibold shadow-lg shadow-blue-600/20 active:scale-[0.98] transition-all inline-flex items-center gap-2.5 cursor-pointer disabled:opacity-60"
          >
            {gmailLoading ? (
              <>
                <RefreshCw className="w-4 h-4 animate-spin" />
                <span>রিয়েল-টাইমে জিমেইল, টুলস ও বয়স স্ক্যান হচ্ছে...</span>
              </>
            ) : (
              <>
                <span className="w-5 h-5 rounded bg-white flex items-center justify-center shrink-0">
                  <GoogleLogoSvg className="w-3.5 h-3.5" />
                </span>
                <span>জিমেইল রান ও রিয়েল-টাইম চেক করুন</span>
              </>
            )}
          </button>

          <button
            type="button"
            disabled={oauthVerifyLoading}
            onClick={handleLiveGoogleOauthAgeVerify}
            className="min-h-[46px] px-4 py-2 rounded-xl border border-slate-200 dark:border-white/[0.1] bg-slate-50 dark:bg-white/[0.04] hover:bg-blue-50 dark:hover:bg-white/[0.08] text-xs font-semibold text-slate-800 dark:text-slate-200 inline-flex items-center gap-2 cursor-pointer disabled:opacity-60 active:scale-[0.98] transition-all"
          >
            <GoogleLogoSvg className="w-4 h-4" />
            <span>
              {oauthVerifyLoading
                ? 'Google যাচাই হচ্ছে...'
                : 'Google লগইন দিয়ে সঠিক বয়স (কত দিনের পুরাতন) প্রমাণ করুন'}
            </span>
          </button>
        </div>
      </form>

      {/* REAL-TIME GMAIL FORENSICS & PLATFORM FOOTPRINT REPORT */}
      {emailReport && (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          data-testid="gmail-check-result"
          className="space-y-4 pt-2"
        >
          {/* Top Summary Banner */}
          <div
            className={`p-5 rounded-2xl border space-y-4 ${
              emailReport.verdict === 'scam'
                ? 'bg-red-500/10 border-red-500/25'
                : emailReport.verdict === 'suspicious'
                  ? 'bg-amber-500/10 border-amber-500/25'
                  : 'bg-emerald-500/10 border-emerald-500/25'
            }`}
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="w-11 h-11 rounded-2xl bg-white dark:bg-white/[0.08] border border-slate-200 dark:border-white/10 flex items-center justify-center shrink-0 shadow-xs">
                  <GoogleLogoSvg className="w-6 h-6" />
                </div>
                <div>
                  <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 block">
                    যাচাইকৃত জিমেইল/ইমেইল:{' '}
                    <strong className="font-mono text-slate-900 dark:text-white">
                      {emailReport.normalizedEmail}
                    </strong>
                  </span>
                  <h3 className="text-lg font-bold text-slate-900 dark:text-white mt-0.5">
                    {emailReport.verdictBadgeBn}
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                    প্রোভাইডার ধরন: <strong>{emailReport.providerTypeBn}</strong>
                  </p>
                </div>
              </div>

              <div className="px-4 py-2 rounded-xl bg-white dark:bg-[#0B1222] border border-slate-200 dark:border-white/10 text-right">
                <span className="text-[11px] text-slate-500 dark:text-slate-400 block">ঝুঁকি স্কোর</span>
                <span
                  className={`text-xl font-bold font-mono tabular-nums ${
                    emailReport.riskScore >= 65
                      ? 'text-red-600 dark:text-red-400'
                      : emailReport.riskScore >= 38
                        ? 'text-amber-600 dark:text-amber-400'
                        : 'text-emerald-600 dark:text-emerald-400'
                  }`}
                >
                  {emailReport.riskScore}/১০০
                </span>
              </div>
            </div>

            {/* Account Age Box */}
            <div className="p-4 rounded-xl bg-white dark:bg-[#0B1222] border border-slate-200 dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-xl bg-blue-500/12 text-blue-600 dark:text-sky-400 border border-blue-500/20 flex items-center justify-center shrink-0 mt-0.5">
                  <Clock className="w-4 h-4" />
                </div>
                <div className="space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-bold text-slate-900 dark:text-white">
                      জিমেইলটা কত দিনের পুরাতন:
                    </span>
                    <span
                      className={`text-xs font-bold ${
                        emailReport.ageStatus === 'oauth_verified'
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-blue-600 dark:text-sky-300'
                      }`}
                    >
                      {emailReport.ageSummaryBn}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                    {emailReport.ageDetailBn}
                  </p>
                </div>
              </div>

              {emailReport.ageStatus !== 'oauth_verified' && (
                <button
                  type="button"
                  disabled={oauthVerifyLoading}
                  onClick={handleLiveGoogleOauthAgeVerify}
                  className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-blue-500/12 hover:bg-blue-500/20 text-blue-600 dark:text-sky-300 text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
                >
                  <GoogleLogoSvg className="w-3.5 h-3.5" />
                  <span>সঠিক বয়স প্রমাণ করুন</span>
                </button>
              )}
            </div>
          </div>

          {/* Backup / Recovery Phone & Privacy Boundary Panel */}
          <div
            data-testid="gmail-backup-phone-card"
            className="p-5 rounded-2xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200/80 dark:border-white/[0.08] space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 dark:border-white/[0.08] pb-3">
              <div className="flex items-center gap-2">
                <Phone className="w-4 h-4 text-blue-600 dark:text-sky-400" />
                <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                  ব্যাকআপ / রিকভারি মোবাইল নম্বর ও মালিকানা যাচাই (রিয়েল-টাইম)
                </h4>
              </div>
              <span
                className={`text-[11px] font-semibold ${
                  emailReport.backupPhoneStatus === 'oauth_verified_phone'
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : emailReport.backupPhoneStatus === 'exposed_in_breach_meta'
                      ? 'text-amber-600 dark:text-amber-400'
                      : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                {emailReport.backupPhoneSummaryBn}
              </span>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              {emailReport.backupPhoneDetailBn}
            </p>
            <div className="p-3 rounded-xl bg-white dark:bg-[#0B1222] border border-slate-200 dark:border-white/10 text-[11px] text-slate-600 dark:text-slate-300 space-y-1 leading-relaxed">
              <p className="font-semibold text-slate-900 dark:text-white">
                প্রস্তাবকের সম্মতিতে আসল রিকভারি নম্বর ও কানেক্টেড সাইট যাচাই করার উপায়:
              </p>
              <p>
                বিনিয়োগের আগে প্রস্তাবককে লাইভ মিটিং বা স্ক্রিন-শেয়ারে তার{' '}
                <a
                  href="https://myaccount.google.com/security"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-blue-600 dark:text-sky-300 font-semibold underline"
                >
                  Google Security (Recovery Phone)
                </a>{' '}
                এবং{' '}
                <a
                  href="https://myaccount.google.com/connections"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-blue-600 dark:text-sky-300 font-semibold underline"
                >
                  Third-party Apps & Services
                </a>{' '}
                পৃষ্ঠাটি সরাসরি দেখাতে বলুন।
              </p>
            </div>
          </div>

          {/* Public OSINT Breach & Connected Site Exposure */}
          <div
            data-testid="gmail-exposed-sites-card"
            className="p-5 rounded-2xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200/80 dark:border-white/[0.08] space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 dark:border-white/[0.08] pb-3">
              <div className="flex items-center gap-2">
                <Shield className="w-4 h-4 text-blue-600 dark:text-sky-400" />
                <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                  পাবলিক OSINT ওয়েবসাইট এক্সপোজার ও ঝুঁকিপূর্ণ সাইট (ক্যাসিনো / অ্যাডাল্ট / থার্ড-পার্টি)
                </h4>
              </div>
              <span className="text-[11px] font-semibold text-blue-600 dark:text-sky-300">
                ● XposedOrNot + Google DNS + Firestore লাইভ
              </span>
            </div>

            {emailReport.exposedSites.length === 0 ? (
              <div className="p-3.5 rounded-xl bg-white dark:bg-[#0B1222] border border-slate-200 dark:border-white/10 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                {emailReport.breachLookupStatus === 'not_found'
                  ? 'রিয়েল-টাইম XposedOrNot পাবলিক OSINT ডাটাবেসে এই ইমেইলের নামে কোনো ক্যাসিনো, অ্যাডাল্ট বা তৃতীয় পক্ষের ফাঁস হওয়া ওয়েবসাইট লগইন পাওয়া যায়নি। কোনো অনুমাননির্ভর বা ডেমো সাইটের তালিকা তৈরি করা হয়নি।'
                  : 'এই মুহূর্তে পাবলিক OSINT ব্রিচ API থেকে কোনো রেকর্ড পাওয়া যায়নি। কোনো ডেমো ডেটা যোগ করা হয়নি।'}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {emailReport.exposedSites.map((site, idx) => {
                  const isHighRiskCategory =
                    site.riskTag === 'gambling_casino' || site.riskTag === 'adult_unethical';
                  return (
                    <div
                      key={`${site.name}-${idx}`}
                      className={`p-3 rounded-xl border space-y-1 ${
                        isHighRiskCategory
                          ? 'bg-red-500/10 border-red-500/25'
                          : 'bg-white dark:bg-[#0B1222] border-slate-200 dark:border-white/10'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-slate-900 dark:text-white truncate">
                          {site.name}
                        </span>
                        <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400 shrink-0">
                          {site.year || 'N/A'}
                        </span>
                      </div>
                      <p
                        className={`text-[11px] font-semibold ${
                          isHighRiskCategory
                            ? 'text-red-600 dark:text-red-300'
                            : 'text-blue-600 dark:text-sky-300'
                        }`}
                      >
                        {site.riskTagBn}
                      </p>
                      {site.domain && (
                        <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate">
                          ডোমেইন: {site.domain}
                        </p>
                      )}
                      {site.dataTypes && (
                        <p className="text-[10px] text-slate-600 dark:text-slate-400">
                          প্রকাশিত তথ্য: {site.dataTypes}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
              {emailReport.privacyBoundaryNoticeBn}
            </p>
          </div>

          {/* Connected Websites, Tools & Infrastructure Matrix */}
          <div className="p-5 rounded-2xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200/80 dark:border-white/[0.08] space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 dark:border-white/[0.08] pb-3">
              <div className="flex items-center gap-2">
                <Server className="w-4 h-4 text-blue-600 dark:text-sky-400" />
                <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                  কোন কোন ওয়েবসাইট, টুলস ও সার্ভারে সংযুক্ত (রিয়েল-টাইম ডেটা)
                </h4>
              </div>
              <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                ● লাইভ নেটওয়ার্ক ও ডাটাবেজ চেক সম্পন্ন
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {emailReport.platformChecks.map((item) => (
                <div
                  key={item.id}
                  className="p-3.5 rounded-xl bg-white dark:bg-[#0B1222] border border-slate-200 dark:border-white/[0.08] flex items-start gap-3"
                >
                  <div className="w-9 h-9 rounded-xl bg-slate-50 dark:bg-white/[0.05] border border-slate-200 dark:border-white/10 flex items-center justify-center shrink-0">
                    {renderPlatformLogo(item.id)}
                  </div>
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                        {item.platformNameBn}
                      </p>
                      <span
                        className={`text-[11px] font-semibold shrink-0 ${
                          item.status === 'verified' || item.status === 'active'
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : item.status === 'warning'
                              ? 'text-red-600 dark:text-red-400'
                              : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        {item.statusLabelBn}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                      {item.detailBn}
                    </p>
                    <p className="text-[10px] font-mono text-blue-600 dark:text-sky-300">
                      উৎস: {item.sourceTypeBn} · বিভাগ: {item.categoryBn}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Red Flags & Investor Advice */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/25 space-y-2">
              <h4 className="text-xs font-bold text-red-700 dark:text-red-300 flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>শনাক্তকৃত ঝুঁকি ও সতর্কতা সংকেত</span>
              </h4>
              {emailReport.redFlagsBn.length === 0 ? (
                <p className="text-xs text-emerald-700 dark:text-emerald-300 flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  <span>ইমেইল কাঠামো বা ডোমেইনে কোনো তাৎক্ষণিক লাল সংকেত পাওয়া যায়নি।</span>
                </p>
              ) : (
                <ul className="space-y-1.5 text-xs text-red-700 dark:text-red-200 list-disc pl-4 leading-relaxed">
                  {emailReport.redFlagsBn.map((flag, idx) => (
                    <li key={idx}>{flag}</li>
                  ))}
                </ul>
              )}
            </div>

            <div className="p-4 rounded-xl bg-blue-500/10 border border-blue-500/25 space-y-2">
              <h4 className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                <ShieldAlert className="w-4 h-4 text-blue-600 dark:text-sky-400 shrink-0" />
                <span>বিনিয়োগকারীর করণীয় ও প্রাইভেসি নীতি</span>
              </h4>
              <ul className="space-y-1.5 text-xs text-slate-600 dark:text-slate-300 list-disc pl-4 leading-relaxed">
                {emailReport.investorAdviceBn.map((adv, idx) => (
                  <li key={idx}>{adv}</li>
                ))}
              </ul>
            </div>
          </div>
        </motion.div>
      )}
    </div>
  );
};

export const InvestorScreen: React.FC<InvestorScreenProps> = ({
  currentUserId,
  onNavigateHash,
}) => {
  const { guardAction } = useSubscription();
  const [step, setStep] = useState<1 | 2 | 3>(1);

  // Step 1: 7 Questionnaire fields
  const [proposerWho, setProposerWho] = useState('');
  const [amountBdt, setAmountBdt] = useState('');
  const [promisedReturn, setPromisedReturn] = useState('');
  const [hasRegistration, setHasRegistration] = useState('');
  const [hasWrittenContract, setHasWrittenContract] = useState('');
  const [paymentChannel, setPaymentChannel] = useState('');
  const [hasUrgency, setHasUrgency] = useState('');

  const [step1Loading, setStep1Loading] = useState(false);
  const [step1Error, setStep1Error] = useState<string | null>(null);
  const [investmentResult, setInvestmentResult] = useState<CheckResult | null>(null);

  // Step 2: Optional contract text / photo
  const [contractText, setContractText] = useState('');
  const [contractImage, setContractImage] = useState<{
    data: string;
    mimeType: string;
    previewUrl: string;
    name: string;
  } | null>(null);
  const [step2Loading, setStep2Loading] = useState(false);
  const [step2Error, setStep2Error] = useState<string | null>(null);
  const [contractResult, setContractResult] = useState<CheckResult | null>(null);
  const contractFileRef = useRef<HTMLInputElement | null>(null);

  // Step 3: Official Registry Self-Tick Checkboxes
  const [checks, setChecks] = useState({
    rjsc: false,
    bsec: false,
    bb: false,
    bankAccount: false,
    lawyerConsult: false,
  });

  const completedChecklistCount = Object.values(checks).filter(Boolean).length;

  const handleRunStep1 = async (e: React.FormEvent) => {
    e.preventDefault();
    const allowed = await guardAction('investment_contract');
    if (!allowed) return;
    setStep1Error(null);
    setStep1Loading(true);
    emitShieldState('scanning');

    const compiledText = [
      `১. প্রস্তাবক কে: ${proposerWho}`,
      `২. কত টাকা বিনিয়োগ: ${amountBdt}`,
      `৩. কী রিটার্নের প্রতিশ্রুতি: ${promisedReturn}`,
      `৪. রেজিস্ট্রেশন আছে কি: ${hasRegistration}`,
      `৫. লিখিত চুক্তি আছে কি: ${hasWrittenContract}`,
      `৬. টাকা কীভাবে দিতে বলছে: ${paymentChannel}`,
      `৭. সিদ্ধান্তে চাপ আছে কি: ${hasUrgency}`,
    ].join('\n');

    try {
      const res = await runCheck('investment', compiledText);
      setInvestmentResult(res);
      emitShieldState(res.verdict === 'scam' ? 'high_risk' : 'idle');
      await saveCheckSummary(currentUserId, 'investment', res.verdict, res.risk_score);
    } catch (err: unknown) {
      emitShieldState('idle');
      const code = (err as Error)?.message || '';
      setStep1Error(
        code === 'rate_limited'
          ? 'অনেকবার চেক করেছেন, কিছুক্ষণ পরে চেষ্টা করুন'
          : 'বিশ্লেষণ করতে সমস্যা হয়েছে। অনুগ্রহ করে আবার চেষ্টা করুন।'
      );
    } finally {
      setStep1Loading(false);
    }
  };

  const handleContractImageUpload = async (file?: File | null) => {
    if (!file) return;
    setStep2Error(null);
    try {
      const processed = await resizeImageToBase64(file);
      setContractImage({ ...processed, name: file.name });
    } catch {
      setStep2Error('চুক্তিপত্রের ছবি প্রসেস করা যায়নি।');
    }
  };

  const handleRunStep2 = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!contractText.trim() && !contractImage) return;
    const allowed = await guardAction('investment_contract');
    if (!allowed) return;
    setStep2Error(null);
    setStep2Loading(true);
    emitShieldState('scanning');

    try {
      const res = await runCheck(
        'contract',
        contractText,
        contractImage
          ? { data: contractImage.data, mimeType: contractImage.mimeType }
          : undefined
      );
      setContractResult(res);
      emitShieldState(res.verdict === 'scam' ? 'high_risk' : 'idle');
      await saveCheckSummary(currentUserId, 'contract', res.verdict, res.risk_score);
    } catch (err: unknown) {
      emitShieldState('idle');
      const code = (err as Error)?.message || '';
      setStep2Error(
        code === 'rate_limited'
          ? 'অনেকবার চেক করেছেন, কিছুক্ষণ পরে চেষ্টা করুন'
          : 'চুক্তিপত্র যাচাই করা যায়নি। আবার চেষ্টা করুন।'
      );
    } finally {
      setStep2Loading(false);
    }
  };

  const STEPPER_ITEMS = [
    { num: 1 as const, title: '১. প্রস্তাবের প্রশ্নমালা', sub: '৭টি শর্ত যাচাই' },
    { num: 2 as const, title: '২. চুক্তিপত্র যাচাই', sub: 'স্ট্যাম্প ও ধারা বিশ্লেষণ' },
    { num: 3 as const, title: '৩. অফিসিয়াল চেকলিস্ট', sub: 'RJSC / BSEC / BB' },
  ];

  const progressPct = step === 1 ? '0%' : step === 2 ? '50%' : '100%';

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.24, ease: 'easeOut' }}
      className="space-y-6"
    >
      {/* DEDICATED STANDALONE GMAIL CHECKER MODULE */}
      <GmailInvestorCheckerModule currentUserId={currentUserId} />

      {/* Below: Interactive Horizontal 3-Step Verification Stepper */}
      <div className="card-soft p-5 sm:p-7 space-y-6">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-2 text-xs font-semibold text-blue-600 dark:text-sky-300">
            <span className="w-7 h-7 rounded-xl bg-blue-500/12 border border-blue-500/20 flex items-center justify-center">
              <Briefcase className="w-4 h-4" />
            </span>
            <span>বিনিয়োগ প্রস্তাব ও স্ট্যাম্প চুক্তিপত্র যাচাই</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white pt-0.5 leading-snug">
            বিনিয়োগের শর্ত ও চুক্তিপত্র ধাপে ধাপে যাচাই করুন
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
            ফেসবুক প্রজেক্ট, অ্যাগ্রো ফার্ম বা স্ট্যাম্প পেপারের চুক্তিতে টাকা দেওয়ার আগে নিচের ৩টি ধাপে ঝুঁকি পরীক্ষা করুন।
          </p>
        </div>

        {/* Interactive Horizontal Stepper with Animated Connecting Progress Line */}
        <div className="relative pt-2 pb-1">
          {/* Background Track & Animated Fill Line (Visible on >=sm) */}
          <div
            aria-hidden="true"
            className="hidden sm:block absolute top-7 left-[16%] right-[16%] h-1 rounded-full bg-slate-200 dark:bg-white/[0.08] overflow-hidden"
          >
            <motion.div
              className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-blue-500"
              initial={false}
              animate={{ width: progressPct }}
              transition={{ duration: 0.35, ease: 'easeOut' }}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {STEPPER_ITEMS.map((item) => {
              const isActive = step === item.num;
              const isCompleted = step > item.num;
              return (
                <button
                  key={item.num}
                  type="button"
                  onClick={() => setStep(item.num)}
                  className={`relative z-10 p-3 sm:p-3.5 rounded-2xl border text-left sm:text-center flex sm:flex-col items-center gap-3 sm:gap-2 transition-all cursor-pointer active:scale-[0.99] ${
                    isActive
                      ? 'bg-blue-500/10 dark:bg-blue-500/15 border-blue-500/40 shadow-sm'
                      : isCompleted
                        ? 'bg-emerald-500/8 border-emerald-500/25'
                        : 'bg-slate-50 dark:bg-white/[0.03] border-slate-200/80 dark:border-white/[0.08] hover:border-blue-500/30'
                  }`}
                >
                  <span
                    className={`w-8 h-8 rounded-full text-xs font-bold font-mono flex items-center justify-center shrink-0 transition-colors ${
                      isCompleted
                        ? 'bg-emerald-500 text-white'
                        : isActive
                          ? 'bg-gradient-to-br from-emerald-500 to-blue-600 text-white ring-4 ring-blue-500/20'
                          : 'bg-white dark:bg-[#0B1222] border border-slate-200 dark:border-white/15 text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {isCompleted ? <Check className="w-4 h-4" /> : item.num}
                  </span>
                  <div className="min-w-0">
                    <p
                      className={`text-xs sm:text-sm font-bold leading-snug ${
                        isActive
                          ? 'text-blue-700 dark:text-white'
                          : isCompleted
                            ? 'text-emerald-700 dark:text-emerald-300'
                            : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      {item.title}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 hidden sm:block mt-0.5">
                      {item.sub}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* STEP 1: QUESTIONNAIRE */}
        {step === 1 && (
          <form onSubmit={handleRunStep1} className="space-y-4 pt-2">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-800 dark:text-slate-200 mb-1.5">
                  ১. প্রস্তাবক কে?
                </label>
                <input
                  type="text"
                  value={proposerWho}
                  onChange={(e) => setProposerWho(e.target.value)}
                  placeholder="যেমন: ফেসবুক পেজ, পরিচিত ব্যক্তি বা প্রতিষ্ঠানের নাম"
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 dark:border-white/[0.1] bg-white dark:bg-[#070C18] text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-800 dark:text-slate-200 mb-1.5">
                  ২. কত টাকা বিনিয়োগ করতে বলছে?
                </label>
                <input
                  type="text"
                  value={amountBdt}
                  onChange={(e) => setAmountBdt(e.target.value)}
                  placeholder="যেমন: ১,০০,০০০ টাকা"
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 dark:border-white/[0.1] bg-white dark:bg-[#070C18] text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-800 dark:text-slate-200 mb-1.5">
                  ৩. কী রিটার্নের প্রতিশ্রুতি দিচ্ছে?
                </label>
                <input
                  type="text"
                  value={promisedReturn}
                  onChange={(e) => setPromisedReturn(e.target.value)}
                  placeholder="যেমন: মাসে কত শতাংশ লাভ বা লভ্যাংশের শর্ত"
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 dark:border-white/[0.1] bg-white dark:bg-[#070C18] text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-800 dark:text-slate-200 mb-1.5">
                  ৪. সরকারি রেজিস্ট্রেশন (RJSC/BSEC) আছে কি?
                </label>
                <input
                  type="text"
                  value={hasRegistration}
                  onChange={(e) => setHasRegistration(e.target.value)}
                  placeholder="যেমন: RJSC নিবন্ধন নম্বর বা ট্রেড লাইসেন্সের তথ্য"
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 dark:border-white/[0.1] bg-white dark:bg-[#070C18] text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-800 dark:text-slate-200 mb-1.5">
                  ৫. লিখিত চুক্তি বা ফেরতের শর্ত আছে কি?
                </label>
                <input
                  type="text"
                  value={hasWrittenContract}
                  onChange={(e) => setHasWrittenContract(e.target.value)}
                  placeholder="যেমন: ডিড বা স্ট্যাম্পের শর্ত"
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 dark:border-white/[0.1] bg-white dark:bg-[#070C18] text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-800 dark:text-slate-200 mb-1.5">
                  ৬. টাকা কীভাবে দিতে বলছে?
                </label>
                <input
                  type="text"
                  value={paymentChannel}
                  onChange={(e) => setPaymentChannel(e.target.value)}
                  placeholder="যেমন: ব্যাংক একাউন্ট, নগদ বা বিকাশ"
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 dark:border-white/[0.1] bg-white dark:bg-[#070C18] text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-800 dark:text-slate-200 mb-1.5">
                ৭. দ্রুত সিদ্ধান্ত নেওয়ার কোনো চাপ আছে কি?
              </label>
              <input
                type="text"
                value={hasUrgency}
                onChange={(e) => setHasUrgency(e.target.value)}
                placeholder="যেমন: আজই টাকা পাঠাতে চাপ দিচ্ছে কি না"
                className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 dark:border-white/[0.1] bg-white dark:bg-[#070C18] text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            {step1Error && (
              <p className="text-xs font-medium text-red-600 dark:text-red-400">{step1Error}</p>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <button
                type="submit"
                disabled={step1Loading}
                className="min-h-[48px] px-6 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-blue-600 hover:from-emerald-400 hover:to-blue-500 text-white text-sm font-semibold shadow-lg shadow-blue-600/20 active:scale-[0.98] transition-all inline-flex items-center gap-2 cursor-pointer"
              >
                {step1Loading ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>প্রস্তাব বিশ্লেষণ হচ্ছে...</span>
                  </>
                ) : (
                  <>
                    <ShieldCheck className="w-4 h-4" />
                    <span>প্রস্তাবটি যাচাই করুন</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => setStep(2)}
                className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-200 dark:border-white/[0.1] bg-slate-50 dark:bg-white/[0.04] hover:bg-blue-50 dark:hover:bg-white/[0.08] text-xs font-semibold text-slate-800 dark:text-slate-200 cursor-pointer active:scale-[0.98] transition-all"
              >
                পরবর্তী ধাপ: চুক্তিপত্র যাচাই →
              </button>
            </div>
          </form>
        )}

        {/* STEP 2: OPTIONAL CONTRACT PHOTO / TEXT */}
        {step === 2 && (
          <form onSubmit={handleRunStep2} className="space-y-4 pt-2">
            <div className="space-y-1.5">
              <label htmlFor="investor-contract-text" className="block text-xs font-semibold text-slate-800 dark:text-slate-200">
                চুক্তিপত্র বা স্ট্যাম্প পেপারের লেখা (অথবা নিচে ছবি যুক্ত করুন)
              </label>
              <textarea
                id="investor-contract-text"
                rows={5}
                value={contractText}
                onChange={(e) => setContractText(e.target.value)}
                placeholder="স্ট্যাম্প পেপার বা চুক্তিপত্রের শর্তগুলো এখানে পেস্ট করুন..."
                className="w-full p-4 rounded-2xl border border-slate-200 dark:border-white/[0.1] bg-white dark:bg-[#070C18] text-sm text-slate-900 dark:text-white leading-relaxed focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            {!contractImage ? (
              <button
                type="button"
                onClick={() => contractFileRef.current?.click()}
                className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-200 dark:border-white/[0.1] bg-slate-50 dark:bg-white/[0.04] hover:bg-blue-50 dark:hover:bg-white/[0.08] text-xs font-semibold text-slate-800 dark:text-slate-200 inline-flex items-center gap-2 cursor-pointer"
              >
                <Upload className="w-4 h-4 text-blue-600 dark:text-sky-400" />
                <span>চুক্তিপত্রের ছবি আপলোড করুন (ঐচ্ছিক)</span>
              </button>
            ) : (
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-white/[0.04] border border-slate-200 dark:border-white/10 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <img
                    src={contractImage.previewUrl}
                    alt="চুক্তিপত্র"
                    className="w-12 h-12 rounded-lg object-cover border border-slate-200 dark:border-white/10"
                  />
                  <span className="text-xs font-semibold text-slate-900 dark:text-white">{contractImage.name}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setContractImage(null)}
                  className="min-w-[36px] min-h-[36px] rounded-lg hover:bg-slate-200/70 dark:hover:bg-white/10 flex items-center justify-center text-slate-500 dark:text-slate-400"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}
            <input
              ref={contractFileRef}
              type="file"
              accept="image/*"
              onChange={(e) => {
                handleContractImageUpload(e.target.files?.[0]);
                e.target.value = '';
              }}
              className="hidden"
            />

            {step2Error && (
              <p className="text-xs font-medium text-red-600 dark:text-red-400">{step2Error}</p>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <button
                type="submit"
                disabled={step2Loading}
                className="min-h-[48px] px-6 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-blue-600 hover:from-emerald-400 hover:to-blue-500 text-white text-sm font-semibold shadow-lg shadow-blue-600/20 active:scale-[0.98] transition-all inline-flex items-center gap-2 cursor-pointer"
              >
                {step2Loading ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>চুক্তিপত্র বিশ্লেষণ হচ্ছে...</span>
                  </>
                ) : (
                  <>
                    <FileText className="w-4 h-4" />
                    <span>চুক্তির ঝুঁকিপূর্ণ ধারা খুঁজুন</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => setStep(3)}
                className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-200 dark:border-white/[0.1] bg-slate-50 dark:bg-white/[0.04] hover:bg-blue-50 dark:hover:bg-white/[0.08] text-xs font-semibold text-slate-800 dark:text-slate-200 cursor-pointer"
              >
                পরবর্তী ধাপ: অফিসিয়াল যাচাই →
              </button>
            </div>
          </form>
        )}

        {/* STEP 3: OFFICIAL REGISTRY CHECKLIST + SUMMARY */}
        {step === 3 && (
          <div className="space-y-4 pt-2">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                অফিসিয়াল যাচাই চেকলিস্ট (নিজে যাচাই করে টিক দিন)
              </h2>
              <span className="text-xs font-semibold text-blue-600 dark:text-sky-300 bg-blue-500/12 border border-blue-500/20 px-3 py-1 rounded-lg font-mono">
                {completedChecklistCount}/5 সম্পন্ন
              </span>
            </div>

            <div className="space-y-2.5">
              {[
                {
                  key: 'rjsc' as const,
                  label: 'RJSC ওয়েবসাইটে কোম্পানির নিবন্ধন নম্বর ও নাম মিলিয়ে দেখেছি',
                  link: 'https://roc.gov.bd',
                  linkLabel: 'RJSC (roc.gov.bd)',
                },
                {
                  key: 'bsec' as const,
                  label: 'জনসাধারণের কাছ থেকে ফান্ড নেওয়ার জন্য BSEC অনুমোদন যাচাই করেছি',
                  link: 'https://sec.gov.bd',
                  linkLabel: 'BSEC (sec.gov.bd)',
                },
                {
                  key: 'bb' as const,
                  label: 'বাংলাদেশ ব্যাংকের অনুমোদিত আর্থিক প্রতিষ্ঠান কি না যাচাই করেছি',
                  link: 'https://www.bb.org.bd',
                  linkLabel: 'বাংলাদেশ ব্যাংক',
                },
                {
                  key: 'bankAccount' as const,
                  label: 'ব্যক্তিগত বিকাশ/নগদের বদলে কোম্পানির নামের ব্যাংক একাউন্ট নিশ্চিত করেছি',
                },
                {
                  key: 'lawyerConsult' as const,
                  label: 'চুক্তিপত্রে স্বাক্ষরের আগে একজন নিবন্ধিত আইনজীবীর পরামর্শ নিয়েছি',
                },
              ].map((item) => (
                <div
                  key={item.key}
                  className="p-3.5 rounded-xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200/80 dark:border-white/[0.08] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                >
                  <label className="flex items-start gap-3 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={checks[item.key]}
                      onChange={(e) =>
                        setChecks((prev) => ({ ...prev, [item.key]: e.target.checked }))
                      }
                      className="mt-1 w-4 h-4 accent-blue-600 rounded shrink-0"
                    />
                    <span className="text-sm text-slate-900 dark:text-slate-100 leading-relaxed">
                      {item.label}
                    </span>
                  </label>
                  {item.link && (
                    <a
                      href={item.link}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs font-semibold text-blue-600 dark:text-sky-300 hover:underline inline-flex items-center gap-1 shrink-0 ml-7 sm:ml-0"
                    >
                      <span>{item.linkLabel}</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Step 1 Result */}
      {step === 1 && investmentResult && (
        <ResultCard
          result={investmentResult}
          onReset={() => {
            setInvestmentResult(null);
            emitShieldState('idle');
          }}
          onReportNavigate={() => onNavigateHash('#/report/new')}
        />
      )}

      {/* Step 2 Result */}
      {step === 2 && contractResult && (
        <ResultCard
          result={contractResult}
          onReset={() => {
            setContractResult(null);
            emitShieldState('idle');
          }}
          onReportNavigate={() => onNavigateHash('#/report/new')}
        />
      )}

      {/* Final Combined Summary & Consent-Based Trust Profile CTA */}
      <div className="card-soft p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <span className="w-8 h-8 rounded-xl bg-emerald-500/12 border border-emerald-500/20 text-emerald-600 dark:text-emerald-300 flex items-center justify-center">
                <CheckSquare className="w-4 h-4" />
              </span>
              <span>চূড়ান্ত যাচাই সারাংশ ও ভেরিফিকেশন আমন্ত্রণ</span>
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              অফিসিয়াল যাচাই ধাপ সম্পন্ন: {completedChecklistCount}/5 ·{' '}
              {investmentResult
                ? `প্রস্তাব ঝুঁকি স্কোর: ${investmentResult.risk_score}/100`
                : 'প্রস্তাবের প্রশ্নমালা এখনো রান করা হয়নি'}
            </p>
          </div>

          <a
            href="#/trust"
            onClick={(e) => {
              e.preventDefault();
              onNavigateHash('#/trust');
            }}
            className="min-h-[44px] px-4 py-2.5 rounded-xl bg-blue-500/12 border border-blue-500/25 hover:bg-blue-500/20 text-blue-700 dark:text-sky-300 text-xs font-semibold inline-flex items-center justify-center gap-1.5 shrink-0 active:scale-[0.98] transition-all"
          >
            <Send className="w-3.5 h-3.5" />
            <span>প্রাপককে ভেরিফিকেশন লিংক পাঠান</span>
          </a>
        </div>
        <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
          যিনি আপনার কাছে বিনিয়োগ চাচ্ছেন, তাকে <strong>#/trust</strong> পোর্টালে স্বেচ্ছায় কোম্পানির নিবন্ধন ও ব্যাংক স্টেটমেন্ট জমা দিয়ে ভেরিফায়েড শেয়ার লিংক পাঠাতে বলুন।
        </p>
      </div>
    </motion.div>
  );
};
