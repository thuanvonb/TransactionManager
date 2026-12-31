/** Totals and averages over all recorded history, by year or by calendar month. */
import { incomeMonth, monthOf } from './dates';
import { cashFlows, reasonName } from './ledger';
import type { Reason, Transaction } from './types';

export type StatsMode = 'year' | 'month';

export interface Amounts {
  income: number;
  expenses: number;
  net: number;
}

export interface PeriodRow extends Amounts {
  /** A year (YYYY), a month (YYYY-MM), or a calendar month number (01 to 12). */
  key: string;
  /** How many months (for a year) or years (for a calendar month) the row averages. */
  count: number;
  upcoming: boolean;
}

export interface ReasonRow {
  label: string;
  /** null where no month falls in the column. */
  values: (number | null)[];
}

export interface ReasonGrid {
  rows: ReasonRow[];
  totals: (number | null)[];
}

export interface Statistics {
  net: PeriodRow[];
  netTotal: Amounts;
  averages: PeriodRow[];
  averageTotal: Amounts;
  /** The reason tables' columns: the last three years (null when there are fewer), or 01 to 12. */
  columns: (string | null)[];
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
  today: string,
): Statistics {
  const entries: Entry[] = cashFlows(transactions).map((t) => ({
    month: t.change > 0 ? incomeMonth(t.date) : monthOf(t.date),
    income: t.change > 0,
    amount: Math.abs(t.change),
    label: reasonName(t, reasons),
  }));
  const current = monthOf(today);
  const months = [...new Set(entries.map((e) => e.month))].sort();
  /** Upcoming months are left out of every average. */
  const done = months.filter((m) => m <= current);
  const doneEntries = entries.filter((e) => e.month <= current);
  const years = [...new Set(months.map((m) => m.slice(0, 4)))];
  const doneYears = [...new Set(done.map((m) => m.slice(0, 4)))];
  const within = (keys: string[]) => {
    const wanted = new Set(keys);
    return entries.filter((e) => wanted.has(e.month));
  };
  const row = (key: string, keys: string[], divisor: number, count: number): PeriodRow => ({
    key,
    count,
    upcoming: keys.every((m) => m > current),
    ...amounts(within(keys), divisor),
  });

  const net = (mode === 'year' ? years : months)
    .map((key) => {
      const keys = mode === 'year' ? months.filter((m) => m.startsWith(key)) : [key];
      return row(key, keys, 1, keys.length);
    })
    .reverse();

  const averages =
    mode === 'year'
      ? doneYears
          .map((year) => {
            const keys = done.filter((m) => m.startsWith(year));
            return row(year, keys, keys.length, keys.length);
          })
          .reverse()
      : CALENDAR.map((number) => ({ number, keys: done.filter((m) => m.slice(5, 7) === number) }))
          .filter(({ keys }) => keys.length > 0)
          .map(({ number, keys }) => row(number, keys, keys.length, keys.length));

  const lastYears: (string | null)[] = doneYears.slice(-3);
  while (lastYears.length < 3) lastYears.unshift(null);
  const columns = mode === 'year' ? lastYears : CALENDAR;
  const columnMonths = columns.map((column) =>
    done.filter((m) => column !== null && (mode === 'year' ? m.startsWith(column) : m.slice(5, 7) === column)),
  );

  const grid = (income: boolean): ReasonGrid => {
    const mine = doneEntries.filter((e) => e.income === income);
    const average = (list: Entry[], keys: string[]) => {
      if (!keys.length) return null;
      const wanted = new Set(keys);
      return list.reduce((sum, e) => (wanted.has(e.month) ? sum + e.amount : sum), 0) / keys.length;
    };
    const rows = [...new Set(mine.map((e) => e.label))].map((label) => {
      const list = mine.filter((e) => e.label === label);
      const values = columnMonths.map((keys) => average(list, keys));
      // Largest first: in the latest year, or over everything.
      const order = (mode === 'year' ? values[values.length - 1] : average(list, done)) ?? 0;
      return { label, values, order };
    });
    rows.sort((a, b) => b.order - a.order);
    return {
      rows: rows.map(({ label, values }) => ({ label, values })),
      totals: columnMonths.map((keys) => average(mine, keys)),
    };
  };

  return {
    net,
    netTotal: amounts(entries, 1),
    averages,
    averageTotal: amounts(doneEntries, done.length),
    columns,
    expenses: grid(false),
    income: grid(true),
  };
}
