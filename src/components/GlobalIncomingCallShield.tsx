import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  PhoneIncoming,
  ShieldAlert,
  ShieldCheck,
  AlertTriangle,
  Flag,
  X,
  ArrowRight,
  Ban,
  VolumeX,
} from 'lucide-react';
import {
  threatRadarRealtime,
  type LiveIncomingCallEvent,
} from '../lib/realtimeClient';
import { emitShieldState } from './BrandShieldLogo';

interface GlobalIncomingCallShieldProps {
  onNavigateHash: (hash: string) => void;
}

const toBnDigits = (val: string | number): string =>
  String(val).replace(/\d/g, (d) => '০১২৩৪৫৬৭৮৯'[Number(d)]);

export const GlobalIncomingCallShield: React.FC<GlobalIncomingCallShieldProps> = ({
  onNavigateHash,
}) => {
  const [activeCall, setActiveCall] = useState<LiveIncomingCallEvent | null>(null);

  useEffect(() => {
    const unsub = threatRadarRealtime.subscribeIncomingCalls((call) => {
      setActiveCall(call);

      if (call.callerClass === 'HIGH_RISK_SCAMMER' || call.verdict === 'scam') {
        emitShieldState('high_risk');
      }

      // Optional browser notification if the user explicitly enabled call alerts
      try {
        const wantsNotify =
          typeof window !== 'undefined' &&
          window.localStorage.getItem('scamcheck_call_notifications') === '1';
        if (
          wantsNotify &&
          typeof Notification !== 'undefined' &&
          Notification.permission === 'granted'
        ) {
          new Notification(`${call.callerClassLabelBn} · ${call.resolvedDisplayNameBn}`, {
            body: `${call.maskedPhone} (${call.operatorBn}) · ঝুঁকি ${toBnDigits(call.riskScore10)}/১০ · ${call.recommendedActionBn}`,
            icon: '/pwa-192x192.png',
          });
        }
      } catch {
        // Ignore Notification errors on restricted contexts
      }
    });

    return () => unsub();
  }, []);

  const handleDismiss = () => {
    setActiveCall(null);
    threatRadarRealtime.dismissIncomingCall();
    emitShieldState('idle');
  };

  const isScammer =
    activeCall?.callerClass === 'HIGH_RISK_SCAMMER' || activeCall?.verdict === 'scam';
  const isSpammer = activeCall?.callerClass === 'LIKELY_SPAMMER';
  const isVerified = activeCall?.callerClass === 'VERIFIED_BUSINESS';

  const borderClasses = isScammer
    ? 'border-red-500/70 shadow-[0_20px_55px_-12px_rgba(239,68,68,0.45)]'
    : isSpammer
      ? 'border-amber-500/70 shadow-[0_20px_55px_-12px_rgba(245,158,11,0.35)]'
      : isVerified
        ? 'border-emerald-500/60 shadow-[0_20px_55px_-12px_rgba(16,185,129,0.35)]'
        : 'border-blue-500/60 shadow-[0_20px_55px_-12px_rgba(59,130,246,0.35)]';

  const badgeClasses = isScammer
    ? 'bg-red-500/20 text-red-300 border-red-400/40'
    : isSpammer
      ? 'bg-amber-500/20 text-amber-300 border-amber-400/40'
      : isVerified
        ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/40'
        : 'bg-blue-500/20 text-sky-300 border-blue-400/40';

  return (
    <AnimatePresence>
      {activeCall && (
        <motion.aside
          key={activeCall.eventId}
          role="alertdialog"
          aria-live="assertive"
          aria-label="রিয়েল-টাইম ইনকামিং কল সতর্কতা"
          data-testid="global-incoming-call-shield"
          initial={{ opacity: 0, y: -24, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -20, scale: 0.96 }}
          transition={{ type: 'spring', stiffness: 420, damping: 32 }}
          className={`fixed top-4 right-3 left-3 sm:left-auto sm:right-5 sm:w-[410px] z-[60] rounded-2xl bg-[#0B1222]/95 text-slate-100 backdrop-blur-2xl border-2 overflow-hidden ${borderClasses}`}
        >
          {/* Top Accent Strip */}
          <div
            className={`h-1.5 w-full ${
              isScammer
                ? 'bg-gradient-to-r from-red-600 via-rose-500 to-red-600'
                : isSpammer
                  ? 'bg-gradient-to-r from-amber-500 via-orange-400 to-amber-500'
                  : isVerified
                    ? 'bg-gradient-to-r from-emerald-500 via-teal-400 to-emerald-500'
                    : 'bg-gradient-to-r from-blue-600 via-sky-400 to-blue-600'
            }`}
          />

          <div className="p-4 space-y-3.5">
            {/* Header Row */}
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border ${badgeClasses}`}
                >
                  {isScammer ? (
                    <ShieldAlert className="w-4.5 h-4.5 animate-pulse" />
                  ) : isSpammer ? (
                    <AlertTriangle className="w-4.5 h-4.5" />
                  ) : isVerified ? (
                    <ShieldCheck className="w-4.5 h-4.5" />
                  ) : (
                    <PhoneIncoming className="w-4.5 h-4.5 animate-pulse" />
                  )}
                </span>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-[11px] font-bold tracking-wide uppercase text-slate-300">
                      লাইভ ইনকামিং কল শিল্ড
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-md border text-[10px] font-bold ${badgeClasses}`}
                    >
                      {activeCall.callerClassLabelBn}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400 tabular-nums mt-0.5">
                    কনফিডেন্স {toBnDigits(activeCall.confidencePct)}% · ঝুঁকি{' '}
                    {toBnDigits(activeCall.riskScore10)}/১০
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleDismiss}
                aria-label="কল সতর্কতা বন্ধ করুন"
                data-testid="btn-dismiss-incoming-call"
                className="min-w-[34px] min-h-[34px] rounded-lg bg-white/[0.06] hover:bg-white/[0.14] text-slate-300 flex items-center justify-center cursor-pointer shrink-0 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Caller Identity Block */}
            <div className="p-3 rounded-xl bg-white/[0.05] border border-white/[0.08] space-y-1">
              <p className="text-base font-bold text-white leading-snug">
                {activeCall.resolvedDisplayNameBn}
              </p>
              <p className="text-xs text-slate-300 font-mono tabular-nums">
                {activeCall.maskedPhone} · {activeCall.operatorBn} ({activeCall.countryBn})
              </p>
              <p className="text-[11px] text-slate-400 leading-relaxed pt-0.5">
                {activeCall.callerBadgeBn}
              </p>
            </div>

            {/* Auto-Shield Policy + Consensus Votes */}
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border font-bold ${badgeClasses}`}
              >
                {activeCall.recommendedAction === 'AUTO_REJECT' ? (
                  <Ban className="w-3.5 h-3.5 shrink-0" />
                ) : activeCall.recommendedAction === 'SILENCE_AND_WARN' ? (
                  <VolumeX className="w-3.5 h-3.5 shrink-0" />
                ) : (
                  <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                )}
                <span>{activeCall.recommendedActionBn}</span>
              </span>

              <span className="text-slate-300 tabular-nums">
                রিপোর্ট: <strong>{toBnDigits(activeCall.reportCount)}</strong> · স্ক্যামার ভোট:{' '}
                <strong className="text-red-300">
                  {toBnDigits(activeCall.communityVotes?.scammer ?? 0)}
                </strong>
              </span>
            </div>

            {/* Action Buttons */}
            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  onNavigateHash('#/caller-id');
                  handleDismiss();
                }}
                className="min-h-[38px] px-3 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              >
                <span>বিস্তারিত যাচাই</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  onNavigateHash('#/report/new');
                  handleDismiss();
                }}
                className="min-h-[38px] px-3 py-2 rounded-xl bg-red-500/20 hover:bg-red-500/30 border border-red-400/30 text-red-200 text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              >
                <Flag className="w-3.5 h-3.5" />
                <span>রিপোর্ট করুন</span>
              </button>
            </div>
          </div>
        </motion.aside>
      )}
    </AnimatePresence>
  );
};
