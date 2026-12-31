import initSqlJs, { type Database, type SqlJsStatic } from 'sql.js';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { sumChanges } from '../rules/ledger';
import { RuleError } from '../rules/savings';
import {
  addReason,
  addSubscription,
  addTransaction,
  createAccount,
  deleteAccount,
  deleteReason,
  deleteSubscription,
  deleteTransaction,
  renameReason,
  renewAccount,
  renewSubscription,
  settleAccount,
  updateAccount,
  updateSubscription,
  updateTransaction,
} from './actions';
import { openDatabase, transact } from './database';
import { findAccount, listAccounts, listReasons, listSubscriptions, listTransactions } from './queries';

let SQL: SqlJsStatic;
let db: Database;
beforeAll(async () => {
  SQL = await initSqlJs();
});
beforeEach(() => {
  db = openDatabase(SQL, new Uint8Array()).db;
});

const today = '2026-06-30';
const input = { label: 'Deposit', principal: 1000, openedDate: '2026-01-01', dueDate: '2026-06-01' };
const total = () => sumChanges(listTransactions(db));

describe('saving accounts', () => {
  it('moves the principal out, then returns it with interest on settlement', () => {
    const id = createAccount(db, input, true, today);
    expect(total()).toBe(-1000);
    settleAccount(db, id, 50, today);
    expect(total()).toBe(50);
    expect(findAccount(db, id)).toMatchObject({ closedDate: today, closedHow: 'settled', interest: 50 });
    expect(() => settleAccount(db, id, 50, today)).toThrow(RuleError);
  });

  it('records no transaction when the money was saved before tracking', () => {
    createAccount(db, input, false, today);
    expect(listTransactions(db)).toEqual([]);
  });

  it('keeps the funding transfer in step with edits, and removes it on delete', () => {
    const id = createAccount(db, input, true, today);
    updateAccount(db, id, { ...input, principal: 1500, openedDate: '2026-02-01' }, 10, today);
    expect(listTransactions(db)).toMatchObject([{ change: -1500, date: '2026-02-01' }]);
    deleteAccount(db, id);
    expect(listTransactions(db)).toEqual([]);
    expect(listAccounts(db)).toEqual([]);
  });

  it('renews into a larger account without touching the balance', () => {
    const id = createAccount(db, input, true, today);
    const next = renewAccount(db, id, 50, '2026-12-01', today);
    expect(total()).toBe(-1000);
    expect(findAccount(db, next)).toMatchObject({ principal: 1050, openedDate: today, transferTxnId: null });
  });

  it('refuses early renewal and impossible input without writing anything', () => {
    const id = createAccount(db, { ...input, dueDate: '2027-01-01' }, true, today);
    expect(() => renewAccount(db, id, 0, '2027-06-01', today)).toThrow('not due yet');
    expect(() => transact(db, () => settleAccount(db, id, -2000, today))).toThrow(RuleError);
    expect(() => createAccount(db, { ...input, openedDate: '2026-07-01', dueDate: '2026-08-01' }, true, today)).toThrow(
      RuleError,
    );
    expect(total()).toBe(-1000);
  });
});

describe('renewSubscription', () => {
  it('records the payment and moves the next date on', () => {
    db.run(`INSERT INTO Subscription (name, amount, next_payment_date, cycle_value, cycle_unit)
            VALUES ('Gym', 600, '2026-01-31', 1, 'months')`);
    renewSubscription(db, 1, '2026-01-31');
    expect(listTransactions(db)).toMatchObject([{ change: -600, description: 'Gym', date: '2026-01-31' }]);
    expect(listSubscriptions(db)[0].nextPaymentDate).toBe('2026-02-28');
  });
});

describe('transactions and reasons', () => {
  const lunch = { reasonId: 1, change: -90, description: '  Lunch ', date: '2026-06-01' };

  it('adds, edits and deletes a transaction', () => {
    addReason(db, ' Food ');
    addTransaction(db, lunch);
    expect(listTransactions(db)).toMatchObject([{ description: 'Lunch', change: -90, reasonId: 1 }]);
    updateTransaction(db, 1, { ...lunch, change: -95 });
    expect(total()).toBe(-95);
    deleteTransaction(db, 1);
    expect(listTransactions(db)).toEqual([]);
  });

  it('refuses a zero amount and an empty reason', () => {
    expect(() => addTransaction(db, { ...lunch, change: 0 })).toThrow(RuleError);
    expect(() => addReason(db, '   ')).toThrow(RuleError);
  });

  it('never edits or deletes a savings row directly', () => {
    createAccount(db, input, true, today);
    updateTransaction(db, 1, lunch);
    deleteTransaction(db, 1);
    expect(listTransactions(db)).toMatchObject([{ change: -1000, kind: 'savings_transfer' }]);
  });

  it('keeps transactions when their reason is renamed or deleted', () => {
    addReason(db, 'Food');
    addTransaction(db, lunch);
    renameReason(db, 1, 'Meals');
    expect(listReasons(db)).toEqual([{ id: 1, label: 'Meals' }]);
    deleteReason(db, 1);
    expect(listTransactions(db)).toMatchObject([{ reasonId: null, change: -90 }]);
  });
});

describe('subscriptions', () => {
  const gym = {
    name: ' Gym ', description: '', amount: 600, nextPaymentDate: '2026-07-01',
    cycleValue: 1, cycleUnit: 'months' as const, reasonId: null,
  };

  it('adds, edits and deletes, keeping past payments', () => {
    addSubscription(db, gym);
    updateSubscription(db, 1, { ...gym, amount: 700, cycleValue: 10, cycleUnit: 'days' });
    expect(listSubscriptions(db)).toMatchObject([{ name: 'Gym', amount: 700, cycleValue: 10, cycleUnit: 'days' }]);
    renewSubscription(db, 1, '2026-07-01');
    deleteSubscription(db, 1);
    expect(listSubscriptions(db)).toEqual([]);
    expect(total()).toBe(-700);
  });

  it('refuses a missing name, amount or cycle', () => {
    for (const bad of [{ name: ' ' }, { amount: 0 }, { cycleValue: 0 }, { nextPaymentDate: '' }]) {
      expect(() => addSubscription(db, { ...gym, ...bad })).toThrow(RuleError);
    }
  });
});
