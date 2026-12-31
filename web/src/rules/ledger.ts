import { incomeMonth, monthOf } from './dates';
import type { Reason, SavingAccount, Transaction } from './types';

export const sumChanges = (transactions: Transaction[]) => transactions.reduce((sum, t) => sum + t.change, 0);

export const balance = (startingBalance: number, transactions: Transaction[]) =>
  startingBalance + sumChanges(transactions);

/** Money moved to or from savings is neither income nor an expense. */
export const cashFlows = (transactions: Transaction[]) => transactions.filter((t) => t.kind !== 'savings_transfer');

export const openAccounts = (accounts: SavingAccount[]) => accounts.filter((a) => a.closedDate === null);

export const savedTotal = (accounts: SavingAccount[]) =>
  openAccounts(accounts).reduce((sum, a) => sum + a.principal + a.interest, 0);

export interface NetSummary {
  income: number;
  expenses: number;
  net: number;
}

/** `period` is a month (YYYY-MM) or a year (YYYY). */
export function netFor(transactions: Transaction[], period: string): NetSummary {
  let income = 0;
  let expenses = 0;
  for (const t of cashFlows(transactions)) {
    if (t.change > 0 && incomeMonth(t.date).startsWith(period)) income += t.change;
    if (t.change < 0 && monthOf(t.date).startsWith(period)) expenses -= t.change;
  }
  return { income, expenses, net: income - expenses };
}

export function reasonName(transaction: Pick<Transaction, 'kind' | 'reasonId'>, reasons: Reason[]): string {
  if (transaction.kind === 'savings_transfer') return 'Savings transfer';
  if (transaction.kind === 'savings_interest') return 'Savings interest';
  return reasons.find((r) => r.id === transaction.reasonId)?.label ?? 'Unknown';
}

/** Income when this reason's past transactions average above zero, otherwise Expense. */
export function suggestedType(reasonId: number, transactions: Transaction[]): 'Income' | 'Expense' {
  return sumChanges(transactions.filter((t) => t.reasonId === reasonId)) > 0 ? 'Income' : 'Expense';
}

export const newestFirst = (transactions: Transaction[]) =>
  [...transactions].sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id);

/** `filter` is a reason id, a savings kind, or null for everything. */
export function searchTransactions(
  transactions: Transaction[],
  reasons: Reason[],
  query: string,
  filter: number | 'savings_transfer' | 'savings_interest' | null,
): Transaction[] {
  const needle = query.trim().toLowerCase();
  return newestFirst(transactions).filter((t) => {
    if (typeof filter === 'number' && !(t.kind === 'normal' && t.reasonId === filter)) return false;
    if (typeof filter === 'string' && t.kind !== filter) return false;
    return !needle || `${t.description} ${reasonName(t, reasons)}`.toLowerCase().includes(needle);
  });
}
