import {
  ChallengeRules,
  ChallengeStage,
  DailyBandPoint,
  FailureReason,
  HistogramBin,
  SampleCurve,
  SimulationConfig,
  SimulationResult,
  StageOutcome,
  StreakBin,
} from '../types/simulator';
import { createPrng } from './prng';

export interface RunOptions {
  onProgress?: (pct: number) => void;
  maxSampleCurves?: number;
}

export function calculateExpectancyMetrics(
  winRatePct: number,
  riskPerTradePct: number,
  riskReward: number,
  startingBalance: number
) {
  const p = Math.min(0.9999, Math.max(0.0001, winRatePct / 100));
  const q = 1 - p;
  const evR = p * riskReward - q;
  const riskDollars = startingBalance * (riskPerTradePct / 100);
  const evDollar = evR * riskDollars;
  const breakevenWinRatePct = (1 / (1 + riskReward)) * 100;
  const kellyFractionPct = Math.max(0, (p - q / riskReward) * 100);

  return {
    evR,
    evDollar,
    breakevenWinRatePct,
    kellyFractionPct,
  };
}

function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const idx = (sorted.length - 1) * p;
  const lo = Math.floor(idx);
  const hi = Math.ceil(idx);
  if (lo === hi) return sorted[lo];
  const weight = idx - lo;
  return sorted[lo] * (1 - weight) + sorted[hi] * weight;
}

function buildHistogram(
  values: number[],
  passedFlags: boolean[],
  binCount: number,
  formatter: (v: number) => string
): HistogramBin[] {
  if (values.length === 0) return [];
  let minVal = Infinity;
  let maxVal = -Infinity;
  for (let i = 0; i < values.length; i++) {
    if (values[i] < minVal) minVal = values[i];
    if (values[i] > maxVal) maxVal = values[i];
  }
  if (minVal === maxVal) {
    maxVal = minVal + 1;
  }
  const width = (maxVal - minVal) / binCount;
  const bins: HistogramBin[] = Array.from({ length: binCount }, (_, idx) => {
    const start = minVal + idx * width;
    const end = start + width;
    return {
      label: formatter(start + width / 2),
      min: start,
      max: end,
      count: 0,
      passCount: 0,
      failCount: 0,
      pct: 0,
    };
  });

  for (let i = 0; i < values.length; i++) {
    let idx = Math.floor((values[i] - minVal) / width);
    if (idx < 0) idx = 0;
    if (idx >= binCount) idx = binCount - 1;
    bins[idx].count += 1;
    if (passedFlags[i]) {
      bins[idx].passCount += 1;
    } else {
      bins[idx].failCount += 1;
    }
  }

  const n = values.length;
  for (const bin of bins) {
    bin.pct = (bin.count / n) * 100;
  }
  return bins;
}

interface StageRunOutput {
  passed: boolean;
  failureReason: FailureReason;
  finalBalance: number;
  finalEquity: number;
  trades: number;
  days: number;
  maxDrawdownPct: number;
  maxWinStreak: number;
  maxLoseStreak: number;
  dailyPauses: number;
  consistencyExtended: boolean;
  realizedPnlSum: number;
  dayTrail?: { day: number; balance: number; equity: number }[];
}

function getDailyFloor(
  rules: ChallengeRules,
  stage: ChallengeStage,
  stageStartBalance: number,
  dayStartBalance: number,
  dayStartEquity: number
): number {
  if (stage.dailyDrawdownPct <= 0) return -Infinity;
  if (rules.dailyResetBasis === 'initial_balance') {
    const dailyAllowance = stageStartBalance * (stage.dailyDrawdownPct / 100);
    return dayStartBalance - dailyAllowance;
  }
  if (rules.dailyResetBasis === 'higher_of_balance_or_equity') {
    const ref = Math.max(dayStartBalance, dayStartEquity);
    return ref * (1 - stage.dailyDrawdownPct / 100);
  }
  // day_start_balance
  return dayStartBalance * (1 - stage.dailyDrawdownPct / 100);
}

function simulateSingleStage(
  stage: ChallengeStage,
  rules: ChallengeRules,
  startBalance: number,
  winProb: number,
  effectiveRiskPct: number,
  riskReward: number,
  tradesPerDay: number,
  riskSizingMode: 'fixed' | 'compounding',
  intradayAdversePct: number,
  horizonDays: number,
  rng: () => number,
  recordTrail: boolean,
  dayOffset: number
): StageRunOutput {
  let balance = startBalance;
  let equity = startBalance;
  let highWaterMark = startBalance;
  let maxDrawdownPct = 0;

  const maxDdDollar = startBalance * (stage.maxDrawdownPct / 100);
  let overallFloor =
    stage.maxDrawdownPct > 0 ? startBalance - maxDdDollar : -Infinity;

  const targetBalance =
    stage.profitTargetPct > 0
      ? startBalance * (1 + stage.profitTargetPct / 100)
      : Infinity;

  let trades = 0;
  let days = 0;
  let profitableDays = 0;
  let bestDayProfit = 0;
  let dailyPauses = 0;
  let consistencyExtended = false;
  let currentWinStreak = 0;
  let currentLoseStreak = 0;
  let maxWinStreak = 0;
  let maxLoseStreak = 0;
  let realizedPnlSum = 0;

  const effectiveMaxDays =
    stage.maxTradingDays > 0 ? stage.maxTradingDays : horizonDays;

  const minProfitDayThreshold =
    stage.minProfitableDayPct > 0
      ? startBalance * (stage.minProfitableDayPct / 100)
      : 0;

  const dayTrail: { day: number; balance: number; equity: number }[] | undefined =
    recordTrail ? [{ day: dayOffset, balance: startBalance, equity: startBalance }] : undefined;

  while (days < effectiveMaxDays) {
    days += 1;
    const dayStartBalance = balance;
    const dayStartEquity = equity;
    const dailyFloor = getDailyFloor(
      rules,
      stage,
      startBalance,
      dayStartBalance,
      dayStartEquity
    );

    let dayPaused = false;
    let passedInDay = false;
    let failedReason: FailureReason = 'none';

    for (let t = 0; t < tradesPerDay; t++) {
      if (dayPaused) break;

      const riskBase =
        riskSizingMode === 'compounding' ? Math.max(0, balance) : startBalance;
      const riskAmount = riskBase * (effectiveRiskPct / 100);
      if (riskAmount <= 0) {
        failedReason = 'max_drawdown';
        break;
      }

      const isWin = rng() < winProb;
      trades += 1;

      // Check intraday adverse excursion before trade closes when equity-based
      if (rules.drawdownBasis === 'equity' && intradayAdversePct > 0) {
        const adverseDip = riskAmount * (isWin ? intradayAdversePct * rng() : 1);
        const worstEquity = balance - adverseDip;
        const ddFromPeak =
          highWaterMark > 0
            ? ((highWaterMark - worstEquity) / highWaterMark) * 100
            : 0;
        if (ddFromPeak > maxDrawdownPct) maxDrawdownPct = ddFromPeak;

        if (stage.maxDrawdownPct > 0 && worstEquity <= overallFloor) {
          balance = Math.max(0, worstEquity);
          equity = balance;
          failedReason = 'max_drawdown';
          break;
        }
        if (stage.dailyDrawdownPct > 0 && worstEquity <= dailyFloor) {
          const prevBalance = balance;
          balance = Math.max(0, worstEquity);
          equity = balance;
          if (rules.dailyLossAction === 'pause_day') {
            dailyPauses += 1;
            dayPaused = true;
            realizedPnlSum += balance - prevBalance;
            break;
          } else {
            realizedPnlSum += balance - prevBalance;
            failedReason = 'daily_drawdown';
            break;
          }
        }
      }

      const pnl = isWin ? riskAmount * riskReward : -riskAmount;
      balance += pnl;
      equity = balance;
      realizedPnlSum += pnl;

      if (isWin) {
        currentWinStreak += 1;
        currentLoseStreak = 0;
        if (currentWinStreak > maxWinStreak) maxWinStreak = currentWinStreak;
      } else {
        currentLoseStreak += 1;
        currentWinStreak = 0;
        if (currentLoseStreak > maxLoseStreak) maxLoseStreak = currentLoseStreak;
      }

      // Update high-water mark & drawdown floor
      const metricForPeak = rules.drawdownBasis === 'equity' ? equity : balance;
      if (metricForPeak > highWaterMark) {
        highWaterMark = metricForPeak;
        if (rules.drawdownType === 'trailing' && stage.maxDrawdownPct > 0) {
          const rawFloor = highWaterMark - maxDdDollar;
          overallFloor = rules.trailingLockAtStart
            ? Math.min(startBalance, rawFloor)
            : rawFloor;
        }
      }

      const currentMetric = rules.drawdownBasis === 'equity' ? equity : balance;
      const peakForDd = rules.drawdownType === 'static' ? startBalance : highWaterMark;
      const ddPct =
        peakForDd > 0 ? Math.max(0, ((peakForDd - currentMetric) / peakForDd) * 100) : 0;
      if (ddPct > maxDrawdownPct) maxDrawdownPct = ddPct;

      // Also track peak-to-trough max drawdown for static comparisons accurately
      const hwmDdPct =
        highWaterMark > 0
          ? Math.max(0, ((highWaterMark - currentMetric) / highWaterMark) * 100)
          : 0;
      if (hwmDdPct > maxDrawdownPct) maxDrawdownPct = hwmDdPct;

      // Overall drawdown breach check
      if (stage.maxDrawdownPct > 0 && currentMetric <= overallFloor) {
        failedReason = 'max_drawdown';
        break;
      }

      // Daily drawdown breach check
      if (stage.dailyDrawdownPct > 0 && currentMetric <= dailyFloor) {
        if (rules.dailyLossAction === 'pause_day') {
          dailyPauses += 1;
          dayPaused = true;
          break;
        } else {
          failedReason = 'daily_drawdown';
          break;
        }
      }

      // Immediate pass check only when no day-level restrictions wait for day close
      const dayProfit = balance - dayStartBalance;
      const totalProfit = balance - startBalance;
      const candidateBestDay = Math.max(bestDayProfit, dayProfit);
      const meetsTarget = stage.profitTargetPct > 0 && balance >= targetBalance;
      const meetsMinDays = days >= stage.minTradingDays;
      const meetsProfitableDays =
        stage.minProfitableDays <= 0 ||
        profitableDays + (dayProfit >= minProfitDayThreshold ? 1 : 0) >=
          stage.minProfitableDays;
      const meetsConsistency =
        stage.consistencyMaxDayPct <= 0 ||
        (totalProfit > 0 &&
          (candidateBestDay / totalProfit) * 100 <= stage.consistencyMaxDayPct);

      if (meetsTarget && !meetsConsistency) {
        consistencyExtended = true;
      }

      if (meetsTarget && meetsMinDays && meetsProfitableDays && meetsConsistency) {
        passedInDay = true;
        break;
      }
    }

    const endDayProfit = balance - dayStartBalance;
    if (endDayProfit > bestDayProfit) {
      bestDayProfit = endDayProfit;
    }
    if (endDayProfit >= minProfitDayThreshold && endDayProfit > 0) {
      profitableDays += 1;
    }

    if (dayTrail) {
      dayTrail.push({ day: dayOffset + days, balance, equity });
    }

    if (failedReason !== 'none') {
      return {
        passed: false,
        failureReason: failedReason,
        finalBalance: balance,
        finalEquity: equity,
        trades,
        days,
        maxDrawdownPct,
        maxWinStreak,
        maxLoseStreak,
        dailyPauses,
        consistencyExtended,
        realizedPnlSum,
        dayTrail,
      };
    }

    // End-of-day check for passing (especially for 0% profit target survival stages)
    const totalProfitEnd = balance - startBalance;
    const meetsTargetEnd =
      stage.profitTargetPct === 0 || balance >= targetBalance;
    const meetsMinDaysEnd = days >= stage.minTradingDays;
    const meetsProfitDaysEnd =
      stage.minProfitableDays <= 0 || profitableDays >= stage.minProfitableDays;
    const meetsConsistencyEnd =
      stage.consistencyMaxDayPct <= 0 ||
      totalProfitEnd <= 0 ||
      (bestDayProfit / totalProfitEnd) * 100 <= stage.consistencyMaxDayPct;

    if (passedInDay || (stage.profitTargetPct > 0 && meetsTargetEnd && meetsMinDaysEnd && meetsProfitDaysEnd && meetsConsistencyEnd)) {
      return {
        passed: true,
        failureReason: 'none',
        finalBalance: balance,
        finalEquity: equity,
        trades,
        days,
        maxDrawdownPct,
        maxWinStreak,
        maxLoseStreak,
        dailyPauses,
        consistencyExtended,
        realizedPnlSum,
        dayTrail,
      };
    }

    // Instant funding survival milestone
    if (stage.profitTargetPct === 0 && meetsMinDaysEnd && meetsProfitDaysEnd && days >= Math.max(stage.minTradingDays, 1)) {
      if (stage.maxTradingDays > 0 && days >= stage.maxTradingDays) {
        return {
          passed: true,
          failureReason: 'none',
          finalBalance: balance,
          finalEquity: equity,
          trades,
          days,
          maxDrawdownPct,
          maxWinStreak,
          maxLoseStreak,
          dailyPauses,
          consistencyExtended,
          realizedPnlSum,
          dayTrail,
        };
      }
    }
    void meetsTargetEnd;
    void meetsConsistencyEnd;
  }

  return {
    passed: false,
    failureReason: stage.maxTradingDays > 0 ? 'max_days' : 'horizon_timeout',
    finalBalance: balance,
    finalEquity: equity,
    trades,
    days,
    maxDrawdownPct,
    maxWinStreak,
    maxLoseStreak,
    dailyPauses,
    consistencyExtended,
    realizedPnlSum,
    dayTrail,
  };
}

export function runMonteCarloSimulation(
  config: SimulationConfig,
  options: RunOptions = {}
): SimulationResult {
  const startedAt =
    typeof performance !== 'undefined' ? performance.now() : Date.now();
  const {
    accountSize,
    rules,
    strategy,
    numSimulations,
    seed,
  } = config;

  const startBalance = accountSize > 0 ? accountSize : strategy.startingBalance;
  const winProb = Math.min(0.99, Math.max(0.01, strategy.winRatePct / 100));
  const riskViolationWarning =
    rules.maxPositionRiskPct > 0 &&
    strategy.riskPerTradePct > rules.maxPositionRiskPct;
  const effectiveRiskPct =
    strategy.clampToMaxPositionRisk && riskViolationWarning
      ? rules.maxPositionRiskPct
      : strategy.riskPerTradePct;

  const tradesPerDay = Math.max(1, Math.round(strategy.tradesPerDay));
  const horizonDays = Math.min(
    600,
    Math.max(60, Math.round(strategy.avgTradingDays * 4))
  );
  const stages = rules.stages.length > 0 ? rules.stages : [
    {
      id: 'default-stage',
      name: 'Evaluation',
      profitTargetPct: 10,
      dailyDrawdownPct: 5,
      maxDrawdownPct: 10,
      minTradingDays: 4,
      maxTradingDays: 0,
      minProfitableDays: 0,
      minProfitableDayPct: 0,
      consistencyMaxDayPct: 0,
    },
  ];

  const rng = createPrng(seed);
  const maxSampleCurves = options.maxSampleCurves ?? 36;
  const targetSamplePass = Math.ceil(maxSampleCurves * 0.5);
  const targetSampleFail = Math.ceil(maxSampleCurves * 0.5);

  const sampleCurves: SampleCurve[] = [];
  let sampledPass = 0;
  let sampledFail = 0;

  // Per-simulation tracking arrays
  const passedFlags: boolean[] = new Array(numSimulations);
  const finalBalances: number[] = new Array(numSimulations);
  const netPnls: number[] = new Array(numSimulations);
  const maxDrawdowns: number[] = new Array(numSimulations);
  const maxWinStreaks: number[] = new Array(numSimulations);
  const maxLoseStreaks: number[] = new Array(numSimulations);

  const tradesToPassArr: number[] = [];
  const daysToPassArr: number[] = [];
  const passedBalances: number[] = [];
  const failedBalances: number[] = [];

  const failureBreakdown = {
    daily_drawdown: 0,
    max_drawdown: 0,
    max_days: 0,
    horizon_timeout: 0,
  };

  // Stage tracking
  const stageReached = new Array(stages.length).fill(0);
  const stagePassed = new Array(stages.length).fill(0);
  const stageDaysPassSum = new Array(stages.length).fill(0);
  const stageTradesPassSum = new Array(stages.length).fill(0);

  let totalDailyPauses = 0;
  let consistencyExtendedCount = 0;
  let totalTradesAll = 0;
  let totalPnlAll = 0;
  let maxLosingStreakOverall = 0;
  let maxWinningStreakOverall = 0;

  // Track daily balance matrix for percentile fan chart (max 80 days snapshot window)
  const bandDaysCap = Math.min(
    90,
    Math.max(25, Math.round(strategy.avgTradingDays * 1.5))
  );
  const dailyBandSamples = 400; // cap memory for 10k runs
  const dailySampleStride = Math.max(1, Math.floor(numSimulations / dailyBandSamples));
  const bandSnapshots: { passed: boolean; balances: number[] }[] = [];

  const progressStep = Math.max(1, Math.floor(numSimulations / 20));

  for (let i = 0; i < numSimulations; i++) {
    const shouldRecordBand = i % dailySampleStride === 0;
    const needSampleCurve =
      sampledPass < targetSamplePass || sampledFail < targetSampleFail;

    let allStagesPassed = true;
    let simFailure: FailureReason = 'none';
    let simTrades = 0;
    let simDays = 0;
    let simMaxDd = 0;
    let simMaxWinStreak = 0;
    let simMaxLoseStreak = 0;
    let simFinalBalance = startBalance;
    let simConsistencyExtended = false;

    // Cumulative equity curve across stages (relative to starting balance for visualization)
    const combinedTrail: { day: number; balance: number; equity: number }[] =
      needSampleCurve || shouldRecordBand
        ? [{ day: 0, balance: startBalance, equity: startBalance }]
        : [];
    let cumulativeOffset = 0;

    for (let s = 0; s < stages.length; s++) {
      stageReached[s] += 1;
      const stage = stages[s];

      const out = simulateSingleStage(
        stage,
        rules,
        startBalance,
        winProb,
        effectiveRiskPct,
        strategy.riskReward,
        tradesPerDay,
        strategy.riskSizingMode,
        strategy.intradayAdversePct,
        horizonDays,
        rng,
        needSampleCurve || shouldRecordBand,
        simDays
      );

      totalTradesAll += out.trades;
      totalPnlAll += out.realizedPnlSum;
      totalDailyPauses += out.dailyPauses;
      if (out.consistencyExtended) simConsistencyExtended = true;

      simTrades += out.trades;
      simDays += out.days;
      if (out.maxDrawdownPct > simMaxDd) simMaxDd = out.maxDrawdownPct;
      if (out.maxWinStreak > simMaxWinStreak) simMaxWinStreak = out.maxWinStreak;
      if (out.maxLoseStreak > simMaxLoseStreak) simMaxLoseStreak = out.maxLoseStreak;

      if (out.dayTrail && out.dayTrail.length > 1) {
        for (let k = 1; k < out.dayTrail.length; k++) {
          const pt = out.dayTrail[k];
          combinedTrail.push({
            day: pt.day,
            balance: pt.balance + cumulativeOffset,
            equity: pt.equity + cumulativeOffset,
          });
        }
      }

      simFinalBalance = out.finalBalance;
      cumulativeOffset += out.finalBalance - startBalance;

      if (out.passed) {
        stagePassed[s] += 1;
        stageDaysPassSum[s] += out.days;
        stageTradesPassSum[s] += out.trades;
      } else {
        allStagesPassed = false;
        simFailure = out.failureReason;
        break;
      }
    }

    if (simConsistencyExtended) {
      consistencyExtendedCount += 1;
    }

    passedFlags[i] = allStagesPassed;
    // Report cumulative P&L / ending value relative to starting balance
    const cumulativeFinalBalance = startBalance + cumulativeOffset;
    finalBalances[i] = allStagesPassed ? cumulativeFinalBalance : simFinalBalance;
    netPnls[i] = cumulativeOffset;
    maxDrawdowns[i] = simMaxDd;
    maxWinStreaks[i] = simMaxWinStreak;
    maxLoseStreaks[i] = simMaxLoseStreak;

    if (simMaxLoseStreak > maxLosingStreakOverall) {
      maxLosingStreakOverall = simMaxLoseStreak;
    }
    if (simMaxWinStreak > maxWinningStreakOverall) {
      maxWinningStreakOverall = simMaxWinStreak;
    }

    if (allStagesPassed) {
      tradesToPassArr.push(simTrades);
      daysToPassArr.push(simDays);
      passedBalances.push(cumulativeFinalBalance);
    } else {
      failedBalances.push(simFinalBalance);
      if (simFailure !== 'none') {
        failureBreakdown[simFailure] += 1;
      }
    }

    if (needSampleCurve) {
      if (allStagesPassed && sampledPass < targetSamplePass) {
        sampledPass += 1;
        sampleCurves.push({
          id: i,
          passed: true,
          failureReason: 'none',
          finalBalance: cumulativeFinalBalance,
          maxDrawdownPct: simMaxDd,
          days: simDays,
          points: combinedTrail.slice(0, 120),
        });
      } else if (!allStagesPassed && sampledFail < targetSampleFail) {
        sampledFail += 1;
        sampleCurves.push({
          id: i,
          passed: false,
          failureReason: simFailure,
          finalBalance: simFinalBalance,
          maxDrawdownPct: simMaxDd,
          days: simDays,
          points: combinedTrail.slice(0, 120),
        });
      }
    }

    if (shouldRecordBand && combinedTrail.length > 0) {
      const balances: number[] = new Array(bandDaysCap + 1);
      let ptr = 0;
      for (let d = 0; d <= bandDaysCap; d++) {
        while (ptr + 1 < combinedTrail.length && combinedTrail[ptr + 1].day <= d) {
          ptr += 1;
        }
        balances[d] = combinedTrail[ptr].balance;
      }
      bandSnapshots.push({ passed: allStagesPassed, balances });
    }

    if (options.onProgress && (i + 1) % progressStep === 0) {
      options.onProgress(Math.round(((i + 1) / numSimulations) * 100));
    }
  }

  // Daily percentile bands
  const dailyBands: DailyBandPoint[] = [];
  for (let d = 0; d <= bandDaysCap; d++) {
    const vals: number[] = [];
    let passSum = 0;
    let passN = 0;
    let failSum = 0;
    let failN = 0;
    for (let s = 0; s < bandSnapshots.length; s++) {
      const v = bandSnapshots[s].balances[d];
      vals.push(v);
      if (bandSnapshots[s].passed) {
        passSum += v;
        passN += 1;
      } else {
        failSum += v;
        failN += 1;
      }
    }
    vals.sort((a, b) => a - b);
    dailyBands.push({
      day: d,
      p10: percentile(vals, 0.1),
      p25: percentile(vals, 0.25),
      p50: percentile(vals, 0.5),
      p75: percentile(vals, 0.75),
      p90: percentile(vals, 0.9),
      avgPass: passN > 0 ? passSum / passN : null,
      avgFail: failN > 0 ? failSum / failN : null,
    });
  }

  const passedCount = tradesToPassArr.length;
  const failedCount = numSimulations - passedCount;

  const sortedTradesPass = [...tradesToPassArr].sort((a, b) => a - b);
  const sortedDaysPass = [...daysToPassArr].sort((a, b) => a - b);
  const sortedDd = [...maxDrawdowns].sort((a, b) => a - b);
  const sortedFinal = [...finalBalances].sort((a, b) => a - b);

  const avg = (arr: number[]) =>
    arr.length > 0 ? arr.reduce((a, b) => a + b, 0) / arr.length : 0;

  const stageOutcomes: StageOutcome[] = stages.map((stage, idx) => ({
    stageIndex: idx,
    stageName: stage.name,
    reachedCount: stageReached[idx],
    passedCount: stagePassed[idx],
    reachRatePct: (stageReached[idx] / numSimulations) * 100,
    passRateFromStartPct: (stagePassed[idx] / numSimulations) * 100,
    passRateConditionalPct:
      stageReached[idx] > 0 ? (stagePassed[idx] / stageReached[idx]) * 100 : 0,
    avgDaysToPass:
      stagePassed[idx] > 0 ? stageDaysPassSum[idx] / stagePassed[idx] : 0,
    avgTradesToPass:
      stagePassed[idx] > 0 ? stageTradesPassSum[idx] / stagePassed[idx] : 0,
  }));

  const pnlDistribution = buildHistogram(netPnls, passedFlags, 18, (v) => {
    const k = v / 1000;
    return `${k >= 0 ? '+' : ''}$${k.toFixed(1)}k`;
  });

  const drawdownDistribution = buildHistogram(
    maxDrawdowns,
    passedFlags,
    16,
    (v) => `${v.toFixed(1)}%`
  );

  // Streak distribution up to 15+
  const maxStreakBin = Math.min(18, Math.max(8, maxLosingStreakOverall, maxWinningStreakOverall));
  const streakDistribution: StreakBin[] = Array.from(
    { length: maxStreakBin },
    (_, idx) => ({
      streak: idx + 1,
      winCount: 0,
      loseCount: 0,
    })
  );
  for (let i = 0; i < numSimulations; i++) {
    const wIdx = Math.min(maxStreakBin - 1, Math.max(0, maxWinStreaks[i] - 1));
    const lIdx = Math.min(maxStreakBin - 1, Math.max(0, maxLoseStreaks[i] - 1));
    streakDistribution[wIdx].winCount += 1;
    streakDistribution[lIdx].loseCount += 1;
  }

  const expectancy = calculateExpectancyMetrics(
    strategy.winRatePct,
    effectiveRiskPct,
    strategy.riskReward,
    startBalance
  );

  const durationMs = Math.max(
    1,
    Math.round(
      (typeof performance !== 'undefined' ? performance.now() : Date.now()) -
        startedAt
    )
  );

  if (options.onProgress) options.onProgress(100);

  return {
    configSnapshot: {
      ...config,
      accountSize: startBalance,
      seed,
    },
    durationMs,
    seedUsed: seed,
    totalSimulations: numSimulations,
    passedCount,
    failedCount,
    passProbabilityPct: (passedCount / numSimulations) * 100,
    failProbabilityPct: (failedCount / numSimulations) * 100,
    avgTradesToPass: avg(tradesToPassArr),
    medianTradesToPass: percentile(sortedTradesPass, 0.5),
    avgDaysToPass: avg(daysToPassArr),
    medianDaysToPass: percentile(sortedDaysPass, 0.5),
    expectedValuePerTradeR: expectancy.evR,
    expectedValuePerTradeDollar: expectancy.evDollar,
    empiricalEvPerTradeDollar: totalTradesAll > 0 ? totalPnlAll / totalTradesAll : 0,
    breakevenWinRatePct: expectancy.breakevenWinRatePct,
    kellyFractionPct: expectancy.kellyFractionPct,
    avgMaxDrawdownPct: avg(maxDrawdowns),
    medianMaxDrawdownPct: percentile(sortedDd, 0.5),
    p95MaxDrawdownPct: percentile(sortedDd, 0.95),
    maxLosingStreakOverall,
    avgMaxLosingStreak: avg(maxLoseStreaks),
    maxWinningStreakOverall,
    avgMaxWinningStreak: avg(maxWinStreaks),
    expectedFinalBalance: avg(finalBalances),
    medianFinalBalance: percentile(sortedFinal, 0.5),
    expectedPassedBalance: avg(passedBalances),
    expectedFailedBalance: avg(failedBalances),
    totalDailyPauses,
    consistencyExtendedCount,
    riskViolationWarning,
    failureBreakdown,
    stageOutcomes,
    sampleCurves,
    dailyBands,
    pnlDistribution,
    drawdownDistribution,
    streakDistribution,
  };
}
