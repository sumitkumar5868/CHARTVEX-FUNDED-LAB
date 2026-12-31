import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import { RotateCcw } from 'lucide-react';
import {
  ChallengeProgram,
  ChallengeRules,
  PropFirmProfile,
  SavedSimulationRecord,
  SavedStrategyPreset,
  SimulationConfig,
  SimulationResult,
  TradingStrategy,
} from './types/simulator';
import { DEFAULT_STRATEGY, INITIAL_PROP_FIRMS } from './data/propFirms';
import { runMonteCarloSimulation } from './engine/monteCarlo';
import type { WorkerResponse } from './engine/monteCarlo.worker';
import { decodeConfigFromHash, encodeConfigToHash } from './engine/analytics';
import {
  loadCustomFirms,
  loadCustomPrograms,
  loadSimulationHistory,
  loadStrategyPresets,
  loadThemePreference,
  resetAllStoredData,
  saveCustomFirms,
  saveCustomPrograms,
  saveSimulationHistory,
  saveStrategyPresets,
  saveThemePreference,
} from './utils/storage';
import { ActiveTab, Header } from './components/Header';
import { ConfigPanel } from './components/ConfigPanel';
import { ResultsDashboard } from './components/ResultsDashboard';
import { FirmDirectory } from './components/FirmDirectory';
import { CompareView } from './components/CompareView';
import { RuleBuilder } from './components/RuleBuilder';
import { HistoryView } from './components/HistoryView';
import { LandingPage } from './components/LandingPage';

function buildInitialConfig(firms: PropFirmProfile[]): SimulationConfig {
  // Hydrate shared link if present
  if (typeof window !== 'undefined' && window.location.hash.startsWith('#sim=')) {
    const decoded = decodeConfigFromHash(window.location.hash.slice(5));
    if (decoded) return decoded;
  }

  const defaultFirm = firms[0];
  const defaultProgram = defaultFirm.programs[0];
  return {
    firmId: defaultFirm.id,
    firmName: defaultFirm.name,
    programId: defaultProgram.id,
    programName: defaultProgram.name,
    verificationStatus: defaultProgram.verificationStatus,
    accountSize: 100000,
    rules: structuredClone(defaultProgram.rules),
    strategy: { ...DEFAULT_STRATEGY },
    numSimulations: 5000,
    seed: 20261230,
  };
}

const WORKFLOW_STEPS: { label: string; target: string; color: string }[] = [
  { label: '1. Firm', target: 'step-firm', color: 'from-blue-600 to-indigo-600' },
  { label: '2. Account', target: 'step-account', color: 'from-emerald-500 to-teal-600' },
  { label: '3. Challenge', target: 'step-account', color: 'from-indigo-500 to-purple-600' },
  { label: '4. Rules', target: 'step-rules', color: 'from-amber-500 to-orange-500' },
  { label: '5. Strategy', target: 'step-strategy', color: 'from-violet-600 to-fuchsia-600' },
  { label: '6. Run', target: 'step-run', color: 'from-blue-600 to-emerald-500' },
  { label: '7. Results', target: 'results-top', color: 'from-emerald-500 to-cyan-500' },
];

export default function App() {
  const [theme, setTheme] = useState<'light' | 'dark'>(() => loadThemePreference());
  const [activeTab, setActiveTab] = useState<ActiveTab>(() =>
    typeof window !== 'undefined' && window.location.hash.startsWith('#sim=')
      ? 'simulator'
      : 'home'
  );
  const [customFirms, setCustomFirms] = useState<PropFirmProfile[]>(() => loadCustomFirms());
  const [customPrograms, setCustomPrograms] = useState<ChallengeProgram[]>(() =>
    loadCustomPrograms()
  );
  const [presets, setPresets] = useState<SavedStrategyPreset[]>(() => loadStrategyPresets());
  const [history, setHistory] = useState<SavedSimulationRecord[]>(() =>
    loadSimulationHistory()
  );

  const allFirms = useMemo(() => [...INITIAL_PROP_FIRMS, ...customFirms], [customFirms]);

  const [config, setConfig] = useState<SimulationConfig>(() =>
    buildInitialConfig(INITIAL_PROP_FIRMS)
  );
  const [unverifiedConfirmed, setUnverifiedConfirmed] = useState(false);
  const [result, setResult] = useState<SimulationResult | null>(null);
  const [isRunning, setIsRunning] = useState(false);
  const [progressPct, setProgressPct] = useState(0);
  const [toast, setToast] = useState<string | null>(null);
  const [showResetConfirm, setShowResetConfirm] = useState(false);

  const workerRef = useRef<Worker | null>(null);
  const requestIdRef = useRef(0);
  const hasAutoRunRef = useRef(false);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, 2600);
  }, []);

  // Sync Tailwind dark mode class
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    saveThemePreference(theme);
  }, [theme]);

  // Persist local collections
  useEffect(() => saveCustomFirms(customFirms), [customFirms]);
  useEffect(() => saveCustomPrograms(customPrograms), [customPrograms]);
  useEffect(() => saveStrategyPresets(presets), [presets]);
  useEffect(() => saveSimulationHistory(history), [history]);

  // Setup Web Worker cleanly
  useEffect(() => {
    try {
      const worker = new Worker(
        new URL('./engine/monteCarlo.worker.ts', import.meta.url),
        { type: 'module' }
      );
      worker.onmessage = (event: MessageEvent<WorkerResponse>) => {
        const msg = event.data;
        if (msg.requestId !== requestIdRef.current) return;
        if (msg.type === 'progress') {
          setProgressPct(msg.pct);
        } else if (msg.type === 'result') {
          setResult(msg.result);
          setIsRunning(false);
          setProgressPct(100);
        } else if (msg.type === 'error') {
          setIsRunning(false);
          showToast(msg.message);
        }
      };
      worker.onerror = () => {
        setIsRunning(false);
      };
      workerRef.current = worker;
      return () => {
        worker.terminate();
        workerRef.current = null;
      };
    } catch {
      workerRef.current = null;
      return undefined;
    }
  }, [showToast]);

  const executeSimulation = useCallback(
    (targetConfig: SimulationConfig) => {
      requestIdRef.current += 1;
      const reqId = requestIdRef.current;
      setIsRunning(true);
      setProgressPct(5);

      const snapshot: SimulationConfig = {
        ...targetConfig,
        strategy: {
          ...targetConfig.strategy,
          startingBalance: targetConfig.accountSize,
        },
        timestamp: new Date().toISOString(),
      };

      if (workerRef.current) {
        workerRef.current.postMessage({ requestId: reqId, config: snapshot });
      } else {
        setTimeout(() => {
          try {
            const res = runMonteCarloSimulation(snapshot);
            if (reqId === requestIdRef.current) {
              setResult(res);
              setIsRunning(false);
              setProgressPct(100);
            }
          } catch (err) {
            setIsRunning(false);
            showToast(err instanceof Error ? err.message : 'Simulation failed');
          }
        }, 16);
      }
    },
    [showToast]
  );

  // Run an authentic baseline simulation immediately on load so users land on live quantitative analytics
  useEffect(() => {
    if (!hasAutoRunRef.current) {
      hasAutoRunRef.current = true;
      executeSimulation(config);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSelectFirm = (firmId: string) => {
    setUnverifiedConfirmed(false);
    if (firmId === '__custom__' && customPrograms.length > 0) {
      const p = customPrograms[0];
      setConfig((prev) => ({
        ...prev,
        firmId: '__custom__',
        firmName: 'Custom Rules',
        programId: p.id,
        programName: p.name,
        verificationStatus: 'UNVERIFIED',
        rules: structuredClone(p.rules),
      }));
      return;
    }

    const firm = allFirms.find((f) => f.id === firmId);
    if (!firm) return;
    const prog = firm.programs[0];
    const nextSize = prog.accountSizes.includes(config.accountSize)
      ? config.accountSize
      : prog.accountSizes[Math.min(prog.accountSizes.length - 1, 3)] ?? 100000;

    setConfig((prev) => ({
      ...prev,
      firmId: firm.id,
      firmName: firm.name,
      programId: prog.id,
      programName: prog.name,
      verificationStatus: prog.verificationStatus,
      accountSize: nextSize,
      rules: structuredClone(prog.rules),
      strategy: { ...prev.strategy, startingBalance: nextSize },
    }));
  };

  const handleSelectProgram = (programId: string) => {
    setUnverifiedConfirmed(false);
    const firm = allFirms.find((f) => f.id === config.firmId);
    const prog =
      firm?.programs.find((p) => p.id === programId) ||
      customPrograms.find((p) => p.id === programId);
    if (!prog) return;
    const nextSize = prog.accountSizes.includes(config.accountSize)
      ? config.accountSize
      : prog.accountSizes[0] ?? 100000;
    setConfig((prev) => ({
      ...prev,
      programId: prog.id,
      programName: prog.name,
      verificationStatus: prog.verificationStatus,
      accountSize: nextSize,
      rules: structuredClone(prog.rules),
      strategy: { ...prev.strategy, startingBalance: nextSize },
    }));
  };

  const handleSimulateFirmProgram = (firmId: string, programId: string) => {
    const firm = allFirms.find((f) => f.id === firmId);
    const prog = firm?.programs.find((p) => p.id === programId);
    if (!firm || !prog) return;
    const nextSize = prog.accountSizes.includes(config.accountSize)
      ? config.accountSize
      : prog.accountSizes[Math.min(prog.accountSizes.length - 1, 3)] ?? 100000;

    const nextConfig: SimulationConfig = {
      ...config,
      firmId: firm.id,
      firmName: firm.name,
      programId: prog.id,
      programName: prog.name,
      verificationStatus: prog.verificationStatus,
      accountSize: nextSize,
      rules: structuredClone(prog.rules),
      strategy: { ...config.strategy, startingBalance: nextSize },
    };
    setUnverifiedConfirmed(false);
    setConfig(nextConfig);
    setActiveTab('simulator');
    if (prog.verificationStatus === 'VERIFIED') {
      executeSimulation(nextConfig);
    } else {
      showToast('Unverified profile loaded — review rules before simulating.');
    }
  };

  const handleUpdateRules = (rules: ChallengeRules) => {
    setConfig((prev) => ({ ...prev, rules }));
  };

  const handleUpdateStrategy = (patch: Partial<TradingStrategy>) => {
    setConfig((prev) => ({
      ...prev,
      strategy: { ...prev.strategy, ...patch },
    }));
  };

  const handleSavePreset = (name: string) => {
    const next: SavedStrategyPreset = {
      id: `preset-${Date.now()}`,
      name,
      createdAt: new Date().toISOString(),
      strategy: { ...config.strategy },
    };
    setPresets((prev) => [next, ...prev]);
    showToast(`Saved strategy preset "${name}"`);
  };

  const handleSaveRun = (simResult: SimulationResult) => {
    const cfg = simResult.configSnapshot;
    const record: SavedSimulationRecord = {
      id: `run-${Date.now()}`,
      name: `${cfg.firmName} ${cfg.programName}`,
      createdAt: new Date().toISOString(),
      firmName: cfg.firmName,
      programName: cfg.programName,
      accountSize: cfg.accountSize,
      challengeType: cfg.rules.challengeType,
      passProbabilityPct: simResult.passProbabilityPct,
      failProbabilityPct: simResult.failProbabilityPct,
      avgDaysToPass: simResult.avgDaysToPass,
      avgMaxDrawdownPct: simResult.avgMaxDrawdownPct,
      expectedFinalBalance: simResult.expectedFinalBalance,
      expectedValuePerTradeR: simResult.expectedValuePerTradeR,
      numSimulations: simResult.totalSimulations,
      winRatePct: cfg.strategy.winRatePct,
      riskPerTradePct: cfg.strategy.riskPerTradePct,
      riskReward: cfg.strategy.riskReward,
      config: structuredClone(cfg),
    };
    setHistory((prev) => [record, ...prev]);
    showToast('Simulation archived to History.');
  };

  const handleShareLink = (simResult: SimulationResult) => {
    const encoded = encodeConfigToHash(simResult.configSnapshot);
    const url = `${window.location.origin}${window.location.pathname}#sim=${encoded}`;
    window.history.replaceState(null, '', `#sim=${encoded}`);
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      navigator.clipboard.writeText(url).then(
        () => showToast('Shareable simulation link copied to clipboard.'),
        () => showToast('Shareable link updated in your address bar.')
      );
    } else {
      showToast('Shareable link updated in your address bar.');
    }
  };

  const handleAddCustomFirm = (firm: PropFirmProfile) => {
    setCustomFirms((prev) => [firm, ...prev]);
    showToast(`Added "${firm.name}" to your prop firm directory.`);
  };

  const handleDeleteCustomFirm = (firmId: string) => {
    setCustomFirms((prev) => prev.filter((f) => f.id !== firmId));
    if (config.firmId === firmId) {
      handleSelectFirm(INITIAL_PROP_FIRMS[0].id);
    }
    showToast('Removed custom firm profile.');
  };

  const handleSaveCustomProgram = (program: ChallengeProgram) => {
    setCustomPrograms((prev) => [program, ...prev]);
    showToast(`Saved custom challenge "${program.name}".`);
  };

  const handleLoadCustomProgramToSimulator = (program: ChallengeProgram) => {
    setCustomPrograms((prev) =>
      prev.some((p) => p.id === program.id) ? prev : [program, ...prev]
    );
    setConfig((prev) => ({
      ...prev,
      firmId: '__custom__',
      firmName: 'Custom Rules',
      programId: program.id,
      programName: program.name,
      verificationStatus: 'UNVERIFIED',
      rules: structuredClone(program.rules),
    }));
    setUnverifiedConfirmed(true);
    setActiveTab('simulator');
    executeSimulation({
      ...config,
      firmId: '__custom__',
      firmName: 'Custom Rules',
      programId: program.id,
      programName: program.name,
      verificationStatus: 'UNVERIFIED',
      rules: structuredClone(program.rules),
    });
  };

  const handleResetAll = () => {
    resetAllStoredData();
    setCustomFirms([]);
    setCustomPrograms([]);
    setPresets([]);
    setHistory([]);
    setTheme('light');
    setUnverifiedConfirmed(false);
    const fresh = buildInitialConfig(INITIAL_PROP_FIRMS);
    setConfig(fresh);
    window.history.replaceState(null, '', window.location.pathname);
    executeSimulation(fresh);
    setShowResetConfirm(false);
    showToast('All settings and local data have been reset.');
  };

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen flex flex-col text-[#0f172a] dark:text-[#f8fafc]">
        <Header
          activeTab={activeTab}
          onSelectTab={setActiveTab}
          theme={theme}
          onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
          onRunSimulation={() => executeSimulation(config)}
          isRunning={isRunning}
        />

        <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-7">
          <AnimatePresence mode="wait">
            {activeTab === 'home' && (
              <motion.div
                key="tab-home"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
              >
                <LandingPage
                  firms={allFirms}
                  baseConfig={config}
                  theme={theme}
                  onStartSimulator={() => {
                    setActiveTab('simulator');
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  onSelectFirmAndSimulate={(firmId) => {
                    handleSelectFirm(firmId);
                    setActiveTab('simulator');
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                    const firm = allFirms.find((f) => f.id === firmId);
                    if (firm && firm.programs[0]) {
                      executeSimulation({
                        ...config,
                        firmId: firm.id,
                        firmName: firm.name,
                        programId: firm.programs[0].id,
                        programName: firm.programs[0].name,
                        verificationStatus: firm.programs[0].verificationStatus,
                        rules: structuredClone(firm.programs[0].rules),
                      });
                    }
                  }}
                  onNavigateTab={(tab) => {
                    setActiveTab(tab);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                />
              </motion.div>
            )}

            {activeTab === 'simulator' && (
              <motion.div
                key="tab-simulator"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
                className="space-y-6"
              >
                {/* Welcoming interactive 7-step guided workflow rail */}
                <div className="surface-card rounded-xl px-4 sm:px-5 py-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                    {WORKFLOW_STEPS.map((step, i) => (
                      <div key={step.label} className="inline-flex items-center gap-1.5 sm:gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            document
                              .getElementById(step.target)
                              ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                          }}
                          className="group inline-flex items-center gap-1.5 text-[12px] font-semibold text-[#334155] dark:text-[#cbd5e1] hover:text-[#2563eb] dark:hover:text-[#60a5fa] transition-colors cursor-pointer whitespace-nowrap"
                        >
                          <span
                            className={`w-2 h-2 rounded-full bg-gradient-to-br ${step.color} transition-transform group-hover:scale-125`}
                          />
                          {step.label}
                        </button>
                        {i < WORKFLOW_STEPS.length - 1 && (
                          <span aria-hidden="true" className="text-[#cbd5e1] dark:text-[#334155] text-xs">
                            →
                          </span>
                        )}
                      </div>
                    ))}
                  </div>

                  <div className="text-[12px] font-medium text-[#475569] dark:text-[#94a3b8] whitespace-nowrap">
                    Beginner-friendly · Instant Monte Carlo
                  </div>
                </div>

                {/* Responsive Split Workbench */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                  <div className="lg:col-span-4 xl:col-span-3 lg:sticky lg:top-22">
                    <ConfigPanel
                      firms={allFirms}
                      customPrograms={customPrograms}
                      config={config}
                      presets={presets}
                      isRunning={isRunning}
                      progressPct={progressPct}
                      unverifiedConfirmed={unverifiedConfirmed}
                      onConfirmUnverified={setUnverifiedConfirmed}
                      onSelectFirm={handleSelectFirm}
                      onSelectProgram={handleSelectProgram}
                      onChangeAccountSize={(size) =>
                        setConfig((prev) => ({
                          ...prev,
                          accountSize: size,
                          strategy: { ...prev.strategy, startingBalance: size },
                        }))
                      }
                      onUpdateRules={handleUpdateRules}
                      onUpdateStrategy={handleUpdateStrategy}
                      onChangeSimCount={(cnt) =>
                        setConfig((prev) => ({ ...prev, numSimulations: cnt }))
                      }
                      onChangeSeed={(seed) => setConfig((prev) => ({ ...prev, seed }))}
                      onRun={() => executeSimulation(config)}
                      onSavePreset={handleSavePreset}
                      onLoadPreset={(preset) => {
                        handleUpdateStrategy(preset.strategy);
                        showToast(`Loaded preset "${preset.name}".`);
                      }}
                      onDeletePreset={(id) =>
                        setPresets((prev) => prev.filter((p) => p.id !== id))
                      }
                      onResetStrategy={() =>
                        handleUpdateStrategy({
                          ...DEFAULT_STRATEGY,
                          startingBalance: config.accountSize,
                        })
                      }
                    />
                  </div>

                  <div id="results-top" className="lg:col-span-8 xl:col-span-9 min-w-0">
                    <ResultsDashboard
                      result={result}
                      theme={theme}
                      onSaveRun={handleSaveRun}
                      onShareLink={handleShareLink}
                      isRunning={isRunning}
                    />
                  </div>
                </div>
              </motion.div>
            )}

            {activeTab === 'firms' && (
              <motion.div
                key="tab-firms"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
              >
                <FirmDirectory
                  firms={allFirms}
                  onSimulateFirmProgram={handleSimulateFirmProgram}
                  onAddCustomFirm={handleAddCustomFirm}
                  onDeleteCustomFirm={handleDeleteCustomFirm}
                />
              </motion.div>
            )}

            {activeTab === 'compare' && (
              <motion.div
                key="tab-compare"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
              >
                <CompareView firms={allFirms} baseConfig={config} theme={theme} />
              </motion.div>
            )}

            {activeTab === 'builder' && (
              <motion.div
                key="tab-builder"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
              >
                <RuleBuilder
                  savedPrograms={customPrograms}
                  onSaveProgram={handleSaveCustomProgram}
                  onDeleteProgram={(id) =>
                    setCustomPrograms((prev) => prev.filter((p) => p.id !== id))
                  }
                  onLoadProgramToSimulator={handleLoadCustomProgramToSimulator}
                />
              </motion.div>
            )}

            {activeTab === 'history' && (
              <motion.div
                key="tab-history"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
              >
                <HistoryView
                  history={history}
                  onLoadConfig={(loaded) => {
                    setConfig(structuredClone(loaded));
                    setUnverifiedConfirmed(true);
                    setActiveTab('simulator');
                    executeSimulation(loaded);
                  }}
                  onDeleteRecord={(id) =>
                    setHistory((prev) => prev.filter((r) => r.id !== id))
                  }
                  onClearHistory={() => {
                    setHistory([]);
                    showToast('Simulation history cleared.');
                  }}
                />
              </motion.div>
            )}
          </AnimatePresence>
        </main>

        {/* Quiet Footer */}
        <footer className="no-print border-t border-[#dde4f0] dark:border-[#232f46] bg-white/80 dark:bg-[#0e1422]/80 backdrop-blur-sm mt-12">
          <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-[12px] text-[#475569] dark:text-[#94a3b8]">
            <p className="max-w-2xl leading-relaxed">
              CHARTVEX FUNDED LAB · Educational Monte Carlo risk research tool. Simulation outputs are estimated probabilities based on user inputs, never guaranteed trading results. Always verify evaluation rules on each prop firm’s official site.
            </p>
            <button
              type="button"
              onClick={() => setShowResetConfirm(true)}
              className="inline-flex items-center gap-1.5 text-[#475569] dark:text-[#94a3b8] hover:text-[#e11d48] dark:hover:text-[#fb7185] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset All Settings
            </button>
          </div>
        </footer>

        {/* Toast Notification */}
        <AnimatePresence>
          {toast && (
            <motion.div
              role="status"
              initial={{ opacity: 0, y: 16, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.96 }}
              className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-lg bg-gradient-to-r from-[#0f172a] to-[#1e3a8a] dark:from-[#f8fafc] dark:to-[#dbeafe] text-white dark:text-[#0f172a] text-[13px] font-semibold shadow-xl"
            >
              {toast}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Reset All Settings Confirmation Modal */}
        <AnimatePresence>
          {showResetConfirm && (
            <motion.div
              role="dialog"
              aria-label="Reset all settings"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
            >
              <motion.div
                initial={{ opacity: 0, scale: 0.95, y: 8 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="w-full max-w-sm rounded-xl border border-[#dde4f0] dark:border-[#232f46] bg-white dark:bg-[#111827] shadow-2xl p-5 space-y-4"
              >
                <h3 className="text-base font-semibold text-[#0f172a] dark:text-[#f8fafc]">
                  Reset all local settings?
                </h3>
                <p className="text-[13px] text-[#475569] dark:text-[#94a3b8] leading-relaxed">
                  This will clear saved custom firms, challenge blueprints, strategy presets, simulation history, and theme preferences from your browser.
                </p>
                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowResetConfirm(false)}
                    className="h-9 px-3.5 rounded-lg border border-[#dde4f0] dark:border-[#232f46] text-[13px] font-medium text-[#334155] dark:text-[#cbd5e1] cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleResetAll}
                    className="h-9 px-3.5 rounded-lg bg-[#e11d48] text-white text-[13px] font-semibold hover:bg-[#be123c] cursor-pointer"
                  >
                    Reset Everything
                  </button>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </MotionConfig>
  );
}
