import { useState } from 'react';
import { Chart } from '../charts/charts';
import { dayLabel, format, monthLabel, signed } from '../format';
import { addMonths, daysBetween, monthOf, todayLocal } from '../rules/dates';
import { netFor, newestFirst, openAccounts, reasonName, savedTotal } from '../rules/ledger';
import { canRenew } from '../rules/savings';
import type { Reason, SavingAccount, Subscription, Transaction } from '../rules/types';
import { Renew, status } from './Subscriptions';

export function Dashboard(props: {
  startingBalance: number;
  available: number;
  transactions: Transaction[];
  reasons: Reason[];
  accounts: SavingAccount[];
  subscriptions: Subscription[];
  onRenew: (id: number, date: string) => string;
  onShow: (screen: 'transactions' | 'subscriptions' | 'savings') => void;
}) {
  const [renewing, setRenewing] = useState<Subscription>();
  const today = todayLocal();
  const month = monthOf(today);
  const open = openAccounts(props.accounts);
  const saved = savedTotal(open);
  const sixMonths = { from: addMonths(`${month}-01`, -5), to: today };

  const tiles = [
    { label: 'Net worth', value: props.available + saved, note: 'Balance plus savings' },
    { label: 'Available balance', value: props.available, note: `Starting ${format(props.startingBalance)}` },
    { label: 'In savings', value: saved, note: `${open.length} open, including interest` },
  ];
  const nets = [
    { label: `This month net · ${monthLabel(month)}`, period: month, note: 'Includes pay from the 25th of last month.' },
    { label: `This year net · ${today.slice(0, 4)}`, period: today.slice(0, 4), note: 'Pay from 25 Dec counts toward next year.' },
  ];

  return (
    <>
      <section className="cards">
        {tiles.map((tile) => (
          <div className="card tight" key={tile.label}>
            <span className="muted">{tile.label}</span>
            <strong className="figure">{format(tile.value)}</strong>
            <small className="muted">{tile.note}</small>
          </div>
        ))}
      </section>
      <section className="cards">
        {nets.map((card) => {
          const { income, expenses, net } = netFor(props.transactions, card.period);
          return (
            <div className="card tight" key={card.label}>
              <div className="between">
                <span className="muted">{card.label}</span>
                <span className={`chip strong ${net >= 0 ? 'good' : 'bad'}`}>{net >= 0 ? 'Surplus' : 'Deficit'}</span>
              </div>
              <strong className={`figure ${net >= 0 ? 'positive' : 'negative'}`}>{signed(net)}</strong>
              <div className="between">
                <span className="muted">Income <strong>{format(income)}</strong></span>
                <span className="muted">Expenses <strong>{format(expenses)}</strong></span>
              </div>
              <small className="muted">{card.note}</small>
            </div>
          );
        })}
      </section>
      <div className="split">
        <section className="card">
          <h2>Balance over time</h2>
          <Chart kind="balance" range={sixMonths} today={today} {...props} />
        </section>
        <section className="card">
          <div className="between">
            <h2>Upcoming payments</h2>
            <button className="link" onClick={() => props.onShow('subscriptions')}>View all</button>
          </div>
          {props.subscriptions.length === 0 && <span className="muted">No subscriptions.</span>}
          {props.subscriptions.slice(0, 4).map((sub) => {
            const chip = status(sub.nextPaymentDate, today);
            return (
              <div className="item" key={sub.id}>
                <div className="item-name">
                  <span className="strong">{sub.name}</span>
                  <span className={`chip ${chip.tone}`}>{chip.text}</span>
                </div>
                <div className="item-side">
                  <strong>-{format(sub.amount)}</strong>
                  <button onClick={() => setRenewing(sub)}>Renew</button>
                </div>
              </div>
            );
          })}
        </section>
      </div>
      <section className="card">
        <div className="between">
          <h2>Savings accounts</h2>
          <button className="link" onClick={() => props.onShow('savings')}>Manage</button>
        </div>
        {open.length === 0 && <span className="muted">No open accounts.</span>}
        <div className="cards">
          {open.map((account) => (
            <div className="card tight" key={account.id}>
              <span className="strong">{account.label}</span>
              <strong className="figure">{format(account.principal + account.interest)}</strong>
              <small className="muted">
                {format(account.principal)} principal · {signed(account.interest)} interest
              </small>
              <div>
                <span className={`chip ${canRenew(account, today) ? 'warn' : ''}`}>
                  {canRenew(account, today) ? 'Ready to renew' : `Due in ${daysBetween(today, account.dueDate)} days`}
                </span>
              </div>
            </div>
          ))}
        </div>
      </section>
      <section className="card flush">
        <div className="between pager">
          <h2>Recent transactions</h2>
          <button className="link" onClick={() => props.onShow('transactions')}>View all</button>
        </div>
        <div className="scroll">
          <table>
            <thead>
              <tr>
                <th>Date</th>
                <th>Reason</th>
                <th className="wide">Description</th>
                <th className="number">Amount</th>
              </tr>
            </thead>
            <tbody>
              {newestFirst(props.transactions).slice(0, 6).map((t) => (
                <tr key={t.id}>
                  <td className="nowrap">{dayLabel(t.date)}</td>
                  <td>{reasonName(t, props.reasons)}</td>
                  <td className="muted">{t.description || '—'}</td>
                  <td className={`number strong ${t.change > 0 ? 'positive' : ''}`}>{signed(t.change)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      {renewing && (
        <Renew sub={renewing} today={today} onClose={() => setRenewing(undefined)} onRenew={props.onRenew} />
      )}
    </>
  );
}
