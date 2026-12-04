import React from 'react';
import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/usePWAInstall';

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-20 lg:bottom-5 left-4 z-50 flex items-center gap-2 rounded-xl bg-amber-500/95 backdrop-blur-md px-3.5 py-2 text-xs font-bold text-slate-950 shadow-xl border border-amber-300/60"
    >
      <WifiOff className="w-3.5 h-3.5 shrink-0" />
      <span>অফলাইন মোড — ক্যাশ করা সুরক্ষা গাইড ও অফলাইন চেকার চালু আছে</span>
    </div>
  );
};
