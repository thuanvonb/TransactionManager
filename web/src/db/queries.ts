import type { Database, SqlValue } from 'sql.js';
import type { Reason, SavingAccount, Subscription, Transaction } from '../rules/types';

function rows<T>(db: Database, sql: string, params: SqlValue[] = []): T[] {
  const statement = db.prepare(sql);
  try {
    statement.bind(params);
    const result: T[] = [];
    while (statement.step()) result.push(statement.getAsObject() as T);
    return result;
  } finally {
    statement.free();
  }
}

export const listReasons = (db: Database) =>
  rows<Reason>(db, 'SELECT id, reason AS label FROM TransactionReason ORDER BY id');

export const listTransactions = (db: Database) =>
  rows<Transaction>(
    db,
    `SELECT id, reason_id AS reasonId, change, COALESCE(description, '') AS description,
            substr(date, 1, 10) AS date, kind
     FROM TransactionLog`,
  );

const SUBSCRIPTION = `SELECT id, name, COALESCE(description, '') AS description, amount,
  next_payment_date AS nextPaymentDate, cycle_value AS cycleValue, cycle_unit AS cycleUnit,
  reason_id AS reasonId FROM Subscription`;

export const listSubscriptions = (db: Database) =>
  rows<Subscription>(db, `${SUBSCRIPTION} ORDER BY next_payment_date`);

export const findSubscription = (db: Database, id: number) =>
  rows<Subscription>(db, `${SUBSCRIPTION} WHERE id = ?`, [id])[0];

const ACCOUNT = `SELECT id, label, principal, interest, opened_date AS openedDate, due_date AS dueDate,
  closed_date AS closedDate, closed_how AS closedHow, transfer_txn_id AS transferTxnId FROM SavingAccount`;

export const listAccounts = (db: Database) => rows<SavingAccount>(db, `${ACCOUNT} ORDER BY due_date, id`);

export const findAccount = (db: Database, id: number) =>
  rows<SavingAccount>(db, `${ACCOUNT} WHERE id = ?`, [id])[0];
