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

  it('adds up each year, newest first, without savings transfers', () => {
    expect(sums.net.map(by)).toEqual([['2026', 700, 1000, -300], ['2025', 1000, 100, 900]]);
    expect(sums.netTotal).toEqual({ income: 1700, expenses: 1100, net: 600 });
  });

  it('averages over recorded months, leaving upcoming ones out', () => {
    expect(averages.net.map((r) => [r.key, r.partial, r.amounts?.expenses])).toEqual([['2026', 2, 500], ['2025', 1, 100]]);
    expect(averages.netTotal.income).toBeCloseTo(1000 / 3);
  });

  it('lists reasons by the latest year, with empty columns for missing years', () => {
    expect(sums.columns).toEqual([null, '2025', '2026']);
    expect(sums.expenses.rows).toEqual([
      { label: 'Food', values: [null, 100, 500] },
      { label: 'Rent', values: [null, 0, 500] },
    ]);
    expect(averages.expenses.totals).toEqual([null, 100, 500]);
  });
});

describe('statistics by month', () => {
  const sums = statistics(rows, reasons, 'month', 'sum', '2026-03-15');
  const averages = statistics(rows, reasons, 'month', 'average', '2026-03-15');

  it('marks months still to come, and has no average for them', () => {
    expect(sums.net.map((r) => [r.key, r.upcoming])).toEqual([
      ['2026-04', true], ['2026-02', false], ['2026-01', false], ['2025-12', false],
    ]);
    expect(sums.net[0].amounts?.income).toBe(700);
    expect(averages.net[0].amounts).toBeNull();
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
