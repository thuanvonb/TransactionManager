import { useState } from 'react';
import type { TransactionInput } from '../db/actions';
import { dayLabel, digits, format } from '../format';
import { addDays, todayLocal } from '../rules/dates';
import { suggestedType } from '../rules/ledger';
import type { Reason, Transaction } from '../rules/types';
import { Dialog } from './Dialog';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const TYPES = ['Expense', 'Income'] as const;

export function TransactionDrawer(props: {
  /** Missing when adding. */
  editing?: Transaction;
  reasons: Reason[];
  transactions: Transaction[];
  onClose: () => void;
  onSave: (input: TransactionInput) => string;
}) {
  const { editing, reasons, transactions } = props;
  const [reasonId, setReasonId] = useState(editing ? editing.reasonId : (reasons[0]?.id ?? null));
  const [type, setType] = useState<(typeof TYPES)[number]>(() => {
    if (editing) return editing.change > 0 ? 'Income' : 'Expense';
    return reasonId === null ? 'Expense' : suggestedType(reasonId, transactions);
  });
  const [amount, setAmount] = useState(editing ? String(Math.abs(editing.change)) : '');
  const [date, setDate] = useState(editing?.date ?? todayLocal());
  const [description, setDescription] = useState(editing?.description ?? '');
  const [error, setError] = useState('');

  const pickReason = (value: string) => {
    const id = value === '' ? null : Number(value);
    setReasonId(id);
    if (id !== null) setType(suggestedType(id, transactions));
  };

  const save = () => {
    if (!editing && reasonId === null) {
      setError('Add a reason first, on the Reasons screen.');
      return;
    }
    const change = (type === 'Expense' ? -1 : 1) * Number(amount);
    const refused = props.onSave({ reasonId, change, description, date });
    if (refused) setError(refused);
    else props.onClose();
  };

  return (
    <Dialog title={editing ? 'Edit transaction' : 'Add transaction'} drawer onClose={props.onClose} onSubmit={save}>
      <div className="segmented" role="group" aria-label="Type">
        {TYPES.map((option) => (
          <button type="button" key={option} aria-pressed={type === option} onClick={() => setType(option)}>
            {option}
          </button>
        ))}
      </div>
      <label className="field">
        <span>Amount</span>
        <input
          className="amount"
          inputMode="numeric"
          placeholder="0"
          autoFocus
          value={amount ? format(Number(amount)) : ''}
          onChange={(event) => {
            setAmount(digits(event.target.value));
            setError('');
          }}
        />
      </label>
      <label className="field">
        <span>Reason</span>
        <select value={reasonId ?? ''} onChange={(event) => pickReason(event.target.value)}>
          {(reasonId === null || (editing && editing.reasonId === null)) && <option value="">No reason</option>}
          {reasons.map((reason) => (
            <option key={reason.id} value={reason.id}>{reason.label}</option>
          ))}
        </select>
      </label>
      <div className="field">
        <span>Date</span>
        <div className="days">
          {[-2, -1, 0, 1, 2].map((offset) => {
            const day = addDays(date, offset);
            return (
              <button
                type="button"
                key={offset}
                aria-pressed={offset === 0}
                aria-label={dayLabel(day)}
                onClick={() => setDate(day)}
              >
                <small>{WEEKDAYS[new Date(`${day}T00:00:00Z`).getUTCDay()]}</small>
                <strong>{Number(day.slice(8))}</strong>
              </button>
            );
          })}
        </div>
        <div className="row">
          <input
            type="date"
            className="grow"
            aria-label="Pick a date"
            value={date}
            onChange={(event) => event.target.value && setDate(event.target.value)}
          />
          <button type="button" onClick={() => setDate(todayLocal())}>Today</button>
        </div>
      </div>
      <label className="field">
        <span>Description</span>
        <textarea rows={3} placeholder="Optional" value={description} onChange={(e) => setDescription(e.target.value)} />
      </label>
      <span role="alert" className="alert">{error}</span>
      <div className="row">
        <button type="submit" className="primary grow">{editing ? 'Save changes' : 'Add transaction'}</button>
        <button type="button" onClick={props.onClose}>Cancel</button>
      </div>
    </Dialog>
  );
}
