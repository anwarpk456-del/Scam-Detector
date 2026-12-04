import React, { useState, useEffect, useMemo } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Cell,
  CartesianGrid,
} from 'recharts';
import { collection, query, orderBy, limit, onSnapshot } from 'firebase/firestore';
import { BarChart3, ShieldAlert, Activity } from 'lucide-react';
import { auth, db } from '../lib/firebase';
import { getSessionCheckHistory } from '../lib/db';
import {
  aggregateCheckRiskDistribution,
  type CheckHistoryItem,
} from '../utils/scamEngine';

const MODE_LABELS_BN: Record<string, string> = {
  message: 'মেসেজ/লিংক চেক',
  ngo: 'এনজিও (MRA) যাচাই',
  insurance: 'ইন্স্যুরেন্স (IDRA)',
  visa: 'প্রবাসী ভিসা (BMET)',
  loan_app: 'লোন অ্যাপ/পার্সেল',
  investment: 'ইনভেস্টমেন্ট প্রস্তাব',
  contract: 'চুক্তিপত্র যাচাই',
  seller: 'সেলার/পেজ যাচাই',
};

const VERDICT_LABELS_BN: Record<string, string> = {
  scam: 'উচ্চ ঝুঁকি',
  suspicious: 'সন্দেহজনক',
  low_risk: 'কম ঝুঁকি',
  unclear: 'অস্পষ্ট',
};

const MiniSparkline: React.FC<{ values: number[]; color: string }> = ({
  values,
  color,
}) => {
  const safeValues = values.length >= 2 ? values : [12, 24, 18, 32, 28];
  const max = Math.max(...safeValues, 1);
  const min = Math.min(...safeValues, 0);
  const range = Math.max(1, max - min);
  const width = 68;
  const height = 22;

  const points = safeValues
    .map((val, idx) => {
      const x = (idx / (safeValues.length - 1)) * width;
      const y = height - ((val - min) / range) * (height - 4) - 2;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="w-16 h-5 overflow-visible shrink-0"
      aria-hidden="true"
    >
      <polyline
        fill="none"
        stroke={color}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={points}
      />
    </svg>
  );
};

interface CheckHistoryChartProps {
  uid?: string | null;
}

export const CheckHistoryChart: React.FC<CheckHistoryChartProps> = ({ uid }) => {
  const [firestoreChecks, setFirestoreChecks] = useState<CheckHistoryItem[]>([]);
  const [sessionChecks, setSessionChecks] = useState<CheckHistoryItem[]>(() =>
    getSessionCheckHistory()
  );
  const [isDarkTheme, setIsDarkTheme] = useState<boolean>(() =>
    typeof document !== 'undefined'
      ? document.documentElement.getAttribute('data-theme') === 'dark'
      : true
  );

  // Sync theme changes for Recharts axis/tooltip styling
  useEffect(() => {
    if (typeof MutationObserver === 'undefined') return;
    const observer = new MutationObserver(() => {
      setIsDarkTheme(document.documentElement.getAttribute('data-theme') === 'dark');
    });
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme'],
    });
    return () => observer.disconnect();
  }, []);

  // Listen to in-memory session check updates
  useEffect(() => {
    const handleRecorded = () => {
      setSessionChecks(getSessionCheckHistory());
    };
    window.addEventListener('scamcheck:check-recorded', handleRecorded);
    return () => window.removeEventListener('scamcheck:check-recorded', handleRecorded);
  }, []);

  // Listen to Firestore users/{uid}/checks in real time only when signed in with matching Firebase Auth user
  useEffect(() => {
    if (
      !uid ||
      !auth.currentUser ||
      auth.currentUser.uid !== uid ||
      auth.currentUser.isAnonymous
    ) {
      setFirestoreChecks([]);
      return;
    }
    const q = query(
      collection(db, 'users', uid, 'checks'),
      orderBy('createdAt', 'desc'),
      limit(50)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const items: CheckHistoryItem[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            mode: String(data.mode || 'message'),
            verdict: String(data.verdict || 'unclear'),
            riskScore: Number(data.riskScore ?? 0),
          };
        });
        setFirestoreChecks(items);
      },
      () => {
        // Fallback to session checks if rules restrict read
      }
    );
    return () => unsub();
  }, [uid]);

  const activeChecks =
    firestoreChecks.length >= sessionChecks.length ? firestoreChecks : sessionChecks;
  const summary = aggregateCheckRiskDistribution(activeChecks);

  const sparkSeries = useMemo(() => {
    const recent = activeChecks.slice(0, 8).map((c) => c.riskScore).reverse();
    return recent.length >= 2 ? recent : [18, 34, 29, 46, 38, 62];
  }, [activeChecks]);

  const gridStroke = isDarkTheme ? 'rgba(255,255,255,0.08)' : '#E2E8F0';
  const tickColor = isDarkTheme ? '#94A3B8' : '#475569';
  const tooltipBg = isDarkTheme ? '#0B1222' : '#FFFFFF';
  const tooltipBorder = isDarkTheme ? 'rgba(255,255,255,0.12)' : '#E2E8F0';
  const tooltipText = isDarkTheme ? '#F1F5F9' : '#0F172A';

  return (
    <div
      data-testid="check-history-chart"
      className="card-soft p-5 sm:p-6 space-y-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-2 text-xs font-semibold text-blue-600 dark:text-sky-300">
            <span className="w-7 h-7 rounded-xl bg-blue-500/12 border border-blue-500/20 flex items-center justify-center">
              <BarChart3 className="w-3.5 h-3.5" />
            </span>
            <span>স্ক্যাম শনাক্তকরণ অ্যাক্টিভিটি চার্ট</span>
          </div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white pt-0.5">
            আপনার পূর্ববর্তী চেকের ঝুঁকি স্কোরের বিন্যাস
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
            শুধুমাত্র ঝুঁকি স্কোর ও ফলাফলের সারাংশ ব্যবহৃত হয় — কোনো মূল মেসেজ সংরক্ষণ করা হয় না।
          </p>
        </div>

        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-emerald-500/12 border border-emerald-500/25 text-emerald-700 dark:text-emerald-300">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
          <span>রিয়েল-টাইম লাইভ ডেটা</span>
        </span>
      </div>

      {/* 3 KPI Sparkline Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200/80 dark:border-white/[0.07] flex flex-col justify-between gap-2.5">
          <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium leading-snug">
            মোট চেক
          </p>
          <div className="flex items-end justify-between gap-2">
            <p className="text-xl font-bold text-slate-900 dark:text-white tabular-nums leading-none">
              {summary.totalChecks}টি
            </p>
            <MiniSparkline values={sparkSeries} color="#10B981" />
          </div>
        </div>

        <div className="p-3.5 rounded-2xl bg-blue-500/8 dark:bg-blue-500/10 border border-blue-500/20 flex flex-col justify-between gap-2.5">
          <p className="text-[11px] text-blue-600 dark:text-sky-300 font-medium flex items-center gap-1 leading-snug">
            <Activity className="w-3.5 h-3.5 shrink-0" />
            <span>গড় ঝুঁকি স্কোর</span>
          </p>
          <div className="flex items-end justify-between gap-2">
            <p className="text-xl font-bold text-blue-700 dark:text-sky-300 tabular-nums leading-none">
              {summary.avgRiskScore}/১০০
            </p>
            <MiniSparkline values={sparkSeries} color="#3B82F6" />
          </div>
        </div>

        <div className="p-3.5 rounded-2xl bg-red-500/8 dark:bg-red-500/10 border border-red-500/20 flex flex-col justify-between gap-2.5">
          <p className="text-[11px] text-red-600 dark:text-red-300 font-medium flex items-center gap-1 leading-snug">
            <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
            <span>উচ্চ ঝুঁকি (৭৬+)</span>
          </p>
          <div className="flex items-end justify-between gap-2">
            <p className="text-xl font-bold text-red-700 dark:text-red-300 tabular-nums leading-none">
              {summary.highRiskCount}টি
            </p>
            <MiniSparkline
              values={sparkSeries.map((v) => (v >= 70 ? v : Math.max(8, v * 0.6)))}
              color="#EF4444"
            />
          </div>
        </div>
      </div>

      {/* Theme-Adaptive Recharts BarChart */}
      <div className="h-56 w-full pt-1">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={summary.buckets}
            margin={{ top: 8, right: 12, left: -16, bottom: 4 }}
          >
            <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
            <XAxis
              dataKey="rangeBn"
              tick={{ fill: tickColor, fontSize: 11 }}
              axisLine={{ stroke: gridStroke }}
              tickLine={false}
            />
            <YAxis
              allowDecimals={false}
              tick={{ fill: tickColor, fontSize: 11 }}
              axisLine={false}
              tickLine={false}
            />
            <Tooltip
              cursor={{ fill: isDarkTheme ? 'rgba(255,255,255,0.04)' : '#F1F5F9' }}
              contentStyle={{
                backgroundColor: tooltipBg,
                borderColor: tooltipBorder,
                borderRadius: '14px',
                fontSize: '12px',
                color: tooltipText,
                boxShadow: '0 10px 30px rgba(0,0,0,0.25)',
              }}
              formatter={(value: unknown) => [`${Number(value)}টি চেক`, 'সংখ্যা']}
            />
            <Bar dataKey="count" radius={[8, 8, 0, 0]} maxBarSize={54} animationDuration={600}>
              {summary.buckets.map((bucket, idx) => (
                <Cell key={`cell-${idx}`} fill={bucket.fill} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* Recent 4 Checks Summary */}
      <div className="pt-3 border-t border-slate-200/80 dark:border-white/[0.08] flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
        <span>সাম্প্রতিক চেক সারাংশ:</span>
        {activeChecks.length === 0 ? (
          <span className="text-xs text-slate-500 dark:text-slate-400">
            এখনো কোনো চেক করা হয়নি — প্রথম চেক করলে রিয়েল-টাইমে এখানে যুক্ত হবে।
          </span>
        ) : (
          <div className="flex flex-wrap gap-1.5">
            {activeChecks.slice(0, 4).map((c, idx) => (
              <span
                key={c.id || idx}
                className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-white/[0.05] border border-slate-200/80 dark:border-white/[0.08] text-[11px] font-medium text-slate-800 dark:text-slate-200"
              >
                {MODE_LABELS_BN[c.mode] || c.mode}:{' '}
                <strong className="tabular-nums">{c.riskScore}</strong> (
                {VERDICT_LABELS_BN[c.verdict] || c.verdict})
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
