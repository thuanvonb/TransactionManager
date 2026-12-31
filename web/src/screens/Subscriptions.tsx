import { useState } from 'react';
import { ConfirmDelete, Dialog } from '../components/Dialog';
import type { SubscriptionInput } from '../db/actions';
import { dayLabel, digits, format } from '../format';
import { todayLocal } from '../rules/dates';
import { dueStatus } from '../rules/subscriptions';
import type { CycleUnit, Reason, Subscription } from '../rules/types';

export function status(date: string, today: string): { text: string; tone: string } {
  const { state, days } = dueStatus(date, today);
  const plural = (count: number) => `${count} ${count === 1 ? 'day' : 'days'}`;
  if (state === 'overdue') return { text: `Overdue ${plural(-days)}`, tone: 'bad' };
  if (state === 'soon') return { text: days === 0 ? 'Due today' : `Due in ${plural(days)}`, tone: 'warn' };
  return { text: `Due ${dayLabel(date)}`, tone: '' };
}

const cycle = (sub: Subscription) =>
  sub.cycleValue === 1 ? sub.cycleUnit.slice(0, -1) : `${sub.cycleValue} ${sub.cycleUnit}`;

export function Subscriptions(props: {
  subscriptions: Subscription[];
  reasons: Reason[];
  onSave: (input: SubscriptionInput, id?: number) => string;
  onRenew: (id: number, date: string) => string;
  onDelete: (id: number) => string;
}) {
  const [form, setForm] = useState<{ editing?: Subscription }>();
  const [renewing, setRenewing] = useState<Subscription>();
  const [deleting, setDeleting] = useState<Subscription>();
  const today = todayLocal();
  const due = props.subscriptions.filter((s) => dueStatus(s.nextPaymentDate, today).state !== 'later').length;

  return (
    <>
      <div className="between">
        <span className="muted">
          {props.subscriptions.length} active · {due} overdue or due within 7 days
        </span>
        <button className="outline" onClick={() => setForm({})}>+ Add subscription</button>
      </div>
      <section className="cards">
        {props.subscriptions.map((sub) => {
          const chip = status(sub.nextPaymentDate, today);
          const reason = props.reasons.find((r) => r.id === sub.reasonId)?.label ?? 'Unknown';
          return (
            <article className="card" key={sub.id}>
              <div className="between top">
                <div>
                  <h2>{sub.name}</h2>
                  <span className="muted">{reason} · every {cycle(sub)}</span>
                </div>
                <span className={`chip strong ${chip.tone}`}>{chip.text}</span>
              </div>
              <strong className="figure">-{format(sub.amount)}</strong>
              <span className="muted">{sub.description || 'No description'}</span>
              <div className="row actions">
                <button className="primary grow" onClick={() => setRenewing(sub)}>Mark as renewed</button>
                <button onClick={() => setForm({ editing: sub })}>Edit</button>
                <button className="negative" onClick={() => setDeleting(sub)}>Delete</button>
              </div>
            </article>
          );
        })}
      </section>
      {form && (
        <SubscriptionForm
          editing={form.editing}
          reasons={props.reasons}
          onClose={() => setForm(undefined)}
          onSave={(input) => props.onSave(input, form.editing?.id)}
        />
      )}
      {renewing && (
        <Renew sub={renewing} today={today} onClose={() => setRenewing(undefined)} onRenew={props.onRenew} />
      )}
      {deleting && (
        <ConfirmDelete
          title={`Delete ${deleting.name}?`}
          text="This won't delete past transactions."
          onClose={() => setDeleting(undefined)}
          onConfirm={() => props.onDelete(deleting.id)}
        />
      )}
    </>
  );
}

export function Renew(props: {
  sub: Subscription;
  today: string;
  onClose: () => void;
  onRenew: (id: number, date: string) => string;
}) {
  const { sub, today } = props;
  const [error, setError] = useState('');
  const renew = (date: string) => {
    const refused = props.onRenew(sub.id, date);
    if (refused) setError(refused);
    else props.onClose();
  };

  return (
    <Dialog title={`Renew ${sub.name}`} onClose={props.onClose} onSubmit={() => renew(today)}>
      <span className="muted">
        Due {dayLabel(sub.nextPaymentDate)} · today {dayLabel(today)} · amount -{format(sub.amount)}
      </span>
      <span role="alert" className="alert">{error}</span>
      <div className="row end">
        <button type="button" onClick={props.onClose}>Cancel</button>
        <button type="button" className="outline" onClick={() => renew(sub.nextPaymentDate)}>
          Renewed on due date
        </button>
        <button type="submit" className="primary">Renew today</button>
      </div>
    </Dialog>
  );
}

function SubscriptionForm(props: {
  editing?: Subscription;
  reasons: Reason[];
  onClose: () => void;
  onSave: (input: SubscriptionInput) => string;
}) {
  const { editing } = props;
  const [name, setName] = useState(editing?.name ?? '');
  const [amount, setAmount] = useState(editing ? String(editing.amount) : '');
  const [nextPaymentDate, setDate] = useState(editing?.nextPaymentDate ?? todayLocal());
  const [every, setEvery] = useState(String(editing?.cycleValue ?? 1));
  const [cycleUnit, setUnit] = useState<CycleUnit>(editing?.cycleUnit ?? 'months');
  const [reasonId, setReasonId] = useState(editing?.reasonId ?? null);
  const [description, setDescription] = useState(editing?.description ?? '');
  const [error, setError] = useState('');

  const save = () => {
    const refused = props.onSave({
      name,
      amount: Number(amount),
      nextPaymentDate,
      cycleValue: Number(every),
      cycleUnit,
      reasonId,
      description,
    });
    if (refused) setError(refused);
    else props.onClose();
  };

  return (
    <Dialog title={editing ? 'Edit subscription' : 'Add subscription'} onClose={props.onClose} onSubmit={save}>
      <label className="field">
        <span>Name</span>
        <input autoFocus value={name} onChange={(e) => setName(e.target.value)} />
      </label>
      <label className="field">
        <span>Amount</span>
        <input
          inputMode="numeric"
          value={amount ? format(Number(amount)) : ''}
          onChange={(e) => setAmount(digits(e.target.value))}
        />
      </label>
      <label className="field">
        <span>Next payment</span>
        <input type="date" value={nextPaymentDate} onChange={(e) => setDate(e.target.value)} />
      </label>
      <div className="row">
        <label className="field grow">
          <span>Repeats every</span>
          <input inputMode="numeric" value={every} onChange={(e) => setEvery(digits(e.target.value).slice(0, 3))} />
        </label>
        <label className="field grow">
          <span>Cycle unit</span>
          <select value={cycleUnit} onChange={(e) => setUnit(e.target.value as CycleUnit)}>
            <option value="months">Months</option>
            <option value="days">Days</option>
          </select>
        </label>
      </div>
      <label className="field">
        <span>Reason</span>
        <select value={reasonId ?? ''} onChange={(e) => setReasonId(e.target.value ? Number(e.target.value) : null)}>
          <option value="">No reason</option>
          {props.reasons.map((r) => (
            <option key={r.id} value={r.id}>{r.label}</option>
          ))}
        </select>
      </label>
      <label className="field">
        <span>Description</span>
        <input value={description} onChange={(e) => setDescription(e.target.value)} />
      </label>
      <span role="alert" className="alert">{error}</span>
      <div className="row end">
        <button type="button" onClick={props.onClose}>Cancel</button>
        <button type="submit" className="primary">Save</button>
      </div>
    </Dialog>
  );
}
