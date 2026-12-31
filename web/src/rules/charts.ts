import { addDays, incomeMonth, monthOf } from './dates';
import { cashFlows, reasonName } from './ledger';
import type { Reason, SavingAccount, Transaction } from './types';

export interface Range {
  from: string;
  to: string;
}

const inRange = (transactions: Transaction[], { from, to }: Range) =>
  transactions.filter((t) => t.date >= from && t.date <= to);

export function defaultRange(transactions: Transaction[], today: string): Range {
  const from = transactions.reduce((earliest, t) => (t.date < earliest ? t.date : earliest), today);
  return { from, to: today };
}

export interface BalancePoint {
  date: string;
  balance: number;
  netWorth: number;
}

/** One point per day. Interest is only known as of today, so it is added to today alone. */
export function balanceSeries(
  startingBalance: number,
  transactions: Transaction[],
  accounts: SavingAccount[],
  range: Range,
  today: string,
): BalancePoint[] {
  let running = startingBalance;
  const perDay = new Map<string, number>();
  for (const t of transactions) {
    if (t.date < range.from) running += t.change;
    else perDay.set(t.date, (perDay.get(t.date) ?? 0) + t.change);
  }
  const points: BalancePoint[] = [];
  for (let date = range.from; date <= range.to; date = addDays(date, 1)) {
    running += perDay.get(date) ?? 0;
    const held = accounts
      .filter((a) => a.openedDate <= date && (a.closedDate === null || date < a.closedDate))
      .reduce((sum, a) => sum + a.principal + (date === today ? a.interest : 0), 0);
    points.push({ date, balance: running, netWorth: running + held });
  }
  return points;
}

export interface ReasonSpend {
  label: string;
  total: number;
  share: number;
}

const expensesIn = (transactions: Transaction[], range: Range) =>
  cashFlows(inRange(transactions, range)).filter((t) => t.change < 0);

/** Largest first. */
export function spendingByReason(transactions: Transaction[], reasons: Reason[], range: Range): ReasonSpend[] {
  const totals = new Map<string, number>();
  for (const t of expensesIn(transactions, range)) {
    const label = reasonName(t, reasons);
    totals.set(label, (totals.get(label) ?? 0) - t.change);
  }
  const all = [...totals.values()].reduce((sum, v) => sum + v, 0);
  return [...totals]
    .map(([label, total]) => ({ label, total, share: total / all }))
    .sort((a, b) => b.total - a.total);
}

export interface MonthFlow {
  month: string;
  income: number;
  expenses: number;
  net: number;
}

/** Feeds both the income-vs-expenses and the net cash flow charts. */
export function monthlyFlows(transactions: Transaction[], range: Range): MonthFlow[] {
  const months = new Map<string, MonthFlow>();
  for (const t of cashFlows(inRange(transactions, range))) {
    const month = t.change > 0 ? incomeMonth(t.date) : monthOf(t.date);
    const flow = months.get(month) ?? { month, income: 0, expenses: 0, net: 0 };
    if (t.change > 0) flow.income += t.change;
    else flow.expenses -= t.change;
    flow.net = flow.income - flow.expenses;
    months.set(month, flow);
  }
  return [...months.values()].sort((a, b) => a.month.localeCompare(b.month));
}

export interface Trend {
  months: string[];
  series: { label: string; values: number[] }[];
}

const TREND_LINES = 5;

/** Monthly spending of the top reasons, with the rest summed as "Other". */
export function spendingTrend(transactions: Transaction[], reasons: Reason[], range: Range): Trend {
  const expenses = expensesIn(transactions, range);
  const months = [...new Set(expenses.map((t) => monthOf(t.date)))].sort();
  const top = spendingByReason(transactions, reasons, range).slice(0, TREND_LINES).map((r) => r.label);
  const valuesFor = (matches: (label: string) => boolean) =>
    months.map((month) =>
      expenses
        .filter((t) => monthOf(t.date) === month && matches(reasonName(t, reasons)))
        .reduce((sum, t) => sum - t.change, 0),
    );
  const series = top.map((label) => ({ label, values: valuesFor((other) => other === label) }));
  if (expenses.some((t) => !top.includes(reasonName(t, reasons)))) {
    series.push({ label: 'Other', values: valuesFor((label) => !top.includes(label)) });
  }
  return { months, series };
}
