import React, { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  ExternalLink,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  ChallengeType,
  DrawdownBasis,
  DrawdownType,
  PropFirmProfile,
} from '../types/simulator';

interface FirmDirectoryProps {
  firms: PropFirmProfile[];
  onSimulateFirmProgram: (firmId: string, programId: string) => void;
  onAddCustomFirm: (firm: PropFirmProfile) => void;
  onDeleteCustomFirm: (firmId: string) => void;
}

export const FirmDirectory: React.FC<FirmDirectoryProps> = ({
  firms,
  onSimulateFirmProgram,
  onAddCustomFirm,
  onDeleteCustomFirm,
}) => {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'all' | 'verified' | 'unverified' | 'custom'>('all');
  const [showAddModal, setShowAddModal] = useState(false);

  // Add firm form state
  const [name, setName] = useState('');
  const [website, setWebsite] = useState('');
  const [programName, setProgramName] = useState('2-Step Evaluation');
  const [challengeType, setChallengeType] = useState<ChallengeType>('2-step');
  const [drawdownType, setDrawdownType] = useState<DrawdownType>('static');
  const [drawdownBasis, setDrawdownBasis] = useState<DrawdownBasis>('equity');
  const [p1Target, setP1Target] = useState(8);
  const [p2Target, setP2Target] = useState(5);
  const [dailyDd, setDailyDd] = useState(5);
  const [maxDd, setMaxDd] = useState(10);
  const [minDays, setMinDays] = useState(3);
  const [resetTime, setResetTime] = useState('00:00');
  const [timezone, setTimezone] = useState('UTC');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return firms.filter((f) => {
      if (filter === 'verified' && f.verificationStatus !== 'VERIFIED') return false;
      if (filter === 'unverified' && f.verificationStatus !== 'UNVERIFIED') return false;
      if (filter === 'custom' && !f.isCustom) return false;
      if (!q) return true;
      return (
        f.name.toLowerCase().includes(q) ||
        f.shortCode.toLowerCase().includes(q) ||
        f.programs.some((p) => p.name.toLowerCase().includes(q))
      );
    });
  }, [firms, search, filter]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    const id = `custom-firm-${Date.now()}`;
    const shortCode = trimmed
      .split(/\s+/)
      .map((w) => w[0])
      .join('')
      .slice(0, 4)
      .toUpperCase();

    const stages =
      challengeType === '2-step'
        ? [
            {
              id: `${id}-s1`,
              name: 'Phase 1',
              profitTargetPct: p1Target,
              dailyDrawdownPct: dailyDd,
              maxDrawdownPct: maxDd,
              minTradingDays: minDays,
              maxTradingDays: 0,
              minProfitableDays: 0,
              minProfitableDayPct: 0,
              consistencyMaxDayPct: 0,
            },
            {
              id: `${id}-s2`,
              name: 'Phase 2',
              profitTargetPct: p2Target,
              dailyDrawdownPct: dailyDd,
              maxDrawdownPct: maxDd,
              minTradingDays: minDays,
              maxTradingDays: 0,
              minProfitableDays: 0,
              minProfitableDayPct: 0,
              consistencyMaxDayPct: 0,
            },
          ]
        : [
            {
              id: `${id}-s1`,
              name: 'Evaluation',
              profitTargetPct: p1Target,
              dailyDrawdownPct: dailyDd,
              maxDrawdownPct: maxDd,
              minTradingDays: minDays,
              maxTradingDays: 0,
              minProfitableDays: 0,
              minProfitableDayPct: 0,
              consistencyMaxDayPct: 0,
            },
          ];

    const newFirm: PropFirmProfile = {
      id,
      name: trimmed,
      shortCode,
      website: website.trim() || undefined,
      sourceUrl: website.trim() || undefined,
      verificationStatus: 'UNVERIFIED',
      ruleVersion: 'user-added',
      notes: 'User-added firm profile stored locally. Always verify exact rules with the firm before trading.',
      isCustom: true,
      programs: [
        {
          id: `${id}-prog`,
          name: programName.trim() || `${challengeType.toUpperCase()} Challenge`,
          challengeType,
          accountSizes: [10000, 25000, 50000, 100000, 200000],
          verificationStatus: 'UNVERIFIED',
          sourceUrl: website.trim() || undefined,
          summary: `${challengeType === '2-step' ? `P1 ${p1Target}% · P2 ${p2Target}%` : `Target ${p1Target}%`} · ${dailyDd}% daily / ${maxDd}% ${drawdownType} max loss.`,
          rules: {
            challengeType,
            drawdownType,
            drawdownBasis,
            trailingLockAtStart: false,
            dailyResetBasis: 'higher_of_balance_or_equity',
            dailyLossAction: 'fail',
            dailyResetTime: resetTime,
            tradingTimezone: timezone,
            maxPositionRiskPct: 0,
            newsTradingAllowed: true,
            weekendHoldingAllowed: true,
            profitSplitPct: 80,
            stages,
          },
        },
      ],
    };

    onAddCustomFirm(newFirm);
    setName('');
    setWebsite('');
    setShowAddModal(false);
  };

  return (
    <div className="space-y-6 animate-panel">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl sm:text-[28px] font-bold tracking-tight text-[#111827] dark:text-[#f1f5f9]">
            Prop Firm Database
          </h1>
          <p className="text-sm text-[#5b6472] dark:text-[#8b96a7] max-w-2xl">
            Verified rule profiles show their official source URL, last verified date, and rule version. Profiles without confirmed specs are marked UNVERIFIED and require manual review.
          </p>
        </div>

        <motion.button
          type="button"
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.97 }}
          onClick={() => setShowAddModal(true)}
          className="h-10 px-4 rounded-lg bg-gradient-to-r from-[#2563eb] to-[#059669] text-white text-[13px] font-semibold inline-flex items-center justify-center gap-2 shadow-sm hover:shadow-md shrink-0 cursor-pointer transition-shadow"
        >
          <Plus className="w-4 h-4" />
          Add New Prop Firm
        </motion.button>
      </div>

      {/* Search + Filter bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-[#6b7280] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search prop firms or programs..."
            className="w-full h-10 pl-9 pr-3 rounded-md border border-[#e2e5ea] dark:border-[#252d3a] bg-white dark:bg-[#131820] text-sm text-[#111827] dark:text-[#f1f5f9] placeholder:text-[#6b7280] focus:outline-none focus:ring-2 focus:ring-[#111827]/20"
          />
        </div>

        <div className="inline-flex items-center gap-1 p-1 rounded-md bg-[#e9ecef] dark:bg-[#131820] border border-[#e2e5ea] dark:border-[#252d3a] self-start">
          {(['all', 'verified', 'unverified', 'custom'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setFilter(tab)}
              className={`px-3 py-1.5 rounded text-[12.5px] font-medium capitalize transition-colors cursor-pointer whitespace-nowrap ${
                filter === tab
                  ? 'bg-white dark:bg-[#1f2633] text-[#111827] dark:text-[#f1f5f9] shadow-xs'
                  : 'text-[#5b6472] dark:text-[#8b96a7] hover:text-[#111827] dark:hover:text-[#f1f5f9]'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>
      </div>

      {/* Firm Directory Cards */}
      {filtered.length === 0 ? (
        <div className="rounded-lg border border-[#e2e5ea] dark:border-[#252d3a] bg-white dark:bg-[#131820] p-10 text-center text-sm text-[#5b6472] dark:text-[#8b96a7]">
          No prop firms match your search or filter.
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {filtered.map((firm, idx) => {
            const avatarGradients = [
              'from-blue-600 to-indigo-600',
              'from-emerald-500 to-teal-600',
              'from-violet-600 to-purple-600',
              'from-sky-500 to-blue-600',
              'from-amber-500 to-orange-500',
              'from-rose-500 to-pink-600',
            ];
            const grad = avatarGradients[idx % avatarGradients.length];
            return (
            <motion.article
              key={firm.id}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, delay: idx * 0.04, ease: [0.16, 1, 0.3, 1] }}
              whileHover={{ y: -2 }}
              className="surface-card rounded-xl p-5 flex flex-col justify-between gap-4"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <div className={`w-10 h-10 rounded-lg bg-gradient-to-br ${grad} text-white font-mono text-[11px] font-bold flex items-center justify-center shrink-0 shadow-xs`}>
                      {firm.shortCode.slice(0, 4)}
                    </div>
                    <div className="space-y-0.5">
                      <h2 className="text-[17px] font-semibold text-[#0f172a] dark:text-[#f8fafc] leading-tight">
                        {firm.name}
                      </h2>
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[12px] text-[#475569] dark:text-[#94a3b8]">
                        <span
                          className={
                            firm.verificationStatus === 'VERIFIED'
                              ? 'font-semibold text-[#059669] dark:text-[#34d399]'
                              : 'font-semibold text-[#d97706] dark:text-[#fbbf24]'
                          }
                        >
                          {firm.verificationStatus === 'VERIFIED' ? 'VERIFIED' : 'UNVERIFIED'}
                        </span>
                        {firm.ruleVersion && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono">{firm.ruleVersion}</span>
                          </>
                        )}
                        {firm.lastVerified && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{firm.lastVerified}</span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {firm.sourceUrl && (
                      <a
                        href={firm.sourceUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-[12px] text-[#4b5563] dark:text-[#cbd5e1] underline underline-offset-2 hover:text-[#111827] dark:hover:text-[#f1f5f9]"
                      >
                        Official Source <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                    {firm.isCustom && (
                      <button
                        type="button"
                        onClick={() => onDeleteCustomFirm(firm.id)}
                        aria-label={`Delete ${firm.name}`}
                        className="p-1.5 text-[#6b7280] hover:text-[#b91c1c] cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>

                {firm.notes && (
                  <p className="text-[12.5px] leading-relaxed text-[#5b6472] dark:text-[#8b96a7]">
                    {firm.notes}
                  </p>
                )}

                <div className="divide-y divide-[#f1f3f6] dark:divide-[#1a202b] border-t border-[#e2e5ea] dark:border-[#252d3a]">
                  {firm.programs.map((prog) => (
                    <div
                      key={prog.id}
                      className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="space-y-0.5 min-w-0">
                        <div className="flex items-center gap-2 text-[13.5px] font-medium text-[#111827] dark:text-[#f1f5f9]">
                          <span>{prog.name}</span>
                          {prog.verificationStatus === 'UNVERIFIED' && (
                            <span className="text-[11px] font-medium text-[#b45309] dark:text-[#f59e0b]">
                              · Unverified
                            </span>
                          )}
                        </div>
                        <p className="text-[12px] text-[#5b6472] dark:text-[#8b96a7]">
                          {prog.summary}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onSimulateFirmProgram(firm.id, prog.id)}
                        className="h-8 px-3 rounded-lg bg-[#f3f6fc] dark:bg-[#192234] border border-[#dde4f0] dark:border-[#232f46] text-[12px] font-semibold text-[#2563eb] dark:text-[#60a5fa] hover:bg-[#2563eb] hover:text-white dark:hover:bg-[#2563eb] dark:hover:text-white hover:border-transparent transition-all inline-flex items-center gap-1 shrink-0 self-start sm:self-center cursor-pointer"
                      >
                        Simulate <ArrowRight className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </motion.article>
            );
          })}
        </div>
      )}

      {/* Add New Prop Firm Modal */}
      {showAddModal && (
        <div
          className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4"
          role="dialog"
          aria-label="Add new prop firm"
        >
          <form
            onSubmit={handleSubmit}
            className="w-full max-w-lg rounded-lg border border-[#e2e5ea] dark:border-[#252d3a] bg-white dark:bg-[#131820] shadow-xl p-6 space-y-4 max-h-[90vh] overflow-y-auto animate-panel"
          >
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#e2e5ea] dark:border-[#252d3a]">
              <h2 className="text-lg font-semibold text-[#111827] dark:text-[#f1f5f9]">
                Add New Prop Firm Profile
              </h2>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="text-[#6b7280] hover:text-[#111827] dark:hover:text-[#f1f5f9] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-[12.5px] text-[#5b6472] dark:text-[#8b96a7]">
              Custom profiles are saved locally in your browser and marked UNVERIFIED so you always know which rules came from user input.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="space-y-1 text-[12.5px]">
                <span className="font-medium text-[#374151] dark:text-[#cbd5e1]">Firm Name *</span>
                <input
                  required
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Maven Trading"
                  className="w-full h-9 px-3 rounded border border-[#e2e5ea] dark:border-[#252d3a] bg-[#f7f8fa] dark:bg-[#0c0f14] text-[#111827] dark:text-[#f1f5f9]"
                />
              </label>

              <label className="space-y-1 text-[12.5px]">
                <span className="font-medium text-[#374151] dark:text-[#cbd5e1]">Source URL</span>
                <input
                  type="url"
                  value={website}
                  onChange={(e) => setWebsite(e.target.value)}
                  placeholder="https://..."
                  className="w-full h-9 px-3 rounded border border-[#e2e5ea] dark:border-[#252d3a] bg-[#f7f8fa] dark:bg-[#0c0f14] text-[#111827] dark:text-[#f1f5f9]"
                />
              </label>

              <label className="space-y-1 text-[12.5px]">
                <span className="font-medium text-[#374151] dark:text-[#cbd5e1]">Program Name</span>
                <input
                  type="text"
                  value={programName}
                  onChange={(e) => setProgramName(e.target.value)}
                  className="w-full h-9 px-3 rounded border border-[#e2e5ea] dark:border-[#252d3a] bg-[#f7f8fa] dark:bg-[#0c0f14] text-[#111827] dark:text-[#f1f5f9]"
                />
              </label>

              <label className="space-y-1 text-[12.5px]">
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

              <label className="space-y-1 text-[12.5px]">
                <span className="font-medium text-[#374151] dark:text-[#cbd5e1]">Drawdown Type</span>
                <select
                  value={drawdownType}
                  onChange={(e) => setDrawdownType(e.target.value as DrawdownType)}
                  className="w-full h-9 px-2.5 rounded border border-[#e2e5ea] dark:border-[#252d3a] bg-[#f7f8fa] dark:bg-[#0c0f14] text-[#111827] dark:text-[#f1f5f9]"
                >
                  <option value="static">Static</option>
                  <option value="trailing">Trailing</option>
                </select>
              </label>

              <label className="space-y-1 text-[12.5px]">
                <span className="font-medium text-[#374151] dark:text-[#cbd5e1]">Drawdown Basis</span>
                <select
                  value={drawdownBasis}
                  onChange={(e) => setDrawdownBasis(e.target.value as DrawdownBasis)}
                  className="w-full h-9 px-2.5 rounded border border-[#e2e5ea] dark:border-[#252d3a] bg-[#f7f8fa] dark:bg-[#0c0f14] text-[#111827] dark:text-[#f1f5f9]"
                >
                  <option value="equity">Equity-based</option>
                  <option value="balance">Balance-based</option>
                </select>
              </label>

              <label className="space-y-1 text-[12.5px]">
                <span className="font-medium text-[#374151] dark:text-[#cbd5e1]">Phase 1 Target %</span>
                <input
                  type="number"
                  min={0}
                  max={50}
                  step={0.5}
                  value={p1Target}
                  onChange={(e) => setP1Target(Number(e.target.value) || 0)}
                  className="w-full h-9 px-2.5 rounded border border-[#e2e5ea] dark:border-[#252d3a] bg-[#f7f8fa] dark:bg-[#0c0f14] font-mono tabular-nums text-[#111827] dark:text-[#f1f5f9]"
                />
              </label>

              {challengeType === '2-step' && (
                <label className="space-y-1 text-[12.5px]">
                  <span className="font-medium text-[#374151] dark:text-[#cbd5e1]">Phase 2 Target %</span>
                  <input
                    type="number"
                    min={0}
                    max={50}
                    step={0.5}
                    value={p2Target}
                    onChange={(e) => setP2Target(Number(e.target.value) || 0)}
                    className="w-full h-9 px-2.5 rounded border border-[#e2e5ea] dark:border-[#252d3a] bg-[#f7f8fa] dark:bg-[#0c0f14] font-mono tabular-nums text-[#111827] dark:text-[#f1f5f9]"
                  />
                </label>
              )}

              <label className="space-y-1 text-[12.5px]">
                <span className="font-medium text-[#374151] dark:text-[#cbd5e1]">Daily Drawdown %</span>
                <input
                  type="number"
                  min={0}
                  max={20}
                  step={0.5}
                  value={dailyDd}
                  onChange={(e) => setDailyDd(Number(e.target.value) || 0)}
                  className="w-full h-9 px-2.5 rounded border border-[#e2e5ea] dark:border-[#252d3a] bg-[#f7f8fa] dark:bg-[#0c0f14] font-mono tabular-nums text-[#111827] dark:text-[#f1f5f9]"
                />
              </label>

              <label className="space-y-1 text-[12.5px]">
                <span className="font-medium text-[#374151] dark:text-[#cbd5e1]">Max Drawdown %</span>
                <input
                  type="number"
                  min={1}
                  max={50}
                  step={0.5}
                  value={maxDd}
                  onChange={(e) => setMaxDd(Number(e.target.value) || 1)}
                  className="w-full h-9 px-2.5 rounded border border-[#e2e5ea] dark:border-[#252d3a] bg-[#f7f8fa] dark:bg-[#0c0f14] font-mono tabular-nums text-[#111827] dark:text-[#f1f5f9]"
                />
              </label>

              <label className="space-y-1 text-[12.5px]">
                <span className="font-medium text-[#374151] dark:text-[#cbd5e1]">Min Trading Days</span>
                <input
                  type="number"
                  min={0}
                  max={60}
                  value={minDays}
                  onChange={(e) => setMinDays(Number(e.target.value) || 0)}
                  className="w-full h-9 px-2.5 rounded border border-[#e2e5ea] dark:border-[#252d3a] bg-[#f7f8fa] dark:bg-[#0c0f14] font-mono tabular-nums text-[#111827] dark:text-[#f1f5f9]"
                />
              </label>

              <label className="space-y-1 text-[12.5px]">
                <span className="font-medium text-[#374151] dark:text-[#cbd5e1]">Daily Reset / TZ</span>
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={resetTime}
                    onChange={(e) => setResetTime(e.target.value)}
                    className="w-20 h-9 px-2 rounded border border-[#e2e5ea] dark:border-[#252d3a] bg-[#f7f8fa] dark:bg-[#0c0f14] font-mono text-[#111827] dark:text-[#f1f5f9]"
                  />
                  <input
                    type="text"
                    value={timezone}
                    onChange={(e) => setTimezone(e.target.value)}
                    className="flex-1 h-9 px-2 rounded border border-[#e2e5ea] dark:border-[#252d3a] bg-[#f7f8fa] dark:bg-[#0c0f14] text-[#111827] dark:text-[#f1f5f9]"
                  />
                </div>
              </label>
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#e2e5ea] dark:border-[#252d3a]">
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="h-9 px-4 rounded-md border border-[#e2e5ea] dark:border-[#252d3a] text-[13px] font-medium text-[#374151] dark:text-[#cbd5e1] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="h-9 px-4 rounded-md bg-[#111827] dark:bg-[#f1f5f9] text-white dark:text-[#0c0f14] text-[13px] font-semibold cursor-pointer"
              >
                Save Firm Profile
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
