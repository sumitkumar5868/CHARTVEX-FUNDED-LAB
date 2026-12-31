export interface MetricEducation {
  id: string;
  title: string;
  short: string;
  formula?: string;
  interpretation: string;
}

export const METRIC_EDUCATION: Record<string, MetricEducation> = {
  passProbability: {
    id: 'passProbability',
    title: 'Probability of Passing',
    short: 'Share of independent simulated runs that satisfy every stage condition without breaching any loss limit.',
    formula: 'P(pass) = Passed Runs / Total Simulations',
    interpretation:
      'Because prop evaluations are asymmetric (strict downside floor, multi-stage profit target), even positive-expectancy strategies can fail frequently if risk per trade is too high relative to max drawdown.',
  },
  expectedValue: {
    id: 'expectedValue',
    title: 'Expected Value (EV) Per Trade',
    short: 'Average profit or loss per trade measured in R-multiples (units of risk) or dollars.',
    formula: 'EV(R) = (Win Rate × Reward/Risk) − (Loss Rate × 1)',
    interpretation:
      'Positive EV is necessary for long-term edge, though in a short evaluation window variance and risk sizing often matter just as much as EV.',
  },
  avgMaxDrawdown: {
    id: 'avgMaxDrawdown',
    title: 'Average Maximum Drawdown',
    short: 'Mean peak-to-trough percentage drop recorded across all simulated evaluation runs.',
    formula: 'DD% = (Peak − Trough) / Peak × 100',
    interpretation:
      'Check the 95th percentile drawdown alongside the mean to understand tail-risk exposure near the firm’s breach floor.',
  },
  staticVsTrailing: {
    id: 'staticVsTrailing',
    title: 'Static vs. Trailing Drawdown',
    short: 'Static keeps your loss floor fixed from the starting balance. Trailing raises the floor as your account sets new highs.',
    interpretation:
      'Trailing drawdown materially lowers pass probability for volatile high-R:R strategies because open or closed profits shrink your available risk buffer unless it locks at the initial balance.',
  },
  equityVsBalance: {
    id: 'equityVsBalance',
    title: 'Equity vs. Balance Drawdown',
    short: 'Equity checks include unrealized floating P&L during open trades. Balance checks evaluate only closed trade results.',
    interpretation:
      'Equity-based rules are stricter; enabling intraday adverse excursion in Advanced Settings models floating dips before trades resolve.',
  },
  dailyReset: {
    id: 'dailyReset',
    title: 'Daily Loss Reset Basis',
    short: 'Determines the reference anchor for your daily permitted loss at the broker rollover time.',
    interpretation:
      'Common firm conventions: fixed % of initial balance subtracted from day-start balance (FTMO), higher of day-start balance or equity (FundingPips/The5ers), or day-start balance only (Alpha Pro).',
  },
  consistencyRule: {
    id: 'consistencyRule',
    title: 'Consistency Rule',
    short: 'Caps how much of your total stage profit can come from your single best trading day.',
    formula: 'Best Day Profit / Total Stage Profit ≤ Cap %',
    interpretation:
      'Exceeding the cap does not fail your account in this engine — instead, you must continue trading to dilute your best day, increasing exposure to drawdowns and extra trading days.',
  },
  maxLosingStreak: {
    id: 'maxLosingStreak',
    title: 'Maximum Losing Streak',
    short: 'Longest consecutive series of losing trades observed in a run (and overall worst across all simulations).',
    interpretation:
      'Even a 50% win-rate system routinely encounters 7–10 consecutive losses over thousands of trials. Keep risk per trade low enough that your max drawdown survives realistic losing runs.',
  },
  kelly: {
    id: 'kelly',
    title: 'Kelly Fraction',
    short: 'Theoretical stake size maximizing long-run compounding growth for an uncapped bankroll.',
    formula: 'f* = p − (1 − p) / R',
    interpretation:
      'Prop firm evaluations have tight drawdown floors, so full Kelly is far too aggressive. Traders typically risk a tiny fraction (1/10th to 1/20th of Kelly) to survive variance.',
  },
  breakevenWinRate: {
    id: 'breakevenWinRate',
    title: 'Breakeven Win Rate',
    short: 'Minimum win rate needed for zero expectancy at your selected risk-to-reward ratio.',
    formula: 'p_BE = 1 / (1 + R)',
    interpretation:
      'For example, a 1:2 risk-to-reward system breaks even at 33.3% win rate before spreads and commissions.',
  },
};

export const ASSUMPTIONS_AND_LIMITATIONS = [
  {
    title: 'Independent Bernoulli Trials',
    detail:
      'Each trade wins with fixed probability p and loses with probability 1 − p, independent of prior trades. Real markets exhibit volatility clustering, serial correlation, and regime shifts.',
  },
  {
    title: 'Fixed Payoff Ratio',
    detail:
      'Wins realize +R × Risk and losses realize −1 × Risk. Partial take-profits, trailing stops, breakeven exits, spreads, commissions, and swap fees are not explicitly deducted unless factored into your win rate or R:R.',
  },
  {
    title: 'Estimated Probabilities ≠ Guarantees',
    detail:
      'Monte Carlo outputs quantify statistical outcomes strictly conditional on your supplied strategy inputs and rule model. A 70% pass rate still implies a 30% chance of failure purely from variance.',
  },
  {
    title: 'Rule Verification Boundaries',
    detail:
      'Prop firms periodically update evaluation objectives, funded-stage news caps, consistency clauses, and floating loss rules. Always confirm directly with the firm’s official documentation before purchasing an evaluation.',
  },
  {
    title: 'Intraday Execution & Psychology',
    detail:
      'Default simulations evaluate trades sequentially at stop/target resolution. Real traders face slippage during high-impact news, spread widening at rollover, and emotional risk drift during losing streaks.',
  },
];
