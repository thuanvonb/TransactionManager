/** Sums or averages over all recorded history, by year or by month. */
import { incomeMonth, monthOf } from './dates';
import { cashFlows, reasonName } from './ledger';
import type { Reason, Transaction } from './types';

export type StatsMode = 'year' | 'month';
export type StatsAgg = 'sum' | 'average';

export interface Amounts {
  income: number;
  expenses: number;
  net: number;
}

export interface PeriodRow {
  /** A year (YYYY), a month (YYYY-MM), or in the monthly average a calendar month (01 to 12). */
  key: string;
  upcoming: boolean;
  /** How many months a yearly average covers, when that is less than 12. */
  partial: number | null;
  /** How many years a calendar month is averaged over. */
  years: number | null;
  /** null in an average over nothing but upcoming months. */
  amounts: Amounts | null;
}

export interface ReasonRow {
  label: string;
  /** null where no month falls in the column. */
  values: (number | null)[];
  /** Percent change from the previous year over the compared months. */
  change: number | null;
}

export interface ReasonGrid {
  rows: ReasonRow[];
  totals: (number | null)[];
  totalChange: number | null;
}

export interface Statistics {
  net: PeriodRow[];
  /** The sum over everything, or the average month, both without upcoming months. */
  netTotal: Amounts;
  /** The reason tables' columns: the last three years (null when there are fewer), or 01 to 12. */
  columns: (string | null)[];
  /** The first and last month (01 to 12) that the yearly change compares. */
  compared: [string, string] | null;
  expenses: ReasonGrid;
  income: ReasonGrid;
}

interface Entry {
  month: string;
  income: boolean;
  amount: number;
  label: string;
}

const CALENDAR = Array.from({ length: 12 }, (_, i) => String(i + 1).padStart(2, '0'));

/** The sum over `entries`, divided by `divisor`. */
function amounts(entries: Entry[], divisor: number): Amounts {
  let income = 0;
  let expenses = 0;
  for (const entry of entries) {
    if (entry.income) income += entry.amount;
    else expenses += entry.amount;
  }
  const n = Math.max(1, divisor);
  return { income: income / n, expenses: expenses / n, net: (income - expenses) / n };
}

export function statistics(
  transactions: Transaction[],
  reasons: Reason[],
  mode: StatsMode,
  agg: StatsAgg,
  today: string,
): Statistics {
  const entries: Entry[] = cashFlows(transactions).map((t) => ({
    month: t.change > 0 ? incomeMonth(t.date) : monthOf(t.date),
    income: t.change > 0,
    amount: Math.abs(t.change),
    label: reasonName(t, reasons),
  }));
  const average = agg === 'average';
  const current = monthOf(today);
  const months = [...new Set(entries.map((e) => e.month))].sort();
  /** Upcoming months are counted nowhere. */
  const done = months.filter((m) => m <= current);
  const doneEntries = entries.filter((e) => e.month <= current);
  const years = [...new Set(months.map((m) => m.slice(0, 4)))];
  const doneYears = [...new Set(done.map((m) => m.slice(0, 4)))];
  const within = (keys: string[]) => {
    const wanted = new Set(keys);
    return entries.filter((e) => wanted.has(e.month));
  };

  // Each calendar month that has been recorded, averaged over the years that have it.
  const calendar = CALENDAR.flatMap((number): PeriodRow[] => {
    const keys = done.filter((m) => m.slice(5, 7) === number);
    if (!keys.length) return [];
    const row = { key: number, upcoming: false, partial: null, years: keys.length };
    return [{ ...row, amounts: amounts(within(keys), keys.length) }];
  });
  const periods = (mode === 'year' ? years : months)
    .map((key): PeriodRow => {
      const all = mode === 'year' ? months.filter((m) => m.startsWith(key)) : [key];
      const upcoming = all.every((m) => m > current);
      // An upcoming row still shows its own sum, but it is in no total.
      const keys = upcoming && !average ? all : all.filter((m) => m <= current);
      const perMonth = average && mode === 'year';
      return {
        key,
        upcoming,
        partial: perMonth && keys.length < 12 ? keys.length : null,
        years: null,
        amounts: keys.length ? amounts(within(keys), perMonth ? keys.length : 1) : null,
      };
    })
    .reverse();
  const net = mode === 'month' && average ? calendar : periods;

  const lastYears: (string | null)[] = doneYears.slice(-3);
  while (lastYears.length < 3) lastYears.unshift(null);
  const columns = mode === 'year' ? lastYears : CALENDAR;
  const columnMonths = columns.map((column) =>
    done.filter((m) => column !== null && (mode === 'year' ? m.startsWith(column) : m.slice(5, 7) === column)),
  );

  // Only months finished in the latest year, and recorded in the year before it too.
  const [previous, latest] = doneYears.slice(-2);
  const numbers = latest
    ? CALENDAR.filter((number) => {
        const month = `${latest}-${number}`;
        return month < current && done.includes(month) && done.includes(`${previous}-${number}`);
      })
    : [];

  const grid = (income: boolean): ReasonGrid => {
    const mine = doneEntries.filter((e) => e.income === income);
    const sum = (list: Entry[], keys: string[]) => {
      const wanted = new Set(keys);
      return list.reduce((total, e) => (wanted.has(e.month) ? total + e.amount : total), 0);
    };
    const value = (list: Entry[], keys: string[]) =>
      keys.length ? sum(list, keys) / (average ? keys.length : 1) : null;
    const change = (list: Entry[]) => {
      const total = (year: string) => sum(list, numbers.map((number) => `${year}-${number}`));
      const before = numbers.length ? total(previous) : 0;
      return before ? Math.round(((total(latest) - before) / before) * 100) : null;
    };
    const rows = [...new Set(mine.map((e) => e.label))].map((label) => {
      const list = mine.filter((e) => e.label === label);
      const values = columnMonths.map((keys) => value(list, keys));
      // Largest first: in the latest year, or over everything.
      const order = mode === 'year' ? (values[values.length - 1] ?? 0) : sum(list, done);
      return { label, values, change: change(list), order };
    });
    rows.sort((a, b) => b.order - a.order);
    return {
      rows: rows.map(({ label, values, change }) => ({ label, values, change })),
      totals: columnMonths.map((keys) => value(mine, keys)),
      totalChange: change(mine),
    };
  };

  return {
    net,
    netTotal: amounts(doneEntries, average ? done.length : 1),
    columns,
    compared: numbers.length ? [numbers[0], numbers[numbers.length - 1]] : null,
    expenses: grid(false),
    income: grid(true),
  };
}
