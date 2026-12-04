import React from 'react';
import { motion } from 'motion/react';
import type { Verdict } from '../lib/ai';

interface RadialRiskGaugeProps {
  score100: number;
  score10: number;
  displayScore100: number;
  verdict: Verdict;
}

const toBengaliDigits = (n: number) =>
  String(n).replace(/\d/g, (d) => '০১২৩৪৫৬৭৮৯'[Number(d)] ?? d);

export const RadialRiskGauge: React.FC<RadialRiskGaugeProps> = ({
  score100,
  score10,
  displayScore100,
  verdict,
}) => {
  const clamped = Math.max(0, Math.min(100, Math.round(score100)));
  const uid = React.useId().replace(/:/g, '');

  // Semicircle geometry: center (90, 88), radius 70, sweep from 180° (left) to 0° (right)
  const cx = 90;
  const cy = 88;
  const r = 68;
  const arcLength = Math.PI * r;
  const targetOffset = arcLength * (1 - clamped / 100);

  // Needle endpoint coordinates
  const angleRad = Math.PI * (1 - clamped / 100);
  const indicatorX = cx + r * Math.cos(angleRad);
  const indicatorY = cy - r * Math.sin(angleRad);

  const glowColor =
    verdict === 'scam' || clamped >= 70
      ? '#EF4444'
      : verdict === 'suspicious' || clamped >= 40
        ? '#F59E0B'
        : verdict === 'low_risk'
          ? '#10B981'
          : '#64748B';

  return (
    <div className="relative w-44 h-28 shrink-0 mx-auto sm:mx-0 flex flex-col items-center justify-end">
      <svg
        viewBox="0 0 180 102"
        className="w-full h-full overflow-visible"
        aria-hidden="true"
      >
        <defs>
          <linearGradient
            id={`gauge-grad-${uid}`}
            x1="18"
            y1="88"
            x2="162"
            y2="88"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="#10B981" />
            <stop offset="50%" stopColor="#F59E0B" />
            <stop offset="100%" stopColor="#EF4444" />
          </linearGradient>
          <filter id={`gauge-glow-${uid}`} x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="3" result="blur" />
            <feComposite in="SourceGraphic" in2="blur" operator="over" />
          </filter>
        </defs>

        {/* Subtle tick marks along arc */}
        {Array.from({ length: 11 }, (_, idx) => {
          const tickAngle = Math.PI * (1 - idx / 10);
          const x1 = cx + (r - 11) * Math.cos(tickAngle);
          const y1 = cy - (r - 11) * Math.sin(tickAngle);
          const x2 = cx + (r - 7) * Math.cos(tickAngle);
          const y2 = cy - (r - 7) * Math.sin(tickAngle);
          return (
            <line
              key={idx}
              x1={x1}
              y1={y1}
              x2={x2}
              y2={y2}
              stroke="currentColor"
              className="text-slate-300 dark:text-slate-700"
              strokeWidth={idx % 5 === 0 ? '2' : '1.2'}
              strokeLinecap="round"
            />
          );
        })}

        {/* Track Arc */}
        <path
          d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`}
          fill="none"
          stroke="currentColor"
          className="text-slate-200 dark:text-white/10"
          strokeWidth="12"
          strokeLinecap="round"
        />

        {/* Animated Gradient Progress Arc */}
        <motion.path
          d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`}
          fill="none"
          stroke={`url(#gauge-grad-${uid})`}
          strokeWidth="12"
          strokeLinecap="round"
          strokeDasharray={arcLength}
          initial={{ strokeDashoffset: arcLength }}
          animate={{ strokeDashoffset: targetOffset }}
          transition={{ duration: 0.75, ease: [0.22, 1, 0.36, 1] }}
          filter={`url(#gauge-glow-${uid})`}
        />

        {/* Dynamic Indicator Dot */}
        <motion.circle
          cx={indicatorX}
          cy={indicatorY}
          r="5.5"
          fill="#FFFFFF"
          stroke={glowColor}
          strokeWidth="3"
          initial={{ opacity: 0, scale: 0.5 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.3, duration: 0.3 }}
        />
      </svg>

      {/* Center Digital Score Readout */}
      <div className="absolute bottom-1 inset-x-0 flex flex-col items-center justify-center pointer-events-none">
        <span
          data-testid="result-risk-score-10"
          className="text-2xl font-bold font-mono tabular-nums tracking-tight leading-none"
          style={{ color: glowColor }}
        >
          {toBengaliDigits(score10)}/১০
        </span>
        <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400 mt-1">
          ({toBengaliDigits(displayScore100)}/১০০)
        </span>
      </div>
    </div>
  );
};
