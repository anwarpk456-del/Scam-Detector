import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';

export type ShieldLogoState = 'idle' | 'scanning' | 'high_risk';

const SHIELD_EVENT_NAME = 'scamcheck:shield-state';

export function emitShieldState(state: ShieldLogoState): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent<ShieldLogoState>(SHIELD_EVENT_NAME, { detail: state }));
}

export function useShieldLogoState(): ShieldLogoState {
  const [state, setState] = useState<ShieldLogoState>('idle');

  useEffect(() => {
    const handler = (event: Event) => {
      const custom = event as CustomEvent<ShieldLogoState>;
      if (custom.detail === 'idle' || custom.detail === 'scanning' || custom.detail === 'high_risk') {
        setState(custom.detail);
      }
    };
    window.addEventListener(SHIELD_EVENT_NAME, handler);
    return () => window.removeEventListener(SHIELD_EVENT_NAME, handler);
  }, []);

  return state;
}

interface BrandShieldLogoProps {
  size?: 'sm' | 'md' | 'lg';
  showWordmark?: boolean;
  showStatusBadge?: boolean;
  subtitle?: string;
  forceState?: ShieldLogoState;
  className?: string;
}

export const BrandShieldLogo: React.FC<BrandShieldLogoProps> = ({
  size = 'md',
  showWordmark = true,
  showStatusBadge = true,
  subtitle,
  forceState,
  className = '',
}) => {
  const liveState = useShieldLogoState();
  const state = forceState ?? liveState;

  const dimensions =
    size === 'sm' ? 'w-9 h-9' : size === 'lg' ? 'w-12 h-12' : 'w-10 h-10';

  const palette =
    state === 'high_risk'
      ? {
          gradStart: '#EF4444',
          gradEnd: '#F97316',
          strokeOuter: '#FCA5A5',
          coreBg: 'rgba(239, 68, 68, 0.14)',
          beacon: '#EF4444',
          ringClass: 'ring-red-500/30',
          badgeBg:
            'bg-red-500/12 border-red-500/35 text-red-600 dark:text-red-300',
          dotBg: 'bg-red-500',
          badgeText: 'উচ্চ ঝুঁকি শনাক্ত',
          radarSpeed: 1.8,
        }
      : state === 'scanning'
        ? {
            gradStart: '#3B82F6',
            gradEnd: '#06B6D4',
            strokeOuter: '#93C5FD',
            coreBg: 'rgba(59, 130, 246, 0.15)',
            beacon: '#38BDF8',
            ringClass: 'ring-blue-500/35',
            badgeBg:
              'bg-blue-500/12 border-blue-500/35 text-blue-600 dark:text-sky-300',
            dotBg: 'bg-sky-400',
            badgeText: 'লাইভ স্ক্যান চলছে',
            radarSpeed: 0.9,
          }
        : {
            gradStart: '#10B981',
            gradEnd: '#3B82F6',
            strokeOuter: '#6EE7B7',
            coreBg: 'rgba(16, 185, 129, 0.12)',
            beacon: '#10B981',
            ringClass: 'ring-emerald-500/25',
            badgeBg:
              'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300',
            dotBg: 'bg-emerald-400',
            badgeText: 'লাইভ শিল্ড ২.০',
            radarSpeed: 3.4,
          };

  const uid = React.useId().replace(/:/g, '');

  return (
    <div className={`inline-flex items-center gap-3 select-none ${className}`}>
      {/* Animated Double-Layer Cyber-Shield SVG Emblem */}
      <div
        className={`relative ${dimensions} shrink-0 flex items-center justify-center rounded-2xl ring-1 ${palette.ringClass} transition-all duration-300`}
        style={{ background: palette.coreBg }}
        data-testid="brand-shield-emblem"
        data-shield-state={state}
      >
        {/* Fast sonar ripple when scanning or high-risk */}
        {state !== 'idle' && (
          <motion.span
            aria-hidden="true"
            className="absolute inset-0 rounded-2xl border"
            style={{ borderColor: palette.beacon }}
            initial={{ opacity: 0.75, scale: 0.92 }}
            animate={{ opacity: 0, scale: 1.4 }}
            transition={{
              duration: state === 'scanning' ? 1.05 : 1.35,
              repeat: Infinity,
              ease: 'easeOut',
            }}
          />
        )}

        <svg
          viewBox="0 0 40 40"
          fill="none"
          className="w-[82%] h-[82%] overflow-visible"
          aria-hidden="true"
        >
          <defs>
            <linearGradient
              id={`shield-grad-${uid}`}
              x1="6"
              y1="4"
              x2="34"
              y2="36"
              gradientUnits="userSpaceOnUse"
            >
              <stop offset="0%" stopColor={palette.gradStart} />
              <stop offset="100%" stopColor={palette.gradEnd} />
            </linearGradient>
            <linearGradient
              id={`radar-sweep-${uid}`}
              x1="20"
              y1="8"
              x2="32"
              y2="24"
              gradientUnits="userSpaceOnUse"
            >
              <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.65" />
              <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
            </linearGradient>
            <clipPath id={`inner-shield-clip-${uid}`}>
              <path d="M20 7.2L10.5 11.1V18.9C10.5 24.9 14.5 30.2 20 32.1C25.5 30.2 29.5 24.9 29.5 18.9V11.1L20 7.2Z" />
            </clipPath>
          </defs>

          {/* Outer Protective Cyber-Shield Shell */}
          <path
            d="M20 3.2L6.2 8.8V19C6.2 27.2 12.1 34.4 20 36.8C27.9 34.4 33.8 27.2 33.8 19V8.8L20 3.2Z"
            fill={`url(#shield-grad-${uid})`}
            fillOpacity="0.16"
            stroke={`url(#shield-grad-${uid})`}
            strokeWidth="1.7"
          />

          {/* Inner Core Shield */}
          <path
            d="M20 7.2L10.5 11.1V18.9C10.5 24.9 14.5 30.2 20 32.1C25.5 30.2 29.5 24.9 29.5 18.9V11.1L20 7.2Z"
            fill={`url(#shield-grad-${uid})`}
            stroke={palette.strokeOuter}
            strokeOpacity="0.65"
            strokeWidth="1.1"
          />

          {/* Subtle Continuous Radar Sweep Inside Core */}
          <g clipPath={`url(#inner-shield-clip-${uid})`}>
            <motion.g
              animate={{ rotate: 360 }}
              transition={{
                duration: palette.radarSpeed,
                repeat: Infinity,
                ease: 'linear',
              }}
              style={{ transformOrigin: '20px 19.5px' }}
            >
              <path
                d="M20 19.5L20 7L32 14Z"
                fill={`url(#radar-sweep-${uid})`}
              />
            </motion.g>
          </g>

          {/* Inner Cyber Core Check / Alert Mark */}
          {state === 'high_risk' ? (
            <path
              d="M20 14.5V20.5M20 24.2H20.02"
              stroke="#FFFFFF"
              strokeWidth="2.4"
              strokeLinecap="round"
            />
          ) : (
            <path
              d="M15.4 19.8L18.6 23L24.8 16.5"
              stroke="#FFFFFF"
              strokeWidth="2.3"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}
        </svg>

        {/* Live Pulsing Beacon Dot at Top-Right Corner of Shield */}
        <span
          aria-hidden="true"
          className="absolute -top-0.5 -right-0.5 flex h-3 w-3"
        >
          <span
            className="animate-ping absolute inline-flex h-full w-full rounded-full opacity-75"
            style={{ backgroundColor: palette.beacon }}
          />
          <span
            className="relative inline-flex rounded-full h-3 w-3 border-2 border-white dark:border-[#060A13]"
            style={{ backgroundColor: palette.beacon }}
          />
        </span>
      </div>

      {/* Bangla Typography + Glassmorphic Live Shield 2.0 Badge */}
      {showWordmark && (
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-lg font-bold tracking-tight text-slate-900 dark:text-white leading-none">
              স্ক্যাম চেক
            </span>
            {showStatusBadge && (
              <span
                className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md border text-[10px] font-semibold backdrop-blur-md transition-colors ${palette.badgeBg}`}
              >
                <span className="relative flex h-1.5 w-1.5">
                  <span
                    className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${palette.dotBg}`}
                  />
                  <span
                    className={`relative inline-flex rounded-full h-1.5 w-1.5 ${palette.dotBg}`}
                  />
                </span>
                <span className="whitespace-nowrap">{palette.badgeText}</span>
              </span>
            )}
          </div>
          {subtitle && (
            <span className="text-[11px] text-slate-500 dark:text-slate-400 block truncate mt-0.5">
              {subtitle}
            </span>
          )}
        </div>
      )}
    </div>
  );
};
