/** Changes that touch more than one row. Call them inside `transact`. */
import type { Database } from 'sql.js';
import { canRenew, checkAccount, checkInterest, RuleError, type AccountInput } from '../rules/savings';
import { nextPaymentAfter } from '../rules/subscriptions';
import type { SavingAccount, Subscription, TransactionKind } from '../rules/types';
import { findAccount, findSubscription } from './queries';

function lastId(db: Database): number {
  return Number(db.exec('SELECT last_insert_rowid()')[0].values[0][0]);
}

function addSavingsRow(db: Database, kind: TransactionKind, change: number, label: string, date: string): number {
  db.run('INSERT INTO TransactionLog (reason_id, change, description, date, kind) VALUES (NULL, ?, ?, ?, ?)', [
    change,
    label,
    date,
    kind,
  ]);
  return lastId(db);
}

function openAccount(db: Database, id: number): SavingAccount {
  const account = findAccount(db, id);
  if (!account || account.closedDate !== null) throw new RuleError('This account is no longer open.');
  return account;
}

function insertAccount(db: Database, input: AccountInput, transferTxnId: number | null): number {
  db.run(
    'INSERT INTO SavingAccount (label, principal, opened_date, due_date, transfer_txn_id) VALUES (?, ?, ?, ?, ?)',
    [input.label.trim(), input.principal, input.openedDate, input.dueDate, transferTxnId],
  );
  return lastId(db);
}

function closeAccount(db: Database, id: number, interest: number, how: 'settled' | 'renewed', today: string): void {
  db.run('UPDATE SavingAccount SET interest = ?, closed_date = ?, closed_how = ? WHERE id = ?', [
    interest,
    today,
    how,
    id,
  ]);
}

export interface TransactionInput {
  reasonId: number | null;
  change: number;
  description: string;
  date: string;
}

function checkTransaction(input: TransactionInput): void {
  if (!Number.isInteger(input.change) || input.change === 0) throw new RuleError('Enter an amount above 0.');
  if (!input.date) throw new RuleError('Pick a date.');
}

const transactionValues = (input: TransactionInput) => [
  input.reasonId,
  input.change,
  input.description.trim() || null,
  input.date,
];

export function addTransaction(db: Database, input: TransactionInput): void {
  checkTransaction(input);
  db.run('INSERT INTO TransactionLog (reason_id, change, description, date) VALUES (?, ?, ?, ?)', transactionValues(input));
}

/** Savings rows are left alone: they change only through their account. */
export function updateTransaction(db: Database, id: number, input: TransactionInput): void {
  checkTransaction(input);
  db.run(
    "UPDATE TransactionLog SET reason_id = ?, change = ?, description = ?, date = ? WHERE id = ? AND kind = 'normal'",
    [...transactionValues(input), id],
  );
}

export function deleteTransaction(db: Database, id: number): void {
  db.run("DELETE FROM TransactionLog WHERE id = ? AND kind = 'normal'", [id]);
}

function reasonLabel(label: string): string {
  if (!label.trim()) throw new RuleError('Reason cannot be empty.');
  return label.trim();
}

export function addReason(db: Database, label: string): void {
  db.run('INSERT INTO TransactionReason (reason) VALUES (?)', [reasonLabel(label)]);
}

export function renameReason(db: Database, id: number, label: string): void {
  db.run('UPDATE TransactionReason SET reason = ? WHERE id = ?', [reasonLabel(label), id]);
}

/** Its transactions and subscriptions are kept, without a reason. */
export function deleteReason(db: Database, id: number): void {
  db.run('DELETE FROM TransactionReason WHERE id = ?', [id]);
}

export type SubscriptionInput = Omit<Subscription, 'id'>;

function subscriptionValues(input: SubscriptionInput) {
  if (!input.name.trim() || !Number.isInteger(input.amount) || input.amount <= 0) {
    throw new RuleError('Enter a name and an amount above 0.');
  }
  if (!input.nextPaymentDate) throw new RuleError('Pick the next payment date.');
  if (!Number.isInteger(input.cycleValue) || input.cycleValue < 1) {
    throw new RuleError('Repeat every 1 or more.');
  }
  return [
    input.name.trim(),
    input.description.trim() || null,
    input.amount,
    input.nextPaymentDate,
    input.cycleValue,
    input.cycleUnit,
    input.reasonId,
  ];
}

export function addSubscription(db: Database, input: SubscriptionInput): void {
  db.run(
    `INSERT INTO Subscription (name, description, amount, next_payment_date, cycle_value, cycle_unit, reason_id)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    subscriptionValues(input),
  );
}

export function updateSubscription(db: Database, id: number, input: SubscriptionInput): void {
  db.run(
    `UPDATE Subscription SET name = ?, description = ?, amount = ?, next_payment_date = ?,
     cycle_value = ?, cycle_unit = ?, reason_id = ? WHERE id = ?`,
    [...subscriptionValues(input), id],
  );
}

/** Past payments stay in the log. */
export function deleteSubscription(db: Database, id: number): void {
  db.run('DELETE FROM Subscription WHERE id = ?', [id]);
}

export function renewSubscription(db: Database, id: number, date: string): void {
  const sub = findSubscription(db, id);
  if (!sub) throw new RuleError('This subscription no longer exists.');
  db.run('INSERT INTO TransactionLog (reason_id, change, description, date) VALUES (?, ?, ?, ?)', [
    sub.reasonId,
    -Math.abs(sub.amount),
    sub.name,
    date,
  ]);
  db.run('UPDATE Subscription SET next_payment_date = ? WHERE id = ?', [
    nextPaymentAfter(date, sub.cycleValue, sub.cycleUnit),
    id,
  ]);
}

/** `takeFromBalance` is off for money saved before tracking started. */
export function createAccount(db: Database, input: AccountInput, takeFromBalance: boolean, today: string): number {
  checkAccount(input, today);
  const transfer = takeFromBalance
    ? addSavingsRow(db, 'savings_transfer', -input.principal, input.label.trim(), input.openedDate)
    : null;
  return insertAccount(db, input, transfer);
}

export function updateAccount(db: Database, id: number, input: AccountInput, interest: number, today: string): void {
  const account = openAccount(db, id);
  checkAccount(input, today);
  checkInterest(interest, input.principal);
  const label = input.label.trim();
  db.run(
    'UPDATE SavingAccount SET label = ?, principal = ?, interest = ?, opened_date = ?, due_date = ? WHERE id = ?',
    [label, input.principal, interest, input.openedDate, input.dueDate, id],
  );
  if (account.transferTxnId !== null) {
    db.run('UPDATE TransactionLog SET change = ?, description = ?, date = ? WHERE id = ?', [
      -input.principal,
      label,
      input.openedDate,
      account.transferTxnId,
    ]);
  }
}

/** Returns the principal to the balance and records the interest or loss. */
export function settleAccount(db: Database, id: number, interest: number, today: string): void {
  const account = openAccount(db, id);
  checkInterest(interest, account.principal);
  addSavingsRow(db, 'savings_transfer', account.principal, account.label, today);
  if (interest !== 0) addSavingsRow(db, 'savings_interest', interest, account.label, today);
  closeAccount(db, id, interest, 'settled', today);
}

/** Adds the interest to the principal in a new account. The balance does not change. */
export function renewAccount(db: Database, id: number, interest: number, dueDate: string, today: string): number {
  const account = openAccount(db, id);
  if (!canRenew(account, today)) throw new RuleError('This account is not due yet.');
  checkInterest(interest, account.principal);
  if (!dueDate || dueDate <= today) throw new RuleError('The new settlement date must be after today.');
  const principal = account.principal + interest;
  if (principal <= 0) throw new RuleError('Nothing is left to renew. Settle instead.');
  closeAccount(db, id, interest, 'renewed', today);
  return insertAccount(db, { label: account.label, principal, openedDate: today, dueDate }, null);
}

/** Removes the account and the transfer that funded it, without cashing it in. */
export function deleteAccount(db: Database, id: number): void {
  const account = openAccount(db, id);
  db.run('DELETE FROM SavingAccount WHERE id = ?', [id]);
  if (account.transferTxnId !== null) db.run('DELETE FROM TransactionLog WHERE id = ?', [account.transferTxnId]);
}
