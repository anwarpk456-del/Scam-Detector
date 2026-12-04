import React, { Component, useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import { doc, onSnapshot } from 'firebase/firestore';
import {
  ShieldCheck,
  Briefcase,
  Database,
  User as UserIcon,
  ShoppingBag,
  PlusCircle,
  Award,
  Info,
  Lock,
  LogOut,
  ShieldAlert,
  PhoneCall,
  PhoneIncoming,
  Moon,
  Sun,
  Crown,
  ScanSearch,
} from 'lucide-react';
import { auth, db } from './lib/firebase';
import { checkIsModerator } from './lib/db';
import { CheckScreen } from './components/CheckScreen';
import { BkashLogoSvg, BkashShieldScreen } from './components/BkashShieldScreen';
import { CallerIdCompanionScreen } from './components/CallerIdCompanionScreen';
import { SectorShieldScreen } from './components/SectorShieldScreen';
import { EmergencyToolkitScreen } from './components/EmergencyToolkitScreen';
import { InvestorScreen } from './components/InvestorScreen';
import { SellerScreen } from './components/SellerScreen';
import { ReportsFeedScreen, NewReportScreen } from './components/ReportsScreens';
import {
  TrustScreen,
  PublicTrustTokenScreen,
  ModeratorScreen,
  ProfileScreen,
  AboutScreen,
} from './components/TrustAndModScreens';
import {
  AuthBottomSheet,
  AuthGateScreen,
  GoogleLogoSvg,
  type RealtimeRegisteredUser,
} from './components/AuthBottomSheet';
import { BrandShieldLogo } from './components/BrandShieldLogo';
import { GlobalIncomingCallShield } from './components/GlobalIncomingCallShield';
import { PWAInstallButton } from './components/PWAInstallButton';
import { OfflineIndicator } from './components/OfflineIndicator';
import { threatRadarRealtime } from './lib/realtimeClient';
import { logoutAccountOnServer } from './lib/authClient';
import { SubscriptionProvider } from './lib/SubscriptionContext';
import {
  HeaderQuotaPill,
  PricingAndPaymentScreen,
  UpgradeInterceptModal,
} from './components/SubscriptionComponents';
import { MessageXRayScreen } from './components/MessageXRayScreen';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMsg: string;
}

class AppErrorBoundary extends Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { hasError: false, errorMsg: '' };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, errorMsg: error.message || 'অপ্রত্যাশিত ত্রুটি ঘটেছে।' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F6F8FC] dark:bg-[#060A13] text-slate-900 dark:text-slate-100 flex items-center justify-center p-6">
          <div className="max-w-md w-full card-soft p-6 space-y-4 text-center">
            <h1 className="text-lg font-semibold text-red-600 dark:text-red-400">
              অ্যাপ্লিকেশন লোড করতে সাময়িক সমস্যা হয়েছে
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 break-words">
              {this.state.errorMsg}
            </p>
            <button
              type="button"
              onClick={() => {
                this.setState({ hasError: false, errorMsg: '' });
                window.location.hash = '#/check';
              }}
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold cursor-pointer active:scale-[0.98] transition-all"
            >
              পুনরায় চেষ্টা করুন
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

function normalizeHash(rawHash: string): string {
  const h = rawHash.trim();
  if (!h || h === '#' || h === '#/') return '#/check';
  return h;
}

export function App() {
  const [routeHash, setRouteHash] = useState<string>(() =>
    normalizeHash(window.location.hash)
  );
  const [theme, setTheme] = useState<'light' | 'dark'>('dark');
  const [authReady, setAuthReady] = useState<boolean>(false);
  const [user, setUser] = useState<User | null>(null);
  const [realtimeSession, setRealtimeSession] = useState<RealtimeRegisteredUser | null>(null);
  const [displayName, setDisplayName] = useState<string>('');
  const [isModerator, setIsModerator] = useState<boolean>(false);
  const [authSheetOpen, setAuthSheetOpen] = useState<boolean>(false);
  const [wsConnected, setWsConnected] = useState<boolean>(false);
  const [activeWatchers, setActiveWatchers] = useState<number>(1);

  useEffect(() => {
    const unsub = threatRadarRealtime.subscribeState((st) => {
      setWsConnected(st.connected);
      setActiveWatchers(st.activeWatchers);
    });
    return () => unsub();
  }, []);

  // Sync theme attribute and dark class on documentElement + meta theme-color
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    document.documentElement.classList.toggle('dark', theme === 'dark');
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', theme === 'dark' ? '#060A13' : '#F6F8FC');
    }
  }, [theme]);

  // Sync hash routing
  useEffect(() => {
    if (!window.location.hash || window.location.hash === '#' || window.location.hash === '#/') {
      window.history.replaceState(null, '', '#/check');
    }
    const handleHashChange = () => {
      setRouteHash(normalizeHash(window.location.hash));
      window.scrollTo({ top: 0, behavior: 'smooth' });
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  const navigateHash = (targetHash: string) => {
    const clean = normalizeHash(targetHash);
    if (window.location.hash !== clean) {
      window.location.hash = clean;
    } else {
      setRouteHash(clean);
    }
  };

  // Real-time Auth listener — require explicit Sign In / Sign Up on first load
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (u) => {
      if (u && u.isAnonymous && !u.displayName) {
        try {
          await signOut(auth);
        } catch {
          // Ignore signOut error
        }
        setUser(null);
        setAuthReady(true);
        return;
      }

      setUser(u);
      setAuthReady(true);

      if (u && !u.isAnonymous) {
        setRealtimeSession(null);
        const fallbackName = u.displayName || u.email?.split('@')[0] || 'ব্যবহারকারী';
        setDisplayName(fallbackName);
        const modStatus = await checkIsModerator(u.uid, u.email);
        setIsModerator(modStatus);
      } else if (!realtimeSession) {
        setDisplayName('');
        setIsModerator(false);
      }
    });
    return () => unsub();
  }, [realtimeSession]);

  const activeUid = user?.uid || realtimeSession?.uid || null;
  const activeEmail = user?.email || realtimeSession?.email || null;
  const hasFirebaseAuth = Boolean(user && !user.isAnonymous);
  const isAuthenticatedUser = Boolean(hasFirebaseAuth || realtimeSession);

  // Real-time Firestore listener on users/{uid} only when authenticated with Firebase Auth
  useEffect(() => {
    if (!hasFirebaseAuth || !activeUid) return;
    const unsubUserDoc = onSnapshot(
      doc(db, 'users', activeUid),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data();
          if (data?.displayName) {
            setDisplayName(String(data.displayName));
          }
        }
      },
      () => {
        // Fallback to local displayName
      }
    );
    return () => unsubUserDoc();
  }, [hasFirebaseAuth, activeUid]);

  const handleSignOut = async () => {
    setRealtimeSession(null);
    setDisplayName('');
    setIsModerator(false);
    try {
      await logoutAccountOnServer();
    } catch {
      // Ignore server logout error
    }
    try {
      await signOut(auth);
    } catch {
      // Ignore signOut error
    }
  };

  const isTrustBadgeRoute = routeHash.startsWith('#/t/');
  const trustToken = isTrustBadgeRoute ? routeHash.slice('#/t/'.length).trim() : '';

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#F6F8FC] dark:bg-[#060A13] text-slate-900 dark:text-slate-100 flex items-center justify-center p-6">
        <div className="card-soft px-6 py-5 flex items-center gap-3.5">
          <BrandShieldLogo size="sm" showWordmark showStatusBadge />
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
            লোড হচ্ছে...
          </span>
        </div>
      </div>
    );
  }

  // Mandatory First-Screen Sign Up / Sign In Gate when opening the app
  if (!isAuthenticatedUser && !isTrustBadgeRoute) {
    return (
      <AppErrorBoundary>
        <AuthGateScreen
          theme={theme}
          onToggleTheme={() => setTheme((prev) => (prev === 'light' ? 'dark' : 'light'))}
          onAuthenticated={async (sessionUser) => {
            if (sessionUser) {
              if (!auth.currentUser || auth.currentUser.uid !== sessionUser.uid) {
                setRealtimeSession(sessionUser);
              }
              setDisplayName(sessionUser.displayName);
              const modStatus = await checkIsModerator(sessionUser.uid, sessionUser.email);
              setIsModerator(modStatus);
            }
          }}
        />
      </AppErrorBoundary>
    );
  }

  const SIDEBAR_ITEMS = [
    { hash: '#/check', label: 'কমান্ড সেন্টার ও চেক', icon: ShieldCheck },
    { hash: '#/message-xray', label: 'অপরিচিত SMS ও স্ক্রিনশট এক্স-রে', icon: ScanSearch },
    { hash: '#/bkash', label: 'বিকাশ প্রতারণার হাত থেকে বাঁচুন', isBkash: true },
    { hash: '#/investor', label: 'ইনভেস্টমেন্ট স্ক্যাম · জিমেইল চেক', icon: Briefcase },
    { hash: '#/shield', label: 'এনজিও, বীমা ও ভিসা শিল্ড', icon: ShieldAlert },
    { hash: '#/emergency', label: 'জিডি ও জরুরি হেল্পলাইন', icon: PhoneCall },
    { hash: '#/seller', label: 'সেলার ও পেজ চেক', icon: ShoppingBag },
    { hash: '#/caller-id', label: 'কলার আইডি শিল্ড (Beyond Truecaller)', icon: PhoneIncoming },
    { hash: '#/reports', label: 'কমিউনিটি রিপোর্ট', icon: Database },
    { hash: '#/report/new', label: 'নতুন রিপোর্ট দিন', icon: PlusCircle },
    { hash: '#/pricing', label: 'সাবস্ক্রিপশন ও আপডেট (Pro / Max)', icon: Crown },
    { hash: '#/trust', label: 'ট্রাস্ট প্রোফাইল', icon: Award },
    { hash: '#/profile', label: 'প্রোফাইল ও চার্ট', icon: UserIcon },
    { hash: '#/about', label: 'নীতিমালা ও সম্পর্কে', icon: Info },
  ];

  const BOTTOM_TABS = [
    {
      hash: '#/check',
      label: 'চেক',
      icon: ShieldCheck,
      active:
        routeHash === '#/check' ||
        routeHash === '#/seller' ||
        routeHash === '#/bkash' ||
        routeHash === '#/message-xray',
    },
    {
      hash: '#/investor',
      label: 'জিমেইল চেক',
      icon: Briefcase,
      active: routeHash === '#/investor',
    },
    {
      hash: '#/shield',
      label: 'এনজিও/বীমা',
      icon: ShieldAlert,
      active: routeHash === '#/shield',
    },
    {
      hash: '#/emergency',
      label: 'জিডি/৯৯৯',
      icon: PhoneCall,
      active: routeHash === '#/emergency',
    },
    {
      hash: '#/profile',
      label: 'প্রোফাইল',
      icon: UserIcon,
      active:
        routeHash === '#/profile' ||
        routeHash === '#/reports' ||
        routeHash === '#/report/new' ||
        routeHash === '#/trust' ||
        routeHash === '#/mod' ||
        routeHash === '#/about' ||
        routeHash === '#/caller-id',
    },
  ];

  return (
    <AppErrorBoundary>
      <SubscriptionProvider
        uid={activeUid}
        onNavigatePricing={() => navigateHash('#/pricing')}
      >
      <div className="relative min-h-screen bg-[#F6F8FC] dark:bg-[#060A13] text-slate-900 dark:text-slate-100 flex flex-col lg:flex-row overflow-x-clip">
        {/* Ambient Radial Mesh Glows (Dark Cyber-Trust Atmosphere) */}
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
        >
          <div className="hidden dark:block absolute -top-32 left-1/4 w-[540px] h-[540px] rounded-full bg-emerald-500/[0.07] blur-[130px]" />
          <div className="hidden dark:block absolute top-1/3 -right-24 w-[520px] h-[520px] rounded-full bg-blue-500/[0.08] blur-[140px]" />
          <div className="dark:hidden absolute -top-24 left-1/3 w-[520px] h-[520px] rounded-full bg-blue-400/[0.08] blur-[120px]" />
        </div>

        {/* DESKTOP LEFT COMMAND SIDEBAR (>=1024px) */}
        <aside className="hidden lg:flex lg:w-72 lg:flex-col lg:fixed lg:inset-y-0 bg-white/90 dark:bg-[#090E1B]/85 backdrop-blur-2xl border-r border-slate-200/80 dark:border-white/[0.08] z-30">
          <div className="p-5 border-b border-slate-200/70 dark:border-white/[0.07] flex items-center justify-between">
            <a
              href="#/check"
              onClick={(e) => {
                e.preventDefault();
                navigateHash('#/check');
              }}
              className="group block min-w-0"
            >
              <BrandShieldLogo
                size="md"
                showWordmark
                showStatusBadge
                subtitle="সার্বিক সাইবার ও আর্থিক সুরক্ষা হাব"
              />
            </a>
          </div>

          <nav aria-label="প্রধান নেভিগেশন" className="flex-1 p-3.5 space-y-1 overflow-y-auto">
            {SIDEBAR_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = routeHash === item.hash;
              return (
                <a
                  key={item.hash}
                  href={item.hash}
                  onClick={(e) => {
                    e.preventDefault();
                    navigateHash(item.hash);
                  }}
                  className={`relative min-h-[42px] px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-3 transition-colors ${
                    active
                      ? 'text-blue-700 dark:text-white'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100/70 dark:hover:bg-white/[0.04]'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="desktop-sidebar-active"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      className="absolute inset-0 rounded-xl bg-blue-500/10 dark:bg-gradient-to-r dark:from-emerald-500/15 dark:to-blue-500/15 border border-blue-500/25 dark:border-white/10 -z-10"
                    />
                  )}
                  <span
                    className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
                      item.isBkash
                        ? active
                          ? 'bg-white dark:bg-rose-500/20 border border-rose-500/35'
                          : 'bg-rose-500/10 border border-rose-500/20'
                        : active
                          ? 'bg-blue-600 dark:bg-emerald-500/20 text-white dark:text-emerald-300'
                          : 'bg-slate-100 dark:bg-white/[0.05] text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {item.isBkash ? (
                      <BkashLogoSvg className="w-4.5 h-4.5" />
                    ) : (
                      item.icon && <item.icon className="w-3.5 h-3.5" />
                    )}
                  </span>
                  <span className="leading-snug">{item.label}</span>
                </a>
              );
            })}

            {isModerator && (
              <a
                href="#/mod"
                onClick={(e) => {
                  e.preventDefault();
                  navigateHash('#/mod');
                }}
                className={`relative min-h-[42px] px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-3 transition-colors ${
                  routeHash === '#/mod'
                    ? 'text-blue-700 dark:text-white'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100/70 dark:hover:bg-white/[0.04]'
                }`}
              >
                {routeHash === '#/mod' && (
                  <motion.span
                    layoutId="desktop-sidebar-active"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute inset-0 rounded-xl bg-blue-500/10 dark:bg-white/[0.08] border border-blue-500/25 dark:border-white/10 -z-10"
                  />
                )}
                <span className="w-7 h-7 rounded-lg bg-slate-100 dark:bg-white/[0.05] flex items-center justify-center shrink-0">
                  <Lock className="w-3.5 h-3.5" />
                </span>
                <span>মডারেশন প্যানেল</span>
              </a>
            )}
          </nav>

          {/* Sidebar User Footer */}
          <div className="p-4 border-t border-slate-200/70 dark:border-white/[0.07] bg-slate-50/70 dark:bg-white/[0.02] space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                  {displayName || activeEmail || 'নিবন্ধিত সদস্য'}
                </p>
                <p className="text-[11px] text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5 mt-0.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  <span>রিয়েল-টাইম ভেরিফায়েড সেশন</span>
                </p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => navigateHash('#/profile')}
                  className="min-h-[34px] px-2.5 py-1 rounded-lg bg-white dark:bg-white/[0.06] border border-slate-200 dark:border-white/10 text-xs font-semibold text-slate-800 dark:text-slate-200 hover:border-blue-500/40 cursor-pointer active:scale-[0.97] transition-all"
                >
                  প্রোফাইল
                </button>
                <button
                  type="button"
                  onClick={handleSignOut}
                  title="সাইন আউট"
                  aria-label="সাইন আউট"
                  className="min-h-[34px] px-2.5 py-1 rounded-lg bg-red-500/10 border border-red-500/20 text-red-600 dark:text-red-400 hover:bg-red-500/20 text-xs font-semibold inline-flex items-center cursor-pointer active:scale-[0.97] transition-all"
                >
                  <LogOut className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        </aside>

        {/* MAIN COMMAND WORKSPACE */}
        <div className="relative z-10 flex-1 lg:pl-72 flex flex-col min-h-screen">
          {/* STICKY TOP NAVIGATION BAR */}
          <header className="sticky top-0 z-20 bg-white/85 dark:bg-[#060A13]/80 backdrop-blur-xl border-b border-slate-200/70 dark:border-white/[0.07]">
            <div className="max-w-[1380px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <a
                  href="#/check"
                  onClick={(e) => {
                    e.preventDefault();
                    navigateHash('#/check');
                  }}
                  className="lg:hidden flex items-center shrink-0"
                >
                  <BrandShieldLogo size="sm" showWordmark showStatusBadge={false} />
                </a>

                <div
                  data-testid="live-ws-badge"
                  className="hidden lg:flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-100/80 dark:bg-white/[0.04] border border-slate-200/80 dark:border-white/[0.08] text-xs whitespace-nowrap shrink-0"
                >
                  <span
                    className={`w-2 h-2 rounded-full shrink-0 ${
                      wsConnected ? 'bg-emerald-500 animate-pulse' : 'bg-amber-400'
                    }`}
                  />
                  <span className="font-semibold text-slate-700 dark:text-slate-300">
                    {wsConnected
                      ? `লাইভ শিল্ড · ${String(activeWatchers).replace(/\d/g, (d) => '০১২৩৪৫৬৭৮৯'[Number(d)])} অনলাইন`
                      : 'লাইভ শিল্ড সংযুক্ত হচ্ছে...'}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                <HeaderQuotaPill onOpenPricing={() => navigateHash('#/pricing')} />
                <div className="hidden sm:inline-flex">
                  <PWAInstallButton
                    onNavigateAndroid={() => navigateHash('#/caller-id')}
                  />
                </div>
                <a
                  href="#/bkash"
                  onClick={(e) => {
                    e.preventDefault();
                    navigateHash('#/bkash');
                  }}
                  className={`hidden md:inline-flex min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-bold items-center gap-1.5 border transition-all active:scale-[0.98] whitespace-nowrap ${
                    routeHash === '#/bkash'
                      ? 'bg-[#E2136E] text-white border-[#E2136E]'
                      : 'bg-rose-500/10 text-[#E2136E] dark:text-rose-300 border-rose-500/25 hover:bg-rose-500/20'
                  }`}
                >
                  <span className="w-4.5 h-4.5 rounded-full bg-white p-[1px] flex items-center justify-center shrink-0">
                    <BkashLogoSvg className="w-full h-full" />
                  </span>
                  <span className="hidden 2xl:inline">বিকাশ প্রতারণার হাত থেকে বাঁচুন</span>
                  <span className="2xl:hidden">বিকাশ শিল্ড</span>
                </a>

                <a
                  href="#/investor"
                  onClick={(e) => {
                    e.preventDefault();
                    navigateHash('#/investor');
                  }}
                  className={`hidden 2xl:inline-flex min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-bold items-center gap-2 border transition-all active:scale-[0.98] whitespace-nowrap ${
                    routeHash === '#/investor'
                      ? 'bg-blue-500/15 text-blue-700 dark:text-sky-300 border-blue-500/40'
                      : 'bg-white dark:bg-white/[0.04] text-slate-800 dark:text-slate-200 border-slate-200 dark:border-white/[0.08] hover:border-blue-500/40'
                  }`}
                >
                  <GoogleLogoSvg className="w-3.5 h-3.5" />
                  <span>জিমেইল চেকিং</span>
                </a>

                <a
                  href="#/shield"
                  onClick={(e) => {
                    e.preventDefault();
                    navigateHash('#/shield');
                  }}
                  className={`hidden 2xl:inline-flex min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-semibold items-center gap-1.5 border transition-all active:scale-[0.98] whitespace-nowrap ${
                    routeHash === '#/shield'
                      ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/40'
                      : 'bg-white dark:bg-white/[0.04] text-slate-700 dark:text-slate-300 border-slate-200 dark:border-white/[0.08] hover:border-emerald-500/40'
                  }`}
                >
                  <ShieldAlert className="w-3.5 h-3.5 text-emerald-500" />
                  <span>এনজিও ও বীমা শিল্ড</span>
                </a>

                <a
                  href="#/emergency"
                  onClick={(e) => {
                    e.preventDefault();
                    navigateHash('#/emergency');
                  }}
                  className={`hidden xl:inline-flex min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-semibold items-center gap-1.5 border transition-all active:scale-[0.98] whitespace-nowrap ${
                    routeHash === '#/emergency'
                      ? 'bg-red-500/20 text-red-700 dark:text-red-300 border-red-500/40'
                      : 'bg-red-500/10 text-red-600 dark:text-red-300 border-red-500/20 hover:bg-red-500/20'
                  }`}
                >
                  <PhoneCall className="w-3.5 h-3.5" />
                  <span>জিডি ও ৯৯৯</span>
                </a>

                {/* Dark / Light Theme Switcher */}
                <button
                  type="button"
                  onClick={() => setTheme((prev) => (prev === 'light' ? 'dark' : 'light'))}
                  aria-label="থিম পরিবর্তন করুন"
                  data-testid="theme-toggle-btn"
                  className="min-h-[38px] px-2.5 sm:px-3 py-1.5 rounded-xl bg-white dark:bg-white/[0.05] border border-slate-200 dark:border-white/[0.08] text-xs font-semibold text-slate-800 dark:text-slate-200 hover:border-blue-500/40 inline-flex items-center gap-1.5 cursor-pointer active:scale-[0.97] transition-all shrink-0"
                >
                  {theme === 'light' ? (
                    <>
                      <Moon className="w-3.5 h-3.5 text-blue-600" />
                      <span className="hidden sm:inline">ডার্ক মোড</span>
                    </>
                  ) : (
                    <>
                      <Sun className="w-3.5 h-3.5 text-amber-400" />
                      <span className="hidden sm:inline">লাইট মোড</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => navigateHash('#/profile')}
                  className="hidden sm:inline-flex lg:hidden items-center min-h-[38px] px-3 py-1.5 rounded-xl bg-blue-500/10 dark:bg-white/[0.06] border border-blue-500/25 dark:border-white/[0.1] text-blue-700 dark:text-slate-100 text-xs font-semibold cursor-pointer truncate max-w-[130px] active:scale-[0.98] transition-all"
                >
                  {displayName || 'প্রোফাইল'}
                </button>

                <button
                  type="button"
                  onClick={handleSignOut}
                  data-testid="header-signout-btn"
                  className="min-h-[38px] px-2.5 py-1.5 rounded-xl bg-red-500/10 border border-red-500/20 text-red-600 dark:text-red-300 hover:bg-red-500/20 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer active:scale-[0.97] transition-all"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">লগআউট</span>
                </button>
              </div>
            </div>
          </header>

          {/* FLUID COMMAND CONTENT */}
          <main className="flex-1 w-full max-w-[1380px] mx-auto px-4 sm:px-6 py-6 pb-28 lg:pb-12">
            {routeHash === '#/check' && (
              <CheckScreen
                currentUserId={activeUid}
                onNavigateHash={navigateHash}
              />
            )}

            {routeHash === '#/message-xray' && (
              <MessageXRayScreen
                currentUserId={activeUid}
                onNavigateHash={navigateHash}
              />
            )}

            {routeHash === '#/bkash' && (
              <BkashShieldScreen
                currentUserId={activeUid}
                onNavigateHash={navigateHash}
              />
            )}

            {routeHash === '#/shield' && (
              <SectorShieldScreen
                currentUserId={activeUid}
                onNavigateHash={navigateHash}
              />
            )}

            {routeHash === '#/emergency' && (
              <EmergencyToolkitScreen onNavigateHash={navigateHash} />
            )}

            {routeHash === '#/investor' && (
              <InvestorScreen
                currentUserId={activeUid}
                onNavigateHash={navigateHash}
              />
            )}

            {routeHash === '#/seller' && (
              <SellerScreen
                currentUserId={activeUid}
                onNavigateHash={navigateHash}
              />
            )}

            {routeHash === '#/caller-id' && (
              <CallerIdCompanionScreen
                currentUserId={activeUid}
                onNavigateHash={navigateHash}
              />
            )}

            {routeHash === '#/reports' && (
              <ReportsFeedScreen onNavigateHash={navigateHash} />
            )}

            {routeHash === '#/report/new' && (
              <NewReportScreen
                uid={activeUid}
                isRealUser={hasFirebaseAuth}
                onRequireLogin={() => setAuthSheetOpen(true)}
              />
            )}

            {routeHash === '#/trust' && (
              <TrustScreen
                uid={activeUid}
                isRealUser={hasFirebaseAuth}
                onRequireLogin={() => setAuthSheetOpen(true)}
              />
            )}

            {isTrustBadgeRoute && <PublicTrustTokenScreen token={trustToken} />}

            {routeHash === '#/mod' && (
              <ModeratorScreen isModerator={isModerator} currentUserId={activeUid} />
            )}

            {routeHash === '#/profile' && (
              <ProfileScreen
                uid={activeUid}
                isRealUser={isAuthenticatedUser}
                hasFirebaseAuth={hasFirebaseAuth}
                email={activeEmail}
                initialDisplayName={displayName}
                registeredAccount={realtimeSession}
                onAccountUpdated={(updated) => {
                  setRealtimeSession(updated);
                  setDisplayName(updated.displayName);
                }}
                isModerator={isModerator}
                onRequireLogin={() => setAuthSheetOpen(true)}
                onSignOut={handleSignOut}
                onNavigateHash={navigateHash}
              />
            )}

            {routeHash === '#/pricing' && (
              <PricingAndPaymentScreen onNavigateHash={navigateHash} />
            )}

            {routeHash === '#/about' && <AboutScreen />}
          </main>

          {/* FOOTER */}
          <footer className="border-t border-slate-200/70 dark:border-white/[0.07] bg-white/70 dark:bg-[#060A13]/80 backdrop-blur-md py-5 pb-28 lg:pb-6">
            <div className="max-w-[1380px] mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400">
              <p>স্ক্যাম চেক ২.০ — আপনার ব্যক্তিগত মেসেজ বা জিডি তথ্য সার্ভারে সংরক্ষণ করা হয় না।</p>
              <div className="flex flex-wrap items-center gap-4">
                <a
                  href="#/bkash"
                  onClick={(e) => {
                    e.preventDefault();
                    navigateHash('#/bkash');
                  }}
                  className="hover:text-[#E2136E] dark:hover:text-rose-400 font-semibold transition-colors inline-flex items-center gap-1.5"
                >
                  <BkashLogoSvg className="w-4 h-4" />
                  <span>বিকাশ প্রতারণার হাত থেকে বাঁচুন</span>
                </a>
                <a
                  href="#/shield"
                  onClick={(e) => {
                    e.preventDefault();
                    navigateHash('#/shield');
                  }}
                  className="hover:text-blue-600 dark:hover:text-emerald-400 font-medium transition-colors"
                >
                  এনজিও ও বীমা শিল্ড
                </a>
                <a
                  href="#/emergency"
                  onClick={(e) => {
                    e.preventDefault();
                    navigateHash('#/emergency');
                  }}
                  className="hover:text-blue-600 dark:hover:text-emerald-400 font-medium transition-colors"
                >
                  থানায় জিডি জেনারেটর
                </a>
                <a
                  href="#/caller-id"
                  onClick={(e) => {
                    e.preventDefault();
                    navigateHash('#/caller-id');
                  }}
                  className="hover:text-blue-600 dark:hover:text-emerald-400 font-medium transition-colors"
                >
                  কলার আইডি শিল্ড (Beyond Truecaller)
                </a>
                <a
                  href="#/about"
                  onClick={(e) => {
                    e.preventDefault();
                    navigateHash('#/about');
                  }}
                  className="hover:text-blue-600 dark:hover:text-emerald-400 font-medium transition-colors"
                >
                  নীতিমালা ও সম্পর্কে
                </a>
              </div>
            </div>
          </footer>
        </div>

        {/* MOBILE FLOATING FROSTED-GLASS BOTTOM DOCK (<1024px) */}
        <nav
          aria-label="মোবাইল নিচের নেভিগেশন"
          className="lg:hidden fixed bottom-3 inset-x-3 z-30 rounded-2xl bg-white/90 dark:bg-[#0B1222]/85 backdrop-blur-2xl border border-slate-200/80 dark:border-white/[0.1] shadow-[0_12px_36px_rgba(0,0,0,0.22)] px-1.5 py-1.5 grid grid-cols-5 gap-1"
        >
          {BOTTOM_TABS.map((tab) => {
            const Icon = tab.icon;
            return (
              <a
                key={tab.hash}
                href={tab.hash}
                onClick={(e) => {
                  e.preventDefault();
                  navigateHash(tab.hash);
                }}
                className={`relative min-h-[48px] rounded-xl flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold transition-colors ${
                  tab.active
                    ? 'text-blue-700 dark:text-emerald-300'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                {tab.active && (
                  <motion.span
                    layoutId="mobile-dock-active"
                    transition={{ type: 'spring', stiffness: 450, damping: 32 }}
                    className="absolute inset-0 rounded-xl bg-blue-500/12 dark:bg-emerald-500/15 border border-blue-500/25 dark:border-emerald-500/25 -z-10"
                  />
                )}
                <Icon className="w-4 h-4" />
                <span className="truncate max-w-full px-0.5">{tab.label}</span>
              </a>
            );
          })}
        </nav>

        {/* GLOBAL REAL-TIME INCOMING CALL SHIELD OVERLAY */}
        <GlobalIncomingCallShield onNavigateHash={navigateHash} />

        {/* OFFLINE STATUS BANNER */}
        <OfflineIndicator />

        {/* GLOBAL MID-ACTION SUBSCRIPTION UPGRADE INTERCEPT MODAL */}
        <UpgradeInterceptModal />

        {/* AUTH BOTTOM SHEET */}
        <AuthBottomSheet
          open={authSheetOpen}
          onClose={() => setAuthSheetOpen(false)}
          onSuccess={(sessionUser) => {
            if (sessionUser) {
              if (!auth.currentUser || auth.currentUser.uid !== sessionUser.uid) {
                setRealtimeSession(sessionUser);
              }
              setDisplayName(sessionUser.displayName);
            }
            setAuthSheetOpen(false);
          }}
        />
      </div>
      </SubscriptionProvider>
    </AppErrorBoundary>
  );
}

export default App;
