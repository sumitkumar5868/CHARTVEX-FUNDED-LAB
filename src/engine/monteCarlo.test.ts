import assert from 'node:assert/strict';
import { calculateExpectancyMetrics, runMonteCarloSimulation } from './monteCarlo';
import { SimulationConfig } from '../types/simulator';

function baseConfig(overrides: Partial<SimulationConfig> = {}): SimulationConfig {
  return {
    firmId: 'test-firm',
    firmName: 'Test Firm',
    programId: 'test-prog',
    programName: 'Test 2-Step',
    verificationStatus: 'VERIFIED',
    accountSize: 100000,
    numSimulations: 3000,
    seed: 123456,
    rules: {
      challengeType: '2-step',
      drawdownType: 'static',
      drawdownBasis: 'equity',
      trailingLockAtStart: false,
      dailyResetBasis: 'initial_balance',
      dailyLossAction: 'fail',
      dailyResetTime: '00:00',
      tradingTimezone: 'UTC',
      maxPositionRiskPct: 0,
      newsTradingAllowed: true,
      weekendHoldingAllowed: true,
      profitSplitPct: 80,
      stages: [
        {
          id: 's1',
          name: 'Phase 1',
          profitTargetPct: 10,
          dailyDrawdownPct: 5,
          maxDrawdownPct: 10,
          minTradingDays: 4,
          maxTradingDays: 0,
          minProfitableDays: 0,
          minProfitableDayPct: 0,
          consistencyMaxDayPct: 0,
        },
        {
          id: 's2',
          name: 'Phase 2',
          profitTargetPct: 5,
          dailyDrawdownPct: 5,
          maxDrawdownPct: 10,
          minTradingDays: 4,
          maxTradingDays: 0,
          minProfitableDays: 0,
          minProfitableDayPct: 0,
          consistencyMaxDayPct: 0,
        },
      ],
    },
    strategy: {
      winRatePct: 50,
      riskPerTradePct: 1,
      riskReward: 2,
      tradesPerDay: 2,
      startingBalance: 100000,
      avgTradingDays: 30,
      riskSizingMode: 'fixed',
      intradayAdversePct: 0,
      clampToMaxPositionRisk: false,
    },
    ...overrides,
  };
}

let passedTests = 0;
function test(name: string, fn: () => void) {
  fn();
  passedTests += 1;
  console.log(`PASS  ${name}`);
}

test('Expectancy, breakeven win rate, and Kelly math are exact', () => {
  const m = calculateExpectancyMetrics(50, 1, 2, 100000);
  assert.ok(Math.abs(m.evR - 0.5) < 1e-9, `expected 0.5R got ${m.evR}`);
  assert.ok(Math.abs(m.evDollar - 500) < 1e-6, `expected $500 got ${m.evDollar}`);
  assert.ok(Math.abs(m.breakevenWinRatePct - 33.3333333) < 1e-4);
  assert.ok(Math.abs(m.kellyFractionPct - 25) < 1e-6);

  const neg = calculateExpectancyMetrics(25, 2, 2, 50000);
  assert.ok(Math.abs(neg.evR - -0.25) < 1e-9);
  assert.ok(Math.abs(neg.evDollar - -250) < 1e-6);
  assert.equal(neg.kellyFractionPct, 0);
});

test('Same seed produces byte-identical simulation results', () => {
  const cfg = baseConfig({ seed: 98765 });
  const a = runMonteCarloSimulation(cfg);
  const b = runMonteCarloSimulation(cfg);
  assert.equal(a.passedCount, b.passedCount);
  assert.equal(a.failedCount, b.failedCount);
  assert.equal(a.avgDaysToPass, b.avgDaysToPass);
  assert.equal(a.expectedFinalBalance, b.expectedFinalBalance);
  assert.equal(a.maxLosingStreakOverall, b.maxLosingStreakOverall);
  assert.deepEqual(a.failureBreakdown, b.failureBreakdown);
});

test('Passed + failed strictly equals total simulations & stage funnels are monotonic', () => {
  const res = runMonteCarloSimulation(baseConfig());
  assert.equal(res.passedCount + res.failedCount, res.totalSimulations);
  assert.ok(Math.abs(res.passProbabilityPct + res.failProbabilityPct - 100) < 1e-9);
  assert.equal(res.stageOutcomes[0].reachedCount, res.totalSimulations);
  assert.equal(res.stageOutcomes[1].reachedCount, res.stageOutcomes[0].passedCount);
  assert.equal(res.stageOutcomes[1].passedCount, res.passedCount);
});

test('Trailing drawdown is strictly harder or equal than static drawdown', () => {
  const staticCfg = baseConfig({
    rules: {
      ...baseConfig().rules,
      drawdownType: 'static',
      stages: [{ ...baseConfig().rules.stages[0], maxDrawdownPct: 6, dailyDrawdownPct: 0 }],
    },
    strategy: { ...baseConfig().strategy, winRatePct: 42, riskPerTradePct: 1.5, riskReward: 1.8 },
  });
  const trailingCfg = baseConfig({
    rules: {
      ...staticCfg.rules,
      drawdownType: 'trailing',
      trailingLockAtStart: false,
    },
    strategy: staticCfg.strategy,
  });
  const sRes = runMonteCarloSimulation(staticCfg);
  const tRes = runMonteCarloSimulation(trailingCfg);
  assert.ok(
    tRes.passProbabilityPct <= sRes.passProbabilityPct,
    `Expected trailing (${tRes.passProbabilityPct}%) <= static (${sRes.passProbabilityPct}%)`
  );
});

test('Daily pause mode (non-fatal) improves pass rate over hard daily fail', () => {
  const failCfg = baseConfig({
    rules: {
      ...baseConfig().rules,
      dailyLossAction: 'fail',
      stages: [{ ...baseConfig().rules.stages[0], dailyDrawdownPct: 2, maxDrawdownPct: 8 }],
    },
    strategy: { ...baseConfig().strategy, winRatePct: 48, riskPerTradePct: 1.5, tradesPerDay: 4 },
  });
  const pauseCfg = baseConfig({
    rules: { ...failCfg.rules, dailyLossAction: 'pause_day' },
    strategy: failCfg.strategy,
  });
  const fRes = runMonteCarloSimulation(failCfg);
  const pRes = runMonteCarloSimulation(pauseCfg);
  assert.ok(pRes.totalDailyPauses > 0, 'expected daily pauses to trigger');
  assert.equal(pRes.failureBreakdown.daily_drawdown, 0, 'pause mode should never fail on daily_drawdown');
  assert.ok(pRes.passProbabilityPct > fRes.passProbabilityPct);
});

test('Max trading days enforces time-limit failure correctly', () => {
  const tightDaysCfg = baseConfig({
    rules: {
      ...baseConfig().rules,
      stages: [
        {
          ...baseConfig().rules.stages[0],
          profitTargetPct: 15,
          maxTradingDays: 3,
          minTradingDays: 1,
        },
      ],
    },
    strategy: { ...baseConfig().strategy, winRatePct: 50, riskPerTradePct: 0.5, tradesPerDay: 1 },
  });
  const res = runMonteCarloSimulation(tightDaysCfg);
  assert.equal(res.passedCount, 0);
  assert.equal(res.failureBreakdown.max_days, res.totalSimulations);
});

test('Consistency rule extends runs when single big win hits target', () => {
  const cfg = baseConfig({
    rules: {
      ...baseConfig().rules,
      stages: [
        {
          ...baseConfig().rules.stages[0],
          profitTargetPct: 8,
          dailyDrawdownPct: 5,
          maxDrawdownPct: 10,
          minTradingDays: 1,
          consistencyMaxDayPct: 30,
        },
      ],
    },
    strategy: { ...baseConfig().strategy, winRatePct: 60, riskPerTradePct: 2, riskReward: 3, tradesPerDay: 2 },
  });
  const res = runMonteCarloSimulation(cfg);
  assert.ok(res.consistencyExtendedCount > 0, 'expected consistency rule to extend qualifying runs');
});

test('High win-rate edge passes near 100%, extreme low win-rate fails near 100%', () => {
  const godCfg = baseConfig({
    strategy: { ...baseConfig().strategy, winRatePct: 95, riskPerTradePct: 1, riskReward: 3 },
  });
  const badCfg = baseConfig({
    strategy: { ...baseConfig().strategy, winRatePct: 5, riskPerTradePct: 2, riskReward: 1 },
  });
  assert.ok(runMonteCarloSimulation(godCfg).passProbabilityPct > 99);
  assert.ok(runMonteCarloSimulation(badCfg).failProbabilityPct > 99);
});

console.log(`\nAll ${passedTests} Monte Carlo engine unit tests passed.`);
