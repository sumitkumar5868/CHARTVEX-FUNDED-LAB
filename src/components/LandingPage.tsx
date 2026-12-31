import React, { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  BarChart3,
  FileDown,
  GitCompare,
  Play,
  ShieldCheck,
  SlidersHorizontal,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  ResponsiveContainer,
  ReferenceLine,
  YAxis,
} from 'recharts';
import { PropFirmProfile, SimulationConfig } from '../types/simulator';
import { runMonteCarloSimulation } from '../engine/monteCarlo';
import { formatPct } from '../engine/analytics';
import { AnimatedNumber, PassGaugeRing } from './MotionPrimitives';

interface LandingPageProps {
  firms: PropFirmProfile[];
  baseConfig: SimulationConfig;
  theme: 'light' | 'dark';
  onStartSimulator: () => void;
  onSelectFirmAndSimulate: (firmId: string) => void;
  onNavigateTab: (tab: 'simulator' | 'firms' | 'compare' | 'builder' | 'history') => void;
}

export const LandingPage: React.FC<LandingPageProps> = ({
  firms,
  baseConfig,
  theme,
  onStartSimulator,
  onSelectFirmAndSimulate,
  onNavigateTab,
}) => {
  const isDark = theme === 'dark';
  const [demoRiskPct, setDemoRiskPct] = useState<0.5 | 1.0 | 2.0>(1.0);
  const [demoWinRate, setDemoWinRate] = useState<number>(48);

  const primaryFirm = firms[0];
  const primaryProgram = primaryFirm.programs[0];

  // Real live Monte Carlo preview (deterministic seed, 1,200 fast trials for instant slider response)
  const previewResult = useMemo(() => {
    const cfg: SimulationConfig = {
      ...baseConfig,
      firmId: primaryFirm.id,
      firmName: primaryFirm.name,
      programId: primaryProgram.id,
      programName: primaryProgram.name,
      verificationStatus: primaryProgram.verificationStatus,
      accountSize: 100000,
      rules: primaryProgram.rules,
      strategy: {
        ...baseConfig.strategy,
        winRatePct: demoWinRate,
        riskPerTradePct: demoRiskPct,
        riskReward: 2.0,
        tradesPerDay: 2,
        startingBalance: 100000,
      },
      numSimulations: 3000,
      seed: 202612,
    };
    return runMonteCarloSimulation(cfg, { maxSampleCurves: 8 });
  }, [baseConfig, primaryFirm, primaryProgram, demoRiskPct, demoWinRate]);

  // Real risk comparison table computed straight from the engine (no fabricated numbers!)
  const riskComparison = useMemo(() => {
    return ([0.5, 1.0, 2.0] as const).map((risk) => {
      const cfg: SimulationConfig = {
        ...baseConfig,
        firmId: primaryFirm.id,
        firmName: primaryFirm.name,
        programId: primaryProgram.id,
        programName: primaryProgram.name,
        accountSize: 100000,
        rules: primaryProgram.rules,
        strategy: {
          ...baseConfig.strategy,
          winRatePct: 48,
          riskPerTradePct: risk,
          riskReward: 2.0,
          tradesPerDay: 2,
          startingBalance: 100000,
        },
        numSimulations: 3000,
        seed: 771122,
      };
      const res = runMonteCarloSimulation(cfg, { maxSampleCurves: 4 });
      return {
        risk,
        passPct: res.passProbabilityPct,
        avgDd: res.avgMaxDrawdownPct,
        avgDays: res.avgDaysToPass,
        maxLoseStreak: res.maxLosingStreakOverall,
        dailyFailShare:
          (res.failureBreakdown.daily_drawdown / res.totalSimulations) * 100,
      };
    });
  }, [baseConfig, primaryFirm, primaryProgram]);

  const miniBandData = useMemo(
    () => previewResult.dailyBands.slice(0, 42),
    [previewResult]
  );

  const passColor = isDark ? '#10b981' : '#059669';
  const failColor = isDark ? '#f43f5e' : '#e11d48';
  const cobaltColor = isDark ? '#60a5fa' : '#2563eb';

  return (
    <div className="space-y-16 sm:space-y-24 pb-8">
      {/* 1. HERO SPLIT */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch pt-4 sm:pt-8">
        {/* Left Copy Column */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
          className="lg:col-span-6 flex flex-col justify-center space-y-6"
        >
          <div className="text-[13px] font-semibold tracking-wide text-[#2563eb] dark:text-[#60a5fa]">
            Universal Prop Firm Challenge Simulator
          </div>

          <h1
            className="font-display font-bold tracking-tight text-[#0f172a] dark:text-[#f8fafc] leading-[1.08]"
            style={{ fontSize: 'clamp(2.35rem, 4.1vw, 3.6rem)' }}
          >
            Know your passing odds before you buy a challenge.
          </h1>

          <p className="text-[16px] sm:text-[17px] leading-relaxed text-[#475569] dark:text-[#cbd5e1] max-w-xl">
            Pick any prop firm, load its verified evaluation rules, and run up to 10,000 independent Monte Carlo simulations in seconds. See your true pass probability, drawdown risk, and expected timeline—in plain English.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <motion.button
              type="button"
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.97 }}
              onClick={onStartSimulator}
              className="btn-shimmer h-12 px-6 rounded-xl bg-gradient-to-r from-[#2563eb] via-[#4f46e5] to-[#059669] text-white text-[14.5px] font-semibold inline-flex items-center gap-2 shadow-lg shadow-blue-600/20 hover:shadow-xl hover:shadow-blue-600/30 transition-shadow cursor-pointer"
            >
              <Play className="w-4 h-4 fill-current" />
              Launch Simulator
            </motion.button>

            <button
              type="button"
              onClick={() => onNavigateTab('firms')}
              className="h-12 px-5 rounded-xl border border-[#dde4f0] dark:border-[#232f46] bg-white/80 dark:bg-[#111827]/80 text-[14px] font-semibold text-[#0f172a] dark:text-[#f8fafc] hover:border-blue-400 transition-colors inline-flex items-center gap-1.5 cursor-pointer"
            >
              Browse Firms <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12.5px] text-[#64748b] dark:text-[#8fa0b8] pt-1">
            <span>Free public tool</span>
            <span aria-hidden="true">·</span>
            <span>No login required</span>
            <span aria-hidden="true">·</span>
            <span>Runs locally in your browser</span>
            <span aria-hidden="true">·</span>
            <span>Verified source URLs</span>
          </div>
        </motion.div>

        {/* Right Interactive Live Preview Card */}
        <motion.div
          initial={{ opacity: 0, y: 18, scale: 0.985 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.55, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
          className="lg:col-span-6 flex"
        >
          <div className="surface-card rounded-2xl p-5 sm:p-7 w-full flex flex-col justify-between gap-5 relative overflow-hidden">
            <div
              aria-hidden="true"
              className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#2563eb] via-[#7c3aed] to-[#10b981]"
            />

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-[12px] font-medium text-[#64748b] dark:text-[#8fa0b8]">
                  Try it live · 3,000 real simulations
                </div>
                <div className="text-[15px] font-semibold text-[#0f172a] dark:text-[#f8fafc]">
                  {primaryFirm.name} · {primaryProgram.name} ($100k)
                </div>
              </div>
              <span className="font-mono text-[12px] font-semibold text-[#059669] dark:text-[#34d399]">
                1:2 R:R · 2 trades/day
              </span>
            </div>

            {/* Interactive Risk Selector + Animated Gauge */}
            <div className="flex flex-col sm:flex-row items-center gap-6 py-2">
              <PassGaugeRing passPct={previewResult.passProbabilityPct} isDark={isDark} />

              <div className="flex-1 w-full space-y-4">
                <div className="grid grid-cols-2 gap-3 text-[12px]">
                  <div className="p-3 rounded-xl bg-[#f3f6fc] dark:bg-[#090e1a] border border-[#e5ecf6] dark:border-[#1f2a40]">
                    <div className="text-[#64748b] dark:text-[#8fa0b8]">Avg Days</div>
                    <AnimatedNumber
                      value={previewResult.avgDaysToPass}
                      decimals={1}
                      suffix="d"
                      className="font-mono tabular-nums text-[20px] font-semibold text-[#0f172a] dark:text-[#f8fafc]"
                    />
                  </div>
                  <div className="p-3 rounded-xl bg-[#f3f6fc] dark:bg-[#090e1a] border border-[#e5ecf6] dark:border-[#1f2a40]">
                    <div className="text-[#64748b] dark:text-[#8fa0b8]">Avg Max DD</div>
                    <AnimatedNumber
                      value={previewResult.avgMaxDrawdownPct}
                      decimals={1}
                      suffix="%"
                      className="font-mono tabular-nums text-[20px] font-semibold text-[#e11d48] dark:text-[#fb7185]"
                    />
                  </div>
                </div>

                {/* Live Interactive Controls */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between text-[12px]">
                    <span className="font-medium text-[#475569] dark:text-[#94a3b8]">
                      Risk per trade
                    </span>
                    <div className="inline-flex items-center gap-1 p-0.5 rounded-lg bg-[#eef2f9] dark:bg-[#090e1a] border border-[#dde4f0] dark:border-[#232f46]">
                      {([0.5, 1.0, 2.0] as const).map((r) => (
                        <button
                          key={r}
                          type="button"
                          onClick={() => setDemoRiskPct(r)}
                          className={`px-2.5 py-1 rounded-md font-mono text-[11.5px] font-semibold transition-all cursor-pointer ${
                            demoRiskPct === r
                              ? r === 2.0
                                ? 'bg-rose-600 text-white'
                                : r === 0.5
                                  ? 'bg-emerald-600 text-white'
                                  : 'bg-blue-600 text-white'
                              : 'text-[#64748b] dark:text-[#8fa0b8]'
                          }`}
                        >
                          {r}%
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-[12px]">
                      <span className="font-medium text-[#475569] dark:text-[#94a3b8]">
                        Win rate
                      </span>
                      <span className="font-mono tabular-nums font-bold text-[#059669] dark:text-[#34d399]">
                        {demoWinRate}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={30}
                      max={65}
                      step={1}
                      value={demoWinRate}
                      onChange={(e) => setDemoWinRate(Number(e.target.value))}
                      aria-label="Preview win rate"
                      className="quant-slider"
                      style={
                        {
                          '--slider-color': '#059669',
                          background: `linear-gradient(to right, #059669 0%, #059669 ${((demoWinRate - 30) / 35) * 100}%, rgba(148,163,184,0.28) ${((demoWinRate - 30) / 35) * 100}%, rgba(148,163,184,0.28) 100%)`,
                        } as React.CSSProperties
                      }
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Miniature Live Equity Fan Chart */}
            <div className="h-[135px] w-full rounded-xl bg-[#f8fafd] dark:bg-[#090e1a] border border-[#e5ecf6] dark:border-[#1f2a40] p-2">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={miniBandData} margin={{ top: 6, right: 6, left: 6, bottom: 0 }}>
                  <defs>
                    <linearGradient id="heroP90" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor={passColor} stopOpacity={0.28} />
                      <stop offset="95%" stopColor={passColor} stopOpacity={0.02} />
                    </linearGradient>
                    <linearGradient id="heroP10" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor={failColor} stopOpacity={0.2} />
                      <stop offset="95%" stopColor={failColor} stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <YAxis hide domain={['auto', 'auto']} />
                  <ReferenceLine y={100000} stroke={cobaltColor} strokeOpacity={0.3} strokeDasharray="3 3" />
                  <Area type="monotone" dataKey="p90" stroke={passColor} fill="url(#heroP90)" strokeWidth={1.8} isAnimationActive={false} />
                  <Area type="monotone" dataKey="p50" stroke={cobaltColor} fill="transparent" strokeWidth={2.2} isAnimationActive={false} />
                  <Area type="monotone" dataKey="p10" stroke={failColor} fill="url(#heroP10)" strokeWidth={1.8} isAnimationActive={false} />
                </AreaChart>
              </ResponsiveContainer>
            </div>

            <div className="flex items-center justify-between text-[12px]">
              <span className="text-[#64748b] dark:text-[#8fa0b8]">
                P10 downside · Median · P90 upside over 42 days
              </span>
              <button
                type="button"
                onClick={onStartSimulator}
                className="font-semibold text-[#2563eb] dark:text-[#60a5fa] hover:underline inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
              >
                Full charts <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </motion.div>
      </section>

      {/* 2. SUPPORTED PROP FIRMS QUICK-LAUNCH STRIP */}
      <motion.section
        initial={{ opacity: 0, y: 12 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.25 }}
        transition={{ duration: 0.4 }}
        className="space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-[12.5px] font-semibold text-[#475569] dark:text-[#94a3b8]">
            Pre-loaded rule profiles — click any firm to simulate
          </div>
          <button
            type="button"
            onClick={() => onNavigateTab('firms')}
            className="text-[12.5px] font-semibold text-[#2563eb] dark:text-[#60a5fa] hover:underline cursor-pointer"
          >
            View all sources & verification dates →
          </button>
        </div>

        <div className="flex flex-wrap gap-2.5">
          {firms
            .filter((f) => f.id !== 'instant-funding-template')
            .map((firm) => (
              <motion.button
                key={firm.id}
                type="button"
                whileHover={{ y: -2 }}
                whileTap={{ scale: 0.97 }}
                onClick={() => onSelectFirmAndSimulate(firm.id)}
                className="px-4 py-2.5 rounded-xl border border-[#dde4f0] dark:border-[#232f46] bg-white dark:bg-[#111827] hover:border-blue-400/70 text-[13.5px] font-semibold text-[#0f172a] dark:text-[#f8fafc] transition-colors inline-flex items-center gap-2 cursor-pointer"
              >
                <span>{firm.name}</span>
                <span className="text-[11px] font-mono text-[#059669] dark:text-[#34d399]">
                  {firm.programs.length}
                </span>
              </motion.button>
            ))}
        </div>
      </motion.section>

      {/* 3. ASYMMETRIC BENTO CAPABILITIES */}
      <section className="space-y-6">
        <div className="space-y-2 max-w-2xl">
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#0f172a] dark:text-[#f8fafc]">
            Built for realistic challenge math, not guesswork.
          </h2>
          <p className="text-[15px] text-[#475569] dark:text-[#94a3b8]">
            Every evaluation rule changes your survival curve. Chartvex models the exact mechanics traders overlook before buying an account.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {/* Wide feature 01 */}
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.42 }}
            className="lg:col-span-2 surface-card rounded-2xl p-6 sm:p-7 flex flex-col justify-between gap-5"
          >
            <div className="space-y-2.5">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-lg bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 inline-flex items-center justify-center">
                  <BarChart3 className="w-5 h-5" />
                </div>
                <span className="text-[12px] font-semibold text-[#64748b] dark:text-[#8fa0b8]">
                  01. Multi-Stage Monte Carlo Engine
                </span>
              </div>
              <h3 className="text-xl font-bold text-[#0f172a] dark:text-[#f8fafc]">
                Test 1-Step, 2-Step, Instant, and 3-Step rules independently
              </h3>
              <p className="text-[14.5px] leading-relaxed text-[#475569] dark:text-[#cbd5e1] max-w-xl">
                Models static vs. trailing drawdown (with optional lock-at-start), equity vs. balance checks, daily rollover resets, non-fatal daily pause lockouts, minimum profitable days, max trading days, and consistency caps.
              </p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-[#e5ecf6] dark:border-[#1f2a40] text-[12.5px]">
              <div>
                <div className="font-mono font-semibold text-[#2563eb] dark:text-[#60a5fa]">3k–10k</div>
                <div className="text-[#64748b] dark:text-[#8fa0b8]">Web Worker runs</div>
              </div>
              <div>
                <div className="font-mono font-semibold text-[#059669] dark:text-[#34d399]">6 Charts</div>
                <div className="text-[#64748b] dark:text-[#8fa0b8]">Curves & distributions</div>
              </div>
              <div>
                <div className="font-mono font-semibold text-[#7c3aed] dark:text-[#a78bfa]">Seeded</div>
                <div className="text-[#64748b] dark:text-[#8fa0b8]">Reproducible math</div>
              </div>
              <div>
                <div className="font-mono font-semibold text-[#d97706] dark:text-[#fbbf24]">8 Tests</div>
                <div className="text-[#64748b] dark:text-[#8fa0b8]">Verified engine suite</div>
              </div>
            </div>
          </motion.div>

          {/* Narrow feature 02 */}
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.42, delay: 0.05 }}
            className="surface-card rounded-2xl p-6 sm:p-7 flex flex-col justify-between gap-4"
          >
            <div className="space-y-2.5">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 inline-flex items-center justify-center">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <span className="text-[12px] font-semibold text-[#64748b] dark:text-[#8fa0b8]">
                  02. Rule Transparency
                </span>
              </div>
              <h3 className="text-xl font-bold text-[#0f172a] dark:text-[#f8fafc]">
                Verified sources, zero made-up rules
              </h3>
              <p className="text-[14px] leading-relaxed text-[#475569] dark:text-[#cbd5e1]">
                Every firm displays its official source URL, last checked date, and version. Variable or unverified presets are flagged so you confirm your exact account rules first.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('firms')}
              className="text-[13px] font-semibold text-[#059669] dark:text-[#34d399] hover:underline self-start inline-flex items-center gap-1 cursor-pointer"
            >
              Inspect database <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </motion.div>

          {/* Narrow feature 03 */}
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.42, delay: 0.08 }}
            className="surface-card rounded-2xl p-6 sm:p-7 flex flex-col justify-between gap-4"
          >
            <div className="space-y-2.5">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-lg bg-violet-50 dark:bg-violet-950/60 text-violet-600 dark:text-violet-400 inline-flex items-center justify-center">
                  <GitCompare className="w-5 h-5" />
                </div>
                <span className="text-[12px] font-semibold text-[#64748b] dark:text-[#8fa0b8]">
                  03. Side-by-Side Lab
                </span>
              </div>
              <h3 className="text-xl font-bold text-[#0f172a] dark:text-[#f8fafc]">
                Compare firms & risk sizes directly
              </h3>
              <p className="text-[14px] leading-relaxed text-[#475569] dark:text-[#cbd5e1]">
                Pit FTMO against FundedNext, or 0.5% risk against 1.5% risk, with paired random seeds and clear delta metrics across pass rate, drawdown, and completion time.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('compare')}
              className="text-[13px] font-semibold text-[#7c3aed] dark:text-[#a78bfa] hover:underline self-start inline-flex items-center gap-1 cursor-pointer"
            >
              Open comparator <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </motion.div>

          {/* Wide feature 04 */}
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.42, delay: 0.1 }}
            className="lg:col-span-2 surface-card rounded-2xl p-6 sm:p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-6"
          >
            <div className="space-y-2.5 max-w-lg">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-lg bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 inline-flex items-center justify-center">
                  <SlidersHorizontal className="w-5 h-5" />
                </div>
                <span className="text-[12px] font-semibold text-[#64748b] dark:text-[#8fa0b8]">
                  04. Rule Builder & Shareable Reports
                </span>
              </div>
              <h3 className="text-xl font-bold text-[#0f172a] dark:text-[#f8fafc]">
                Add any new firm or export PDF & CSV reports in one click
              </h3>
              <p className="text-[14px] leading-relaxed text-[#475569] dark:text-[#cbd5e1]">
                Build custom multi-stage blueprints saved locally in your browser. Copy shareable simulation links that restore your exact configuration, or export clean CSV datasets and PDF summaries.
              </p>
            </div>
            <div className="flex flex-col gap-2 shrink-0">
              <button
                type="button"
                onClick={() => onNavigateTab('builder')}
                className="h-10 px-4 rounded-lg border border-[#dde4f0] dark:border-[#232f46] bg-[#f8fafd] dark:bg-[#090e1a] text-[13px] font-semibold text-[#0f172a] dark:text-[#f8fafc] hover:border-amber-400 inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" /> Rule Builder
              </button>
              <button
                type="button"
                onClick={onStartSimulator}
                className="h-10 px-4 rounded-lg border border-[#dde4f0] dark:border-[#232f46] bg-[#f8fafd] dark:bg-[#090e1a] text-[13px] font-semibold text-[#0f172a] dark:text-[#f8fafc] hover:border-emerald-400 inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <FileDown className="w-3.5 h-3.5" /> Export Reports
              </button>
            </div>
          </motion.div>
        </div>
      </section>

      {/* 4. LIVE PROOF TABLE: WHY RISK SIZING MATTERS */}
      <motion.section
        initial={{ opacity: 0, y: 14 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.2 }}
        transition={{ duration: 0.45 }}
        className="surface-card rounded-2xl p-6 sm:p-8 space-y-5"
      >
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div className="space-y-1">
            <div className="text-[12px] font-semibold text-[#059669] dark:text-[#34d399]">
              Live Simulation Proof · {primaryFirm.name} 2-Step ($100k)
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-[#0f172a] dark:text-[#f8fafc]">
              Same strategy, different risk per trade
            </h2>
            <p className="text-[13.5px] text-[#475569] dark:text-[#94a3b8]">
              Calculated live using a 48% win rate and 1:2 risk-to-reward (2 trades/day, 3,000 runs per row).
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigateTab('compare')}
            className="text-[13px] font-semibold text-[#2563eb] dark:text-[#60a5fa] hover:underline whitespace-nowrap cursor-pointer"
          >
            Test your own strategy →
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-[13.5px] border-collapse">
            <thead>
              <tr className="border-b border-[#dde4f0] dark:border-[#232f46] text-[12px] text-[#64748b] dark:text-[#8fa0b8]">
                <th className="py-2.5 pr-4 font-medium">Risk Per Trade</th>
                <th className="py-2.5 px-3 font-medium text-right">Pass Probability</th>
                <th className="py-2.5 px-3 font-medium text-right">Avg Max Drawdown</th>
                <th className="py-2.5 px-3 font-medium text-right">Daily DD Failures</th>
                <th className="py-2.5 px-3 font-medium text-right">Avg Days to Pass</th>
                <th className="py-2.5 pl-3 font-medium text-right">Worst Losing Streak</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#eef2f9] dark:divide-[#1c2638]">
              {riskComparison.map((row) => (
                <tr key={row.risk} className="hover:bg-[#f8fafd] dark:hover:bg-[#0d1424]">
                  <td className="py-3.5 pr-4 font-mono tabular-nums font-bold text-[#0f172a] dark:text-[#f8fafc]">
                    {row.risk.toFixed(1)}% per trade
                  </td>
                  <td className="py-3.5 px-3 text-right font-mono tabular-nums font-semibold text-[#059669] dark:text-[#34d399]">
                    {formatPct(row.passPct, 1)}
                  </td>
                  <td className="py-3.5 px-3 text-right font-mono tabular-nums text-[#0f172a] dark:text-[#f8fafc]">
                    {formatPct(row.avgDd, 2)}
                  </td>
                  <td className="py-3.5 px-3 text-right font-mono tabular-nums text-[#e11d48] dark:text-[#fb7185]">
                    {formatPct(row.dailyFailShare, 1)}
                  </td>
                  <td className="py-3.5 px-3 text-right font-mono tabular-nums text-[#475569] dark:text-[#cbd5e1]">
                    {row.avgDays > 0 ? `${row.avgDays.toFixed(1)}d` : '—'}
                  </td>
                  <td className="py-3.5 pl-3 text-right font-mono tabular-nums text-[#475569] dark:text-[#cbd5e1]">
                    {row.maxLoseStreak} losses
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </motion.section>

      {/* 5. BEGINNER 4-STEP FLOW */}
      <section className="space-y-6">
        <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#0f172a] dark:text-[#f8fafc]">
          Four steps from idea to probability
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            {
              num: '01',
              title: 'Choose a prop firm',
              desc: 'Pick from FTMO, FundedNext, The5ers, FundingPips, E8, Alpha Capital, Goat Funded, or add your own.',
              grad: 'from-blue-600 to-indigo-600',
            },
            {
              num: '02',
              title: 'Review loaded rules',
              desc: 'Profit targets, daily resets, static or trailing floors, and consistency caps load automatically.',
              grad: 'from-emerald-500 to-teal-600',
            },
            {
              num: '03',
              title: 'Slide your strategy',
              desc: 'Enter win rate, risk per trade, and risk-to-reward—or tap Safe, Balanced, or Bold to start fast.',
              grad: 'from-violet-600 to-fuchsia-600',
            },
            {
              num: '04',
              title: 'Read your odds',
              desc: 'Inspect your radial gauge, plain-English verdict, six zoomable charts, and export CSV or PDF reports.',
              grad: 'from-amber-500 to-orange-500',
            },
          ].map((step, i) => (
            <motion.div
              key={step.num}
              initial={{ opacity: 0, y: 12 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.36, delay: i * 0.06 }}
              className="surface-card rounded-xl p-5 space-y-2.5"
            >
              <span
                className={`inline-flex items-center justify-center w-8 h-8 rounded-lg bg-gradient-to-br ${step.grad} font-mono text-[12px] font-bold text-white`}
              >
                {step.num}
              </span>
              <h3 className="text-[15.5px] font-semibold text-[#0f172a] dark:text-[#f8fafc]">
                {step.title}
              </h3>
              <p className="text-[13px] leading-relaxed text-[#475569] dark:text-[#94a3b8]">
                {step.desc}
              </p>
            </motion.div>
          ))}
        </div>
      </section>

      {/* 6. BOTTOM CTA BANNER */}
      <motion.section
        initial={{ opacity: 0, y: 14 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.2 }}
        transition={{ duration: 0.45 }}
        className="rounded-2xl p-8 sm:p-10 bg-gradient-to-br from-[#0f172a] via-[#1e3a8a] to-[#065f46] text-white flex flex-col md:flex-row md:items-center justify-between gap-6 shadow-xl"
      >
        <div className="space-y-2 max-w-xl">
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">
            Stop guessing your risk per trade.
          </h2>
          <p className="text-[15px] text-blue-100/90 leading-relaxed">
            Test your exact strategy across 10,000 simulated challenges right now—completely free, private, and instant inside your browser.
          </p>
        </div>
        <motion.button
          type="button"
          whileHover={{ scale: 1.03 }}
          whileTap={{ scale: 0.97 }}
          onClick={onStartSimulator}
          className="btn-shimmer h-12 px-7 rounded-xl bg-white text-[#0f172a] text-[14.5px] font-bold inline-flex items-center justify-center gap-2 shrink-0 cursor-pointer shadow-md"
        >
          <Play className="w-4 h-4 fill-current text-[#2563eb]" />
          Start Simulation Free
        </motion.button>
      </motion.section>
    </div>
  );
};
