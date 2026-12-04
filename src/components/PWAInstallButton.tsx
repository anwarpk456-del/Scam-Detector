import React, { useState } from 'react';
import { Download, Smartphone, X, Share } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  compact?: boolean;
  onNavigateAndroid?: () => void;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  compact = false,
  onNavigateAndroid,
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        data-testid="pwa-install-btn"
        className="min-h-[38px] px-3 py-1.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-sm transition-all active:scale-[0.98] cursor-pointer whitespace-nowrap"
      >
        <Download className="w-3.5 h-3.5 shrink-0" />
        <span>{compact ? 'ইনস্টল' : 'অ্যাপ ইনস্টল করুন'}</span>
      </button>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setShowGuide(true)}
        data-testid="pwa-install-guide-btn"
        className="min-h-[38px] px-3 py-1.5 rounded-xl bg-emerald-500/10 dark:bg-emerald-500/15 border border-emerald-500/25 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/20 text-xs font-bold inline-flex items-center gap-1.5 transition-all active:scale-[0.98] cursor-pointer whitespace-nowrap"
      >
        <Smartphone className="w-3.5 h-3.5 shrink-0" />
        <span className="hidden xl:inline">{isIOS ? 'iPhone-এ ইনস্টল' : 'ফোনে ইনস্টল করুন'}</span>
        <span className="xl:hidden">অ্যাপ</span>
      </button>

      {showGuide && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-guide-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
        >
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-[#0D1424] border border-slate-200 dark:border-white/10 p-6 shadow-2xl space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1">
                <h3
                  id="pwa-guide-title"
                  className="text-base font-bold text-slate-900 dark:text-white"
                >
                  ফোনে স্ক্যাম চেক অ্যাপ ইনস্টল করুন
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {isIOS
                    ? 'iPhone / iPad Safari-তে হোম স্ক্রিনে যুক্ত করুন'
                    : 'Android ও ডেস্কটপে সরাসরি অ্যাপ হিসেবে ব্যবহার করুন'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="বন্ধ করুন"
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-white/10 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isIOS ? (
              <ol className="list-decimal list-inside space-y-2 text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                <li className="flex items-center gap-1.5">
                  <span>১. Safari টুলবারের</span>
                  <Share className="w-3.5 h-3.5 inline text-blue-500" />
                  <strong>Share</strong>
                  <span>বাটনে ট্যাপ করুন।</span>
                </li>
                <li>
                  ২. নিচে স্ক্রল করে <strong>Add to Home Screen</strong> নির্বাচন করুন।
                </li>
                <li>
                  ৩. উপরে ডানদিকে <strong>Add</strong> চাপলে ফোনে অ্যাপ আইকন চলে আসবে।
                </li>
              </ol>
            ) : (
              <ol className="list-decimal list-inside space-y-2 text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                <li>
                  Chrome / Edge ব্রাউজারের মেনু (<strong>⋮</strong>) থেকে{' '}
                  <strong>Install app / Add to Home screen</strong> ট্যাপ করুন।
                </li>
                <li>
                  ইনস্টল হলে এটি অফলাইনেও খুলবে এবং রিয়েল-টাইম স্ক্যাম সতর্কতা দেবে।
                </li>
                <li>
                  ফোনে কল আসার সাথে সাথে <strong>ভাসমান কলার আইডি পপ-আপ ও অটো-ব্লক</strong> পেতে
                  নেটিভ Android কম্প্যানিয়ন অ্যাপটি ব্যবহার করুন।
                </li>
              </ol>
            )}

            <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
              {onNavigateAndroid && (
                <button
                  type="button"
                  onClick={() => {
                    setShowGuide(false);
                    onNavigateAndroid();
                  }}
                  className="min-h-[40px] px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold cursor-pointer"
                >
                  Android কলার শিল্ড দেখুন
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="min-h-[40px] px-4 py-2 rounded-xl bg-slate-100 dark:bg-white/10 text-slate-800 dark:text-slate-200 text-xs font-semibold cursor-pointer"
              >
                বন্ধ করুন
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
