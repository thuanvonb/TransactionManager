import { describe, expect, it } from 'vitest';
import { balanceSeries, defaultRange, monthlyFlows, spendingByReason, spendingTrend } from './charts';
import { addMonths, incomeMonth, todayLocal } from './dates';
import { netFor, searchTransactions, suggestedType } from './ledger';
import { dueStatus } from './subscriptions';
import type { Reason, SavingAccount, Transaction } from './types';

let id = 0;
const txn = (date: string, change: number, reasonId: number | null = 1, kind: Transaction['kind'] = 'normal') => ({
  id: ++id,
  date,
  change,
  reasonId,
  kind,
  description: '',
});
const range = { from: '2026-01-01', to: '2026-12-31' };

describe('dates', () => {
  it('moves late-month income to the next month, across years too', () => {
    expect(incomeMonth('2026-03-24')).toBe('2026-03');
    expect(incomeMonth('2026-03-25')).toBe('2026-04');
    expect(incomeMonth('2026-12-25')).toBe('2027-01');
  });

  it('clamps to the end of the month', () => {
    expect(addMonths('2026-01-31', 1)).toBe('2026-02-28');
    expect(addMonths('2028-02-29', 12)).toBe('2029-02-28');
  });

  it('uses the local calendar day', () => {
    expect(todayLocal(new Date(2026, 0, 5, 0, 30))).toBe('2026-01-05');
  });
});

describe('ledger', () => {
  const rows = [
    txn('2026-11-28', 1000),
    txn('2026-12-02', -300, 2),
    txn('2026-12-03', -500, null, 'savings_transfer'),
    txn('2026-12-03', 40, null, 'savings_interest'),
  ];

  it('leaves savings transfers out of income and expenses, but counts interest', () => {
    expect(netFor(rows, '2026-12')).toEqual({ income: 1040, expenses: 300, net: 740 });
  });

  it('suggests the type from the reason’s history', () => {
    expect(suggestedType(1, rows)).toBe('Income');
    expect(suggestedType(2, rows)).toBe('Expense');
    expect(suggestedType(99, rows)).toBe('Expense');
  });

  it('searches names and filters by reason or savings kind', () => {
    const reasons: Reason[] = [{ id: 1, label: 'Salary' }, { id: 2, label: 'Food' }];
    expect(searchTransactions(rows, reasons, 'foo', null)).toHaveLength(1);
    expect(searchTransactions(rows, reasons, '', 1)).toHaveLength(1);
    expect(searchTransactions(rows, reasons, '', 'savings_transfer')).toHaveLength(1);
  });
});

describe('charts', () => {
  const reasons: Reason[] = [1, 2, 3, 4, 5, 6, 7].map((n) => ({ id: n, label: `R${n}` }));
  const spending = reasons.map((r) => txn('2026-05-10', -r.id * 10, r.id));

  it('ranks spending and gives shares', () => {
    const ranked = spendingByReason(spending, reasons, range);
    expect(ranked[0]).toEqual({ label: 'R7', total: 70, share: 0.25 });
  });

  it('keeps five trend lines and sums the rest', () => {
    const { series } = spendingTrend(spending, reasons, range);
    expect(series.map((s) => s.label)).toEqual(['R7', 'R6', 'R5', 'R4', 'R3', 'Other']);
    expect(series[5].values).toEqual([30]);
  });

  it('groups months with the income rule', () => {
    const flows = monthlyFlows([txn('2026-04-27', 500), txn('2026-05-02', -200)], range);
    expect(flows).toEqual([{ month: '2026-05', income: 500, expenses: 200, net: 300 }]);
  });

  it('adds held principal to net worth, and interest only today', () => {
    const account: SavingAccount = {
      id: 1, label: 'A', principal: 100, interest: 7, openedDate: '2026-01-02', dueDate: '2026-02-01',
      closedDate: null, closedHow: null, transferTxnId: 1,
    };
    const rows = [txn('2026-01-02', -100, null, 'savings_transfer')];
    const points = balanceSeries(1000, rows, [account], { from: '2026-01-01', to: '2026-01-03' }, '2026-01-03');
    expect(points.map((p) => [p.balance, p.netWorth])).toEqual([[1000, 1000], [900, 1000], [900, 1007]]);
  });

  it('starts at the earliest transaction', () => {
    expect(defaultRange([txn('2025-03-04', 1), txn('2026-01-01', 1)], '2026-12-31').from).toBe('2025-03-04');
  });
});

describe('subscriptions', () => {
  it('reports how close a payment is', () => {
    expect(dueStatus('2026-12-28', '2026-12-31')).toEqual({ state: 'overdue', days: -3 });
    expect(dueStatus('2027-01-07', '2026-12-31')).toEqual({ state: 'soon', days: 7 });
    expect(dueStatus('2027-01-08', '2026-12-31').state).toBe('later');
  });
});
