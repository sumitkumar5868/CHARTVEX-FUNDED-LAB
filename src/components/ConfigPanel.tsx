import React, { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  AlertTriangle,
  Bookmark,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Play,
  RotateCcw,
  Search,
  Shuffle,
  SlidersHorizontal,
} from 'lucide-react';
import {
  ChallengeProgram,
  ChallengeRules,
  ChallengeStage,
  PropFirmProfile,
  SavedStrategyPreset,
  SimulationConfig,
  TradingStrategy,
} from '../types/simulator';
import { calculateExpectancyMetrics } from '../engine/monteCarlo';
import { formatCurrency } from '../engine/analytics';
import { generateRandomSeed } from '../engine/prng';
import { MetricTooltip } from './MetricTooltip';

interface ConfigPanelProps {
  firms: PropFirmProfile[];
  customPrograms: ChallengeProgram[];
  config: SimulationConfig;
  presets: SavedStrategyPreset[];
  isRunning: boolean;
  progressPct: number;
  unverifiedConfirmed: boolean;
  onConfirmUnverified: (val: boolean) => void;
  onSelectFirm: (firmId: string) => void;
  onSelectProgram: (programId: string) => void;
  onChangeAccountSize: (size: number) => void;
  onUpdateRules: (rules: ChallengeRules) => void;
  onUpdateStrategy: (patch: Partial<TradingStrategy>) => void;
  onChangeSimCount: (count: 3000 | 5000 | 10000) => void;
  onChangeSeed: (seed: number) => void;
  onRun: () => void;
  onSavePreset: (name: string) => void;
  onLoadPreset: (preset: SavedStrategyPreset) => void;
  onDeletePreset: (id: string) => void;
  onResetStrategy: () => void;
}

const STANDARD_SIZES = [5000, 10000, 25000, 50000, 100000, 200000];

const BEGINNER_TEMPLATES: {
  label: string;
  desc: string;
  color: string;
  patch: Partial<TradingStrategy>;
}[] = [
  {
    label: 'Safe',
    desc: '0.5% risk',
    color: 'hover:border-emerald-400 hover:bg-emerald-50/70 dark:hover:bg-emerald-950/35 text-emerald-700 dark:text-emerald-300',
    patch: { winRatePct: 48, riskPerTradePct: 0.5, riskReward: 2.0, tradesPerDay: 2 },
  },
  {
    label: 'Balanced',
    desc: '1.0% risk',
    color: 'hover:border-blue-400 hover:bg-blue-50/70 dark:hover:bg-blue-950/35 text-blue-700 dark:text-blue-300',
    patch: { winRatePct: 48, riskPerTradePct: 1.0, riskReward: 2.0, tradesPerDay: 2 },
  },
  {
    label: 'Bold',
    desc: '2.0% risk',
    color: 'hover:border-rose-400 hover:bg-rose-50/70 dark:hover:bg-rose-950/35 text-rose-700 dark:text-rose-300',
    patch: { winRatePct: 45, riskPerTradePct: 2.0, riskReward: 2.5, tradesPerDay: 2 },
  },
];

const StepBadge: React.FC<{ num: number; gradient: string }> = ({ num, gradient }) => (
  <span
    aria-hidden="true"
    className={`inline-flex items-center justify-center w-5 h-5 rounded-md text-[11px] font-bold text-white shrink-0 ${gradient}`}
  >
    {num}
  </span>
);

export const ConfigPanel: React.FC<ConfigPanelProps> = ({
  firms,
  customPrograms,
  config,
  presets,
  isRunning,
  progressPct,
  unverifiedConfirmed,
  onConfirmUnverified,
  onSelectFirm,
  onSelectProgram,
  onChangeAccountSize,
  onUpdateRules,
  onUpdateStrategy,
  onChangeSimCount,
  onChangeSeed,
  onRun,
  onSavePreset,
  onLoadPreset,
  onDeletePreset,
  onResetStrategy,
}) => {
  const [firmSearch, setFirmSearch] = useState('');
  const [rulesExpanded, setRulesExpanded] = useState(false);
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [presetName, setPresetName] = useState('');
  const [showSavePreset, setShowSavePreset] = useState(false);

  const selectedFirm = useMemo(
    () => firms.find((f) => f.id === config.firmId),
    [firms, config.firmId]
  );

  const availablePrograms = useMemo(() => {
    if (selectedFirm) return selectedFirm.programs;
    return customPrograms;
  }, [selectedFirm, customPrograms]);

  const selectedProgram = useMemo(() => {
    return (
      availablePrograms.find((p) => p.id === config.programId) ||
      customPrograms.find((p) => p.id === config.programId)
    );
  }, [availablePrograms, customPrograms, config.programId]);

  const filteredFirms = useMemo(() => {
    const q = firmSearch.trim().toLowerCase();
    if (!q) return firms;
    return firms.filter(
      (f) =>
        f.name.toLowerCase().includes(q) ||
        f.shortCode.toLowerCase().includes(q)
    );
  }, [firms, firmSearch]);

  const accountSizes = useMemo(() => {
    if (selectedProgram && selectedProgram.accountSizes.length > 0) {
      return selectedProgram.accountSizes;
    }
    return STANDARD_SIZES;
  }, [selectedProgram]);

  const liveMath = useMemo(
    () =>
      calculateExpectancyMetrics(
        config.strategy.winRatePct,
        config.strategy.riskPerTradePct,
        config.strategy.riskReward,
        config.accountSize
      ),
    [
      config.strategy.winRatePct,
      config.strategy.riskPerTradePct,
      config.strategy.riskReward,
      config.accountSize,
    ]
  );

  const updateStage = (stageIdx: number, patch: Partial<ChallengeStage>) => {
    const nextStages = config.rules.stages.map((st, idx) =>
      idx === stageIdx ? { ...st, ...patch } : st
    );
    onUpdateRules({ ...config.rules, stages: nextStages });
  };

  const isUnverified = config.verificationStatus === 'UNVERIFIED';
  const riskViolation =
    config.rules.maxPositionRiskPct > 0 &&
    config.strategy.riskPerTradePct > config.rules.maxPositionRiskPct;

  const handleSavePresetSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = presetName.trim();
    if (!trimmed) return;
    onSavePreset(trimmed);
    setPresetName('');
    setShowSavePreset(false);
  };

  return (
    <motion.aside
      initial={{ opacity: 0, x: -12 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
      className="space-y-4"
    >
      <div className="surface-card rounded-xl overflow-hidden divide-y divide-[#dde4f0] dark:divide-[#232f46]">
        {/* STEP 1: Prop Firm */}
        <section id="step-firm" className="p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="inline-flex items-center gap-2 text-[13px] font-semibold text-[#0f172a] dark:text-[#f8fafc]">
              <StepBadge num={1} gradient="bg-gradient-to-br from-blue-600 to-indigo-600" />
              Select Prop Firm
            </h2>
            <span className="text-[12px] text-[#64748b] dark:text-[#8fa0b8] tabular-nums">
              {firms.length} firms
            </span>
          </div>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[#64748b] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={firmSearch}
              onChange={(e) => setFirmSearch(e.target.value)}
              placeholder="Search FTMO, FundedNext, The5ers..."
              className="w-full h-9 pl-8 pr-3 rounded-lg border border-[#dde4f0] dark:border-[#232f46] bg-[#f3f6fc] dark:bg-[#090e1a] text-[13px] text-[#0f172a] dark:text-[#f8fafc] placeholder:text-[#64748b] focus:outline-none focus:ring-2 focus:ring-blue-500/30"
            />
          </div>

          <select
            aria-label="Prop Firm"
            value={config.firmId}
            onChange={(e) => onSelectFirm(e.target.value)}
            className="w-full h-10 px-3 rounded-lg border border-[#dde4f0] dark:border-[#232f46] bg-white dark:bg-[#090e1a] text-[13.5px] font-medium text-[#0f172a] dark:text-[#f8fafc] focus:outline-none focus:ring-2 focus:ring-blue-500/30 cursor-pointer"
          >
            {filteredFirms.map((firm) => (
              <option key={firm.id} value={firm.id}>
                {firm.name} {firm.verificationStatus === 'UNVERIFIED' ? '(Unverified)' : '· Verified'}
              </option>
            ))}
            {customPrograms.length > 0 && (
              <option value="__custom__">Saved Custom Rules ({customPrograms.length})</option>
            )}
          </select>

          {selectedFirm && (
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] text-[#475569] dark:text-[#94a3b8]">
              <span
                className={
                  selectedFirm.verificationStatus === 'VERIFIED'
                    ? 'font-semibold text-[#059669] dark:text-[#34d399]'
                    : 'font-semibold text-[#d97706] dark:text-[#fbbf24]'
                }
              >
                {selectedFirm.verificationStatus === 'VERIFIED' ? 'Verified' : 'Unverified'}
              </span>
              {selectedFirm.ruleVersion && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono">{selectedFirm.ruleVersion}</span>
                </>
              )}
              {selectedFirm.lastVerified && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{selectedFirm.lastVerified}</span>
                </>
              )}
              {selectedFirm.sourceUrl && (
                <>
                  <span aria-hidden="true">·</span>
                  <a
                    href={selectedFirm.sourceUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-[#2563eb] dark:text-[#60a5fa] underline underline-offset-2 hover:opacity-80"
                  >
                    Source <ExternalLink className="w-3 h-3" />
                  </a>
                </>
              )}
            </div>
          )}
        </section>

        {/* STEP 2 & 3: Account Size + Challenge Type */}
        <section id="step-account" className="p-4 sm:p-5 space-y-4">
          <div className="space-y-2.5">
            <h2 className="inline-flex items-center gap-2 text-[13px] font-semibold text-[#0f172a] dark:text-[#f8fafc]">
              <StepBadge num={2} gradient="bg-gradient-to-br from-emerald-500 to-teal-600" />
              Account Size
            </h2>
            <div className="grid grid-cols-3 gap-1.5">
              {accountSizes.map((size) => {
                const active = config.accountSize === size;
                return (
                  <motion.button
                    key={size}
                    type="button"
                    whileTap={{ scale: 0.95 }}
                    onClick={() => onChangeAccountSize(size)}
                    className={`h-9 rounded-lg font-mono tabular-nums text-[12.5px] font-semibold border transition-all cursor-pointer ${
                      active
                        ? 'bg-gradient-to-br from-blue-600 to-indigo-600 text-white border-transparent shadow-sm shadow-blue-600/25'
                        : 'bg-[#f3f6fc] dark:bg-[#090e1a] text-[#334155] dark:text-[#cbd5e1] border-[#dde4f0] dark:border-[#232f46] hover:border-blue-400/60'
                    }`}
                  >
                    {formatCurrency(size, true)}
                  </motion.button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2.5">
            <h2 className="inline-flex items-center gap-2 text-[13px] font-semibold text-[#0f172a] dark:text-[#f8fafc]">
              <StepBadge num={3} gradient="bg-gradient-to-br from-indigo-500 to-purple-600" />
              Challenge Type
            </h2>
            <select
              aria-label="Challenge Program"
              value={config.programId}
              onChange={(e) => onSelectProgram(e.target.value)}
              className="w-full h-10 px-3 rounded-lg border border-[#dde4f0] dark:border-[#232f46] bg-white dark:bg-[#090e1a] text-[13.5px] font-medium text-[#0f172a] dark:text-[#f8fafc] focus:outline-none focus:ring-2 focus:ring-indigo-500/30 cursor-pointer"
            >
              {availablePrograms.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.rules.challengeType})
                </option>
              ))}
            </select>
            {selectedProgram?.summary && (
              <p className="text-[12px] leading-relaxed text-[#475569] dark:text-[#94a3b8]">
                {selectedProgram.summary}
              </p>
            )}
          </div>
        </section>

        {/* STEP 4: Evaluation Rules */}
        <section id="step-rules" className="p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="inline-flex items-center gap-2 text-[13px] font-semibold text-[#0f172a] dark:text-[#f8fafc]">
              <StepBadge num={4} gradient="bg-gradient-to-br from-amber-500 to-orange-500" />
              Evaluation Rules
            </h2>
            <button
              type="button"
              onClick={() => setRulesExpanded((v) => !v)}
              className="inline-flex items-center gap-1 text-[12px] font-semibold text-[#2563eb] dark:text-[#60a5fa] hover:opacity-80 cursor-pointer"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              {rulesExpanded ? 'Hide' : 'Customize'}
              {rulesExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>
          </div>

          {isUnverified && (
            <div className="rounded-lg border border-amber-300/80 dark:border-amber-700/60 bg-amber-50 dark:bg-amber-950/35 p-3 space-y-2">
              <div className="flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                <p className="text-[12px] leading-snug text-amber-900 dark:text-amber-200">
                  This profile is <strong>UNVERIFIED</strong>. Double-check the targets and limits below before running.
                </p>
              </div>
              <label className="flex items-center gap-2 text-[12px] font-medium text-amber-900 dark:text-amber-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={unverifiedConfirmed}
                  onChange={(e) => onConfirmUnverified(e.target.checked)}
                  className="rounded border-amber-500 accent-amber-600"
                />
                I reviewed these rules manually
              </label>
            </div>
          )}

          <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-[12px]">
            <div>
              <span className="text-[#64748b] dark:text-[#8fa0b8]">
                Drawdown
                <MetricTooltip metricId="staticVsTrailing" />
              </span>
              <div className="font-semibold text-[#0f172a] dark:text-[#f8fafc] capitalize">
                {config.rules.drawdownType} · {config.rules.drawdownBasis}
              </div>
            </div>
            <div>
              <span className="text-[#64748b] dark:text-[#8fa0b8]">
                Daily Reset
                <MetricTooltip metricId="dailyReset" />
              </span>
              <div className="font-mono tabular-nums font-medium text-[#0f172a] dark:text-[#f8fafc]">
                {config.rules.dailyResetTime} {config.rules.tradingTimezone.split(' ')[0]}
              </div>
            </div>
            {config.rules.stages.map((st, idx) => (
              <div
                key={st.id}
                className="col-span-2 flex items-center justify-between pt-1.5 border-t border-[#eef2f9] dark:border-[#1c2638]"
              >
                <span className="text-[#334155] dark:text-[#cbd5e1] font-medium truncate pr-2">
                  {idx + 1}. {st.name}
                </span>
                <span className="font-mono tabular-nums text-[11.5px] font-semibold whitespace-nowrap">
                  <span className="text-[#059669] dark:text-[#34d399]">+{st.profitTargetPct}%</span>
                  <span className="text-[#94a3b8] mx-1">/</span>
                  <span className="text-[#e11d48] dark:text-[#fb7185]">−{st.dailyDrawdownPct}%d</span>
                  <span className="text-[#94a3b8] mx-1">/</span>
                  <span className="text-[#e11d48] dark:text-[#fb7185]">−{st.maxDrawdownPct}%m</span>
                </span>
              </div>
            ))}
          </div>

          <AnimatePresence initial={false}>
            {rulesExpanded && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
                className="overflow-hidden"
              >
                <div className="pt-3 border-t border-[#dde4f0] dark:border-[#232f46] space-y-3">
                  <div className="grid grid-cols-2 gap-2.5">
                    <label className="space-y-1 text-[12px]">
                      <span className="text-[#475569] dark:text-[#94a3b8]">Drawdown Model</span>
                      <select
                        value={config.rules.drawdownType}
                        onChange={(e) =>
                          onUpdateRules({
                            ...config.rules,
                            drawdownType: e.target.value as 'static' | 'trailing',
                          })
                        }
                        className="w-full h-9 px-2 rounded-lg border border-[#dde4f0] dark:border-[#232f46] bg-[#f3f6fc] dark:bg-[#090e1a] text-[#0f172a] dark:text-[#f8fafc]"
                      >
                        <option value="static">Static</option>
                        <option value="trailing">Trailing</option>
                      </select>
                    </label>

                    <label className="space-y-1 text-[12px]">
                      <span className="text-[#475569] dark:text-[#94a3b8]">Basis</span>
                      <select
                        value={config.rules.drawdownBasis}
                        onChange={(e) =>
                          onUpdateRules({
                            ...config.rules,
                            drawdownBasis: e.target.value as 'equity' | 'balance',
                          })
                        }
                        className="w-full h-9 px-2 rounded-lg border border-[#dde4f0] dark:border-[#232f46] bg-[#f3f6fc] dark:bg-[#090e1a] text-[#0f172a] dark:text-[#f8fafc]"
                      >
                        <option value="equity">Equity-based</option>
                        <option value="balance">Balance-based</option>
                      </select>
                    </label>

                    <label className="space-y-1 text-[12px] col-span-2">
                      <span className="text-[#475569] dark:text-[#94a3b8]">Daily Loss Reset Reference</span>
                      <select
                        value={config.rules.dailyResetBasis}
                        onChange={(e) =>
                          onUpdateRules({
                            ...config.rules,
                            dailyResetBasis: e.target.value as ChallengeRules['dailyResetBasis'],
                          })
                        }
                        className="w-full h-9 px-2 rounded-lg border border-[#dde4f0] dark:border-[#232f46] bg-[#f3f6fc] dark:bg-[#090e1a] text-[#0f172a] dark:text-[#f8fafc]"
                      >
                        <option value="initial_balance">Fixed % of Initial Balance (FTMO / FundedNext)</option>
                        <option value="higher_of_balance_or_equity">Higher of Day-Start Balance or Equity</option>
                        <option value="day_start_balance">Day-Start Closed Balance Only</option>
                      </select>
                    </label>

                    <label className="space-y-1 text-[12px] col-span-2">
                      <span className="text-[#475569] dark:text-[#94a3b8]">Daily Limit Trigger</span>
                      <select
                        value={config.rules.dailyLossAction}
                        onChange={(e) =>
                          onUpdateRules({
                            ...config.rules,
                            dailyLossAction: e.target.value as 'fail' | 'pause_day',
                          })
                        }
                        className="w-full h-9 px-2 rounded-lg border border-[#dde4f0] dark:border-[#232f46] bg-[#f3f6fc] dark:bg-[#090e1a] text-[#0f172a] dark:text-[#f8fafc]"
                      >
                        <option value="fail">Account Breach (Hard Fail)</option>
                        <option value="pause_day">Daily Pause (Lockout Until Next Day)</option>
                      </select>
                    </label>
                  </div>

                  {config.rules.drawdownType === 'trailing' && (
                    <label className="flex items-center gap-2 text-[12px] text-[#334155] dark:text-[#cbd5e1] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={config.rules.trailingLockAtStart}
                        onChange={(e) =>
                          onUpdateRules({
                            ...config.rules,
                            trailingLockAtStart: e.target.checked,
                          })
                        }
                        className="accent-blue-600"
                      />
                      Lock trailing floor at initial balance
                    </label>
                  )}

                  <div className="grid grid-cols-2 gap-2.5">
                    <label className="space-y-1 text-[12px]">
                      <span className="text-[#475569] dark:text-[#94a3b8]">Reset Time</span>
                      <input
                        type="text"
                        value={config.rules.dailyResetTime}
                        onChange={(e) =>
                          onUpdateRules({ ...config.rules, dailyResetTime: e.target.value })
                        }
                        className="w-full h-9 px-2.5 rounded-lg border border-[#dde4f0] dark:border-[#232f46] bg-[#f3f6fc] dark:bg-[#090e1a] font-mono text-[#0f172a] dark:text-[#f8fafc]"
                      />
                    </label>
                    <label className="space-y-1 text-[12px]">
                      <span className="text-[#475569] dark:text-[#94a3b8]">Max Risk/Pos %</span>
                      <input
                        type="number"
                        min={0}
                        max={10}
                        step={0.1}
                        value={config.rules.maxPositionRiskPct}
                        onChange={(e) =>
                          onUpdateRules({
                            ...config.rules,
                            maxPositionRiskPct: Math.max(0, Number(e.target.value) || 0),
                          })
                        }
                        className="w-full h-9 px-2.5 rounded-lg border border-[#dde4f0] dark:border-[#232f46] bg-[#f3f6fc] dark:bg-[#090e1a] font-mono tabular-nums text-[#0f172a] dark:text-[#f8fafc]"
                      />
                    </label>
                  </div>

                  <div className="space-y-2.5 pt-1">
                    {config.rules.stages.map((st, idx) => (
                      <div
                        key={st.id}
                        className="pt-2.5 border-t border-[#dde4f0] dark:border-[#232f46] space-y-2"
                      >
                        <div className="text-[12px] font-semibold text-[#0f172a] dark:text-[#f8fafc]">
                          {st.name}
                        </div>
                        <div className="grid grid-cols-3 gap-2">
                          <label className="space-y-0.5 text-[11px]">
                            <span className="text-[#64748b] dark:text-[#8fa0b8]">Target %</span>
                            <input
                              type="number"
                              min={0}
                              max={50}
                              step={0.5}
                              value={st.profitTargetPct}
                              onChange={(e) =>
                                updateStage(idx, {
                                  profitTargetPct: Math.max(0, Number(e.target.value) || 0),
                                })
                              }
                              className="w-full h-8 px-2 rounded border border-[#dde4f0] dark:border-[#232f46] bg-[#f3f6fc] dark:bg-[#090e1a] font-mono tabular-nums text-[#0f172a] dark:text-[#f8fafc]"
                            />
                          </label>
                          <label className="space-y-0.5 text-[11px]">
                            <span className="text-[#64748b] dark:text-[#8fa0b8]">Daily DD %</span>
                            <input
                              type="number"
                              min={0}
                              max={25}
                              step={0.5}
                              value={st.dailyDrawdownPct}
                              onChange={(e) =>
                                updateStage(idx, {
                                  dailyDrawdownPct: Math.max(0, Number(e.target.value) || 0),
                                })
                              }
                              className="w-full h-8 px-2 rounded border border-[#dde4f0] dark:border-[#232f46] bg-[#f3f6fc] dark:bg-[#090e1a] font-mono tabular-nums text-[#0f172a] dark:text-[#f8fafc]"
                            />
                          </label>
                          <label className="space-y-0.5 text-[11px]">
                            <span className="text-[#64748b] dark:text-[#8fa0b8]">Max DD %</span>
                            <input
                              type="number"
                              min={0.5}
                              max={50}
                              step={0.5}
                              value={st.maxDrawdownPct}
                              onChange={(e) =>
                                updateStage(idx, {
                                  maxDrawdownPct: Math.max(0.5, Number(e.target.value) || 1),
                                })
                              }
                              className="w-full h-8 px-2 rounded border border-[#dde4f0] dark:border-[#232f46] bg-[#f3f6fc] dark:bg-[#090e1a] font-mono tabular-nums text-[#0f172a] dark:text-[#f8fafc]"
                            />
                          </label>
                          <label className="space-y-0.5 text-[11px]">
                            <span className="text-[#64748b] dark:text-[#8fa0b8]">Min Days</span>
                            <input
                              type="number"
                              min={0}
                              max={60}
                              value={st.minTradingDays}
                              onChange={(e) =>
                                updateStage(idx, {
                                  minTradingDays: Math.max(0, Math.round(Number(e.target.value) || 0)),
                                })
                              }
                              className="w-full h-8 px-2 rounded border border-[#dde4f0] dark:border-[#232f46] bg-[#f3f6fc] dark:bg-[#090e1a] font-mono tabular-nums text-[#0f172a] dark:text-[#f8fafc]"
                            />
                          </label>
                          <label className="space-y-0.5 text-[11px]">
                            <span className="text-[#64748b] dark:text-[#8fa0b8]">Max Days</span>
                            <input
                              type="number"
                              min={0}
                              max={365}
                              value={st.maxTradingDays}
                              onChange={(e) =>
                                updateStage(idx, {
                                  maxTradingDays: Math.max(0, Math.round(Number(e.target.value) || 0)),
                                })
                              }
                              className="w-full h-8 px-2 rounded border border-[#dde4f0] dark:border-[#232f46] bg-[#f3f6fc] dark:bg-[#090e1a] font-mono tabular-nums text-[#0f172a] dark:text-[#f8fafc]"
                            />
                          </label>
                          <label className="space-y-0.5 text-[11px]">
                            <span className="text-[#64748b] dark:text-[#8fa0b8]">
                              Consist. %
                              <MetricTooltip metricId="consistencyRule" />
                            </span>
                            <input
                              type="number"
                              min={0}
                              max={100}
                              value={st.consistencyMaxDayPct}
                              onChange={(e) =>
                                updateStage(idx, {
                                  consistencyMaxDayPct: Math.min(
                                    100,
                                    Math.max(0, Number(e.target.value) || 0)
                                  ),
                                })
                              }
                              className="w-full h-8 px-2 rounded border border-[#dde4f0] dark:border-[#232f46] bg-[#f3f6fc] dark:bg-[#090e1a] font-mono tabular-nums text-[#0f172a] dark:text-[#f8fafc]"
                            />
                          </label>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </section>

        {/* STEP 5: Colourful Trading Strategy Sliders */}
        <section id="step-strategy" className="p-4 sm:p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="inline-flex items-center gap-2 text-[13px] font-semibold text-[#0f172a] dark:text-[#f8fafc]">
              <StepBadge num={5} gradient="bg-gradient-to-br from-violet-600 to-fuchsia-600" />
              Trading Strategy
            </h2>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowSavePreset((v) => !v)}
                className="inline-flex items-center gap-1 text-[12px] font-medium text-[#475569] dark:text-[#94a3b8] hover:text-[#2563eb] dark:hover:text-[#60a5fa] cursor-pointer"
              >
                <Bookmark className="w-3.5 h-3.5" /> Save
              </button>
              <button
                type="button"
                onClick={onResetStrategy}
                className="inline-flex items-center gap-1 text-[12px] font-medium text-[#475569] dark:text-[#94a3b8] hover:text-[#0f172a] dark:hover:text-[#f8fafc] cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" /> Reset
              </button>
            </div>
          </div>

          {/* Beginner one-click starter styles */}
          <div className="grid grid-cols-3 gap-1.5">
            {BEGINNER_TEMPLATES.map((tpl) => (
              <motion.button
                key={tpl.label}
                type="button"
                whileTap={{ scale: 0.95 }}
                onClick={() => onUpdateStrategy(tpl.patch)}
                className={`py-1.5 px-2 rounded-lg border border-[#dde4f0] dark:border-[#232f46] bg-[#f8fafc] dark:bg-[#0c1322] text-center transition-colors cursor-pointer ${tpl.color}`}
              >
                <div className="text-[12px] font-semibold leading-tight">{tpl.label}</div>
                <div className="text-[10.5px] font-mono opacity-80">{tpl.desc}</div>
              </motion.button>
            ))}
          </div>

          {showSavePreset && (
            <form onSubmit={handleSavePresetSubmit} className="flex gap-2">
              <input
                type="text"
                value={presetName}
                onChange={(e) => setPresetName(e.target.value)}
                placeholder="Preset name..."
                className="flex-1 h-9 px-2.5 rounded-lg border border-[#dde4f0] dark:border-[#232f46] bg-[#f3f6fc] dark:bg-[#090e1a] text-[12.5px] text-[#0f172a] dark:text-[#f8fafc]"
              />
              <button
                type="submit"
                className="h-9 px-3 rounded-lg bg-[#2563eb] text-white text-[12px] font-semibold cursor-pointer"
              >
                Save
              </button>
            </form>
          )}

          {presets.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {presets.map((pr) => (
                <div
                  key={pr.id}
                  className="inline-flex items-center rounded-md border border-blue-200 dark:border-blue-900/60 bg-blue-50/70 dark:bg-blue-950/35 text-[11.5px]"
                >
                  <button
                    type="button"
                    onClick={() => onLoadPreset(pr)}
                    className="px-2 py-1 text-blue-700 dark:text-blue-300 font-medium hover:underline cursor-pointer"
                  >
                    {pr.name}
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeletePreset(pr.id)}
                    aria-label={`Remove ${pr.name}`}
                    className="pr-2 pl-0.5 text-blue-500 hover:text-rose-600 cursor-pointer"
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>
          )}

          <SliderControl
            label="Win Rate"
            hint="Percentage of trades that hit target"
            value={config.strategy.winRatePct}
            min={1}
            max={99}
            step={1}
            suffix="%"
            color="#059669"
            onChange={(v) => onUpdateStrategy({ winRatePct: v })}
          />

          <SliderControl
            label="Risk Per Trade"
            hint="Keep at 0.5%–1.0% for safer odds"
            value={config.strategy.riskPerTradePct}
            min={0.1}
            max={5}
            step={0.1}
            suffix="%"
            color={config.strategy.riskPerTradePct > 1.5 ? '#e11d48' : '#d97706'}
            onChange={(v) => onUpdateStrategy({ riskPerTradePct: v })}
          />

          {riskViolation && (
            <div className="rounded-lg border border-rose-300/70 bg-rose-50 dark:bg-rose-950/35 p-2.5 text-[12px] text-rose-800 dark:text-rose-200 space-y-1.5">
              <div>Exceeds firm max risk cap ({config.rules.maxPositionRiskPct}%).</div>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={config.strategy.clampToMaxPositionRisk}
                  onChange={(e) =>
                    onUpdateStrategy({ clampToMaxPositionRisk: e.target.checked })
                  }
                  className="accent-rose-600"
                />
                Clamp risk to {config.rules.maxPositionRiskPct}%
              </label>
            </div>
          )}

          <SliderControl
            label="Risk : Reward"
            hint="Average win size relative to 1 loss"
            prefix="1:"
            value={config.strategy.riskReward}
            min={0.5}
            max={10}
            step={0.1}
            color="#2563eb"
            onChange={(v) => onUpdateStrategy({ riskReward: v })}
          />

          <SliderControl
            label="Trades Per Day"
            hint="Average setups taken per session"
            value={config.strategy.tradesPerDay}
            min={1}
            max={15}
            step={1}
            color="#7c3aed"
            onChange={(v) => onUpdateStrategy({ tradesPerDay: Math.round(v) })}
          />

          {/* Live theoretical EV summary */}
          <div className="grid grid-cols-3 gap-2 p-2.5 rounded-lg bg-[#f3f6fc] dark:bg-[#090e1a] border border-[#dde4f0] dark:border-[#232f46] text-[11.5px]">
            <div>
              <div className="text-[#64748b] dark:text-[#8fa0b8]">
                EV/Trade
                <MetricTooltip metricId="expectedValue" />
              </div>
              <div
                className={`font-mono tabular-nums font-bold text-[13px] ${
                  liveMath.evR >= 0
                    ? 'text-[#059669] dark:text-[#34d399]'
                    : 'text-[#e11d48] dark:text-[#fb7185]'
                }`}
              >
                {liveMath.evR >= 0 ? '+' : ''}
                {liveMath.evR.toFixed(2)}R
              </div>
            </div>
            <div>
              <div className="text-[#64748b] dark:text-[#8fa0b8]">
                Breakeven
                <MetricTooltip metricId="breakevenWinRate" />
              </div>
              <div className="font-mono tabular-nums font-bold text-[13px] text-[#0f172a] dark:text-[#f8fafc]">
                {liveMath.breakevenWinRatePct.toFixed(1)}%
              </div>
            </div>
            <div>
              <div className="text-[#64748b] dark:text-[#8fa0b8]">
                Kelly
                <MetricTooltip metricId="kelly" />
              </div>
              <div className="font-mono tabular-nums font-bold text-[13px] text-[#7c3aed] dark:text-[#a78bfa]">
                {liveMath.kellyFractionPct.toFixed(1)}%
              </div>
            </div>
          </div>

          <div className="space-y-1.5">
            <span className="text-[12px] font-medium text-[#475569] dark:text-[#94a3b8]">
              Risk Sizing Mode
            </span>
            <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-[#eef2f9] dark:bg-[#090e1a] border border-[#dde4f0] dark:border-[#232f46]">
              {(['fixed', 'compounding'] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => onUpdateStrategy({ riskSizingMode: mode })}
                  className={`h-8 rounded-md text-[12px] font-semibold capitalize transition-all cursor-pointer ${
                    config.strategy.riskSizingMode === mode
                      ? 'bg-white dark:bg-[#192234] text-[#2563eb] dark:text-[#60a5fa] shadow-xs'
                      : 'text-[#64748b] dark:text-[#8fa0b8] hover:text-[#0f172a] dark:hover:text-[#f8fafc]'
                  }`}
                >
                  {mode} risk
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={() => setAdvancedOpen((v) => !v)}
            className="w-full flex items-center justify-between text-[12px] font-medium text-[#475569] dark:text-[#94a3b8] hover:text-[#2563eb] dark:hover:text-[#60a5fa] pt-0.5 cursor-pointer"
          >
            <span>Advanced options & random seed</span>
            {advancedOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>

          <AnimatePresence initial={false}>
            {advancedOpen && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                className="overflow-hidden"
              >
                <div className="space-y-3 pt-1">
                  <SliderControl
                    label="Avg Trading Days Reference"
                    value={config.strategy.avgTradingDays}
                    min={10}
                    max={120}
                    step={5}
                    suffix="d"
                    color="#0ea5e9"
                    onChange={(v) => onUpdateStrategy({ avgTradingDays: Math.round(v) })}
                  />
                  <SliderControl
                    label="Intraday Adverse Dip"
                    value={config.strategy.intradayAdversePct}
                    min={0}
                    max={0.5}
                    step={0.05}
                    suffix="R"
                    color="#f59e0b"
                    onChange={(v) => onUpdateStrategy({ intradayAdversePct: v })}
                  />
                  <div className="space-y-1">
                    <span className="text-[12px] text-[#475569] dark:text-[#94a3b8]">
                      Reproducible Seed
                    </span>
                    <div className="flex gap-2">
                      <input
                        type="number"
                        value={config.seed}
                        onChange={(e) => onChangeSeed(Math.max(1, Number(e.target.value) || 42))}
                        className="flex-1 h-9 px-2.5 rounded-lg border border-[#dde4f0] dark:border-[#232f46] bg-[#f3f6fc] dark:bg-[#090e1a] font-mono tabular-nums text-[12.5px] text-[#0f172a] dark:text-[#f8fafc]"
                      />
                      <button
                        type="button"
                        onClick={() => onChangeSeed(generateRandomSeed())}
                        title="Randomize seed"
                        className="h-9 px-2.5 rounded-lg border border-[#dde4f0] dark:border-[#232f46] text-[#475569] dark:text-[#cbd5e1] hover:bg-[#eef2f9] dark:hover:bg-[#192234] cursor-pointer"
                      >
                        <Shuffle className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </section>

        {/* STEP 6: Simulation Count + Shimmer Run Button */}
        <section id="step-run" className="p-4 sm:p-5 space-y-3 bg-[#f8fafd] dark:bg-[#0d1424]">
          <div className="flex items-center justify-between">
            <h2 className="inline-flex items-center gap-2 text-[13px] font-semibold text-[#0f172a] dark:text-[#f8fafc]">
              <StepBadge num={6} gradient="bg-gradient-to-br from-blue-600 to-emerald-500" />
              Run Simulations
            </h2>
            <span className="text-[11.5px] font-mono text-[#64748b] dark:text-[#8fa0b8]">
              Monte Carlo
            </span>
          </div>

          <div className="grid grid-cols-3 gap-1.5">
            {([3000, 5000, 10000] as const).map((cnt) => (
              <motion.button
                key={cnt}
                type="button"
                whileTap={{ scale: 0.95 }}
                onClick={() => onChangeSimCount(cnt)}
                className={`h-9 rounded-lg font-mono tabular-nums text-[12.5px] font-semibold border transition-all cursor-pointer ${
                  config.numSimulations === cnt
                    ? 'bg-[#0f172a] dark:bg-[#f8fafc] text-white dark:text-[#0f172a] border-transparent shadow-xs'
                    : 'bg-white dark:bg-[#111827] text-[#334155] dark:text-[#cbd5e1] border-[#dde4f0] dark:border-[#232f46] hover:border-blue-400/50'
                }`}
              >
                {(cnt / 1000).toFixed(0)},000
              </motion.button>
            ))}
          </div>

          <motion.button
            type="button"
            whileHover={{ scale: 1.015 }}
            whileTap={{ scale: 0.975 }}
            onClick={onRun}
            disabled={isRunning || (isUnverified && !unverifiedConfirmed)}
            className="btn-shimmer w-full h-11 rounded-lg bg-gradient-to-r from-[#2563eb] via-[#4f46e5] to-[#059669] text-white text-[13.5px] font-semibold inline-flex items-center justify-center gap-2 shadow-md shadow-blue-600/20 hover:shadow-lg hover:shadow-blue-600/30 disabled:opacity-50 disabled:cursor-not-allowed transition-shadow cursor-pointer"
          >
            <Play className="w-4 h-4 fill-current" />
            {isRunning
              ? `Simulating... ${progressPct}%`
              : isUnverified && !unverifiedConfirmed
                ? 'Confirm Unverified Rules'
                : 'Run Simulation'}
          </motion.button>

          {isRunning && (
            <div className="h-2 w-full rounded-full bg-[#e2e8f0] dark:bg-[#1e293b] overflow-hidden">
              <motion.div
                className="h-full bg-gradient-to-r from-[#2563eb] via-[#7c3aed] to-[#10b981]"
                initial={{ width: 0 }}
                animate={{ width: `${Math.max(8, progressPct)}%` }}
                transition={{ duration: 0.18 }}
              />
            </div>
          )}
        </section>
      </div>
    </motion.aside>
  );
};

interface SliderControlProps {
  label: string;
  hint?: string;
  value: number;
  min: number;
  max: number;
  step: number;
  color: string;
  prefix?: string;
  suffix?: string;
  onChange: (val: number) => void;
}

const SliderControl: React.FC<SliderControlProps> = ({
  label,
  hint,
  value,
  min,
  max,
  step,
  color,
  prefix = '',
  suffix = '',
  onChange,
}) => {
  const pct = Math.min(100, Math.max(0, ((value - min) / (max - min)) * 100));
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="text-[12.5px] font-semibold text-[#1e293b] dark:text-[#e2e8f0] leading-tight">
            {label}
          </div>
          {hint && (
            <div className="text-[11px] text-[#64748b] dark:text-[#8fa0b8] leading-tight mt-0.5">
              {hint}
            </div>
          )}
        </div>
        <div
          className="inline-flex items-center rounded-md border px-2 h-7 shrink-0"
          style={{
            borderColor: `${color}45`,
            backgroundColor: `${color}12`,
          }}
        >
          {prefix && (
            <span className="text-[12px] font-mono font-semibold mr-0.5" style={{ color }}>
              {prefix}
            </span>
          )}
          <input
            type="number"
            min={min}
            max={max}
            step={step}
            value={value}
            onChange={(e) => {
              const num = Number(e.target.value);
              if (Number.isFinite(num)) {
                onChange(Math.min(max, Math.max(min, num)));
              }
            }}
            aria-label={label}
            className="w-12 bg-transparent text-right font-mono tabular-nums text-[12.5px] font-bold focus:outline-none"
            style={{ color }}
          />
          {suffix && (
            <span className="text-[12px] font-mono font-semibold ml-0.5" style={{ color }}>
              {suffix}
            </span>
          )}
        </div>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="quant-slider"
        style={
          {
            '--slider-color': color,
            background: `linear-gradient(to right, ${color} 0%, ${color} ${pct}%, rgba(148,163,184,0.28) ${pct}%, rgba(148,163,184,0.28) 100%)`,
          } as React.CSSProperties
        }
      />
    </div>
  );
};
