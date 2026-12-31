import { useState } from 'react';
import { Chart, CHARTS, type ChartKind } from '../charts/charts';
import { defaultRange } from '../rules/charts';
import { todayLocal } from '../rules/dates';
import type { Reason, SavingAccount, Transaction } from '../rules/types';

/** A date input passes through years such as 0002 while being typed. */
const usable = (date: string) => date >= '1900-01-01' && date <= '2100-12-31';

export function Analytics(props: {
  startingBalance: number;
  transactions: Transaction[];
  reasons: Reason[];
  accounts: SavingAccount[];
}) {
  const [kind, setKind] = useState<ChartKind>('balance');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const today = todayLocal();
  const whole = defaultRange(props.transactions, today);
  const range = { from: usable(from) ? from : whole.from, to: usable(to) ? to : whole.to };

  return (
    <>
      <div className="between">
        <div className="segmented tabs" role="group" aria-label="Chart">
          {(Object.keys(CHARTS) as ChartKind[]).map((key) => (
            <button key={key} aria-pressed={kind === key} onClick={() => setKind(key)}>
              {CHARTS[key].tab}
            </button>
          ))}
        </div>
        <div className="row">
          <label className="row muted">
            From
            <input type="date" value={from || whole.from} onChange={(e) => setFrom(e.target.value)} />
          </label>
          <label className="row muted">
            To
            <input type="date" value={to || whole.to} onChange={(e) => setTo(e.target.value)} />
          </label>
          <button
            onClick={() => {
              setFrom('');
              setTo('');
            }}
          >
            Reset range
          </button>
        </div>
      </div>
      <section className="card">
        <h2>{CHARTS[kind].title}</h2>
        <Chart key={kind} kind={kind} range={range} today={today} {...props} />
      </section>
    </>
  );
}
