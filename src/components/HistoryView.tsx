import React, { useState } from 'react';
import { ArrowRight, Trash2 } from 'lucide-react';
import { SavedSimulationRecord, SimulationConfig } from '../types/simulator';
import { formatCurrency, formatNumber, formatPct } from '../engine/analytics';

interface HistoryViewProps {
  history: SavedSimulationRecord[];
  onLoadConfig: (config: SimulationConfig) => void;
  onDeleteRecord: (id: string) => void;
  onClearHistory: () => void;
}

export const HistoryView: React.FC<HistoryViewProps> = ({
  history,
  onLoadConfig,
  onDeleteRecord,
  onClearHistory,
}) => {
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 2) return [prev[1], id];
      return [...prev, id];
    });
  };

  const selectedRecords = selectedIds
    .map((id) => history.find((r) => r.id === id))
    .filter((r): r is SavedSimulationRecord => Boolean(r));

  return (
    <div className="space-y-6 animate-panel">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl sm:text-[28px] font-bold tracking-tight text-[#111827] dark:text-[#f1f5f9]">
            Saved Simulations
          </h1>
          <p className="text-sm text-[#5b6472] dark:text-[#8b96a7]">
            Reload past Monte Carlo runs or select any two records to compare outcomes side-by-side. Stored locally in your browser.
          </p>
        </div>

        {history.length > 0 && (
          <button
            type="button"
            onClick={onClearHistory}
            className="h-9 px-3 rounded-md border border-[#e2e5ea] dark:border-[#252d3a] text-[12.5px] font-medium text-[#b91c1c] dark:text-[#ef4444] hover:bg-[#fef2f2] dark:hover:bg-[#450a0a]/30 self-start cursor-pointer"
          >
            Clear History
          </button>
        )}
      </div>

      {selectedRecords.length === 2 && (
        <div className="rounded-lg border border-[#e2e5ea] dark:border-[#252d3a] bg-white dark:bg-[#131820] p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-[14px] font-semibold text-[#111827] dark:text-[#f1f5f9]">
              Quick Comparison of Selected Runs
            </h2>
            <button
              type="button"
              onClick={() => setSelectedIds([])}
              className="text-[12px] text-[#5b6472] hover:text-[#111827] dark:hover:text-[#f1f5f9] cursor-pointer"
            >
              Clear selection
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {selectedRecords.map((rec, i) => (
              <div
                key={rec.id}
                className="p-4 rounded-md bg-[#fafbfc] dark:bg-[#0f131a] border border-[#e2e5ea] dark:border-[#252d3a] space-y-2"
              >
                <div className="text-[12px] text-[#6b7280] dark:text-[#8b96a7]">
                  Run {i + 1} · {rec.firmName} · {rec.programName}
                </div>
                <div className="grid grid-cols-3 gap-3 text-[12.5px]">
                  <div>
                    <div className="text-[#6b7280]">Pass %</div>
                    <div className="font-mono tabular-nums font-semibold text-[#15803d] dark:text-[#22c55e]">
                      {formatPct(rec.passProbabilityPct, 1)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[#6b7280]">Avg DD</div>
                    <div className="font-mono tabular-nums font-semibold text-[#111827] dark:text-[#f1f5f9]">
                      {formatPct(rec.avgMaxDrawdownPct, 2)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[#6b7280]">Days</div>
                    <div className="font-mono tabular-nums font-semibold text-[#111827] dark:text-[#f1f5f9]">
                      {formatNumber(rec.avgDaysToPass, 1)}d
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {history.length === 0 ? (
        <div className="rounded-lg border border-[#e2e5ea] dark:border-[#252d3a] bg-white dark:bg-[#131820] p-12 text-center space-y-2">
          <h3 className="text-base font-semibold text-[#111827] dark:text-[#f1f5f9]">
            No saved simulations yet
          </h3>
          <p className="text-sm text-[#5b6472] dark:text-[#8b96a7]">
            Click “Save Run” in the Results Dashboard after running any simulation to archive it here.
          </p>
        </div>
      ) : (
        <div className="rounded-lg border border-[#e2e5ea] dark:border-[#252d3a] bg-white dark:bg-[#131820] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[13px] border-collapse">
              <thead>
                <tr className="border-b border-[#e2e5ea] dark:border-[#252d3a] bg-[#fafbfc] dark:bg-[#0f131a] text-[12px] text-[#5b6472] dark:text-[#8b96a7]">
                  <th className="py-3 pl-4 pr-2 font-medium">Compare</th>
                  <th className="py-3 px-3 font-medium">Firm & Program</th>
                  <th className="py-3 px-3 font-medium text-right">Strategy</th>
                  <th className="py-3 px-3 font-medium text-right">Pass %</th>
                  <th className="py-3 px-3 font-medium text-right">Avg DD</th>
                  <th className="py-3 px-3 font-medium text-right">Days</th>
                  <th className="py-3 px-3 font-medium text-right">Final Bal.</th>
                  <th className="py-3 pl-3 pr-4 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#f1f3f6] dark:divide-[#1a202b]">
                {history.map((rec) => {
                  const checked = selectedIds.includes(rec.id);
                  return (
                    <tr key={rec.id} className="hover:bg-[#fafbfc] dark:hover:bg-[#161c26]">
                      <td className="py-3 pl-4 pr-2">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleSelect(rec.id)}
                          aria-label={`Select ${rec.name} for comparison`}
                          className="cursor-pointer"
                        />
                      </td>
                      <td className="py-3 px-3">
                        <div className="font-medium text-[#111827] dark:text-[#f1f5f9]">
                          {rec.firmName} · {rec.programName}
                        </div>
                        <div className="text-[11.5px] text-[#6b7280] dark:text-[#8b96a7]">
                          {formatCurrency(rec.accountSize)} · {rec.numSimulations.toLocaleString()} runs ·{' '}
                          {new Date(rec.createdAt).toLocaleDateString()}
                        </div>
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-[12px] text-[#4b5563] dark:text-[#cbd5e1] whitespace-nowrap">
                        {rec.winRatePct}% WR · {rec.riskPerTradePct}% · 1:{rec.riskReward}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums font-semibold text-[#15803d] dark:text-[#22c55e]">
                        {formatPct(rec.passProbabilityPct, 1)}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-[#111827] dark:text-[#f1f5f9]">
                        {formatPct(rec.avgMaxDrawdownPct, 2)}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-[#4b5563] dark:text-[#cbd5e1]">
                        {rec.passProbabilityPct > 0 ? `${formatNumber(rec.avgDaysToPass, 1)}d` : '—'}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-[#111827] dark:text-[#f1f5f9]">
                        {formatCurrency(rec.expectedFinalBalance)}
                      </td>
                      <td className="py-3 pl-3 pr-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onLoadConfig(rec.config)}
                          className="inline-flex items-center gap-1 text-[12px] font-medium text-[#111827] dark:text-[#f1f5f9] hover:underline mr-3 cursor-pointer"
                        >
                          Load <ArrowRight className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteRecord(rec.id)}
                          aria-label={`Delete ${rec.name}`}
                          className="text-[#6b7280] hover:text-[#b91c1c] align-middle cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
