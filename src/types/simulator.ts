export type VerificationStatus = 'VERIFIED' | 'UNVERIFIED';

export type ChallengeType = '1-step' | '2-step' | 'instant' | 'custom';

export type DrawdownType = 'static' | 'trailing';

export type DrawdownBasis = 'equity' | 'balance';

export type DailyResetBasis =
  | 'initial_balance'
  | 'day_start_balance'
  | 'higher_of_balance_or_equity';

export type DailyLossAction = 'fail' | 'pause_day';

export type RiskSizingMode = 'fixed' | 'compounding';

export type FailureReason =
  | 'none'
  | 'daily_drawdown'
  | 'max_drawdown'
  | 'max_days'
  | 'horizon_timeout';

export interface ChallengeStage {
  id: string;
  name: string;
  profitTargetPct: number; // % of stage starting balance (0 for pure survival stage)
  dailyDrawdownPct: number; // 0 disables daily loss limit
  maxDrawdownPct: number; // % of stage starting balance
  minTradingDays: number;
  maxTradingDays: number; // 0 = unlimited
  minProfitableDays: number; // 0 = disabled
  minProfitableDayPct: number; // e.g., 0.5 means +0.5% day profit counts
  consistencyMaxDayPct: number; // 0 = disabled, e.g. 40 = best day <= 40% of total profit
}

export interface ChallengeRules {
  challengeType: ChallengeType;
  drawdownType: DrawdownType;
  drawdownBasis: DrawdownBasis;
  trailingLockAtStart: boolean; // If true, trailing floor locks once it reaches initial balance
  dailyResetBasis: DailyResetBasis;
  dailyLossAction: DailyLossAction;
  dailyResetTime: string; // e.g., "00:00"
  tradingTimezone: string; // e.g., "CE(S)T (UTC+1/+2)"
  maxPositionRiskPct: number; // 0 = no explicit cap
  newsTradingAllowed: boolean;
  weekendHoldingAllowed: boolean;
  profitSplitPct: number; // Informational post-pass metric
  customNotes?: string;
  stages: ChallengeStage[];
}

export interface ChallengeProgram {
  id: string;
  name: string;
  challengeType: ChallengeType;
  accountSizes: number[];
  verificationStatus: VerificationStatus;
  sourceUrl?: string;
  lastVerified?: string;
  ruleVersion?: string;
  summary: string;
  rules: ChallengeRules;
}

export interface PropFirmProfile {
  id: string;
  name: string;
  shortCode: string;
  website?: string;
  verificationStatus: VerificationStatus;
  lastVerified?: string;
  ruleVersion?: string;
  sourceUrl?: string;
  notes?: string;
  isCustom?: boolean;
  programs: ChallengeProgram[];
}

export interface TradingStrategy {
  winRatePct: number; // 1 - 99
  riskPerTradePct: number; // 0.1 - 5
  riskReward: number; // 0.5 - 10
  tradesPerDay: number; // 1 - 20
  startingBalance: number; // e.g. 100000
  avgTradingDays: number; // target horizon reference for pacing/unlimited timeout scaling
  riskSizingMode: RiskSizingMode;
  intradayAdversePct: number; // 0 - 0.5 extra adverse excursion fraction of R on equity checks
  clampToMaxPositionRisk: boolean;
}

export interface SimulationConfig {
  id?: string;
  label?: string;
  firmId: string;
  firmName: string;
  programId: string;
  programName: string;
  verificationStatus: VerificationStatus;
  accountSize: number;
  rules: ChallengeRules;
  strategy: TradingStrategy;
  numSimulations: 3000 | 5000 | 10000;
  seed: number; // deterministic reproducible seed
  timestamp?: string;
}

export interface EquityPoint {
  step: number; // trade index or day index
  label: string;
  balance: number;
  equity: number;
}

export interface SampleCurve {
  id: number;
  passed: boolean;
  failureReason: FailureReason;
  finalBalance: number;
  maxDrawdownPct: number;
  days: number;
  points: { day: number; balance: number; equity: number }[];
}

export interface DailyBandPoint {
  day: number;
  p10: number;
  p25: number;
  p50: number;
  p75: number;
  p90: number;
  avgPass: number | null;
  avgFail: number | null;
}

export interface HistogramBin {
  label: string;
  min: number;
  max: number;
  count: number;
  passCount: number;
  failCount: number;
  pct: number;
}

export interface StreakBin {
  streak: number;
  winCount: number;
  loseCount: number;
}

export interface StageOutcome {
  stageIndex: number;
  stageName: string;
  reachedCount: number;
  passedCount: number;
  reachRatePct: number; // % of all simulations entering this stage
  passRateFromStartPct: number; // % of all simulations passing this stage
  passRateConditionalPct: number; // % of those entering who pass
  avgDaysToPass: number;
  avgTradesToPass: number;
}

export interface SimulationResult {
  configSnapshot: SimulationConfig;
  durationMs: number;
  seedUsed: number;
  totalSimulations: number;
  passedCount: number;
  failedCount: number;
  passProbabilityPct: number;
  failProbabilityPct: number;
  avgTradesToPass: number;
  medianTradesToPass: number;
  avgDaysToPass: number;
  medianDaysToPass: number;
  expectedValuePerTradeR: number; // theoretical EV in R
  expectedValuePerTradeDollar: number; // theoretical EV in $ at starting balance
  empiricalEvPerTradeDollar: number; // realized average P&L per simulated trade
  breakevenWinRatePct: number;
  kellyFractionPct: number;
  avgMaxDrawdownPct: number;
  medianMaxDrawdownPct: number;
  p95MaxDrawdownPct: number;
  maxLosingStreakOverall: number;
  avgMaxLosingStreak: number;
  maxWinningStreakOverall: number;
  avgMaxWinningStreak: number;
  expectedFinalBalance: number;
  medianFinalBalance: number;
  expectedPassedBalance: number;
  expectedFailedBalance: number;
  totalDailyPauses: number;
  consistencyExtendedCount: number;
  riskViolationWarning: boolean;
  failureBreakdown: {
    daily_drawdown: number;
    max_drawdown: number;
    max_days: number;
    horizon_timeout: number;
  };
  stageOutcomes: StageOutcome[];
  sampleCurves: SampleCurve[]; // ~40 representative trajectories
  dailyBands: DailyBandPoint[];
  pnlDistribution: HistogramBin[];
  drawdownDistribution: HistogramBin[];
  streakDistribution: StreakBin[];
}

export interface SavedStrategyPreset {
  id: string;
  name: string;
  createdAt: string;
  strategy: TradingStrategy;
}

export interface SavedSimulationRecord {
  id: string;
  name: string;
  createdAt: string;
  firmName: string;
  programName: string;
  accountSize: number;
  challengeType: ChallengeType;
  passProbabilityPct: number;
  failProbabilityPct: number;
  avgDaysToPass: number;
  avgMaxDrawdownPct: number;
  expectedFinalBalance: number;
  expectedValuePerTradeR: number;
  numSimulations: number;
  winRatePct: number;
  riskPerTradePct: number;
  riskReward: number;
  config: SimulationConfig;
}
