import { jsPDF } from 'jspdf';
import { SimulationConfig, SimulationResult } from '../types/simulator';

export function formatCurrency(value: number, compact = false): string {
  if (!Number.isFinite(value)) return '$0';
  if (compact && Math.abs(value) >= 1000) {
    const sign = value < 0 ? '-' : '';
    const abs = Math.abs(value);
    if (abs >= 1_000_000) return `${sign}$${(abs / 1_000_000).toFixed(2)}M`;
    return `${sign}$${(abs / 1000).toFixed(abs >= 100_000 ? 0 : 1)}k`;
  }
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: Math.abs(value) < 100 ? 2 : 0,
  }).format(value);
}

export function formatPct(value: number, decimals = 1, showPlus = false): string {
  if (!Number.isFinite(value)) return '0.0%';
  const prefix = showPlus && value > 0 ? '+' : '';
  return `${prefix}${value.toFixed(decimals)}%`;
}

export function formatNumber(value: number, decimals = 1): string {
  if (!Number.isFinite(value)) return '0';
  return value.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

/**
 * Generates a downloadable CSV report containing summary KPIs, stage funnel,
 * failure breakdown, daily percentile bands, and sampled equity trajectories.
 */
export function buildSimulationCsv(result: SimulationResult): string {
  const { configSnapshot: cfg } = result;
  const rows: string[][] = [
    ['CHARTVEX FUNDED LAB — MONTE CARLO SIMULATION REPORT'],
    ['Generated At', new Date().toISOString()],
    ['Verification Status', cfg.verificationStatus],
    ['Note', 'Estimated probabilities from Monte Carlo simulation — NOT guaranteed outcomes.'],
    [],
    ['CONFIGURATION'],
    ['Prop Firm', cfg.firmName],
    ['Program', cfg.programName],
    ['Challenge Type', cfg.rules.challengeType],
    ['Account Size ($)', String(cfg.accountSize)],
    ['Drawdown Type', cfg.rules.drawdownType],
    ['Drawdown Basis', cfg.rules.drawdownBasis],
    ['Trailing Locks At Start', cfg.rules.trailingLockAtStart ? 'Yes' : 'No'],
    ['Daily Reset Basis', cfg.rules.dailyResetBasis],
    ['Daily Loss Action', cfg.rules.dailyLossAction],
    ['Daily Reset Time', `${cfg.rules.dailyResetTime} ${cfg.rules.tradingTimezone}`],
    ['Simulations', String(result.totalSimulations)],
    ['Seed', String(result.seedUsed)],
    ['Win Rate (%)', String(cfg.strategy.winRatePct)],
    ['Risk Per Trade (%)', String(cfg.strategy.riskPerTradePct)],
    ['Risk Reward', `1:${cfg.strategy.riskReward}`],
    ['Trades Per Day', String(cfg.strategy.tradesPerDay)],
    ['Risk Sizing Mode', cfg.strategy.riskSizingMode],
    [],
    ['SUMMARY METRICS'],
    ['Probability of Passing (%)', result.passProbabilityPct.toFixed(2)],
    ['Probability of Failing (%)', result.failProbabilityPct.toFixed(2)],
    ['Passed Count', String(result.passedCount)],
    ['Failed Count', String(result.failedCount)],
    ['Average Trades to Pass', result.avgTradesToPass.toFixed(2)],
    ['Median Trades to Pass', result.medianTradesToPass.toFixed(2)],
    ['Average Days to Pass', result.avgDaysToPass.toFixed(2)],
    ['Median Days to Pass', result.medianDaysToPass.toFixed(2)],
    ['Theoretical EV Per Trade (R)', result.expectedValuePerTradeR.toFixed(4)],
    ['Theoretical EV Per Trade ($)', result.expectedValuePerTradeDollar.toFixed(2)],
    ['Empirical EV Per Trade ($)', result.empiricalEvPerTradeDollar.toFixed(2)],
    ['Breakeven Win Rate (%)', result.breakevenWinRatePct.toFixed(2)],
    ['Kelly Fraction (%)', result.kellyFractionPct.toFixed(2)],
    ['Average Max Drawdown (%)', result.avgMaxDrawdownPct.toFixed(2)],
    ['95th Percentile Max Drawdown (%)', result.p95MaxDrawdownPct.toFixed(2)],
    ['Average Max Losing Streak', result.avgMaxLosingStreak.toFixed(2)],
    ['Overall Max Losing Streak', String(result.maxLosingStreakOverall)],
    ['Expected Final Balance ($)', result.expectedFinalBalance.toFixed(2)],
    ['Median Final Balance ($)', result.medianFinalBalance.toFixed(2)],
    ['Consistency Extended Runs', String(result.consistencyExtendedCount)],
    ['Daily Pause Triggers', String(result.totalDailyPauses)],
    [],
    ['STAGE BREAKDOWN'],
    ['Stage', 'Target %', 'Daily DD %', 'Max DD %', 'Min Days', 'Reached', 'Passed', 'Reach %', 'Conditional Pass %', 'Overall Pass %', 'Avg Days'],
    ...result.stageOutcomes.map((s) => {
      const stageCfg = cfg.rules.stages[s.stageIndex];
      return [
        s.stageName,
        String(stageCfg?.profitTargetPct ?? 0),
        String(stageCfg?.dailyDrawdownPct ?? 0),
        String(stageCfg?.maxDrawdownPct ?? 0),
        String(stageCfg?.minTradingDays ?? 0),
        String(s.reachedCount),
        String(s.passedCount),
        s.reachRatePct.toFixed(2),
        s.passRateConditionalPct.toFixed(2),
        s.passRateFromStartPct.toFixed(2),
        s.avgDaysToPass.toFixed(2),
      ];
    }),
    [],
    ['FAILURE REASONS'],
    ['Daily Drawdown Breach', String(result.failureBreakdown.daily_drawdown)],
    ['Max Drawdown Breach', String(result.failureBreakdown.max_drawdown)],
    ['Max Trading Days Exceeded', String(result.failureBreakdown.max_days)],
    ['Horizon Timeout (No Target Hit)', String(result.failureBreakdown.horizon_timeout)],
    [],
    ['DAILY EQUITY PROGRESSION (PERCENTILES)'],
    ['Day', 'P10 ($)', 'P25 ($)', 'Median P50 ($)', 'P75 ($)', 'P90 ($)', 'Avg Pass ($)', 'Avg Fail ($)'],
    ...result.dailyBands.map((b) => [
      String(b.day),
      b.p10.toFixed(2),
      b.p25.toFixed(2),
      b.p50.toFixed(2),
      b.p75.toFixed(2),
      b.p90.toFixed(2),
      b.avgPass !== null ? b.avgPass.toFixed(2) : '',
      b.avgFail !== null ? b.avgFail.toFixed(2) : '',
    ]),
  ];

  return rows
    .map((line) =>
      line
        .map((cell) => {
          const escaped = String(cell).replace(/"/g, '""');
          return /[",\n]/.test(escaped) ? `"${escaped}"` : escaped;
        })
        .join(',')
    )
    .join('\n');
}

export function triggerCsvDownload(result: SimulationResult): void {
  const csv = buildSimulationCsv(result);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const slug = `${result.configSnapshot.firmName}-${result.configSnapshot.programName}`
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-');
  a.href = url;
  a.download = `chartvex-${slug}-${result.totalSimulations}-runs.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/**
 * Generates a crisp institutional PDF report using jsPDF (100% client-side, zero API cost).
 */
export function exportSimulationPdf(result: SimulationResult): void {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const cfg = result.configSnapshot;
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 42;
  let y = 46;

  // Brand header
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.setTextColor(17, 24, 39);
  doc.text('CHARTVEX FUNDED LAB', margin, y);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(107, 114, 128);
  doc.text(
    `Monte Carlo Challenge Report  ·  ${new Date().toLocaleDateString('en-US')}  ·  Seed ${result.seedUsed}`,
    margin,
    y + 16
  );

  y += 30;
  doc.setDrawColor(226, 229, 234);
  doc.line(margin, y, pageWidth - margin, y);
  y += 22;

  // Scenario header
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(17, 24, 39);
  doc.text(`${cfg.firmName} — ${cfg.programName}`, margin, y);
  y += 16;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(75, 85, 99);
  doc.text(
    `Account: ${formatCurrency(cfg.accountSize)}  ·  Type: ${cfg.rules.challengeType.toUpperCase()}  ·  DD: ${cfg.rules.drawdownType} (${cfg.rules.drawdownBasis})  ·  Runs: ${result.totalSimulations.toLocaleString()}  ·  Status: ${cfg.verificationStatus}`,
    margin,
    y
  );
  y += 24;

  // KPI cards grid (2x3)
  const kpis: [string, string, [number, number, number]][] = [
    ['Probability of Passing', formatPct(result.passProbabilityPct, 2), [21, 128, 61]],
    ['Probability of Failing', formatPct(result.failProbabilityPct, 2), [185, 28, 28]],
    ['Avg Days / Trades to Pass', `${formatNumber(result.avgDaysToPass, 1)}d / ${formatNumber(result.avgTradesToPass, 0)} trades`, [17, 24, 39]],
    ['EV Per Trade (Theoretical)', `${result.expectedValuePerTradeR >= 0 ? '+' : ''}${result.expectedValuePerTradeR.toFixed(3)}R (${formatCurrency(result.expectedValuePerTradeDollar)})`, result.expectedValuePerTradeR >= 0 ? [21, 128, 61] : [185, 28, 28]],
    ['Avg / P95 Max Drawdown', `${formatPct(result.avgMaxDrawdownPct, 2)} / ${formatPct(result.p95MaxDrawdownPct, 2)}`, [17, 24, 39]],
    ['Expected Final Balance', formatCurrency(result.expectedFinalBalance), [17, 24, 39]],
  ];

  const colW = (pageWidth - margin * 2 - 20) / 3;
  for (let i = 0; i < kpis.length; i++) {
    const col = i % 3;
    const row = Math.floor(i / 3);
    const x = margin + col * (colW + 10);
    const boxY = y + row * 54;
    doc.setFillColor(247, 248, 250);
    doc.setDrawColor(226, 229, 234);
    doc.roundedRect(x, boxY, colW, 44, 4, 4, 'FD');
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(107, 114, 128);
    doc.text(kpis[i][0], x + 10, boxY + 16);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(...kpis[i][2]);
    doc.text(kpis[i][1], x + 10, boxY + 34);
  }
  y += 126;

  // Trading strategy section
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(17, 24, 39);
  doc.text('Trading Strategy Parameters', margin, y);
  y += 16;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(55, 65, 81);
  const stratLines = [
    `Win Rate: ${cfg.strategy.winRatePct}%   ·   Breakeven Win Rate: ${result.breakevenWinRatePct.toFixed(1)}%   ·   Kelly Criterion: ${result.kellyFractionPct.toFixed(1)}%`,
    `Risk Per Trade: ${cfg.strategy.riskPerTradePct}% (${cfg.strategy.riskSizingMode})   ·   Risk-Reward: 1:${cfg.strategy.riskReward}   ·   Trades/Day: ${cfg.strategy.tradesPerDay}`,
    `Avg Max Losing Streak: ${result.avgMaxLosingStreak.toFixed(1)}   ·   Worst Simulated Losing Streak: ${result.maxLosingStreakOverall}`,
    `Consistency-Extended Runs: ${result.consistencyExtendedCount}   ·   Daily Pause Events: ${result.totalDailyPauses}`,
  ];
  for (const line of stratLines) {
    doc.text(line, margin, y);
    y += 15;
  }
  y += 10;

  // Stage outcomes table
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(17, 24, 39);
  doc.text('Multi-Stage Progression', margin, y);
  y += 16;

  doc.setFillColor(241, 243, 246);
  doc.rect(margin, y - 10, pageWidth - margin * 2, 18, 'F');
  doc.setFontSize(8.5);
  doc.setTextColor(75, 85, 99);
  doc.text('Stage', margin + 6, y + 2);
  doc.text('Target', margin + 150, y + 2);
  doc.text('Daily/Max DD', margin + 205, y + 2);
  doc.text('Reach %', margin + 295, y + 2);
  doc.text('Cond. Pass %', margin + 355, y + 2);
  doc.text('Overall Pass %', margin + 435, y + 2);
  y += 18;

  doc.setFont('helvetica', 'normal');
  doc.setTextColor(17, 24, 39);
  for (const s of result.stageOutcomes) {
    const st = cfg.rules.stages[s.stageIndex];
    doc.text(s.stageName, margin + 6, y);
    doc.text(`${st.profitTargetPct}%`, margin + 150, y);
    doc.text(`${st.dailyDrawdownPct}% / ${st.maxDrawdownPct}%`, margin + 205, y);
    doc.text(formatPct(s.reachRatePct, 1), margin + 295, y);
    doc.text(formatPct(s.passRateConditionalPct, 1), margin + 355, y);
    doc.text(formatPct(s.passRateFromStartPct, 1), margin + 435, y);
    y += 16;
  }

  y += 10;
  // Failure breakdown
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('Failure Reason Breakdown', margin, y);
  y += 16;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(75, 85, 99);
  const f = result.failureBreakdown;
  doc.text(
    `Daily Drawdown: ${f.daily_drawdown} (${((f.daily_drawdown / result.totalSimulations) * 100).toFixed(1)}%)   ·   Max Drawdown: ${f.max_drawdown} (${((f.max_drawdown / result.totalSimulations) * 100).toFixed(1)}%)`,
    margin,
    y
  );
  y += 15;
  doc.text(
    `Max Trading Days: ${f.max_days} (${((f.max_days / result.totalSimulations) * 100).toFixed(1)}%)   ·   Horizon Timeout: ${f.horizon_timeout} (${((f.horizon_timeout / result.totalSimulations) * 100).toFixed(1)}%)`,
    margin,
    y
  );

  // Sample equity curve mini vector chart
  y += 28;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(17, 24, 39);
  doc.text('Median Equity Progression (P10 / P50 / P90)', margin, y);
  y += 12;

  const chartX = margin;
  const chartY = y;
  const chartW = pageWidth - margin * 2;
  const chartH = 140;
  doc.setFillColor(250, 251, 252);
  doc.setDrawColor(226, 229, 234);
  doc.rect(chartX, chartY, chartW, chartH, 'FD');

  const bands = result.dailyBands;
  if (bands.length > 1) {
    let minV = Infinity;
    let maxV = -Infinity;
    for (const b of bands) {
      if (b.p10 < minV) minV = b.p10;
      if (b.p90 > maxV) maxV = b.p90;
    }
    if (minV === maxV) maxV = minV + 100;
    const toX = (idx: number) => chartX + (idx / (bands.length - 1)) * chartW;
    const toY = (val: number) => chartY + chartH - ((val - minV) / (maxV - minV)) * (chartH - 16) - 8;

    const drawSeries = (getter: (b: (typeof bands)[number]) => number, color: [number, number, number], width: number) => {
      doc.setDrawColor(...color);
      doc.setLineWidth(width);
      for (let i = 1; i < bands.length; i++) {
        doc.line(toX(i - 1), toY(getter(bands[i - 1])), toX(i), toY(getter(bands[i])));
      }
    };

    drawSeries((b) => b.p90, [21, 128, 61], 1.1);
    drawSeries((b) => b.p50, [17, 24, 39], 1.6);
    drawSeries((b) => b.p10, [185, 28, 28], 1.1);

    doc.setFontSize(8);
    doc.setTextColor(107, 114, 128);
    doc.text(formatCurrency(maxV), chartX + 6, chartY + 12);
    doc.text(formatCurrency(minV), chartX + 6, chartY + chartH - 6);
  }

  y = chartY + chartH + 26;
  doc.setDrawColor(226, 229, 234);
  doc.line(margin, y, pageWidth - margin, y);
  y += 16;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(107, 114, 128);
  const disclaimer =
    'Disclosure: Results represent estimated probabilities generated from an independent-trade Bernoulli Monte Carlo model using user-supplied assumptions. They do not account for spread widening, slippage, psychological fatigue, regime shifts, or unverified broker execution rules. This report is strictly for educational risk modeling and does not guarantee funded evaluation outcomes.';
  const wrapped = doc.splitTextToSize(disclaimer, pageWidth - margin * 2);
  doc.text(wrapped, margin, y);

  const slug = `${cfg.firmName}-${cfg.programName}`.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  doc.save(`chartvex-${slug}.pdf`);
}

/**
 * URL-safe config serialization for shareable simulation links.
 */
export function encodeConfigToHash(config: SimulationConfig): string {
  const json = JSON.stringify(config);
  const bytes = new TextEncoder().encode(json);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function decodeConfigFromHash(hashValue: string): SimulationConfig | null {
  try {
    const padded = hashValue.replace(/-/g, '+').replace(/_/g, '/');
    const padLen = (4 - (padded.length % 4)) % 4;
    const base64 = padded + '='.repeat(padLen);
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    const parsed = JSON.parse(new TextDecoder().decode(bytes));
    if (
      parsed &&
      typeof parsed.firmName === 'string' &&
      parsed.rules &&
      Array.isArray(parsed.rules.stages) &&
      parsed.strategy
    ) {
      return parsed as SimulationConfig;
    }
    return null;
  } catch {
    return null;
  }
}
