# Web app plan

Port Transaction Manager to a static web app that reads and writes a local SQLite file.

## Decisions

- Desktop Chrome and Edge only. No phone support and no backend.
- UI follows the [design artifact](https://claude.ai/artifact/3L4drNtWYFL4vBrzNPsJLf).
- React, TypeScript and Vite, in a new `web/` folder beside the Python app.
- sql.js (SQLite in WebAssembly) on the existing `transaction_log.db`.
- File System Access API for reading and writing the file.

## Assumptions to confirm

- The PyQt app is retired once the web app works, so the schema may change.
- The default chart range starts at the earliest transaction, not the design's fixed 1 July 2026.
- The category trend chart shows the top 5 reasons plus "Other", as designed.

## Storage

- "Open data file" uses `showOpenFilePicker`. "Create new file" uses `showSaveFilePicker`.
- Keep the file handle in IndexedDB. After a reload, ask for permission again from a button click.
- Each change: run it in one SQLite transaction, export the database, write it with `createWritable`.
- Queue writes so that two saves never overlap.
- Before writing, compare the file's `lastModified` with the last value seen. If it differs, stop and ask to reload.
- Allow one editing tab at a time (Web Locks API).
- If a write fails, keep the data in memory and show an "Unsaved changes" warning with a retry button.
- Run `PRAGMA foreign_keys = ON` after opening and again after each export, because sql.js reopens the database on export.

## Schema changes

Track the version with `PRAGMA user_version`. Before the first migration, download a copy of the original file.

```sql
ALTER TABLE TransactionLog ADD COLUMN kind TEXT NOT NULL DEFAULT 'normal';
-- 'normal' | 'savings_transfer' | 'savings_interest'; savings rows have reason_id NULL

CREATE TABLE SavingAccount (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  label TEXT NOT NULL,
  principal INTEGER NOT NULL,
  interest INTEGER NOT NULL DEFAULT 0,
  opened_date TEXT NOT NULL,
  due_date TEXT NOT NULL,
  closed_date TEXT,
  closed_how TEXT,              -- 'settled' | 'renewed'
  transfer_txn_id INTEGER REFERENCES TransactionLog(id) ON DELETE SET NULL
);
```

## Steps

Each step ends with something that can be checked.

1. **Storage.** Project setup, open and create a file, migration, save pipeline. Check: a change survives a reload.
2. **Rules.** Balance, income month, renewal dates, savings actions and chart figures as plain TypeScript functions with unit tests. Check: totals match the PyQt app on a copy of the real database.
3. **Core screens.** Transactions, reasons, settings and the add/edit drawer.
4. **Subscriptions.**
5. **Savings accounts.**
6. **Dashboard and analytics.** The five charts.
7. **Release.** Runs from `localhost` with `run_web.bat`. Static hosting over HTTPS is not set up.

## Renewal interest

Decided: keep it as designed. Renewing a saving account adds its interest to the new principal without recording a transaction, so that interest never counts as income.
