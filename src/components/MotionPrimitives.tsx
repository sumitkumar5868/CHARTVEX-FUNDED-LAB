import React, { useEffect, useState } from 'react';
import { motion, useSpring } from 'framer-motion';
import { ShieldCheck, TrendingUp, AlertTriangle, AlertCircle } from 'lucide-react';
import { SimulationResult } from '../types/simulator';
import { formatPct } from '../engine/analytics';

/**
 * Crisp geometric ascending-bar brand mark for Chartvex Funded Lab.
 */
export const ChartvexLogoMark: React.FC<{ className?: string }> = ({ className = 'w-6 h-6' }) => (
  <svg
    viewBox="0 0 28 28"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <defs>
      <linearGradient id="cvxBrandGrad" x1="0" y1="28" x2="28" y2="0" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#2563eb" />
        <stop offset="60%" stopColor="#4f46e5" />
        <stop offset="100%" stopColor="#10b981" />
      </linearGradient>
    </defs>
    <rect width="28" height="28" rx="8" fill="url(#cvxBrandGrad)" />
    <rect x="6" y="15.5" width="3.6" height="6.5" rx="1.4" fill="white" fillOpacity="0.82" />
    <rect x="12.2" y="11" width="3.6" height="11" rx="1.4" fill="white" fillOpacity="0.92" />
    <rect x="18.4" y="6.5" width="3.6" height="15.5" rx="1.4" fill="white" />
    <path
      d="M7.5 13L14 8.5L20.2 5.2"
      stroke="#a7f3d0"
      strokeWidth="1.6"
      strokeLinecap="round"
    />
  </svg>
);

interface AnimatedNumberProps {
  value: number;
  decimals?: number;
  prefix?: string;
  suffix?: string;
  className?: string;
  formatFn?: (val: number) => string;
}

/**
 * Smooth spring-physics animated readout for KPIs & probability metrics.
 */
export const AnimatedNumber: React.FC<AnimatedNumberProps> = ({
  value,
  decimals = 1,
  prefix = '',
  suffix = '',
  className = '',
  formatFn,
}) => {
  const spring = useSpring(value, { stiffness: 75, damping: 18, mass: 0.6 });
  const [display, setDisplay] = useState(value);

  useEffect(() => {
    spring.set(value);
  }, [value, spring]);

  useEffect(() => {
    const unsub = spring.on('change', (latest) => {
      setDisplay(latest);
    });
    return () => unsub();
  }, [spring]);

  if (!Number.isFinite(value)) {
    return <span className={className}>—</span>;
  }

  return (
    <span className={className}>
      {formatFn
        ? formatFn(display)
        : `${prefix}${display.toFixed(decimals)}${suffix}`}
    </span>
  );
};

interface PassGaugeRingProps {
  passPct: number;
  isDark: boolean;
}

/**
 * Animated radial SVG gauge translating pass vs fail probability visually for beginners.
 */
export const PassGaugeRing: React.FC<PassGaugeRingProps> = ({ passPct, isDark }) => {
  const clamped = Math.min(100, Math.max(0, passPct));
  const size = 148;
  const strokeWidth = 14;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - clamped / 100);

  return (
    <div className="relative inline-flex items-center justify-center shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
        <defs>
          <linearGradient id="passRingGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={isDark ? '#34d399' : '#059669'} />
            <stop offset="100%" stopColor={isDark ? '#22d3ee' : '#2563eb'} />
          </linearGradient>
        </defs>
        {/* Background track (represents failure share subtly) */}
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={isDark ? 'rgba(244, 63, 94, 0.24)' : 'rgba(225, 29, 72, 0.14)'}
          strokeWidth={strokeWidth}
        />
        {/* Animated pass sweep */}
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="url(#passRingGrad)"
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          initial={{ strokeDashoffset: circumference }}
          animate={{ strokeDashoffset: dashOffset }}
          transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
        <AnimatedNumber
          value={clamped}
          decimals={1}
          suffix="%"
          className="font-mono tabular-nums text-[28px] font-semibold tracking-tight text-[#059669] dark:text-[#34d399]"
        />
        <span className="text-[11px] font-medium text-[#64748b] dark:text-[#8fa0b8] mt-0.5">
          Pass Odds
        </span>
      </div>
    </div>
  );
};

interface BeginnerVerdictProps {
  result: SimulationResult;
}

/**
 * Plain-English verdict translating quantitative Monte Carlo numbers into beginner guidance.
 */
export const BeginnerVerdict: React.FC<BeginnerVerdictProps> = ({ result }) => {
  const pass = result.passProbabilityPct;
  const ev = result.expectedValuePerTradeR;
  const dailyShare =
    (result.failureBreakdown.daily_drawdown / result.totalSimulations) * 100;

  let tone = 'good';
  let title = 'Strong passing odds';
  let message = `With these rules and strategy, your simulated account passes roughly ${formatPct(pass, 0)} of the time with an average peak-to-trough drawdown of ${formatPct(result.avgMaxDrawdownPct, 1)}.`;
  let Icon = ShieldCheck;
  let wrapperClass =
    'bg-emerald-50/80 dark:bg-emerald-950/35 border-emerald-200/80 dark:border-emerald-800/60 text-emerald-900 dark:text-emerald-200';
  let iconClass = 'text-emerald-600 dark:text-emerald-400 bg-emerald-100 dark:bg-emerald-900/60';

  if (ev <= 0) {
    tone = 'negative';
    title = 'Negative edge — adjust win rate or reward';
    message = `Your current expectancy is ${ev.toFixed(2)}R per trade (below the ${result.breakevenWinRatePct.toFixed(1)}% breakeven win rate). Even low risk cannot make negative expectancy reliable over time.`;
    Icon = AlertCircle;
    wrapperClass =
      'bg-rose-50/85 dark:bg-rose-950/35 border-rose-200/80 dark:border-rose-800/60 text-rose-900 dark:text-rose-200';
    iconClass = 'text-rose-600 dark:text-rose-400 bg-rose-100 dark:bg-rose-900/60';
  } else if (pass < 35) {
    tone = 'warn';
    title = 'Challenging odds — consider lowering risk per trade';
    message =
      dailyShare > 20
        ? `Daily loss breaches caused ${dailyShare.toFixed(0)}% of failures. Try lowering Risk Per Trade to 0.5%–0.75% and re-running to see how much safer your curve becomes.`
        : `Even with positive expectancy (+${ev.toFixed(2)}R), random losing streaks trigger the drawdown floor often. Lowering risk per trade usually boosts pass odds sharply.`;
    Icon = AlertTriangle;
    wrapperClass =
      'bg-amber-50/85 dark:bg-amber-950/35 border-amber-200/80 dark:border-amber-800/60 text-amber-900 dark:text-amber-200';
    iconClass = 'text-amber-600 dark:text-amber-400 bg-amber-100 dark:bg-amber-900/60';
  } else if (pass < 65) {
    tone = 'balanced';
    title = 'Moderate odds — variance still matters';
    message = `Your strategy passes about ${formatPct(pass, 0)} of runs in an average of ${result.avgDaysToPass.toFixed(0)} trading days. Compare 0.5% vs 1.0% risk in the Compare tab to see the trade-off between speed and safety.`;
    Icon = TrendingUp;
    wrapperClass =
      'bg-blue-50/85 dark:bg-blue-950/35 border-blue-200/80 dark:border-blue-800/60 text-blue-900 dark:text-blue-200';
    iconClass = 'text-blue-600 dark:text-blue-400 bg-blue-100 dark:bg-blue-900/60';
  }

  return (
    <motion.div
      key={`${tone}-${Math.round(pass)}-${result.seedUsed}`}
      initial={{ opacity: 0, y: 8, scale: 0.99 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
      className={`rounded-xl border p-4 flex items-start gap-3.5 ${wrapperClass}`}
    >
      <div className={`w-9 h-9 rounded-lg inline-flex items-center justify-center shrink-0 ${iconClass}`}>
        <Icon className="w-5 h-5" />
      </div>
      <div className="space-y-0.5 min-w-0">
        <div className="text-[13.5px] font-semibold">{title}</div>
        <p className="text-[12.5px] leading-relaxed opacity-90">{message}</p>
      </div>
    </motion.div>
  );
};
