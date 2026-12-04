import React, { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  X,
  Mail,
  Lock,
  User as UserIcon,
  LogIn,
  ShieldCheck,
  UserPlus,
  Fingerprint,
  Moon,
  Sun,
  BadgeCheck,
  KeyRound,
  Landmark,
  FileCheck2,
  Headphones,
  Award,
  LockKeyhole,
  Phone,
  MapPin,
  Briefcase,
  Wallet,
  Eye,
  EyeOff,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import { signInWithPopup } from 'firebase/auth';
import { auth, googleProvider } from '../lib/firebase';
import { ensureUserProfile } from '../lib/db';
import {
  registerAccountOnServer,
  loginAccountOnServer,
  type RegisteredAccountProfile,
} from '../lib/authClient';
import {
  BD_DISTRICTS,
  ACCOUNT_PROFESSIONS,
  PRIMARY_MFS_OPTIONS,
  buildSecurityId,
  evaluatePasswordStrength,
  normalizeBdPhone,
  validateRegistrationInput,
  parseLoginIdentifier,
} from '../utils/authValidation';
import { BrandShieldLogo } from './BrandShieldLogo';

export type RealtimeRegisteredUser = RegisteredAccountProfile;

interface AuthBottomSheetProps {
  open: boolean;
  onClose: () => void;
  onSuccess?: (sessionUser?: RealtimeRegisteredUser) => void;
  reasonText?: string;
}

interface AuthGateScreenProps {
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onAuthenticated: (sessionUser?: RealtimeRegisteredUser) => void;
}

/**
 * Official 4-color Google 'G' SVG Logo
 */
export const GoogleLogoSvg: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
  <svg
    className={className}
    viewBox="0 0 24 24"
    aria-hidden="true"
    focusable="false"
  >
    <path
      fill="#4285F4"
      d="M23.49 12.275c0-.85-.075-1.665-.215-2.45H12v4.635h6.445c-.28 1.495-1.125 2.765-2.395 3.615v3.005h3.875c2.265-2.085 3.565-5.16 3.565-8.805z"
    />
    <path
      fill="#34A853"
      d="M12 24c3.24 0 5.955-1.075 7.94-2.91l-3.875-3.005c-1.075.72-2.45 1.145-4.065 1.145-3.125 0-5.77-2.11-6.715-4.945H1.28v3.1C3.255 21.305 7.31 24 12 24z"
    />
    <path
      fill="#FBBC05"
      d="M5.285 14.285c-.24-.72-.38-1.49-.38-2.285s.14-1.565.38-2.285v-3.1H1.28C.465 8.24 0 10.065 0 12s.465 3.76 1.28 5.385l4.005-3.1z"
    />
    <path
      fill="#EA4335"
      d="M12 4.77c1.76 0 3.34.605 4.585 1.795l3.44-3.44C17.95 1.19 15.235 0 12 0 7.31 0 3.255 2.695 1.28 6.615l4.005 3.1c.945-2.835 3.59-4.945 6.715-4.945z"
    />
  </svg>
);

export const AuthGateScreen: React.FC<AuthGateScreenProps> = ({
  theme,
  onToggleTheme,
  onAuthenticated,
}) => {
  const [mode, setMode] = useState<'signup' | 'signin'>('signup');

  // Sign Up state
  const [displayName, setDisplayName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [district, setDistrict] = useState<string>(BD_DISTRICTS[0]);
  const [profession, setProfession] = useState<string>(ACCOUNT_PROFESSIONS[0]);
  const [primaryMfs, setPrimaryMfs] = useState<string>(PRIMARY_MFS_OPTIONS[0]);
  const [acceptedTerms, setAcceptedTerms] = useState(true);
  const [showPassword, setShowPassword] = useState(false);

  // Sign In state
  const [loginIdentifier, setLoginIdentifier] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const normalizedPhonePreview = useMemo(() => normalizeBdPhone(phone), [phone]);
  const livePreviewId = useMemo(
    () => buildSecurityId(email, phone, displayName),
    [email, phone, displayName]
  );
  const passwordStrength = useMemo(() => evaluatePasswordStrength(password), [password]);

  const liveDisplayName =
    displayName.trim() || (email.includes('@') ? email.split('@')[0] : 'নতুন ব্যবহারকারী');

  const isBootstrapAdmin = email.trim().toLowerCase() === 'anwarpk456@gmail.com';

  const switchMode = (nextMode: 'signup' | 'signin') => {
    setMode(nextMode);
    setError(null);
    setFieldErrors({});
  };

  const handleSignUpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setFieldErrors({});

    const validation = validateRegistrationInput({
      displayName,
      phone,
      email,
      password,
      confirmPassword,
      district,
      profession,
      primaryMfs,
      acceptedTerms,
    });

    if (!validation.valid) {
      setFieldErrors(validation.fieldErrors as Record<string, string>);
      setError(validation.errorBn || 'অনুগ্রহ করে সব বাধ্যতামূলক তথ্য সঠিকভাবে পূরণ করুন।');
      return;
    }

    setLoading(true);
    try {
      const account = await registerAccountOnServer({
        displayName,
        phone,
        email,
        password,
        confirmPassword,
        district,
        profession,
        primaryMfs,
        acceptedTerms,
      });
      onAuthenticated(account);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'নিবন্ধন সম্পন্ন হয়নি।');
    } finally {
      setLoading(false);
    }
  };

  const handleSignInSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setFieldErrors({});

    const parsed = parseLoginIdentifier(loginIdentifier);
    if (parsed.kind === 'invalid') {
      setError('অনুগ্রহ করে আপনার নিবন্ধিত জিমেইল ঠিকানা অথবা ১১ ডিজিটের মোবাইল নম্বর লিখুন।');
      return;
    }
    if (loginPassword.length < 6) {
      setError('অনুগ্রহ করে আপনার সঠিক পাসওয়ার্ড (কমপক্ষে ৬ অক্ষর) লিখুন।');
      return;
    }

    setLoading(true);
    try {
      const account = await loginAccountOnServer({
        identifier: loginIdentifier,
        password: loginPassword,
      });
      onAuthenticated(account);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'লগইন সম্পন্ন হয়নি।');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    setError(null);
    setLoading(true);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      const finalName = (
        cred.user.displayName ||
        cred.user.email?.split('@')[0] ||
        'ব্যবহারকারী'
      ).slice(0, 60);
      await ensureUserProfile(cred.user.uid, finalName);
      onAuthenticated({
        uid: cred.user.uid,
        securityId: buildSecurityId(cred.user.email || '', '', finalName),
        email: cred.user.email || '',
        phone: cred.user.phoneNumber || '',
        displayName: finalName,
        district: 'ঢাকা',
        profession: ACCOUNT_PROFESSIONS[0],
        primaryMfs: PRIMARY_MFS_OPTIONS[0],
        createdAtIso: new Date().toISOString(),
        authSource: 'google_firebase',
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      if (!msg.includes('popup-closed-by-user')) {
        setError('গুগল লগইন সম্পন্ন হয়নি। অনুগ্রহ করে জিমেইল ও ফোন নম্বর দিয়ে রেজিস্ট্রেশন বা লগইন করুন।');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      data-testid="auth-gate-screen"
      className="relative min-h-screen bg-[#F6F8FC] dark:bg-[#060A13] text-slate-900 dark:text-slate-100 flex flex-col justify-between overflow-x-clip"
    >
      {/* Ambient Subtle Radial Glows */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
        <div className="hidden dark:block -top-32 left-1/4 absolute w-[520px] h-[520px] rounded-full bg-emerald-500/[0.07] blur-[140px]" />
        <div className="hidden dark:block bottom-0 right-1/4 absolute w-[480px] h-[480px] rounded-full bg-blue-500/[0.07] blur-[140px]" />
      </div>

      {/* Top Navigation Bar with Dedicated Sign In / Sign Up Buttons */}
      <header className="relative z-10 border-b border-slate-200/80 dark:border-white/[0.08] bg-white/90 dark:bg-[#090E1B]/85 backdrop-blur-xl">
        <div className="max-w-[1240px] mx-auto px-3 sm:px-6 h-16 flex items-center justify-between gap-2">
          <div className="min-w-0 shrink">
            <div className="hidden sm:block">
              <BrandShieldLogo
                size="md"
                showWordmark
                showStatusBadge
                subtitle="বাংলাদেশ সাইবার ও আর্থিক প্রতারণা প্রতিরোধ প্ল্যাটফর্ম"
              />
            </div>
            <div className="sm:hidden">
              <BrandShieldLogo size="sm" showWordmark showStatusBadge={false} />
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => switchMode('signin')}
              data-testid="header-signin-btn"
              className={`min-h-[36px] sm:min-h-[38px] px-2.5 sm:px-4 py-1.5 rounded-xl text-[11px] sm:text-xs font-semibold border inline-flex items-center gap-1 sm:gap-1.5 cursor-pointer active:scale-[0.97] transition-all whitespace-nowrap ${
                mode === 'signin'
                  ? 'bg-blue-600 text-white border-blue-600'
                  : 'bg-white dark:bg-white/[0.05] text-slate-800 dark:text-slate-200 border-slate-200 dark:border-white/[0.1] hover:border-blue-500/40'
              }`}
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>সাইন ইন</span>
            </button>

            <button
              type="button"
              onClick={() => switchMode('signup')}
              data-testid="header-signup-btn"
              className={`min-h-[36px] sm:min-h-[38px] px-2.5 sm:px-4 py-1.5 rounded-xl text-[11px] sm:text-xs font-semibold border inline-flex items-center gap-1 sm:gap-1.5 cursor-pointer active:scale-[0.97] transition-all whitespace-nowrap ${
                mode === 'signup'
                  ? 'bg-emerald-600 text-white border-emerald-600'
                  : 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/30 hover:bg-emerald-500/20'
              }`}
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>রেজিস্ট্রেশন</span>
            </button>

            <button
              type="button"
              onClick={onToggleTheme}
              aria-label="থিম পরিবর্তন করুন"
              data-testid="theme-toggle-btn"
              className="min-h-[36px] sm:min-h-[38px] px-2 sm:px-3 py-1.5 rounded-xl bg-white dark:bg-white/[0.05] border border-slate-200 dark:border-white/[0.08] text-xs font-semibold text-slate-800 dark:text-slate-200 hover:border-blue-500/40 inline-flex items-center gap-1.5 cursor-pointer active:scale-[0.97] transition-all"
            >
              {theme === 'light' ? (
                <>
                  <Moon className="w-3.5 h-3.5 text-blue-600" />
                  <span className="hidden md:inline">ডার্ক</span>
                </>
              ) : (
                <>
                  <Sun className="w-3.5 h-3.5 text-amber-400" />
                  <span className="hidden md:inline">লাইট</span>
                </>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Main 2-Column Registration & Sign In Workspace */}
      <main className="relative z-10 flex-1 flex items-center justify-center px-4 sm:px-6 py-7">
        <div className="max-w-[1220px] w-full grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
          {/* LEFT COLUMN: Real-Time Registration Identity Card & Security Promises (order-2 on mobile so form is immediately visible) */}
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25 }}
            className="order-2 lg:order-1 lg:col-span-5 space-y-5 lg:sticky lg:top-24"
          >
            <div className="space-y-3">
              <div className="inline-flex items-center gap-2 text-xs font-semibold text-blue-600 dark:text-emerald-400">
                <span className="w-7 h-7 rounded-xl bg-blue-500/10 dark:bg-emerald-500/15 border border-blue-500/20 dark:border-emerald-500/25 flex items-center justify-center">
                  <ShieldCheck className="w-4 h-4" />
                </span>
                <span>সুরক্ষিত ডাটাবেস রেজিস্ট্রেশন ও ভেরিফায়েড লগইন</span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white leading-snug">
                ফোন নম্বর, জিমেইল ও পাসওয়ার্ড দিয়ে আপনার সুরক্ষিত অ্যাকাউন্ট তৈরি করুন
              </h1>
              <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                একবার নিবন্ধন করলে আপনার তথ্য আমাদের সুরক্ষিত ডাটাবেসে সংরক্ষিত থাকবে। পরবর্তীতে শুধুমাত্র আপনার নিবন্ধিত জিমেইল (বা মোবাইল নম্বর) এবং সঠিক পাসওয়ার্ড দিয়েই লগইন করতে পারবেন।
              </p>
            </div>

            {/* Live Customer Identity Card Preview */}
            <div
              data-testid="realtime-registration-preview"
              className="card-soft p-5 space-y-4 border border-slate-200 dark:border-white/[0.1]"
            >
              <div className="flex items-center justify-between gap-2 border-b border-slate-200/70 dark:border-white/[0.08] pb-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                    <Fingerprint className="w-5 h-5" />
                  </div>
                  <div>
                    <span className="text-xs font-bold text-slate-900 dark:text-white block">
                      রিয়েল-টাইম রেজিস্ট্রেশন প্রোফাইল
                    </span>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 block">
                      তাৎক্ষণিক ডিজিটাল পরিচয় ও ডাটাবেস সিঙ্ক
                    </span>
                  </div>
                </div>
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
                  <span className="w-2 h-2 rounded-full bg-emerald-500" />
                  <span>ডাটাবেস প্রস্তুত</span>
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200/70 dark:border-white/[0.07]">
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1">
                    <UserIcon className="w-3 h-3 text-blue-500" />
                    <span>পূর্ণ নাম</span>
                  </p>
                  <p className="font-bold text-slate-900 dark:text-white truncate mt-0.5">
                    {liveDisplayName}
                  </p>
                </div>

                <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200/70 dark:border-white/[0.07]">
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1">
                    <KeyRound className="w-3 h-3 text-indigo-500" />
                    <span>সিকিউরিটি আইডি</span>
                  </p>
                  <p className="font-mono tabular-nums font-bold text-blue-600 dark:text-sky-300 truncate mt-0.5">
                    {livePreviewId}
                  </p>
                </div>

                <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200/70 dark:border-white/[0.07]">
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1">
                    <Phone className="w-3 h-3 text-emerald-500" />
                    <span>মোবাইল নম্বর</span>
                  </p>
                  <p className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-200 truncate mt-0.5">
                    {normalizedPhonePreview || '017XXXXXXXX'}
                  </p>
                </div>

                <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200/70 dark:border-white/[0.07]">
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1">
                    <Mail className="w-3 h-3 text-teal-500" />
                    <span>জিমেইল অ্যাকাউন্ট</span>
                  </p>
                  <p className="font-medium text-slate-900 dark:text-slate-200 truncate mt-0.5">
                    {email.trim() || 'name@gmail.com'}
                  </p>
                </div>

                <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200/70 dark:border-white/[0.07]">
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1">
                    <MapPin className="w-3 h-3 text-amber-500" />
                    <span>জেলা / বিভাগ</span>
                  </p>
                  <p className="font-semibold text-slate-900 dark:text-slate-200 truncate mt-0.5">
                    {district}
                  </p>
                </div>

                <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200/70 dark:border-white/[0.07]">
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1">
                    <BadgeCheck className="w-3 h-3 text-emerald-500" />
                    <span>অ্যাকাউন্টের ধরন</span>
                  </p>
                  <p className="font-semibold text-emerald-700 dark:text-emerald-300 truncate mt-0.5">
                    {isBootstrapAdmin ? 'অ্যাডমিন ও মডারেটর' : profession}
                  </p>
                </div>
              </div>
            </div>

            {/* Key Protection Highlights */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
              <div className="p-3 rounded-xl card-soft flex items-start gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-emerald-500/12 text-emerald-600 dark:text-emerald-300 border border-emerald-500/20 flex items-center justify-center shrink-0">
                  <LockKeyhole className="w-4 h-4" />
                </div>
                <div>
                  <p className="font-bold text-slate-900 dark:text-white">একক জিমেইল ও নম্বর লক</p>
                  <p className="text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                    নিবন্ধিত জিমেইল ও পাসওয়ার্ড ছাড়া অন্য কোনো ইমেইল দিয়ে লগইন করা যাবে না।
                  </p>
                </div>
              </div>

              <div className="p-3 rounded-xl card-soft flex items-start gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-blue-500/12 text-blue-600 dark:text-sky-300 border border-blue-500/20 flex items-center justify-center shrink-0">
                  <Landmark className="w-4 h-4" />
                </div>
                <div>
                  <p className="font-bold text-slate-900 dark:text-white">এনক্রিপ্টেড পাসওয়ার্ড</p>
                  <p className="text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                    আপনার পাসওয়ার্ড সার্ভারে এনক্রিপ্টেড হ্যাশ হিসেবে নিরাপদে সংরক্ষিত থাকে।
                  </p>
                </div>
              </div>

              <div className="p-3 rounded-xl card-soft flex items-start gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-amber-500/12 text-amber-600 dark:text-amber-300 border border-amber-500/20 flex items-center justify-center shrink-0">
                  <FileCheck2 className="w-4 h-4" />
                </div>
                <div>
                  <p className="font-bold text-slate-900 dark:text-white">বিকাশ ও কলার শিল্ড</p>
                  <p className="text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                    লগইনের পর বিকাশ স্ক্যাম শনাক্তকরণ, কলার আইডি ও জিডি টুল ব্যবহার করুন।
                  </p>
                </div>
              </div>

              <div className="p-3 rounded-xl card-soft flex items-start gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-teal-500/12 text-teal-600 dark:text-teal-300 border border-teal-500/20 flex items-center justify-center shrink-0">
                  <Award className="w-4 h-4" />
                </div>
                <div>
                  <p className="font-bold text-slate-900 dark:text-white">ভেরিফায়েড প্রোফাইল</p>
                  <p className="text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                    কমিউনিটি রিপোর্ট, ট্রাস্ট প্রোফাইল ও স্ক্যাম হিস্টোরি এক অ্যাকাউন্টেই।
                  </p>
                </div>
              </div>
            </div>
          </motion.div>

          {/* RIGHT COLUMN: Registration (Sign Up) & Sign In Card (order-1 on mobile for instant access) */}
          <div className="order-1 lg:order-2 lg:col-span-7">
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.25 }}
              className="card-soft p-5 sm:p-7 space-y-5 border border-slate-200 dark:border-white/[0.1]"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <BrandShieldLogo size="md" showWordmark={false} showStatusBadge={false} />
                  <div className="space-y-0.5">
                    <h2 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white">
                      {mode === 'signup'
                        ? 'নতুন অ্যাকাউন্ট রেজিস্ট্রেশন (Sign Up)'
                        : 'নিবন্ধিত অ্যাকাউন্টে সাইন ইন (Sign In)'}
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                      {mode === 'signup'
                        ? 'আপনার মোবাইল নম্বর, জিমেইল, পাসওয়ার্ড ও ব্যক্তিগত তথ্য দিয়ে অ্যাকাউন্ট নিবন্ধন করুন।'
                        : 'রেজিস্ট্রেশনের সময় দেওয়া একই জিমেইল (বা মোবাইল নম্বর) ও পাসওয়ার্ড দিয়ে লগইন করুন।'}
                    </p>
                  </div>
                </div>
              </div>

              {/* Segmented Sign Up / Sign In Switcher */}
              <div
                role="tablist"
                aria-label="রেজিস্ট্রেশন বা সাইন ইন নির্বাচন"
                className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-white/[0.04] border border-slate-200 dark:border-white/[0.08]"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === 'signup'}
                  data-testid="tab-signup"
                  onClick={() => switchMode('signup')}
                  className={`min-h-[44px] rounded-lg text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                    mode === 'signup'
                      ? 'bg-white dark:bg-emerald-600/25 text-emerald-700 dark:text-emerald-200 border border-emerald-500/35 shadow-xs'
                      : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white border border-transparent'
                  }`}
                >
                  <UserPlus className="w-4 h-4" />
                  <span>রেজিস্ট্রেশন / সাইন আপ</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === 'signin'}
                  data-testid="tab-signin"
                  onClick={() => switchMode('signin')}
                  className={`min-h-[44px] rounded-lg text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                    mode === 'signin'
                      ? 'bg-white dark:bg-blue-600/25 text-blue-700 dark:text-sky-200 border border-blue-500/35 shadow-xs'
                      : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white border border-transparent'
                  }`}
                >
                  <LogIn className="w-4 h-4" />
                  <span>সাইন ইন (লগইন)</span>
                </button>
              </div>

              {mode === 'signup' ? (
                <form onSubmit={handleSignUpSubmit} className="space-y-4" noValidate>
                  {/* Row 1: Name + Phone */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label
                        htmlFor="gate-auth-name"
                        className="flex items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-slate-200 mb-1.5"
                      >
                        <UserIcon className="w-3.5 h-3.5 text-blue-600 dark:text-sky-400" />
                        <span>আপনার পূর্ণ নাম *</span>
                      </label>
                      <input
                        id="gate-auth-name"
                        data-testid="input-auth-name"
                        type="text"
                        maxLength={60}
                        value={displayName}
                        onChange={(e) => setDisplayName(e.target.value)}
                        placeholder="যেমন: আনোয়ার হোসেন"
                        className={`w-full min-h-[44px] px-3.5 py-2 rounded-xl border bg-white dark:bg-[#0B1222] text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                          fieldErrors.displayName
                            ? 'border-red-500'
                            : 'border-slate-200 dark:border-white/[0.12]'
                        }`}
                      />
                      {fieldErrors.displayName && (
                        <p className="text-[11px] text-red-600 dark:text-red-400 mt-1">
                          {fieldErrors.displayName}
                        </p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor="gate-auth-phone"
                        className="flex items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-slate-200 mb-1.5"
                      >
                        <Phone className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                        <span>মোবাইল নম্বর (বাংলাদেশ) *</span>
                      </label>
                      <input
                        id="gate-auth-phone"
                        data-testid="input-auth-phone"
                        type="tel"
                        maxLength={18}
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="017XXXXXXXX"
                        className={`w-full min-h-[44px] px-3.5 py-2 rounded-xl border bg-white dark:bg-[#0B1222] font-mono tabular-nums text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                          fieldErrors.phone
                            ? 'border-red-500'
                            : 'border-slate-200 dark:border-white/[0.12]'
                        }`}
                      />
                      {fieldErrors.phone && (
                        <p className="text-[11px] text-red-600 dark:text-red-400 mt-1">
                          {fieldErrors.phone}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Row 2: Gmail Address */}
                  <div>
                    <label
                      htmlFor="gate-auth-email"
                      className="flex items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-slate-200 mb-1.5"
                    >
                      <Mail className="w-3.5 h-3.5 text-blue-600 dark:text-sky-400" />
                      <span>জিমেইল / ইমেইল ঠিকানা *</span>
                    </label>
                    <input
                      id="gate-auth-email"
                      data-testid="input-auth-email"
                      type="email"
                      maxLength={120}
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="yourname@gmail.com"
                      className={`w-full min-h-[44px] px-3.5 py-2 rounded-xl border bg-white dark:bg-[#0B1222] text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                        fieldErrors.email
                          ? 'border-red-500'
                          : 'border-slate-200 dark:border-white/[0.12]'
                      }`}
                    />
                    {fieldErrors.email && (
                      <p className="text-[11px] text-red-600 dark:text-red-400 mt-1">
                        {fieldErrors.email}
                      </p>
                    )}
                  </div>

                  {/* Row 3: Password + Confirm Password */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label
                        htmlFor="gate-auth-password"
                        className="flex items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-slate-200 mb-1.5"
                      >
                        <Lock className="w-3.5 h-3.5 text-blue-600 dark:text-sky-400" />
                        <span>পাসওয়ার্ড (কমপক্ষে ৬ অক্ষর) *</span>
                      </label>
                      <div className="relative">
                        <input
                          id="gate-auth-password"
                          data-testid="input-auth-password"
                          type={showPassword ? 'text' : 'password'}
                          maxLength={100}
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder="নিরাপদ পাসওয়ার্ড লিখুন"
                          className={`w-full min-h-[44px] pl-3.5 pr-11 py-2 rounded-xl border bg-white dark:bg-[#0B1222] text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                            fieldErrors.password
                              ? 'border-red-500'
                              : 'border-slate-200 dark:border-white/[0.12]'
                          }`}
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((p) => !p)}
                          aria-label={showPassword ? 'পাসওয়ার্ড লুকান' : 'পাসওয়ার্ড দেখুন'}
                          className="absolute right-2.5 top-2 min-w-[32px] min-h-[28px] flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                        >
                          {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                      {password.length > 0 && (
                        <div className="mt-1.5 space-y-1">
                          <div className="grid grid-cols-4 gap-1">
                            {[1, 2, 3, 4].map((step) => (
                              <span
                                key={step}
                                className={`h-1 rounded-full transition-colors ${
                                  passwordStrength.score >= step
                                    ? passwordStrength.score <= 1
                                      ? 'bg-red-500'
                                      : passwordStrength.score === 2
                                        ? 'bg-amber-500'
                                        : 'bg-emerald-500'
                                    : 'bg-slate-200 dark:bg-white/10'
                                }`}
                              />
                            ))}
                          </div>
                          <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                            শক্তি: <span className="font-semibold text-slate-700 dark:text-slate-200">{passwordStrength.labelBn}</span>
                          </p>
                        </div>
                      )}
                      {fieldErrors.password && (
                        <p className="text-[11px] text-red-600 dark:text-red-400 mt-1">
                          {fieldErrors.password}
                        </p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor="gate-auth-confirm-password"
                        className="flex items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-slate-200 mb-1.5"
                      >
                        <LockKeyhole className="w-3.5 h-3.5 text-blue-600 dark:text-sky-400" />
                        <span>পাসওয়ার্ড নিশ্চিত করুন *</span>
                      </label>
                      <input
                        id="gate-auth-confirm-password"
                        data-testid="input-auth-confirm-password"
                        type={showPassword ? 'text' : 'password'}
                        maxLength={100}
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="একই পাসওয়ার্ড আবার লিখুন"
                        className={`w-full min-h-[44px] px-3.5 py-2 rounded-xl border bg-white dark:bg-[#0B1222] text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                          fieldErrors.confirmPassword
                            ? 'border-red-500'
                            : 'border-slate-200 dark:border-white/[0.12]'
                        }`}
                      />
                      {fieldErrors.confirmPassword && (
                        <p className="text-[11px] text-red-600 dark:text-red-400 mt-1">
                          {fieldErrors.confirmPassword}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Row 4: Customer Additional Details (District, Primary MFS, Profession) */}
                  <div className="pt-2 border-t border-slate-200/70 dark:border-white/[0.08] space-y-3">
                    <p className="text-xs font-bold text-slate-700 dark:text-slate-300">
                      গ্রাহকের অতিরিক্ত তথ্য (সুরক্ষা প্রোফাইল কাস্টমাইজেশনের জন্য)
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label
                          htmlFor="gate-auth-district"
                          className="flex items-center gap-1 text-xs font-semibold text-slate-800 dark:text-slate-200 mb-1"
                        >
                          <MapPin className="w-3.5 h-3.5 text-amber-500" />
                          <span>জেলা / বিভাগ *</span>
                        </label>
                        <select
                          id="gate-auth-district"
                          data-testid="select-auth-district"
                          value={district}
                          onChange={(e) => setDistrict(e.target.value)}
                          className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 dark:border-white/[0.12] bg-white dark:bg-[#0B1222] text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                        >
                          {BD_DISTRICTS.map((d) => (
                            <option key={d} value={d}>
                              {d}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label
                          htmlFor="gate-auth-mfs"
                          className="flex items-center gap-1 text-xs font-semibold text-slate-800 dark:text-slate-200 mb-1"
                        >
                          <Wallet className="w-3.5 h-3.5 text-rose-500" />
                          <span>প্রধান মোবাইল ব্যাংকিং (MFS)</span>
                        </label>
                        <select
                          id="gate-auth-mfs"
                          data-testid="select-auth-mfs"
                          value={primaryMfs}
                          onChange={(e) => setPrimaryMfs(e.target.value)}
                          className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 dark:border-white/[0.12] bg-white dark:bg-[#0B1222] text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                        >
                          {PRIMARY_MFS_OPTIONS.map((m) => (
                            <option key={m} value={m}>
                              {m}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="sm:col-span-2">
                        <label
                          htmlFor="gate-auth-profession"
                          className="flex items-center gap-1 text-xs font-semibold text-slate-800 dark:text-slate-200 mb-1"
                        >
                          <Briefcase className="w-3.5 h-3.5 text-indigo-500" />
                          <span>পেশা / অ্যাকাউন্টের ধরন *</span>
                        </label>
                        <select
                          id="gate-auth-profession"
                          data-testid="select-auth-profession"
                          value={profession}
                          onChange={(e) => setProfession(e.target.value)}
                          className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 dark:border-white/[0.12] bg-white dark:bg-[#0B1222] text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                        >
                          {ACCOUNT_PROFESSIONS.map((p) => (
                            <option key={p} value={p}>
                              {p}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  </div>

                  {/* Terms Consent Checkbox */}
                  <label className="flex items-start gap-2.5 text-xs text-slate-600 dark:text-slate-300 cursor-pointer pt-1">
                    <input
                      id="gate-auth-terms"
                      data-testid="checkbox-auth-terms"
                      type="checkbox"
                      checked={acceptedTerms}
                      onChange={(e) => setAcceptedTerms(e.target.checked)}
                      className="mt-0.5 w-4 h-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 cursor-pointer"
                    />
                    <span className="leading-relaxed">
                      আমি নিশ্চিত করছি যে উপরের জিমেইল ও মোবাইল নম্বরটি আমার নিজের এবং আমি স্ক্যাম চেক-এর গোপনীয়তা নীতিমালায় সম্মত।
                    </span>
                  </label>

                  {error && (
                    <div
                      role="alert"
                      data-testid="auth-error-banner"
                      className="p-3.5 rounded-xl bg-red-500/10 border border-red-500/30 text-red-700 dark:text-red-300 text-xs font-semibold flex items-start gap-2"
                    >
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>{error}</span>
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={loading}
                    data-testid="submit-auth-btn"
                    className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold shadow-sm active:scale-[0.98] transition-all cursor-pointer disabled:opacity-60 flex items-center justify-center gap-2"
                  >
                    {loading ? (
                      <span>ডাটাবেসে অ্যাকাউন্ট সংরক্ষণ হচ্ছে...</span>
                    ) : (
                      <>
                        <UserPlus className="w-4 h-4" />
                        <span>রেজিস্ট্রেশন সম্পন্ন করুন ও প্রবেশ করুন</span>
                      </>
                    )}
                  </button>
                </form>
              ) : (
                <form onSubmit={handleSignInSubmit} className="space-y-4" noValidate>
                  <div className="p-3.5 rounded-xl bg-blue-500/8 dark:bg-blue-500/10 border border-blue-500/20 text-xs text-slate-700 dark:text-slate-300 flex items-start gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-blue-600 dark:text-sky-400 shrink-0 mt-0.5" />
                    <span className="leading-relaxed">
                      শুধুমাত্র রেজিস্ট্রেশনের সময় সংরক্ষিত আপনার <strong>নিবন্ধিত জিমেইল বা মোবাইল নম্বর</strong> এবং <strong>একই পাসওয়ার্ড</strong> দিয়ে লগইন করুন। অনিবন্ধিত জিমেইল বা ভুল পাসওয়ার্ড গ্রহণ করা হবে না।
                    </span>
                  </div>

                  <div>
                    <label
                      htmlFor="gate-signin-identifier"
                      className="flex items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-slate-200 mb-1.5"
                    >
                      <Mail className="w-3.5 h-3.5 text-blue-600 dark:text-sky-400" />
                      <span>নিবন্ধিত জিমেইল অথবা মোবাইল নম্বর *</span>
                    </label>
                    <input
                      id="gate-signin-identifier"
                      data-testid="input-signin-identifier"
                      type="text"
                      value={loginIdentifier}
                      onChange={(e) => setLoginIdentifier(e.target.value)}
                      placeholder="yourname@gmail.com অথবা 017XXXXXXXX"
                      className="w-full min-h-[46px] px-3.5 py-2 rounded-xl border border-slate-200 dark:border-white/[0.12] bg-white dark:bg-[#0B1222] text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="gate-signin-password"
                      className="flex items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-slate-200 mb-1.5"
                    >
                      <Lock className="w-3.5 h-3.5 text-blue-600 dark:text-sky-400" />
                      <span>পাসওয়ার্ড *</span>
                    </label>
                    <div className="relative">
                      <input
                        id="gate-signin-password"
                        data-testid="input-signin-password"
                        type={showLoginPassword ? 'text' : 'password'}
                        value={loginPassword}
                        onChange={(e) => setLoginPassword(e.target.value)}
                        placeholder="আপনার নিবন্ধিত পাসওয়ার্ড লিখুন"
                        className="w-full min-h-[46px] pl-3.5 pr-11 py-2 rounded-xl border border-slate-200 dark:border-white/[0.12] bg-white dark:bg-[#0B1222] text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                      <button
                        type="button"
                        onClick={() => setShowLoginPassword((p) => !p)}
                        aria-label={showLoginPassword ? 'পাসওয়ার্ড লুকান' : 'পাসওয়ার্ড দেখুন'}
                        className="absolute right-2.5 top-2.5 min-w-[32px] min-h-[28px] flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                      >
                        {showLoginPassword ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </div>

                  {error && (
                    <div
                      role="alert"
                      data-testid="auth-error-banner"
                      className="p-3.5 rounded-xl bg-red-500/10 border border-red-500/30 text-red-700 dark:text-red-300 text-xs font-semibold flex items-start gap-2"
                    >
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>{error}</span>
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={loading}
                    data-testid="submit-signin-btn"
                    className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold shadow-sm active:scale-[0.98] transition-all cursor-pointer disabled:opacity-60 flex items-center justify-center gap-2"
                  >
                    {loading ? (
                      <span>ডাটাবেসে তথ্য যাচাই হচ্ছে...</span>
                    ) : (
                      <>
                        <LogIn className="w-4 h-4" />
                        <span>সাইন ইন করুন ও অ্যাপে প্রবেশ করুন</span>
                      </>
                    )}
                  </button>
                </form>
              )}

              <div className="relative flex items-center justify-center">
                <div className="border-t border-slate-200 dark:border-white/[0.08] w-full" />
                <span className="bg-white dark:bg-[#0E1629] px-3 text-xs text-slate-400">অথবা</span>
                <div className="border-t border-slate-200 dark:border-white/[0.08] w-full" />
              </div>

              <button
                type="button"
                disabled={loading}
                onClick={handleGoogleLogin}
                data-testid="google-signin-btn"
                className="w-full min-h-[46px] px-4 py-2.5 rounded-xl border border-slate-200 dark:border-white/[0.12] bg-slate-50 dark:bg-white/[0.04] hover:bg-blue-50 dark:hover:bg-white/[0.08] text-sm font-semibold text-slate-900 dark:text-white flex items-center justify-center gap-2.5 active:scale-[0.98] transition-all cursor-pointer"
              >
                <span className="w-6 h-6 rounded-md bg-white border border-slate-200 flex items-center justify-center shrink-0">
                  <GoogleLogoSvg className="w-4 h-4" />
                </span>
                <span>গুগল অ্যাকাউন্ট দিয়ে লগইন (Continue with Google)</span>
              </button>
            </motion.div>
          </div>
        </div>
      </main>

      <footer className="relative z-10 border-t border-slate-200/80 dark:border-white/[0.08] bg-white/80 dark:bg-[#060A13]/80 backdrop-blur-md py-4">
        <div className="max-w-[1240px] mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
          <div className="flex items-center gap-2">
            <BrandShieldLogo size="sm" showWordmark={false} showStatusBadge={false} />
            <span>স্ক্যাম চেক ২.০ — বাংলাদেশ সাইবার নিরাপত্তা ও প্রতারণা প্রতিরোধ হাব</span>
          </div>
          <div className="flex items-center gap-1.5">
            <Headphones className="w-3.5 h-3.5 text-blue-500" />
            <span>জাতীয় সাইবার সুরক্ষা ও ভেরিফায়েড কমিউনিটি সাপোর্ট</span>
          </div>
        </div>
      </footer>
    </div>
  );
};

export const AuthBottomSheet: React.FC<AuthBottomSheetProps> = ({
  open,
  onClose,
  onSuccess,
  reasonText,
}) => {
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [displayName, setDisplayName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [district, setDistrict] = useState<string>(BD_DISTRICTS[0]);
  const [profession, setProfession] = useState<string>(ACCOUNT_PROFESSIONS[0]);
  const [loginIdentifier, setLoginIdentifier] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (mode === 'signup') {
      const validation = validateRegistrationInput({
        displayName,
        phone,
        email,
        password,
        confirmPassword,
        district,
        profession,
        acceptedTerms: true,
      });
      if (!validation.valid) {
        setError(validation.errorBn || 'অনুগ্রহ করে সব তথ্য সঠিকভাবে পূরণ করুন।');
        return;
      }
      setLoading(true);
      try {
        const account = await registerAccountOnServer({
          displayName,
          phone,
          email,
          password,
          confirmPassword,
          district,
          profession,
          acceptedTerms: true,
        });
        onSuccess?.(account);
        onClose();
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : 'নিবন্ধন সম্পন্ন হয়নি।');
      } finally {
        setLoading(false);
      }
    } else {
      const parsed = parseLoginIdentifier(loginIdentifier);
      if (parsed.kind === 'invalid' || password.length < 6) {
        setError('নিবন্ধিত জিমেইল বা মোবাইল নম্বর এবং সঠিক পাসওয়ার্ড লিখুন।');
        return;
      }
      setLoading(true);
      try {
        const account = await loginAccountOnServer({
          identifier: loginIdentifier,
          password,
        });
        onSuccess?.(account);
        onClose();
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : 'লগইন সম্পন্ন হয়নি।');
      } finally {
        setLoading(false);
      }
    }
  };

  const handleGoogleLogin = async () => {
    setError(null);
    setLoading(true);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      const finalName = (
        cred.user.displayName ||
        cred.user.email?.split('@')[0] ||
        'ব্যবহারকারী'
      ).slice(0, 60);
      await ensureUserProfile(cred.user.uid, finalName);
      onSuccess?.({
        uid: cred.user.uid,
        securityId: buildSecurityId(cred.user.email || '', '', finalName),
        email: cred.user.email || '',
        phone: cred.user.phoneNumber || '',
        displayName: finalName,
        district: 'ঢাকা',
        profession: ACCOUNT_PROFESSIONS[0],
        primaryMfs: PRIMARY_MFS_OPTIONS[0],
        createdAtIso: new Date().toISOString(),
        authSource: 'google_firebase',
      });
      onClose();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      if (!msg.includes('popup-closed-by-user')) {
        setError('গুগল লগইন সম্পন্ন হয়নি। অনুগ্রহ করে আবার চেষ্টা করুন।');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-sm p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="auth-sheet-title"
        >
          <motion.div
            initial={{ opacity: 0, y: 28 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 28 }}
            transition={{ duration: 0.2, ease: 'easeOut' }}
            className="w-full max-w-md max-h-[90vh] overflow-y-auto card-soft rounded-t-2xl sm:rounded-2xl p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-start gap-3">
                <BrandShieldLogo size="sm" showWordmark={false} showStatusBadge={false} />
                <div>
                  <h2 id="auth-sheet-title" className="text-base font-bold text-slate-900 dark:text-white">
                    {mode === 'signin' ? 'সাইন ইন (Sign In)' : 'নতুন রেজিস্ট্রেশন (Sign Up)'}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                    {reasonText ||
                      'রিপোর্ট জমা দিতে বা ট্রাস্ট প্রোফাইল তৈরি করতে আপনার ভেরিফায়েড অ্যাকাউন্ট ব্যবহার করুন।'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="বন্ধ করুন"
                className="min-w-[40px] min-h-[40px] -mr-2 -mt-2 flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-white/[0.06] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 p-1 rounded-xl bg-slate-100 dark:bg-white/[0.04] border border-slate-200 dark:border-white/[0.08]">
              <button
                type="button"
                onClick={() => {
                  setMode('signin');
                  setError(null);
                }}
                className={`min-h-[40px] rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer ${
                  mode === 'signin'
                    ? 'bg-white dark:bg-white/[0.1] text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                <LogIn className="w-3.5 h-3.5 text-blue-500" />
                <span>সাইন ইন</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('signup');
                  setError(null);
                }}
                className={`min-h-[40px] rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer ${
                  mode === 'signup'
                    ? 'bg-white dark:bg-white/[0.1] text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                <UserPlus className="w-3.5 h-3.5 text-emerald-500" />
                <span>রেজিস্ট্রেশন</span>
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-3" noValidate>
              {mode === 'signup' ? (
                <>
                  <input
                    type="text"
                    maxLength={60}
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="আপনার পূর্ণ নাম *"
                    aria-label="আপনার পূর্ণ নাম"
                    className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-slate-200 dark:border-white/[0.12] bg-white dark:bg-[#0B1222] text-sm text-slate-900 dark:text-white"
                  />
                  <input
                    type="tel"
                    maxLength={18}
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="মোবাইল নম্বর (017XXXXXXXX) *"
                    aria-label="মোবাইল নম্বর"
                    className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-slate-200 dark:border-white/[0.12] bg-white dark:bg-[#0B1222] font-mono tabular-nums text-sm text-slate-900 dark:text-white"
                  />
                  <input
                    type="email"
                    maxLength={120}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="জিমেইল ঠিকানা (name@gmail.com) *"
                    aria-label="জিমেইল ঠিকানা"
                    className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-slate-200 dark:border-white/[0.12] bg-white dark:bg-[#0B1222] text-sm text-slate-900 dark:text-white"
                  />
                  <div className="grid grid-cols-2 gap-2.5">
                    <select
                      value={district}
                      onChange={(e) => setDistrict(e.target.value)}
                      aria-label="জেলা বা বিভাগ"
                      className="w-full min-h-[42px] px-2.5 py-2 rounded-xl border border-slate-200 dark:border-white/[0.12] bg-white dark:bg-[#0B1222] text-xs text-slate-900 dark:text-white"
                    >
                      {BD_DISTRICTS.map((d) => (
                        <option key={d} value={d}>
                          {d}
                        </option>
                      ))}
                    </select>
                    <select
                      value={profession}
                      onChange={(e) => setProfession(e.target.value)}
                      aria-label="পেশা"
                      className="w-full min-h-[42px] px-2.5 py-2 rounded-xl border border-slate-200 dark:border-white/[0.12] bg-white dark:bg-[#0B1222] text-xs text-slate-900 dark:text-white"
                    >
                      {ACCOUNT_PROFESSIONS.map((p) => (
                        <option key={p} value={p}>
                          {p}
                        </option>
                      ))}
                    </select>
                  </div>
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="পাসওয়ার্ড (কমপক্ষে ৬ অক্ষর) *"
                    aria-label="পাসওয়ার্ড"
                    className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-slate-200 dark:border-white/[0.12] bg-white dark:bg-[#0B1222] text-sm text-slate-900 dark:text-white"
                  />
                  <input
                    type="password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="পাসওয়ার্ড নিশ্চিত করুন *"
                    aria-label="পাসওয়ার্ড নিশ্চিত করুন"
                    className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-slate-200 dark:border-white/[0.12] bg-white dark:bg-[#0B1222] text-sm text-slate-900 dark:text-white"
                  />
                </>
              ) : (
                <>
                  <input
                    type="text"
                    value={loginIdentifier}
                    onChange={(e) => setLoginIdentifier(e.target.value)}
                    placeholder="নিবন্ধিত জিমেইল অথবা 017XXXXXXXX"
                    aria-label="নিবন্ধিত জিমেইল অথবা মোবাইল নম্বর"
                    className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 dark:border-white/[0.12] bg-white dark:bg-[#0B1222] text-sm text-slate-900 dark:text-white"
                  />
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="পাসওয়ার্ড"
                    aria-label="পাসওয়ার্ড"
                    className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 dark:border-white/[0.12] bg-white dark:bg-[#0B1222] text-sm text-slate-900 dark:text-white"
                  />
                </>
              )}

              {error && (
                <div
                  role="alert"
                  className="p-3 rounded-xl bg-red-500/10 border border-red-500/25 text-red-700 dark:text-red-300 text-xs font-medium"
                >
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full min-h-[46px] px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold active:scale-[0.98] transition-all cursor-pointer disabled:opacity-60"
              >
                {loading
                  ? 'যাচাই হচ্ছে...'
                  : mode === 'signin'
                    ? 'সাইন ইন করুন'
                    : 'রেজিস্ট্রেশন সম্পন্ন করুন'}
              </button>
            </form>

            <div className="relative flex items-center justify-center">
              <div className="border-t border-slate-200 dark:border-white/[0.08] w-full" />
              <span className="bg-white dark:bg-[#0E1629] px-3 text-xs text-slate-400">অথবা</span>
              <div className="border-t border-slate-200 dark:border-white/[0.08] w-full" />
            </div>

            <button
              type="button"
              disabled={loading}
              onClick={handleGoogleLogin}
              className="w-full min-h-[46px] px-4 py-2.5 rounded-xl border border-slate-200 dark:border-white/[0.12] bg-slate-50 dark:bg-white/[0.04] hover:bg-blue-50 dark:hover:bg-white/[0.08] text-xs sm:text-sm font-semibold text-slate-900 dark:text-white flex items-center justify-center gap-2 cursor-pointer"
            >
              <GoogleLogoSvg className="w-4 h-4" />
              <span>গুগল অ্যাকাউন্ট দিয়ে ক্লাউড লগইন</span>
            </button>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
