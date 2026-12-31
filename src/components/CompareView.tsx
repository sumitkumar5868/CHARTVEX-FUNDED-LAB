import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Play } from 'lucide-react';
import {
  PropFirmProfile,
  SimulationConfig,
  SimulationResult,
} from '../types/simulator';
import { runMonteCarloSimulation } from '../engine/monteCarlo';
import { formatCurrency, formatNumber, formatPct } from '../engine/analytics';

interface CompareViewProps {
  firms: PropFirmProfile[];
  baseConfig: SimulationConfig;
  theme: 'light' | 'dark';
}

interface SideConfig {
  firmId: string;
  programId: string;
  accountSize: number;
  winRatePct: number;
  riskPerTradePct: number;
  riskReward: number;
  tradesPerDay: number;
}

function buildConfigFromSide(
  firms: PropFirmProfile[],
  side: SideConfig,
  label: string,
  baseSeed: number
): SimulationConfig {
  const firm = firms.find((f) => f.id === side.firmId) || firms[0];
  const prog =
    firm.programs.find((p) => p.id === side.programId) || firm.programs[0];
  return {
    label,
    firmId: firm.id,
    firmName: firm.name,
    programId: prog.id,
    programName: prog.name,
    verificationStatus: prog.verificationStatus,
    accountSize: side.accountSize,
    rules: structuredClone(prog.rules),
    strategy: {
      winRatePct: side.winRatePct,
      riskPerTradePct: side.riskPerTradePct,
      riskReward: side.riskReward,
      tradesPerDay: side.tradesPerDay,
      startingBalance: side.accountSize,
      avgTradingDays: 30,
      riskSizingMode: 'fixed',
      intradayAdversePct: 0,
      clampToMaxPositionRisk: false,
    },
    numSimulations: 3000,
    seed: baseSeed,
  };
}

export const CompareView: React.FC<CompareViewProps> = ({
  firms,
  baseConfig,
  theme,
}) => {
  const secondFirm = firms[1] || firms[0];
  const [sideA, setSideA] = useState<SideConfig>({
    firmId: baseConfig.firmId || firms[0].id,
    programId: baseConfig.programId || firms[0].programs[0].id,
    accountSize: baseConfig.accountSize,
    winRatePct: baseConfig.strategy.winRatePct,
    riskPerTradePct: baseConfig.strategy.riskPerTradePct,
    riskReward: baseConfig.strategy.riskReward,
    tradesPerDay: baseConfig.strategy.tradesPerDay,
  });

  const [sideB, setSideB] = useState<SideConfig>({
    firmId: secondFirm.id,
    programId: secondFirm.programs[0].id,
    accountSize: baseConfig.accountSize,
    winRatePct: baseConfig.strategy.winRatePct,
    riskPerTradePct: Math.min(5, Math.max(0.1, Number((baseConfig.strategy.riskPerTradePct * 0.5).toFixed(1)))),
    riskReward: baseConfig.strategy.riskReward,
    tradesPerDay: baseConfig.strategy.tradesPerDay,
  });

  const [resA, setResA] = useState<SimulationResult | null>(null);
  const [resB, setResB] = useState<SimulationResult | null>(null);
  const [running, setRunning] = useState(false);

  const isDark = theme === 'dark';
  const gridColor = isDark ? '#252d3a' : '#e8ebef';
  const axisColor = isDark ? '#8b96a7' : '#6b7280';
  const colorA = isDark ? '#22c55e' : '#15803d';
  const colorB = isDark ? '#60a5fa' : '#1d4ed8';
  const tooltipBg = isDark ? '#131820' : '#ffffff';
  const tooltipBorder = isDark ? '#2f3848' : '#d1d5db';

  const runComparison = () => {
    setRunning(true);
    setTimeout(() => {
      const cfgA = buildConfigFromSide(firms, sideA, 'Scenario A', 42001);
      const cfgB = buildConfigFromSide(firms, sideB, 'Scenario B', 42001);
      setResA(runMonteCarloSimulation(cfgA, { maxSampleCurves: 10 }));
      setResB(runMonteCarloSimulation(cfgB, { maxSampleCurves: 10 }));
      setRunning(false);
    }, 20);
  };

  // Run initial comparison lazily on first render
  useMemo(() => {
    if (!resA && !resB && firms.length > 0) {
      const cfgA = buildConfigFromSide(firms, sideA, 'Scenario A', 42001);
      const cfgB = buildConfigFromSide(firms, sideB, 'Scenario B', 42001);
      setTimeout(() => {
        setResA(runMonteCarloSimulation(cfgA, { maxSampleCurves: 10 }));
        setResB(runMonteCarloSimulation(cfgB, { maxSampleCurves: 10 }));
      }, 0);
    }
    return null;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const medianOverlayData = useMemo(() => {
    if (!resA || !resB) return [];
    const maxLen = Math.min(resA.dailyBands.length, resB.dailyBands.length, 60);
    return Array.from({ length: maxLen }, (_, idx) => ({
      day: resA.dailyBands[idx].day,
      aReturnPct: ((resA.dailyBands[idx].p50 - resA.configSnapshot.accountSize) / resA.configSnapshot.accountSize) * 100,
      bReturnPct: ((resB.dailyBands[idx].p50 - resB.configSnapshot.accountSize) / resB.configSnapshot.accountSize) * 100,
    }));
  }, [resA, resB]);

  const metricBars = useMemo(() => {
    if (!resA || !resB) return [];
    return [
      {
        metric: 'Pass Rate %',
        A: Number(resA.passProbabilityPct.toFixed(1)),
        B: Number(resB.passProbabilityPct.toFixed(1)),
      },
      {
        metric: 'Fail Rate %',
        A: Number(resA.failProbabilityPct.toFixed(1)),
        B: Number(resB.failProbabilityPct.toFixed(1)),
      },
      {
        metric: 'Avg Max DD %',
        A: Number(resA.avgMaxDrawdownPct.toFixed(1)),
        B: Number(resB.avgMaxDrawdownPct.toFixed(1)),
      },
      {
        metric: 'P95 Max DD %',
        A: Number(resA.p95MaxDrawdownPct.toFixed(1)),
        B: Number(resB.p95MaxDrawdownPct.toFixed(1)),
      },
    ];
  }, [resA, resB]);

  return (
    <div className="space-y-6 animate-panel">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl sm:text-[28px] font-bold tracking-tight text-[#111827] dark:text-[#f1f5f9]">
            Side-by-Side Comparison
          </h1>
          <p className="text-sm text-[#5b6472] dark:text-[#8b96a7]">
            Compare two prop firms, account sizes, challenge types, risk percentages, or trading strategies using paired Monte Carlo seeds (3,000 runs each).
          </p>
        </div>

        <button
          type="button"
          onClick={runComparison}
          disabled={running}
          className="btn-shimmer h-10 px-5 rounded-lg bg-gradient-to-r from-[#2563eb] via-[#4f46e5] to-[#059669] text-white text-[13px] font-semibold inline-flex items-center justify-center gap-2 shadow-sm hover:shadow-md disabled:opacity-60 shrink-0 cursor-pointer transition-shadow"
        >
          <Play className="w-3.5 h-3.5 fill-current" />
          {running ? 'Comparing...' : 'Run Comparison'}
        </button>
      </div>

      {/* Twin input panels */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <ScenarioEditor
          title="Scenario A"
          accentClass="text-[#15803d] dark:text-[#22c55e]"
          firms={firms}
          value={sideA}
          onChange={setSideA}
        />
        <ScenarioEditor
          title="Scenario B"
          accentClass="text-[#1d4ed8] dark:text-[#60a5fa]"
          firms={firms}
          value={sideB}
          onChange={setSideB}
        />
      </div>

      {/* Delta Table */}
      {resA && resB && (
        <>
          <div className="rounded-lg border border-[#e2e5ea] dark:border-[#252d3a] bg-white dark:bg-[#131820] overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-[13px] border-collapse">
                <thead>
                  <tr className="border-b border-[#e2e5ea] dark:border-[#252d3a] bg-[#fafbfc] dark:bg-[#0f131a] text-[12px] text-[#5b6472] dark:text-[#8b96a7]">
                    <th className="py-3 px-5 font-medium">Metric</th>
                    <th className="py-3 px-4 font-semibold text-right text-[#15803d] dark:text-[#22c55e]">
                      A: {resA.configSnapshot.firmName} ({resA.configSnapshot.programName})
                    </th>
                    <th className="py-3 px-4 font-semibold text-right text-[#1d4ed8] dark:text-[#60a5fa]">
                      B: {resB.configSnapshot.firmName} ({resB.configSnapshot.programName})
                    </th>
                    <th className="py-3 px-5 font-medium text-right">Delta (B − A)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#f1f3f6] dark:divide-[#1a202b]">
                  <DeltaRow
                    label="Probability of Passing"
                    a={formatPct(resA.passProbabilityPct, 1)}
                    b={formatPct(resB.passProbabilityPct, 1)}
                    delta={resB.passProbabilityPct - resA.passProbabilityPct}
                    suffix="%"
                    higherIsBetter
                  />
                  <DeltaRow
                    label="Avg Days to Pass"
                    a={resA.passedCount > 0 ? `${formatNumber(resA.avgDaysToPass, 1)}d` : '—'}
                    b={resB.passedCount > 0 ? `${formatNumber(resB.avgDaysToPass, 1)}d` : '—'}
                    delta={
                      resA.passedCount > 0 && resB.passedCount > 0
                        ? resB.avgDaysToPass - resA.avgDaysToPass
                        : null
                    }
                    suffix="d"
                    higherIsBetter={false}
                  />
                  <DeltaRow
                    label="Avg Trades to Pass"
                    a={resA.passedCount > 0 ? formatNumber(resA.avgTradesToPass, 0) : '—'}
                    b={resB.passedCount > 0 ? formatNumber(resB.avgTradesToPass, 0) : '—'}
                    delta={
                      resA.passedCount > 0 && resB.passedCount > 0
                        ? resB.avgTradesToPass - resA.avgTradesToPass
                        : null
                    }
                    suffix=""
                    higherIsBetter={false}
                  />
                  <DeltaRow
                    label="Average Max Drawdown"
                    a={formatPct(resA.avgMaxDrawdownPct, 2)}
                    b={formatPct(resB.avgMaxDrawdownPct, 2)}
                    delta={resB.avgMaxDrawdownPct - resA.avgMaxDrawdownPct}
                    suffix="%"
                    higherIsBetter={false}
                  />
                  <DeltaRow
                    label="P95 Max Drawdown"
                    a={formatPct(resA.p95MaxDrawdownPct, 2)}
                    b={formatPct(resB.p95MaxDrawdownPct, 2)}
                    delta={resB.p95MaxDrawdownPct - resA.p95MaxDrawdownPct}
                    suffix="%"
                    higherIsBetter={false}
                  />
                  <DeltaRow
                    label="Expected Final Balance"
                    a={formatCurrency(resA.expectedFinalBalance)}
                    b={formatCurrency(resB.expectedFinalBalance)}
                    delta={resB.expectedFinalBalance - resA.expectedFinalBalance}
                    isCurrency
                    higherIsBetter
                  />
                  <DeltaRow
                    label="Avg Max Losing Streak"
                    a={formatNumber(resA.avgMaxLosingStreak, 1)}
                    b={formatNumber(resB.avgMaxLosingStreak, 1)}
                    delta={resB.avgMaxLosingStreak - resA.avgMaxLosingStreak}
                    suffix=""
                    higherIsBetter={false}
                  />
                </tbody>
              </table>
            </div>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
            <section className="rounded-lg border border-[#e2e5ea] dark:border-[#252d3a] bg-white dark:bg-[#131820] p-5 space-y-3">
              <div>
                <h3 className="text-[15px] font-semibold text-[#111827] dark:text-[#f1f5f9]">
                  Probability & Drawdown Comparison
                </h3>
                <p className="text-[12.5px] text-[#5b6472] dark:text-[#8b96a7]">
                  Direct percentage comparison between Scenario A and Scenario B.
                </p>
              </div>
              <div className="h-[260px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={metricBars} margin={{ top: 8, right: 12, left: 0, bottom: 4 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                    <XAxis dataKey="metric" tick={{ fontSize: 11, fill: axisColor }} stroke={gridColor} />
                    <YAxis tick={{ fontSize: 11, fill: axisColor, fontFamily: 'IBM Plex Mono' }} stroke={gridColor} tickFormatter={(v) => `${v}%`} />
                    <Tooltip
                      contentStyle={{ backgroundColor: tooltipBg, border: `1px solid ${tooltipBorder}`, borderRadius: 6, fontSize: 12, fontFamily: 'IBM Plex Mono' }}
                      formatter={(v) => `${Number(v ?? 0)}%`}
                    />
                    <Legend wrapperStyle={{ fontSize: 12 }} />
                    <Bar dataKey="A" name="Scenario A" fill={colorA} radius={[2, 2, 0, 0]} isAnimationActive={false} />
                    <Bar dataKey="B" name="Scenario B" fill={colorB} radius={[2, 2, 0, 0]} isAnimationActive={false} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>

            <section className="rounded-lg border border-[#e2e5ea] dark:border-[#252d3a] bg-white dark:bg-[#131820] p-5 space-y-3">
              <div>
                <h3 className="text-[15px] font-semibold text-[#111827] dark:text-[#f1f5f9]">
                  Median Return Progression (% of Account)
                </h3>
                <p className="text-[12.5px] text-[#5b6472] dark:text-[#8b96a7]">
                  Normalized P50 balance curve so different account sizes compare fairly.
                </p>
              </div>
              <div className="h-[260px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={medianOverlayData} margin={{ top: 8, right: 16, left: 0, bottom: 4 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                    <XAxis dataKey="day" tick={{ fontSize: 11, fill: axisColor, fontFamily: 'IBM Plex Mono' }} stroke={gridColor} tickFormatter={(d) => `D${d}`} />
                    <YAxis tick={{ fontSize: 11, fill: axisColor, fontFamily: 'IBM Plex Mono' }} stroke={gridColor} tickFormatter={(v) => `${v.toFixed(1)}%`} />
                    <Tooltip
                      contentStyle={{ backgroundColor: tooltipBg, border: `1px solid ${tooltipBorder}`, borderRadius: 6, fontSize: 12, fontFamily: 'IBM Plex Mono' }}
                      formatter={(v, name) => {
                        const n = Number(v ?? 0);
                        return [`${n >= 0 ? '+' : ''}${n.toFixed(2)}%`, String(name ?? '')];
                      }}
                      labelFormatter={(d) => `Day ${d}`}
                    />
                    <Legend wrapperStyle={{ fontSize: 12 }} />
                    <Line type="monotone" dataKey="aReturnPct" name="Scenario A (Median)" stroke={colorA} strokeWidth={2} dot={false} isAnimationActive={false} />
                    <Line type="monotone" dataKey="bReturnPct" name="Scenario B (Median)" stroke={colorB} strokeWidth={2} dot={false} isAnimationActive={false} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </section>
          </div>
        </>
      )}
    </div>
  );
};

interface ScenarioEditorProps {
  title: string;
  accentClass: string;
  firms: PropFirmProfile[];
  value: SideConfig;
  onChange: (next: SideConfig) => void;
}

const ScenarioEditor: React.FC<ScenarioEditorProps> = ({
  title,
  accentClass,
  firms,
  value,
  onChange,
}) => {
  const firm = firms.find((f) => f.id === value.firmId) || firms[0];
  return (
    <div className="rounded-lg border border-[#e2e5ea] dark:border-[#252d3a] bg-white dark:bg-[#131820] p-5 space-y-3">
      <div className={`text-[13px] font-semibold ${accentClass}`}>{title}</div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[12.5px]">
        <label className="space-y-1">
          <span className="text-[#5b6472] dark:text-[#8b96a7]">Prop Firm</span>
          <select
            value={value.firmId}
            onChange={(e) => {
              const nextFirm = firms.find((f) => f.id === e.target.value) || firms[0];
              onChange({
                ...value,
                firmId: nextFirm.id,
                programId: nextFirm.programs[0].id,
              });
            }}
            className="w-full h-9 px-2.5 rounded border border-[#e2e5ea] dark:border-[#252d3a] bg-[#f7f8fa] dark:bg-[#0c0f14] text-[#111827] dark:text-[#f1f5f9]"
          >
            {firms.map((f) => (
              <option key={f.id} value={f.id}>
                {f.name}
              </option>
            ))}
          </select>
        </label>

        <label className="space-y-1">
          <span className="text-[#5b6472] dark:text-[#8b96a7]">Program</span>
          <select
            value={value.programId}
            onChange={(e) => onChange({ ...value, programId: e.target.value })}
            className="w-full h-9 px-2.5 rounded border border-[#e2e5ea] dark:border-[#252d3a] bg-[#f7f8fa] dark:bg-[#0c0f14] text-[#111827] dark:text-[#f1f5f9]"
          >
            {firm.programs.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </label>

        <label className="space-y-1">
          <span className="text-[#5b6472] dark:text-[#8b96a7]">Account Size</span>
          <select
            value={value.accountSize}
            onChange={(e) => onChange({ ...value, accountSize: Number(e.target.value) })}
            className="w-full h-9 px-2.5 rounded border border-[#e2e5ea] dark:border-[#252d3a] bg-[#f7f8fa] dark:bg-[#0c0f14] font-mono tabular-nums text-[#111827] dark:text-[#f1f5f9]"
          >
            {[5000, 10000, 25000, 50000, 100000, 200000].map((s) => (
              <option key={s} value={s}>
                {formatCurrency(s)}
              </option>
            ))}
          </select>
        </label>

        <label className="space-y-1">
          <span className="text-[#5b6472] dark:text-[#8b96a7]">Risk Per Trade %</span>
          <input
            type="number"
            min={0.1}
            max={5}
            step={0.1}
            value={value.riskPerTradePct}
            onChange={(e) =>
              onChange({
                ...value,
                riskPerTradePct: Math.min(5, Math.max(0.1, Number(e.target.value) || 0.5)),
              })
            }
            className="w-full h-9 px-2.5 rounded border border-[#e2e5ea] dark:border-[#252d3a] bg-[#f7f8fa] dark:bg-[#0c0f14] font-mono tabular-nums text-[#111827] dark:text-[#f1f5f9]"
          />
        </label>

        <label className="space-y-1">
          <span className="text-[#5b6472] dark:text-[#8b96a7]">Win Rate %</span>
          <input
            type="number"
            min={1}
            max={99}
            value={value.winRatePct}
            onChange={(e) =>
              onChange({
                ...value,
                winRatePct: Math.min(99, Math.max(1, Number(e.target.value) || 40)),
              })
            }
            className="w-full h-9 px-2.5 rounded border border-[#e2e5ea] dark:border-[#252d3a] bg-[#f7f8fa] dark:bg-[#0c0f14] font-mono tabular-nums text-[#111827] dark:text-[#f1f5f9]"
          />
        </label>

        <label className="space-y-1">
          <span className="text-[#5b6472] dark:text-[#8b96a7]">Risk : Reward (1:X)</span>
          <input
            type="number"
            min={0.5}
            max={10}
            step={0.1}
            value={value.riskReward}
            onChange={(e) =>
              onChange({
                ...value,
                riskReward: Math.min(10, Math.max(0.5, Number(e.target.value) || 1)),
              })
            }
            className="w-full h-9 px-2.5 rounded border border-[#e2e5ea] dark:border-[#252d3a] bg-[#f7f8fa] dark:bg-[#0c0f14] font-mono tabular-nums text-[#111827] dark:text-[#f1f5f9]"
          />
        </label>
      </div>
    </div>
  );
};

interface DeltaRowProps {
  label: string;
  a: string;
  b: string;
  delta: number | null;
  suffix?: string;
  isCurrency?: boolean;
  higherIsBetter: boolean;
}

const DeltaRow: React.FC<DeltaRowProps> = ({
  label,
  a,
  b,
  delta,
  suffix = '',
  isCurrency = false,
  higherIsBetter,
}) => {
  let deltaText = '—';
  let deltaClass = 'text-[#6b7280] dark:text-[#8b96a7]';
  if (delta !== null && Number.isFinite(delta)) {
    const sign = delta > 0 ? '+' : '';
    deltaText = isCurrency
      ? `${sign}${formatCurrency(delta)}`
      : `${sign}${delta.toFixed(1)}${suffix}`;
    if (Math.abs(delta) > 0.05) {
      const good = higherIsBetter ? delta > 0 : delta < 0;
      deltaClass = good
        ? 'text-[#15803d] dark:text-[#22c55e] font-semibold'
        : 'text-[#b91c1c] dark:text-[#ef4444] font-semibold';
    }
  }
  return (
    <tr className="hover:bg-[#fafbfc] dark:hover:bg-[#161c26]">
      <td className="py-3 px-5 font-medium text-[#111827] dark:text-[#f1f5f9]">{label}</td>
      <td className="py-3 px-4 text-right font-mono tabular-nums text-[#111827] dark:text-[#f1f5f9]">{a}</td>
      <td className="py-3 px-4 text-right font-mono tabular-nums text-[#111827] dark:text-[#f1f5f9]">{b}</td>
      <td className={`py-3 px-5 text-right font-mono tabular-nums ${deltaClass}`}>{deltaText}</td>
    </tr>
  );
};
