import initSqlJs, { type Database, type SqlJsStatic } from 'sql.js';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { sumChanges } from '../rules/ledger';
import { RuleError } from '../rules/savings';
import { createAccount, deleteAccount, renewAccount, renewSubscription, settleAccount, updateAccount } from './actions';
import { openDatabase, transact } from './database';
import { findAccount, listAccounts, listSubscriptions, listTransactions } from './queries';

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
