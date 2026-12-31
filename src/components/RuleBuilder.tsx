import React, { useState } from 'react';
import { ArrowRight, Plus, Save, Trash2 } from 'lucide-react';
import {
  ChallengeProgram,
  ChallengeRules,
  ChallengeStage,
  ChallengeType,
} from '../types/simulator';

interface RuleBuilderProps {
  savedPrograms: ChallengeProgram[];
  onSaveProgram: (program: ChallengeProgram) => void;
  onDeleteProgram: (programId: string) => void;
  onLoadProgramToSimulator: (program: ChallengeProgram) => void;
}

const DEFAULT_STAGE = (idx: number): ChallengeStage => ({
  id: `stage-${Date.now()}-${idx}`,
  name: `Stage ${idx + 1}`,
  profitTargetPct: idx === 0 ? 8 : 5,
  dailyDrawdownPct: 4,
  maxDrawdownPct: 8,
  minTradingDays: 3,
  maxTradingDays: 0,
  minProfitableDays: 0,
  minProfitableDayPct: 0.5,
  consistencyMaxDayPct: 0,
});

export const RuleBuilder: React.FC<RuleBuilderProps> = ({
  savedPrograms,
  onSaveProgram,
  onDeleteProgram,
  onLoadProgramToSimulator,
}) => {
  const [name, setName] = useState('Custom Challenge Blueprint');
  const [challengeType, setChallengeType] = useState<ChallengeType>('custom');
  const [drawdownType, setDrawdownType] = useState<'static' | 'trailing'>('static');
  const [drawdownBasis, setDrawdownBasis] = useState<'equity' | 'balance'>('equity');
  const [trailingLockAtStart, setTrailingLockAtStart] = useState(true);
  const [dailyResetBasis, setDailyResetBasis] = useState<ChallengeRules['dailyResetBasis']>('higher_of_balance_or_equity');
  const [dailyLossAction, setDailyLossAction] = useState<'fail' | 'pause_day'>('fail');
  const [dailyResetTime, setDailyResetTime] = useState('00:00');
  const [tradingTimezone, setTradingTimezone] = useState('UTC');
  const [maxPositionRiskPct, setMaxPositionRiskPct] = useState(0);
  const [profitSplitPct, setProfitSplitPct] = useState(80);
  const [newsAllowed, setNewsAllowed] = useState(true);
  const [weekendAllowed, setWeekendAllowed] = useState(true);
  const [notes, setNotes] = useState('');
  const [stages, setStages] = useState<ChallengeStage[]>([
    DEFAULT_STAGE(0),
    DEFAULT_STAGE(1),
  ]);
  const [savedNotice, setSavedNotice] = useState(false);

  const updateStage = (idx: number, patch: Partial<ChallengeStage>) => {
    setStages((prev) => prev.map((s, i) => (i === idx ? { ...s, ...patch } : s)));
  };

  const addStage = () => {
    setStages((prev) => [...prev, DEFAULT_STAGE(prev.length)]);
  };

  const removeStage = (idx: number) => {
    if (stages.length <= 1) return;
    setStages((prev) => prev.filter((_, i) => i !== idx));
  };

  const buildProgram = (): ChallengeProgram => {
    const id = `custom-prog-${Date.now()}`;
    const summaryParts = stages.map(
      (s) => `${s.name}: +${s.profitTargetPct}% / −${s.dailyDrawdownPct}%d / −${s.maxDrawdownPct}%m`
    );
    return {
      id,
      name: name.trim() || 'Custom Evaluation',
      challengeType,
      accountSizes: [10000, 25000, 50000, 100000, 200000],
      verificationStatus: 'UNVERIFIED',
      ruleVersion: 'custom-local',
      summary: `${drawdownType} (${drawdownBasis}) · ${summaryParts.join(' → ')}`,
      rules: {
        challengeType,
        drawdownType,
        drawdownBasis,
        trailingLockAtStart,
        dailyResetBasis,
        dailyLossAction,
        dailyResetTime,
        tradingTimezone,
        maxPositionRiskPct,
        newsTradingAllowed: newsAllowed,
        weekendHoldingAllowed: weekendAllowed,
        profitSplitPct,
        customNotes: notes.trim() || undefined,
        stages: stages.map((s) => ({ ...s })),
      },
    };
  };

  const handleSave = () => {
    const prog = buildProgram();
    onSaveProgram(prog);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 1800);
  };

  return (
    <div className="space-y-6 animate-panel">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl sm:text-[28px] font-bold tracking-tight text-[#111827] dark:text-[#f1f5f9]">
            Custom Rule Builder
          </h1>
          <p className="text-sm text-[#5b6472] dark:text-[#8b96a7]">
            Design any multi-stage evaluation, funded milestone, or proprietary trading challenge rulebook and store it locally.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleSave}
            className="h-10 px-4 rounded-md border border-[#e2e5ea] dark:border-[#252d3a] bg-white dark:bg-[#131820] text-[13px] font-semibold text-[#111827] dark:text-[#f1f5f9] hover:bg-[#f1f3f6] dark:hover:bg-[#1a202b] inline-flex items-center gap-2 cursor-pointer"
          >
            <Save className="w-4 h-4" />
            {savedNotice ? 'Saved Locally' : 'Save Blueprint'}
          </button>
          <button
            type="button"
            onClick={() => onLoadProgramToSimulator(buildProgram())}
            className="btn-shimmer h-10 px-4 rounded-lg bg-gradient-to-r from-[#2563eb] via-[#4f46e5] to-[#059669] text-white text-[13px] font-semibold inline-flex items-center gap-2 shadow-sm hover:shadow-md cursor-pointer transition-shadow"
          >
            Simulate Now <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Builder Form */}
        <div className="xl:col-span-8 space-y-5">
          <section className="rounded-lg border border-[#e2e5ea] dark:border-[#252d3a] bg-white dark:bg-[#131820] p-5 space-y-4">
            <h2 className="text-[15px] font-semibold text-[#111827] dark:text-[#f1f5f9]">
              Global Rule Parameters
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 text-[12.5px]">
              <label className="space-y-1 sm:col-span-2">
                <span className="font-medium text-[#374151] dark:text-[#cbd5e1]">Challenge Name</span>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full h-9 px-3 rounded border border-[#e2e5ea] dark:border-[#252d3a] bg-[#f7f8fa] dark:bg-[#0c0f14] text-[#111827] dark:text-[#f1f5f9]"
                />
              </label>

              <label className="space-y-1">
                <span className="font-medium text-[#374151] dark:text-[#cbd5e1]">Challenge Type</span>
                <select
                  value={challengeType}
                  onChange={(e) => setChallengeType(e.target.value as ChallengeType)}
                  className="w-full h-9 px-2.5 rounded border border-[#e2e5ea] dark:border-[#252d3a] bg-[#f7f8fa] dark:bg-[#0c0f14] text-[#111827] dark:text-[#f1f5f9]"
                >
                  <option value="1-step">1-Step</option>
                  <option value="2-step">2-Step</option>
                  <option value="instant">Instant Funding</option>
                  <option value="custom">Custom</option>
                </select>
              </label>

              <label className="space-y-1">
                <span className="font-medium text-[#374151] dark:text-[#cbd5e1]">Drawdown Model</span>
                <select
                  value={drawdownType}
                  onChange={(e) => setDrawdownType(e.target.value as 'static' | 'trailing')}
                  className="w-full h-9 px-2.5 rounded border border-[#e2e5ea] dark:border-[#252d3a] bg-[#f7f8fa] dark:bg-[#0c0f14] text-[#111827] dark:text-[#f1f5f9]"
                >
                  <option value="static">Static (Fixed Floor)</option>
                  <option value="trailing">Trailing (High-Water Mark)</option>
                </select>
              </label>

              <label className="space-y-1">
                <span className="font-medium text-[#374151] dark:text-[#cbd5e1]">Drawdown Basis</span>
                <select
                  value={drawdownBasis}
                  onChange={(e) => setDrawdownBasis(e.target.value as 'equity' | 'balance')}
                  className="w-full h-9 px-2.5 rounded border border-[#e2e5ea] dark:border-[#252d3a] bg-[#f7f8fa] dark:bg-[#0c0f14] text-[#111827] dark:text-[#f1f5f9]"
                >
                  <option value="equity">Equity-based</option>
                  <option value="balance">Balance-based</option>
                </select>
              </label>

              <label className="space-y-1">
                <span className="font-medium text-[#374151] dark:text-[#cbd5e1]">Daily Loss Action</span>
                <select
                  value={dailyLossAction}
                  onChange={(e) => setDailyLossAction(e.target.value as 'fail' | 'pause_day')}
                  className="w-full h-9 px-2.5 rounded border border-[#e2e5ea] dark:border-[#252d3a] bg-[#f7f8fa] dark:bg-[#0c0f14] text-[#111827] dark:text-[#f1f5f9]"
                >
                  <option value="fail">Hard Account Breach</option>
                  <option value="pause_day">Daily Pause (Non-fatal)</option>
                </select>
              </label>

              <label className="space-y-1 sm:col-span-2">
                <span className="font-medium text-[#374151] dark:text-[#cbd5e1]">Daily Loss Reset Formula</span>
                <select
                  value={dailyResetBasis}
                  onChange={(e) => setDailyResetBasis(e.target.value as ChallengeRules['dailyResetBasis'])}
                  className="w-full h-9 px-2.5 rounded border border-[#e2e5ea] dark:border-[#252d3a] bg-[#f7f8fa] dark:bg-[#0c0f14] text-[#111827] dark:text-[#f1f5f9]"
                >
                  <option value="initial_balance">Fixed % of Initial Balance subtracted from day start</option>
                  <option value="higher_of_balance_or_equity">Higher of Day-Start Balance or Equity</option>
                  <option value="day_start_balance">Day-Start Closed Balance Only</option>
                </select>
              </label>

              <label className="space-y-1">
                <span className="font-medium text-[#374151] dark:text-[#cbd5e1]">Max Position Risk % (0 = off)</span>
                <input
                  type="number"
                  min={0}
                  max={10}
                  step={0.1}
                  value={maxPositionRiskPct}
                  onChange={(e) => setMaxPositionRiskPct(Math.max(0, Number(e.target.value) || 0))}
                  className="w-full h-9 px-2.5 rounded border border-[#e2e5ea] dark:border-[#252d3a] bg-[#f7f8fa] dark:bg-[#0c0f14] font-mono tabular-nums text-[#111827] dark:text-[#f1f5f9]"
                />
              </label>

              <label className="space-y-1">
                <span className="font-medium text-[#374151] dark:text-[#cbd5e1]">Daily Reset Time</span>
                <input
                  type="text"
                  value={dailyResetTime}
                  onChange={(e) => setDailyResetTime(e.target.value)}
                  className="w-full h-9 px-2.5 rounded border border-[#e2e5ea] dark:border-[#252d3a] bg-[#f7f8fa] dark:bg-[#0c0f14] font-mono text-[#111827] dark:text-[#f1f5f9]"
                />
              </label>

              <label className="space-y-1">
                <span className="font-medium text-[#374151] dark:text-[#cbd5e1]">Trading Timezone</span>
                <input
                  type="text"
                  value={tradingTimezone}
                  onChange={(e) => setTradingTimezone(e.target.value)}
                  className="w-full h-9 px-2.5 rounded border border-[#e2e5ea] dark:border-[#252d3a] bg-[#f7f8fa] dark:bg-[#0c0f14] text-[#111827] dark:text-[#f1f5f9]"
                />
              </label>

              <label className="space-y-1">
                <span className="font-medium text-[#374151] dark:text-[#cbd5e1]">Funded Profit Split %</span>
                <input
                  type="number"
                  min={10}
                  max={100}
                  value={profitSplitPct}
                  onChange={(e) => setProfitSplitPct(Number(e.target.value) || 80)}
                  className="w-full h-9 px-2.5 rounded border border-[#e2e5ea] dark:border-[#252d3a] bg-[#f7f8fa] dark:bg-[#0c0f14] font-mono tabular-nums text-[#111827] dark:text-[#f1f5f9]"
                />
              </label>
            </div>

            <div className="flex flex-wrap gap-5 pt-2 text-[12.5px] text-[#374151] dark:text-[#cbd5e1]">
              {drawdownType === 'trailing' && (
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={trailingLockAtStart}
                    onChange={(e) => setTrailingLockAtStart(e.target.checked)}
                  />
                  Lock trailing floor at starting balance
                </label>
              )}
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={newsAllowed}
                  onChange={(e) => setNewsAllowed(e.target.checked)}
                />
                News trading permitted
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={weekendAllowed}
                  onChange={(e) => setWeekendAllowed(e.target.checked)}
                />
                Weekend holding permitted
              </label>
            </div>

            <label className="block space-y-1 text-[12.5px]">
              <span className="font-medium text-[#374151] dark:text-[#cbd5e1]">Custom Trading Restrictions / Notes</span>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Document hedging limits, EAs, inactivity windows, or payout rules..."
                className="w-full px-3 py-2 rounded border border-[#e2e5ea] dark:border-[#252d3a] bg-[#f7f8fa] dark:bg-[#0c0f14] text-[#111827] dark:text-[#f1f5f9]"
              />
            </label>
          </section>

          {/* Stages section */}
          <section className="rounded-lg border border-[#e2e5ea] dark:border-[#252d3a] bg-white dark:bg-[#131820] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-[15px] font-semibold text-[#111827] dark:text-[#f1f5f9]">
                Evaluation Stages ({stages.length})
              </h2>
              <button
                type="button"
                onClick={addStage}
                className="h-8 px-3 rounded border border-[#e2e5ea] dark:border-[#252d3a] text-[12px] font-medium text-[#111827] dark:text-[#f1f5f9] hover:bg-[#f1f3f6] dark:hover:bg-[#1a202b] inline-flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Add Stage
              </button>
            </div>

            <div className="divide-y divide-[#e2e5ea] dark:divide-[#252d3a]">
              {stages.map((st, idx) => (
                <div key={st.id} className="py-4 first:pt-1 last:pb-1 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <input
                      type="text"
                      value={st.name}
                      onChange={(e) => updateStage(idx, { name: e.target.value })}
                      className="text-sm font-semibold text-[#111827] dark:text-[#f1f5f9] bg-transparent border-b border-transparent focus:border-[#9ca3af] focus:outline-none"
                    />
                    {stages.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeStage(idx)}
                        aria-label={`Remove ${st.name}`}
                        className="text-[#6b7280] hover:text-[#b91c1c] cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-[12px]">
                    <NumberField
                      label="Profit Target %"
                      value={st.profitTargetPct}
                      step={0.5}
                      onChange={(v) => updateStage(idx, { profitTargetPct: v })}
                    />
                    <NumberField
                      label="Daily DD %"
                      value={st.dailyDrawdownPct}
                      step={0.5}
                      onChange={(v) => updateStage(idx, { dailyDrawdownPct: v })}
                    />
                    <NumberField
                      label="Max DD %"
                      value={st.maxDrawdownPct}
                      step={0.5}
                      min={0.5}
                      onChange={(v) => updateStage(idx, { maxDrawdownPct: v })}
                    />
                    <NumberField
                      label="Consistency Cap %"
                      value={st.consistencyMaxDayPct}
                      max={100}
                      onChange={(v) => updateStage(idx, { consistencyMaxDayPct: v })}
                    />
                    <NumberField
                      label="Min Trading Days"
                      value={st.minTradingDays}
                      onChange={(v) => updateStage(idx, { minTradingDays: Math.round(v) })}
                    />
                    <NumberField
                      label="Max Trading Days"
                      value={st.maxTradingDays}
                      onChange={(v) => updateStage(idx, { maxTradingDays: Math.round(v) })}
                    />
                    <NumberField
                      label="Min Profitable Days"
                      value={st.minProfitableDays}
                      onChange={(v) => updateStage(idx, { minProfitableDays: Math.round(v) })}
                    />
                    <NumberField
                      label="Profitable Day ≥ %"
                      value={st.minProfitableDayPct}
                      step={0.1}
                      onChange={(v) => updateStage(idx, { minProfitableDayPct: v })}
                    />
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>

        {/* Saved Blueprints Sidebar */}
        <aside className="xl:col-span-4 rounded-lg border border-[#e2e5ea] dark:border-[#252d3a] bg-white dark:bg-[#131820] p-5 space-y-3">
          <h2 className="text-[15px] font-semibold text-[#111827] dark:text-[#f1f5f9]">
            Saved Local Blueprints
          </h2>
          {savedPrograms.length === 0 ? (
            <p className="text-[13px] text-[#5b6472] dark:text-[#8b96a7] leading-relaxed">
              No custom challenge blueprints saved yet. Configure rules on the left and click Save Blueprint to reuse them anytime.
            </p>
          ) : (
            <div className="divide-y divide-[#f1f3f6] dark:divide-[#1a202b]">
              {savedPrograms.map((prog) => (
                <div key={prog.id} className="py-3 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-[13.5px] font-semibold text-[#111827] dark:text-[#f1f5f9] truncate">
                        {prog.name}
                      </div>
                      <p className="text-[12px] text-[#5b6472] dark:text-[#8b96a7]">
                        {prog.summary}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onDeleteProgram(prog.id)}
                      className="text-[#6b7280] hover:text-[#b91c1c] shrink-0 cursor-pointer"
                      aria-label={`Delete ${prog.name}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => onLoadProgramToSimulator(prog)}
                    className="h-8 px-3 rounded border border-[#e2e5ea] dark:border-[#252d3a] text-[12px] font-medium text-[#111827] dark:text-[#f1f5f9] hover:bg-[#f1f3f6] dark:hover:bg-[#1a202b] inline-flex items-center gap-1 cursor-pointer"
                  >
                    Load in Simulator <ArrowRight className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </aside>
      </div>
    </div>
  );
};

interface NumberFieldProps {
  label: string;
  value: number;
  min?: number;
  max?: number;
  step?: number;
  onChange: (val: number) => void;
}

const NumberField: React.FC<NumberFieldProps> = ({
  label,
  value,
  min = 0,
  max = 500,
  step = 1,
  onChange,
}) => (
  <label className="space-y-1">
    <span className="text-[#5b6472] dark:text-[#8b96a7]">{label}</span>
    <input
      type="number"
      min={min}
      max={max}
      step={step}
      value={value}
      onChange={(e) => onChange(Math.max(min, Math.min(max, Number(e.target.value) || 0)))}
      className="w-full h-8 px-2 rounded border border-[#e2e5ea] dark:border-[#252d3a] bg-[#f7f8fa] dark:bg-[#0c0f14] font-mono tabular-nums text-[#111827] dark:text-[#f1f5f9]"
    />
  </label>
);
