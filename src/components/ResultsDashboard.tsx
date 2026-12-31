import React, { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  Brush,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Activity,
  BookmarkPlus,
  CalendarClock,
  Check,
  Download,
  FileText,
  Flame,
  Info,
  Share2,
  TrendingDown,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { SimulationResult } from '../types/simulator';
import {
  exportSimulationPdf,
  formatCurrency,
  formatNumber,
  formatPct,
  triggerCsvDownload,
} from '../engine/analytics';
import { ASSUMPTIONS_AND_LIMITATIONS } from '../data/education';
import { MetricTooltip } from './MetricTooltip';
import {
  AnimatedNumber,
  BeginnerVerdict,
  PassGaugeRing,
} from './MotionPrimitives';

interface ResultsDashboardProps {
  result: SimulationResult | null;
  theme: 'light' | 'dark';
  onSaveRun: (result: SimulationResult) => void;
  onShareLink: (result: SimulationResult) => void;
  isRunning: boolean;
}

export const ResultsDashboard: React.FC<ResultsDashboardProps> = ({
  result,
  theme,
  onSaveRun,
  onShareLink,
  isRunning,
}) => {
  const [curveFilter, setCurveFilter] = useState<'all' | 'pass' | 'fail'>('all');
  const [savedFeedback, setSavedFeedback] = useState(false);
  const [shareFeedback, setShareFeedback] = useState(false);
  const [showAssumptions, setShowAssumptions] = useState(false);

  const isDark = theme === 'dark';
  const gridColor = isDark ? '#232f46' : '#e6ecf5';
  const axisColor = isDark ? '#8fa0b8' : '#64748b';
  const passColor = isDark ? '#10b981' : '#059669';
  const failColor = isDark ? '#f43f5e' : '#e11d48';
  const primaryColor = isDark ? '#60a5fa' : '#2563eb';
  const violetColor = isDark ? '#a78bfa' : '#7c3aed';
  const amberColor = isDark ? '#f59e0b' : '#d97706';
  const tooltipBg = isDark ? '#111827' : '#ffffff';
  const tooltipBorder = isDark ? '#2d3c56' : '#cbd5e1';

  const sampleCurveChartData = useMemo(() => {
    if (!result) return { rows: [], curves: [] };
    const filtered = result.sampleCurves.filter((c) => {
      if (curveFilter === 'pass') return c.passed;
      if (curveFilter === 'fail') return !c.passed;
      return true;
    });
    const selected = filtered.slice(0, 26);
    let maxDay = 0;
    for (const c of selected) {
      const lastDay = c.points[c.points.length - 1]?.day ?? 0;
      if (lastDay > maxDay) maxDay = lastDay;
    }
    const cappedMaxDay = Math.min(maxDay, 90);
    const rows: Record<string, number>[] = [];
    for (let d = 0; d <= cappedMaxDay; d++) {
      const row: Record<string, number> = { day: d };
      for (const c of selected) {
        let val = c.points[0]?.balance ?? result.configSnapshot.accountSize;
        for (let i = 0; i < c.points.length; i++) {
          if (c.points[i].day <= d) {
            val = c.points[i].balance;
          } else {
            break;
          }
        }
        row[`c_${c.id}`] = Math.round(val);
      }
      rows.push(row);
    }
    return { rows, curves: selected };
  }, [result, curveFilter]);

  const outcomeComparisonData = useMemo(() => {
    if (!result) return [];
    return [
      {
        label: 'Passed Evaluation',
        count: result.passedCount,
        pct: Number(result.passProbabilityPct.toFixed(1)),
        fill: passColor,
      },
      {
        label: 'Daily DD Breach',
        count: result.failureBreakdown.daily_drawdown,
        pct: Number(
          ((result.failureBreakdown.daily_drawdown / result.totalSimulations) * 100).toFixed(1)
        ),
        fill: failColor,
      },
      {
        label: 'Max DD Breach',
        count: result.failureBreakdown.max_drawdown,
        pct: Number(
          ((result.failureBreakdown.max_drawdown / result.totalSimulations) * 100).toFixed(1)
        ),
        fill: isDark ? '#fb7185' : '#be123c',
      },
      {
        label: 'Max Days / Timeout',
        count: result.failureBreakdown.max_days + result.failureBreakdown.horizon_timeout,
        pct: Number(
          (
            ((result.failureBreakdown.max_days + result.failureBreakdown.horizon_timeout) /
              result.totalSimulations) *
            100
          ).toFixed(1)
        ),
        fill: amberColor,
      },
    ];
  }, [result, passColor, failColor, amberColor, isDark]);

  if (!result) {
    return (
      <div className="surface-card rounded-xl p-12 text-center space-y-3">
        <h3 className="text-lg font-semibold text-[#0f172a] dark:text-[#f8fafc]">
          Ready to simulate your funded challenge
        </h3>
        <p className="text-sm text-[#475569] dark:text-[#94a3b8] max-w-md mx-auto">
          Pick a prop firm, account size, and trading style on the left, then hit Run Simulation to explore your odds.
        </p>
      </div>
    );
  }

  const cfg = result.configSnapshot;
  const stage1 = cfg.rules.stages[0];
  const combinedTargetPct = cfg.rules.stages.reduce(
    (acc, s) => acc + s.profitTargetPct,
    0
  );
  const startBal = cfg.accountSize;
  const targetLineVal = startBal * (1 + combinedTargetPct / 100);
  const maxDdLineVal = startBal * (1 - (stage1?.maxDrawdownPct ?? 10) / 100);

  const handleSave = () => {
    onSaveRun(result);
    setSavedFeedback(true);
    setTimeout(() => setSavedFeedback(false), 1800);
  };

  const handleShare = () => {
    onShareLink(result);
    setShareFeedback(true);
    setTimeout(() => setShareFeedback(false), 1800);
  };

  return (
    <div className={`space-y-5 transition-opacity duration-200 ${isRunning ? 'opacity-65' : 'opacity-100'}`}>
      {/* Hero Summary Card with Radial Gauge & Animated KPIs */}
      <motion.section
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.42, ease: [0.16, 1, 0.3, 1] }}
        className="surface-card rounded-xl p-5 sm:p-6 space-y-5 relative overflow-hidden"
      >
        {/* Subtle vibrant top sheen */}
        <div
          aria-hidden="true"
          className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#2563eb] via-[#7c3aed] to-[#10b981]"
        />

        <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[12.5px] text-[#475569] dark:text-[#94a3b8]">
              <span className="font-semibold text-[#0f172a] dark:text-[#f8fafc]">
                {cfg.firmName}
              </span>
              <span aria-hidden="true">·</span>
              <span>{cfg.programName}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums text-[#2563eb] dark:text-[#60a5fa] font-medium">
                {formatCurrency(cfg.accountSize)}
              </span>
              <span aria-hidden="true">·</span>
              <span
                className={
                  cfg.verificationStatus === 'VERIFIED'
                    ? 'text-[#059669] dark:text-[#34d399] font-semibold'
                    : 'text-[#d97706] dark:text-[#fbbf24] font-semibold'
                }
              >
                {cfg.verificationStatus === 'VERIFIED' ? 'Verified Profile' : 'Unverified Rules'}
              </span>
            </div>
            <h1 className="text-2xl sm:text-[28px] font-bold tracking-tight text-[#0f172a] dark:text-[#f8fafc]">
              Simulation Results
            </h1>
            <p className="text-[12.5px] text-[#64748b] dark:text-[#8fa0b8]">
              Based on {result.totalSimulations.toLocaleString()} independent trials (seed{' '}
              <span className="font-mono tabular-nums">{result.seedUsed}</span>,{' '}
              <span className="font-mono tabular-nums">{result.durationMs} ms</span>) — estimated probabilities, not guarantees.
            </p>
          </div>

          <div className="no-print flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleSave}
              className="h-9 px-3 rounded-lg border border-[#dde4f0] dark:border-[#232f46] bg-white dark:bg-[#192234] text-[12.5px] font-medium text-[#0f172a] dark:text-[#f8fafc] hover:border-blue-400 inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              {savedFeedback ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <BookmarkPlus className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />}
              {savedFeedback ? 'Saved' : 'Save'}
            </button>
            <button
              type="button"
              onClick={handleShare}
              className="h-9 px-3 rounded-lg border border-[#dde4f0] dark:border-[#232f46] bg-white dark:bg-[#192234] text-[12.5px] font-medium text-[#0f172a] dark:text-[#f8fafc] hover:border-violet-400 inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              {shareFeedback ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Share2 className="w-3.5 h-3.5 text-violet-600 dark:text-violet-400" />}
              {shareFeedback ? 'Copied' : 'Share'}
            </button>
            <button
              type="button"
              onClick={() => triggerCsvDownload(result)}
              className="h-9 px-3 rounded-lg border border-[#dde4f0] dark:border-[#232f46] bg-white dark:bg-[#192234] text-[12.5px] font-medium text-[#0f172a] dark:text-[#f8fafc] hover:border-emerald-400 inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              CSV
            </button>
            <button
              type="button"
              onClick={() => exportSimulationPdf(result)}
              className="h-9 px-3.5 rounded-lg bg-[#0f172a] dark:bg-[#f8fafc] text-white dark:text-[#0f172a] text-[12.5px] font-semibold hover:opacity-90 inline-flex items-center gap-1.5 transition-opacity cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5" />
              Export PDF
            </button>
          </div>
        </div>

        {/* Visual Hero Row: Animated Gauge Ring + Big Pass/Fail Readout + Split Bar */}
        <div className="pt-4 border-t border-[#dde4f0] dark:border-[#232f46] flex flex-col md:flex-row items-center gap-6 md:gap-8">
          <PassGaugeRing passPct={result.passProbabilityPct} isDark={isDark} />

          <div className="flex-1 w-full space-y-4">
            <div className="grid grid-cols-2 gap-6">
              <div>
                <div className="text-[12.5px] text-[#475569] dark:text-[#94a3b8] mb-0.5">
                  Probability of Passing
                  <MetricTooltip metricId="passProbability" />
                </div>
                <AnimatedNumber
                  value={result.passProbabilityPct}
                  decimals={1}
                  suffix="%"
                  className="font-mono tabular-nums text-3xl sm:text-[38px] font-semibold tracking-tight text-[#059669] dark:text-[#34d399]"
                />
                <div className="text-[12px] font-mono tabular-nums text-[#64748b] dark:text-[#8fa0b8]">
                  {result.passedCount.toLocaleString()} passed runs
                </div>
              </div>

              <div>
                <div className="text-[12.5px] text-[#475569] dark:text-[#94a3b8] mb-0.5">
                  Probability of Failing
                </div>
                <AnimatedNumber
                  value={result.failProbabilityPct}
                  decimals={1}
                  suffix="%"
                  className="font-mono tabular-nums text-3xl sm:text-[38px] font-semibold tracking-tight text-[#e11d48] dark:text-[#fb7185]"
                />
                <div className="text-[12px] font-mono tabular-nums text-[#64748b] dark:text-[#8fa0b8]">
                  {result.failedCount.toLocaleString()} failed runs
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <div className="h-3.5 w-full rounded-full overflow-hidden bg-[#eef2f9] dark:bg-[#192234] flex">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${result.passProbabilityPct}%` }}
                  transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
                  className="bg-gradient-to-r from-[#059669] to-[#10b981]"
                />
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${result.failProbabilityPct}%` }}
                  transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1], delay: 0.08 }}
                  className="bg-gradient-to-r from-[#f43f5e] to-[#e11d48]"
                />
              </div>
              <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-[12px] text-[#475569] dark:text-[#94a3b8]">
                <span>
                  Daily DD breach:{' '}
                  <strong className="font-mono tabular-nums text-[#e11d48] dark:text-[#fb7185]">
                    {((result.failureBreakdown.daily_drawdown / result.totalSimulations) * 100).toFixed(1)}%
                  </strong>
                </span>
                <span>
                  Max DD breach:{' '}
                  <strong className="font-mono tabular-nums text-[#e11d48] dark:text-[#fb7185]">
                    {((result.failureBreakdown.max_drawdown / result.totalSimulations) * 100).toFixed(1)}%
                  </strong>
                </span>
                {(result.failureBreakdown.max_days > 0 || result.failureBreakdown.horizon_timeout > 0) && (
                  <span>
                    Time limit:{' '}
                    <strong className="font-mono tabular-nums text-[#d97706] dark:text-[#fbbf24]">
                      {(((result.failureBreakdown.max_days + result.failureBreakdown.horizon_timeout) / result.totalSimulations) * 100).toFixed(1)}%
                    </strong>
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Plain-English Beginner Verdict */}
        <BeginnerVerdict result={result} />

        {/* Colour-Accented 6-Metric KPI Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 pt-1">
          <KpiCard
            icon={<Activity className="w-4 h-4" />}
            accent="text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/50"
            label="Avg Trades"
            value={
              result.passedCount > 0 ? (
                <AnimatedNumber value={result.avgTradesToPass} decimals={1} />
              ) : (
                '—'
              )
            }
            sub={result.passedCount > 0 ? `Med ${formatNumber(result.medianTradesToPass, 0)}` : 'No passes'}
          />
          <KpiCard
            icon={<CalendarClock className="w-4 h-4" />}
            accent="text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/50"
            label="Avg Days"
            value={
              result.passedCount > 0 ? (
                <AnimatedNumber value={result.avgDaysToPass} decimals={1} suffix="d" />
              ) : (
                '—'
              )
            }
            sub={result.passedCount > 0 ? `Med ${formatNumber(result.medianDaysToPass, 0)}d` : 'No passes'}
          />
          <KpiCard
            icon={<TrendingUp className="w-4 h-4" />}
            accent={
              result.expectedValuePerTradeR >= 0
                ? 'text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/50'
                : 'text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/50'
            }
            label="EV / Trade"
            metricId="expectedValue"
            valueClass={
              result.expectedValuePerTradeR >= 0
                ? 'text-[#059669] dark:text-[#34d399]'
                : 'text-[#e11d48] dark:text-[#fb7185]'
            }
            value={`${result.expectedValuePerTradeR >= 0 ? '+' : ''}${result.expectedValuePerTradeR.toFixed(2)}R`}
            sub={formatCurrency(result.empiricalEvPerTradeDollar)}
          />
          <KpiCard
            icon={<TrendingDown className="w-4 h-4" />}
            accent="text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/50"
            label="Avg Max DD"
            metricId="avgMaxDrawdown"
            value={<AnimatedNumber value={result.avgMaxDrawdownPct} decimals={2} suffix="%" />}
            sub={`P95 ${formatPct(result.p95MaxDrawdownPct, 1)}`}
          />
          <KpiCard
            icon={<Flame className="w-4 h-4" />}
            accent="text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/50"
            label="Lose Streak"
            metricId="maxLosingStreak"
            value={`${result.maxLosingStreakOverall}`}
            sub={`Avg max ${formatNumber(result.avgMaxLosingStreak, 1)}`}
          />
          <KpiCard
            icon={<Wallet className="w-4 h-4" />}
            accent="text-violet-600 dark:text-violet-400 bg-violet-50 dark:bg-violet-950/50"
            label="Final Bal."
            value={
              <AnimatedNumber
                value={result.expectedFinalBalance}
                formatFn={(v) => formatCurrency(v, true)}
              />
            }
            sub={`Med ${formatCurrency(result.medianFinalBalance, true)}`}
          />
        </div>

        {(result.consistencyExtendedCount > 0 || result.totalDailyPauses > 0) && (
          <div className="pt-3 border-t border-[#dde4f0] dark:border-[#232f46] flex flex-wrap gap-x-6 gap-y-1 text-[12.5px] text-[#475569] dark:text-[#94a3b8]">
            {result.consistencyExtendedCount > 0 && (
              <span>
                Consistency rule extended{' '}
                <strong className="font-mono tabular-nums text-[#d97706] dark:text-[#fbbf24]">
                  {result.consistencyExtendedCount.toLocaleString()}
                </strong>{' '}
                runs beyond target.
              </span>
            )}
            {result.totalDailyPauses > 0 && (
              <span>
                Daily pause triggered{' '}
                <strong className="font-mono tabular-nums text-[#2563eb] dark:text-[#60a5fa]">
                  {result.totalDailyPauses.toLocaleString()}
                </strong>{' '}
                non-fatal session lockouts.
              </span>
            )}
          </div>
        )}
      </motion.section>

      {/* Multi-Stage Reach Funnel with Animated Bars */}
      <motion.section
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.42, delay: 0.06, ease: [0.16, 1, 0.3, 1] }}
        className="surface-card rounded-xl p-5 sm:p-6 space-y-4"
      >
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-[15.5px] font-semibold text-[#0f172a] dark:text-[#f8fafc]">
              Stage-by-Stage Progression
            </h2>
            <p className="text-[12.5px] text-[#64748b] dark:text-[#8fa0b8]">
              Share of simulated accounts entering and clearing each evaluation phase.
            </p>
          </div>
          <span className="text-[12px] font-mono text-[#64748b] dark:text-[#8fa0b8]">
            {result.stageOutcomes.length} {result.stageOutcomes.length === 1 ? 'phase' : 'phases'}
          </span>
        </div>

        <div className="space-y-3">
          {result.stageOutcomes.map((stage, idx) => {
            const stCfg = cfg.rules.stages[stage.stageIndex];
            const barGradients = [
              'from-[#2563eb] to-[#4f46e5]',
              'from-[#7c3aed] to-[#10b981]',
              'from-[#059669] to-[#14b8a6]',
            ];
            return (
              <div
                key={stage.stageIndex}
                className="p-3.5 rounded-lg bg-[#f8fafd] dark:bg-[#0d1424] border border-[#e5ecf6] dark:border-[#1f2a40] space-y-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-[13px]">
                  <div className="font-semibold text-[#0f172a] dark:text-[#f8fafc]">
                    {stage.stageIndex + 1}. {stage.stageName}
                    <span className="ml-2 font-mono text-[11.5px] font-normal text-[#64748b] dark:text-[#8fa0b8]">
                      +{stCfg.profitTargetPct}% target · −{stCfg.dailyDrawdownPct}%d · −{stCfg.maxDrawdownPct}%m
                    </span>
                  </div>
                  <div className="flex items-center gap-4 font-mono tabular-nums text-[12px]">
                    <span className="text-[#475569] dark:text-[#94a3b8]">
                      Reach <strong>{formatPct(stage.reachRatePct, 1)}</strong>
                    </span>
                    <span className="text-[#059669] dark:text-[#34d399] font-semibold">
                      Pass {formatPct(stage.passRateFromStartPct, 1)}
                    </span>
                    <span className="text-[#64748b] dark:text-[#8fa0b8] hidden sm:inline">
                      {stage.passedCount > 0 ? `${formatNumber(stage.avgDaysToPass, 1)}d avg` : '—'}
                    </span>
                  </div>
                </div>
                <div className="h-2.5 w-full rounded-full bg-[#e2e8f0]/80 dark:bg-[#1e293b] overflow-hidden">
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${Math.max(1, stage.passRateFromStartPct)}%` }}
                    transition={{ duration: 0.75, delay: idx * 0.08, ease: [0.16, 1, 0.3, 1] }}
                    className={`h-full rounded-full bg-gradient-to-r ${barGradients[idx % barGradients.length]}`}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </motion.section>

      {/* CHART 1: Monte Carlo Equity Curves */}
      <ChartCard
        title="1. Monte Carlo Equity Curves"
        subtitle="Watch independent trading journeys climb to target (green) or hit drawdown (coral). Drag bottom handle to zoom."
        controls={
          <div className="inline-flex items-center gap-1 p-0.5 rounded-lg bg-[#eef2f9] dark:bg-[#090e1a] border border-[#dde4f0] dark:border-[#232f46]">
            {(['all', 'pass', 'fail'] as const).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setCurveFilter(f)}
                className={`px-3 py-1 rounded-md text-[12px] font-semibold capitalize transition-all cursor-pointer ${
                  curveFilter === f
                    ? f === 'pass'
                      ? 'bg-emerald-600 text-white'
                      : f === 'fail'
                        ? 'bg-rose-600 text-white'
                        : 'bg-white dark:bg-[#192234] text-[#0f172a] dark:text-[#f8fafc] shadow-xs'
                    : 'text-[#64748b] dark:text-[#8fa0b8]'
                }`}
              >
                {f}
              </button>
            ))}
          </div>
        }
      >
        <div className="h-[320px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart
              data={sampleCurveChartData.rows}
              margin={{ top: 10, right: 20, left: 8, bottom: 4 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
              <XAxis
                dataKey="day"
                tick={{ fontSize: 11, fill: axisColor, fontFamily: 'IBM Plex Mono' }}
                stroke={gridColor}
                tickFormatter={(d) => `D${d}`}
              />
              <YAxis
                tick={{ fontSize: 11, fill: axisColor, fontFamily: 'IBM Plex Mono' }}
                stroke={gridColor}
                domain={['auto', 'auto']}
                tickFormatter={(v) => formatCurrency(v, true)}
                width={64}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: tooltipBg,
                  border: `1px solid ${tooltipBorder}`,
                  borderRadius: 8,
                  fontSize: 12,
                  fontFamily: 'IBM Plex Mono',
                  boxShadow: '0 8px 24px rgba(15,23,42,0.12)',
                }}
                labelFormatter={(d) => `Trading Day ${d}`}
                formatter={(val, name) => {
                  const curveId = Number(String(name ?? '').replace('c_', ''));
                  const meta = sampleCurveChartData.curves.find((c) => c.id === curveId);
                  return [
                    formatCurrency(Number(val ?? 0)),
                    meta?.passed ? 'Pass Path' : 'Fail Path',
                  ];
                }}
              />
              <ReferenceLine
                y={startBal}
                stroke={primaryColor}
                strokeOpacity={0.35}
                strokeDasharray="4 4"
              />
              <ReferenceLine
                y={targetLineVal}
                stroke={passColor}
                strokeDasharray="5 4"
                strokeWidth={1.5}
                label={{
                  value: `Target ${formatCurrency(targetLineVal, true)}`,
                  fill: passColor,
                  fontSize: 10.5,
                  position: 'insideTopRight',
                }}
              />
              <ReferenceLine
                y={maxDdLineVal}
                stroke={failColor}
                strokeDasharray="5 4"
                strokeWidth={1.5}
                label={{
                  value: `Max DD ${formatCurrency(maxDdLineVal, true)}`,
                  fill: failColor,
                  fontSize: 10.5,
                  position: 'insideBottomRight',
                }}
              />
              {sampleCurveChartData.curves.map((curve) => (
                <Line
                  key={curve.id}
                  type="monotone"
                  dataKey={`c_${curve.id}`}
                  dot={false}
                  isAnimationActive={false}
                  stroke={curve.passed ? passColor : failColor}
                  strokeWidth={1.55}
                  strokeOpacity={0.58}
                />
              ))}
              <Brush
                dataKey="day"
                height={22}
                stroke={primaryColor}
                fill={isDark ? '#192234' : '#eef2f9'}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </ChartCard>

      {/* CHART 2: Daily Equity Progression */}
      <ChartCard
        title="2. Daily Equity Progression (Percentile Bands)"
        subtitle="Shaded upside (P90), median trajectory (P50), and downside tail (P10) over time."
      >
        <div className="h-[290px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart
              data={result.dailyBands}
              margin={{ top: 10, right: 20, left: 8, bottom: 4 }}
            >
              <defs>
                <linearGradient id="p90Fill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={passColor} stopOpacity={0.28} />
                  <stop offset="95%" stopColor={passColor} stopOpacity={0.02} />
                </linearGradient>
                <linearGradient id="p10Fill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={failColor} stopOpacity={0.22} />
                  <stop offset="95%" stopColor={failColor} stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
              <XAxis
                dataKey="day"
                tick={{ fontSize: 11, fill: axisColor, fontFamily: 'IBM Plex Mono' }}
                stroke={gridColor}
                tickFormatter={(d) => `D${d}`}
              />
              <YAxis
                tick={{ fontSize: 11, fill: axisColor, fontFamily: 'IBM Plex Mono' }}
                stroke={gridColor}
                tickFormatter={(v) => formatCurrency(v, true)}
                width={64}
                domain={['auto', 'auto']}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: tooltipBg,
                  border: `1px solid ${tooltipBorder}`,
                  borderRadius: 8,
                  fontSize: 12,
                  fontFamily: 'IBM Plex Mono',
                }}
                labelFormatter={(d) => `Day ${d}`}
                formatter={(val, name) => [formatCurrency(Number(val ?? 0)), String(name ?? '')]}
              />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Area
                type="monotone"
                dataKey="p90"
                name="P90 Upside"
                stroke={passColor}
                fill="url(#p90Fill)"
                strokeWidth={2}
                isAnimationActive={false}
              />
              <Area
                type="monotone"
                dataKey="p50"
                name="Median (P50)"
                stroke={primaryColor}
                fill="transparent"
                strokeWidth={2.4}
                isAnimationActive={false}
              />
              <Area
                type="monotone"
                dataKey="p10"
                name="P10 Downside"
                stroke={failColor}
                fill="url(#p10Fill)"
                strokeWidth={2}
                isAnimationActive={false}
              />
              <Brush
                dataKey="day"
                height={20}
                stroke={primaryColor}
                fill={isDark ? '#192234' : '#eef2f9'}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </ChartCard>

      {/* 2-Column Histograms */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        <ChartCard
          title="3. Profit / Loss Distribution"
          subtitle="Net simulated ending profit or loss across passing and failing accounts."
        >
          <div className="h-[250px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={result.pnlDistribution} margin={{ top: 8, right: 12, left: 0, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 10.5, fill: axisColor, fontFamily: 'IBM Plex Mono' }}
                  stroke={gridColor}
                  interval={2}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: axisColor, fontFamily: 'IBM Plex Mono' }}
                  stroke={gridColor}
                  width={44}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: tooltipBg,
                    border: `1px solid ${tooltipBorder}`,
                    borderRadius: 8,
                    fontSize: 12,
                    fontFamily: 'IBM Plex Mono',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="passCount" name="Passed" stackId="a" fill={passColor} radius={[0, 0, 0, 0]} isAnimationActive={false} />
                <Bar dataKey="failCount" name="Failed" stackId="a" fill={failColor} radius={[4, 4, 0, 0]} isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>

        <ChartCard
          title="4. Maximum Drawdown Distribution"
          subtitle="How deep accounts typically dipped relative to the allowed loss limit."
        >
          <div className="h-[250px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={result.drawdownDistribution} margin={{ top: 8, right: 12, left: 0, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 10.5, fill: axisColor, fontFamily: 'IBM Plex Mono' }}
                  stroke={gridColor}
                  interval={2}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: axisColor, fontFamily: 'IBM Plex Mono' }}
                  stroke={gridColor}
                  width={44}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: tooltipBg,
                    border: `1px solid ${tooltipBorder}`,
                    borderRadius: 8,
                    fontSize: 12,
                    fontFamily: 'IBM Plex Mono',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="passCount" name="Passed" stackId="dd" fill={primaryColor} isAnimationActive={false} />
                <Bar dataKey="failCount" name="Failed" stackId="dd" fill={failColor} radius={[4, 4, 0, 0]} isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>
      </div>

      {/* Passing vs Failing & Streaks */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        <ChartCard
          title="5. Passing vs. Failing Simulations"
          subtitle="Exact share of accounts passing or failing by specific rule breach."
        >
          <div className="h-[250px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={outcomeComparisonData}
                layout="vertical"
                margin={{ top: 8, right: 28, left: 10, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} horizontal={false} />
                <XAxis
                  type="number"
                  tick={{ fontSize: 11, fill: axisColor, fontFamily: 'IBM Plex Mono' }}
                  stroke={gridColor}
                  tickFormatter={(v) => `${v}%`}
                />
                <YAxis
                  type="category"
                  dataKey="label"
                  width={126}
                  tick={{ fontSize: 11.5, fill: axisColor }}
                  stroke={gridColor}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: tooltipBg,
                    border: `1px solid ${tooltipBorder}`,
                    borderRadius: 8,
                    fontSize: 12,
                    fontFamily: 'IBM Plex Mono',
                  }}
                  formatter={(v, _name, item) => {
                    const count = Number((item?.payload as { count?: number } | undefined)?.count ?? 0);
                    return [
                      `${Number(v ?? 0)}% (${count.toLocaleString()} runs)`,
                      'Share',
                    ];
                  }}
                />
                <Bar dataKey="pct" radius={[0, 6, 6, 0]} isAnimationActive={false}>
                  {outcomeComparisonData.map((entry, idx) => (
                    <Cell key={idx} fill={entry.fill} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>

        <ChartCard
          title="6. Winning & Losing Streak Distribution"
          subtitle="Longest consecutive win and loss runs seen across simulated evaluations."
        >
          <div className="h-[250px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={result.streakDistribution} margin={{ top: 8, right: 12, left: 0, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                <XAxis
                  dataKey="streak"
                  tick={{ fontSize: 11, fill: axisColor, fontFamily: 'IBM Plex Mono' }}
                  stroke={gridColor}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: axisColor, fontFamily: 'IBM Plex Mono' }}
                  stroke={gridColor}
                  width={44}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: tooltipBg,
                    border: `1px solid ${tooltipBorder}`,
                    borderRadius: 8,
                    fontSize: 12,
                    fontFamily: 'IBM Plex Mono',
                  }}
                  labelFormatter={(s) => `${s} consecutive trades`}
                />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="winCount" name="Max Win Streak" fill={violetColor} radius={[4, 4, 0, 0]} isAnimationActive={false} />
                <Bar dataKey="loseCount" name="Max Losing Streak" fill={failColor} radius={[4, 4, 0, 0]} isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>
      </div>

      {/* Transparent Assumptions */}
      <div className="surface-card rounded-xl p-5">
        <button
          type="button"
          onClick={() => setShowAssumptions((v) => !v)}
          className="w-full flex items-center justify-between gap-3 text-left cursor-pointer"
        >
          <span className="inline-flex items-center gap-2 text-[13.5px] font-semibold text-[#0f172a] dark:text-[#f8fafc]">
            <Info className="w-4 h-4 text-blue-600 dark:text-blue-400" />
            Model Assumptions, Limitations & Disclosure
          </span>
          <span className="text-[12px] font-semibold text-blue-600 dark:text-blue-400">
            {showAssumptions ? 'Hide' : 'Read'}
          </span>
        </button>

        {showAssumptions && (
          <div className="mt-4 pt-4 border-t border-[#dde4f0] dark:border-[#232f46] grid grid-cols-1 md:grid-cols-2 gap-4 animate-panel">
            {ASSUMPTIONS_AND_LIMITATIONS.map((item) => (
              <div key={item.title} className="space-y-1">
                <h4 className="text-[13px] font-semibold text-[#0f172a] dark:text-[#f8fafc]">
                  {item.title}
                </h4>
                <p className="text-[12.5px] leading-relaxed text-[#475569] dark:text-[#94a3b8]">
                  {item.detail}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

interface KpiCardProps {
  icon: React.ReactNode;
  accent: string;
  label: string;
  value: React.ReactNode;
  sub: string;
  valueClass?: string;
  metricId?: keyof typeof import('../data/education').METRIC_EDUCATION;
}

const KpiCard: React.FC<KpiCardProps> = ({
  icon,
  accent,
  label,
  value,
  sub,
  valueClass = 'text-[#0f172a] dark:text-[#f8fafc]',
  metricId,
}) => (
  <motion.div
    whileHover={{ y: -2 }}
    transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
    className="p-3.5 rounded-xl bg-[#f8fafd] dark:bg-[#0d1424] border border-[#e5ecf6] dark:border-[#1f2a40] space-y-1.5"
  >
    <div className="flex items-center justify-between gap-2">
      <div className={`w-7 h-7 rounded-lg inline-flex items-center justify-center ${accent}`}>
        {icon}
      </div>
      {metricId && <MetricTooltip metricId={metricId} />}
    </div>
    <div>
      <div className="text-[11.5px] text-[#64748b] dark:text-[#8fa0b8]">{label}</div>
      <div className={`font-mono tabular-nums text-[19px] font-semibold tracking-tight ${valueClass}`}>
        {value}
      </div>
      <div className="text-[11px] font-mono tabular-nums text-[#64748b] dark:text-[#8fa0b8]">
        {sub}
      </div>
    </div>
  </motion.div>
);

interface ChartCardProps {
  title: string;
  subtitle: string;
  controls?: React.ReactNode;
  children: React.ReactNode;
}

const ChartCard: React.FC<ChartCardProps> = ({
  title,
  subtitle,
  controls,
  children,
}) => (
  <motion.section
    initial={{ opacity: 0, y: 12 }}
    whileInView={{ opacity: 1, y: 0 }}
    viewport={{ once: true, amount: 0.15 }}
    transition={{ duration: 0.42, ease: [0.16, 1, 0.3, 1] }}
    className="surface-card rounded-xl p-5 sm:p-6 space-y-4"
  >
    <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2">
      <div className="space-y-0.5">
        <h3 className="text-[15.5px] font-semibold text-[#0f172a] dark:text-[#f8fafc]">
          {title}
        </h3>
        <p className="text-[12.5px] text-[#64748b] dark:text-[#8fa0b8]">
          {subtitle}
        </p>
      </div>
      {controls}
    </div>
    {children}
  </motion.section>
);
