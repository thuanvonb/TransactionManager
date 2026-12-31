import { describe, expect, it } from 'vitest';
import { statistics } from './statistics';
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

describe('statistics by year', () => {
  const stats = statistics(rows, reasons, 'year', '2026-03-15');

  it('totals each year, newest first, without savings transfers', () => {
    expect(stats.net.map((r) => [r.key, r.income, r.expenses, r.net])).toEqual([
      ['2026', 700, 1000, -300],
      ['2025', 1000, 100, 900],
    ]);
    expect(stats.netTotal).toEqual({ income: 1700, expenses: 1100, net: 600 });
  });

  it('averages over recorded months, leaving upcoming ones out', () => {
    expect(stats.averages.map((r) => [r.key, r.count, r.expenses])).toEqual([['2026', 2, 500], ['2025', 1, 100]]);
    expect(stats.averageTotal.income).toBeCloseTo(1000 / 3);
  });

  it('lists reasons by the latest year, with empty columns for missing years', () => {
    expect(stats.columns).toEqual([null, '2025', '2026']);
    expect(stats.expenses.rows).toEqual([
      { label: 'Food', values: [null, 100, 250] },
      { label: 'Rent', values: [null, 0, 250] },
    ]);
    expect(stats.expenses.totals).toEqual([null, 100, 500]);
  });
});

describe('statistics by month', () => {
  const stats = statistics(rows, reasons, 'month', '2026-03-15');

  it('marks months still to come', () => {
    expect(stats.net.map((r) => [r.key, r.upcoming])).toEqual([
      ['2026-04', true], ['2026-02', false], ['2026-01', false], ['2025-12', false],
    ]);
  });

  it('averages each calendar month across years', () => {
    expect(stats.averages.map((r) => [r.key, r.count])).toEqual([['01', 1], ['02', 1], ['12', 1]]);
    expect(stats.columns).toHaveLength(12);
    expect(stats.expenses.rows[0].label).toBe('Food');
    expect(stats.income.totals[11]).toBe(1000);
    expect(stats.income.totals[5]).toBeNull();
  });
});

it('copes with no transactions', () => {
  const stats = statistics([], reasons, 'year', '2026-03-15');
  expect(stats.net).toEqual([]);
  expect(stats.netTotal).toEqual({ income: 0, expenses: 0, net: 0 });
});
