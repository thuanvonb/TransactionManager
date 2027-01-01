import { describe, expect, it } from 'vitest';
import { statistics, type PeriodRow } from './statistics';
import type { Reason, Transaction } from './types';

let id = 0;
const txn = (date: string, change: number, reasonId: number | null = 1, kind: Transaction['kind'] = 'normal') => ({
  id: ++id, date, change, reasonId, kind, description: '',
});
const reasons: Reason[] = [{ id: 1, label: 'Salary' }, { id: 2, label: 'Food' }, { id: 3, label: 'Rent' }];
const rows = [
  txn('2025-11-28', 1000), // counts toward December
  txn('2025-12-03', -100, 2),
  txn('2026-01-05', -300, 2),
  txn('2026-01-06', -500, 3),
  txn('2026-02-01', -200, 2),
  txn('2026-02-02', -9999, null, 'savings_transfer'),
  txn('2026-03-28', 700), // April, which is still to come in March
];

const by = (row: PeriodRow) => [row.key, row.amounts?.income, row.amounts?.expenses, row.amounts?.net];

describe('statistics by year', () => {
  const sums = statistics(rows, reasons, 'year', 'sum', '2026-03-15');
  const averages = statistics(rows, reasons, 'year', 'average', '2026-03-15');

  it('adds up each year, newest first, without savings transfers or upcoming months', () => {
    expect(sums.net.map(by)).toEqual([['2026', 0, 1000, -1000], ['2025', 1000, 100, 900]]);
    expect(sums.netTotal).toEqual({ income: 1000, expenses: 1100, net: -100 });
  });

  it('averages over recorded months, leaving upcoming ones out', () => {
    expect(averages.net.map((r) => [r.key, r.partial, r.amounts?.expenses])).toEqual([['2026', 2, 500], ['2025', 1, 100]]);
    expect(averages.netTotal.income).toBeCloseTo(1000 / 3);
  });

  it('lists reasons by the latest year, with empty columns for missing years', () => {
    expect(sums.columns).toEqual([null, '2025', '2026']);
    expect(sums.expenses.rows).toEqual([
      { label: 'Food', values: [null, 100, 500], change: null },
      { label: 'Rent', values: [null, 0, 500], change: null },
    ]);
    expect(averages.expenses.totals).toEqual([null, 100, 500]);
  });
});

describe('yearly change', () => {
  const history = [
    txn('2025-02-01', -100, 2), // history starts in February
    txn('2025-03-01', -100, 2),
    txn('2025-12-01', -900, 2), // no 2026 counterpart yet
    txn('2026-01-01', -700, 2),
    txn('2026-02-01', -150, 2),
    txn('2026-03-01', -999, 2), // the current month is not finished
  ];

  it('compares the same finished months of the last two years', () => {
    for (const agg of ['sum', 'average'] as const) {
      const stats = statistics(history, reasons, 'year', agg, '2026-03-15');
      expect(stats.compared).toEqual(['02', '02']);
      expect(stats.expenses.rows[0].change).toBe(50);
      expect(stats.expenses.totalChange).toBe(50);
    }
  });

  it('has nothing to compare in January', () => {
    const stats = statistics(history, reasons, 'year', 'sum', '2026-01-20');
    expect(stats.compared).toBeNull();
    expect(stats.expenses.totalChange).toBeNull();
  });
});

describe('statistics by month', () => {
  const sums = statistics(rows, reasons, 'month', 'sum', '2026-03-15');
  const averages = statistics(rows, reasons, 'month', 'average', '2026-03-15');

  it('marks months still to come in the sums', () => {
    expect(sums.net.map((r) => [r.key, r.upcoming])).toEqual([
      ['2026-04', true], ['2026-02', false], ['2026-01', false], ['2025-12', false],
    ]);
    expect(sums.net[0].amounts?.income).toBe(700);
    expect(sums.netTotal.income).toBe(1000);
  });

  it('averages each calendar month over the years that have it', () => {
    expect(averages.net.map((r) => [r.key, r.years])).toEqual([['01', 1], ['02', 1], ['12', 1]]);
    const twice = [txn('2025-01-05', -100, 2), txn('2026-01-05', -300, 2)];
    const net = statistics(twice, reasons, 'month', 'average', '2026-03-15').net;
    expect(net.map((r) => [r.key, r.years, r.amounts?.expenses])).toEqual([['01', 2, 200]]);
  });

  it('adds or averages each calendar month across years', () => {
    const twice = [txn('2025-01-05', -100, 2), txn('2026-01-05', -300, 2)];
    expect(statistics(twice, reasons, 'month', 'sum', '2026-03-15').expenses.totals[0]).toBe(400);
    expect(statistics(twice, reasons, 'month', 'average', '2026-03-15').expenses.totals[0]).toBe(200);
    expect(sums.columns).toHaveLength(12);
    expect(sums.income.totals[11]).toBe(1000);
    expect(averages.income.totals[5]).toBeNull();
  });
});

it('copes with no transactions', () => {
  const stats = statistics([], reasons, 'year', 'average', '2026-03-15');
  expect(stats.net).toEqual([]);
  expect(stats.netTotal).toEqual({ income: 0, expenses: 0, net: 0 });
});
