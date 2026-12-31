import type { Database } from 'sql.js';

export function getStartingBalance(db: Database): number {
  const value = db.exec("SELECT value FROM Settings WHERE key = 'starting_balance'")[0]?.values[0][0];
  return Number(value ?? 0);
}

export function setStartingBalance(db: Database, amount: number): void {
  db.run("INSERT OR REPLACE INTO Settings (key, value) VALUES ('starting_balance', ?)", [String(amount)]);
}

export function getTotals(db: Database): { count: number; sum: number } {
  const [count, sum] = db.exec('SELECT COUNT(*), COALESCE(SUM(change), 0) FROM TransactionLog')[0].values[0];
  return { count: Number(count), sum: Number(sum) };
}
