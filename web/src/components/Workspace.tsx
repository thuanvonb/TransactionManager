import { useMemo, useState } from 'react';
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
} from '../db/actions';
import { listAccounts, listReasons, listSubscriptions, listTransactions } from '../db/queries';
import { getStartingBalance, setStartingBalance } from '../db/settings';
import { dayLabel, format } from '../format';
import { Analytics } from '../screens/Analytics';
import { Dashboard } from '../screens/Dashboard';
import { Reasons } from '../screens/Reasons';
import { Savings } from '../screens/Savings';
import { Settings } from '../screens/Settings';
import { Statistics } from '../screens/Statistics';
import { Subscriptions } from '../screens/Subscriptions';
import { Transactions } from '../screens/Transactions';
import type { Session } from '../storage/session';
import { todayLocal } from '../rules/dates';
import { balance, savedTotal } from '../rules/ledger';
import { canRenew } from '../rules/savings';
import { dueStatus } from '../rules/subscriptions';
import type { Transaction } from '../rules/types';
import type { useDataFile } from '../useDataFile';
import { TransactionDrawer } from './TransactionDrawer';

const SCREENS = { dashboard: 'Dashboard', transactions: 'Transactions', analytics: 'Analytics', statistics: 'Statistics', subscriptions: 'Subscriptions', savings: 'Savings', reasons: 'Reasons', settings: 'Settings' };
type Screen = keyof typeof SCREENS;

/** Everything shown once a file is open. */
export function Workspace({ data, session }: { data: ReturnType<typeof useDataFile>; session: Session }) {
  const [screen, setScreen] = useState<Screen>('dashboard');
  const [drawer, setDrawer] = useState<{ editing?: Transaction }>();
  const { status, revision, change } = data;

  const records = useMemo(
    () => ({
      reasons: listReasons(session.db),
      transactions: listTransactions(session.db),
      accounts: listAccounts(session.db),
      subscriptions: listSubscriptions(session.db),
      startingBalance: getStartingBalance(session.db),
    }),
    // The database changes in place; `revision` says when.
    [session, revision],
  );
  const available = balance(records.startingBalance, records.transactions);
  const saved = savedTotal(records.accounts);
  const due = records.subscriptions.filter((s) => dueStatus(s.nextPaymentDate, todayLocal()).state !== 'later').length;

  const ready = records.accounts.filter((a) => canRenew(a, todayLocal())).length;

  const subtitles: Record<Screen, string> = {
    dashboard: `Today is ${dayLabel(todayLocal())}`,
    statistics: 'Totals and averages by year or month',
    analytics: 'Explore your money across any date range',
    transactions: `${records.transactions.length} transactions recorded`,
    subscriptions: 'Recurring payments',
    savings: 'Saving accounts and their interest',
    reasons: 'Categories used by transactions and subscriptions',
    settings: 'Application preferences',
  };

  return (
    <div className="layout">
      <aside>
        <span className="brand">Transactions</span>
        <nav aria-label="Main">
          {(Object.keys(SCREENS) as Screen[]).map((key) => (
            <button key={key} aria-current={screen === key ? 'page' : undefined} onClick={() => setScreen(key)}>
              {SCREENS[key]}
              {key === 'subscriptions' && due > 0 && <small>{due} due</small>}
              {key === 'savings' && ready > 0 && <small>{ready} ready</small>}
            </button>
          ))}
        </nav>
        <div className="totals">
          <span className="muted">Available balance</span>
          <strong>{format(available)}</strong>
          <span className="muted">In savings {format(saved)}</span>
          <span className="muted">Net worth {format(available + saved)}</span>
        </div>
      </aside>
      <main>
        <header>
          <div>
            <h1>{SCREENS[screen]}</h1>
            <span className="muted">{subtitles[screen]}</span>
          </div>
          <div className="row">
            <span role="status" className="muted">
              {status === 'saved' && 'All changes saved.'}
              {status === 'saving' && 'Saving…'}
            </span>
            <button className="primary" onClick={() => setDrawer({})} disabled={status === 'conflict'}>
              + Add transaction
            </button>
          </div>
        </header>
        {(status === 'error' || status === 'conflict' || data.error) && (
          <div className="banner" role="alert">
            {status === 'error' && (
              <>
                <span>Unsaved changes: the file could not be written.</span>
                <button onClick={data.retry}>Retry save</button>
              </>
            )}
            {status === 'conflict' && (
              <>
                <span>The file changed on disk. Reload it; your last change is not saved.</span>
                <button onClick={data.reload}>Reload file</button>
              </>
            )}
            {data.error && <span>{data.error}</span>}
          </div>
        )}
        <div className="content">
          {screen === 'dashboard' && (
            <Dashboard
              {...records}
              available={available}
              onRenew={(id, date) => change((db) => renewSubscription(db, id, date))}
              onShow={setScreen}
            />
          )}
          {screen === 'analytics' && <Analytics {...records} />}
          {screen === 'statistics' && <Statistics transactions={records.transactions} reasons={records.reasons} />}
          {screen === 'transactions' && (
            <Transactions
              reasons={records.reasons}
              transactions={records.transactions}
              onEdit={(editing) => setDrawer({ editing })}
              onDelete={(id) => change((db) => deleteTransaction(db, id))}
              onShowSavings={() => setScreen('savings')}
            />
          )}
          {screen === 'subscriptions' && (
            <Subscriptions
              subscriptions={records.subscriptions}
              reasons={records.reasons}
              onSave={(input, id) =>
                change((db) => (id === undefined ? addSubscription(db, input) : updateSubscription(db, id, input)))
              }
              onRenew={(id, date) => change((db) => renewSubscription(db, id, date))}
              onDelete={(id) => change((db) => deleteSubscription(db, id))}
            />
          )}
          {screen === 'savings' && (
            <Savings
              accounts={records.accounts}
              onCreate={(input, take) => change((db) => void createAccount(db, input, take, todayLocal()))}
              onUpdate={(id, input, interest) => change((db) => updateAccount(db, id, input, interest, todayLocal()))}
              onSettle={(id, interest) => change((db) => settleAccount(db, id, interest, todayLocal()))}
              onRenew={(id, interest, dueDate) =>
                change((db) => void renewAccount(db, id, interest, dueDate, todayLocal()))
              }
              onDelete={(id) => change((db) => deleteAccount(db, id))}
            />
          )}
          {screen === 'reasons' && (
            <Reasons
              reasons={records.reasons}
              transactions={records.transactions}
              onAdd={(label) => change((db) => addReason(db, label))}
              onRename={(id, label) => change((db) => renameReason(db, id, label))}
              onDelete={(id) => change((db) => deleteReason(db, id))}
            />
          )}
          {screen === 'settings' && (
            <Settings
              // Start again from the stored value when another file is opened.
              key={`${session.name}:${records.startingBalance}`}
              startingBalance={records.startingBalance}
              balance={available}
              fileName={session.name}
              canSwitch={status === 'saved' && !data.busy}
              onSave={(amount) => change((db) => setStartingBalance(db, amount))}
              onOpen={data.openFile}
              onCreate={data.createFile}
            />
          )}
        </div>
      </main>
      {drawer && (
        <TransactionDrawer
          editing={drawer.editing}
          reasons={records.reasons}
          transactions={records.transactions}
          onClose={() => setDrawer(undefined)}
          onSave={(input) =>
            change((db) => (drawer.editing ? updateTransaction(db, drawer.editing.id, input) : addTransaction(db, input)))
          }
        />
      )}
    </div>
  );
}
