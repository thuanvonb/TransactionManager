import { useState } from 'react';
import { ConfirmDelete, Dialog } from '../components/Dialog';
import { dayLabel, digits, format, signed } from '../format';
import { daysBetween, todayLocal } from '../rules/dates';
import { openAccounts, savedTotal } from '../rules/ledger';
import { canRenew, defaultDueDate, suggestedDueDate, type AccountInput } from '../rules/savings';
import type { SavingAccount } from '../rules/types';

const tone = (amount: number) => (amount > 0 ? 'positive' : amount < 0 ? 'negative' : '');

/** Interest may be a loss, so a leading minus is allowed. */
const signedDigits = (text: string) => (text.trim().startsWith('-') ? '-' : '') + digits(text);
const toInterest = (text: string) => (text === '' || text === '-' ? Number.NaN : Number(text));

type Open =
  | { kind: 'new' }
  | { kind: 'update' | 'settle' | 'renew' | 'delete'; account: SavingAccount };

export function Savings(props: {
  accounts: SavingAccount[];
  onCreate: (input: AccountInput, takeFromBalance: boolean) => string;
  onUpdate: (id: number, input: AccountInput, interest: number) => string;
  onSettle: (id: number, interest: number) => string;
  onRenew: (id: number, interest: number, dueDate: string) => string;
  onDelete: (id: number) => string;
}) {
  const [dialog, setDialog] = useState<Open>();
  const today = todayLocal();
  const open = openAccounts(props.accounts);
  const closed = props.accounts
    .filter((a) => a.closedDate !== null)
    .sort((a, b) => b.closedDate!.localeCompare(a.closedDate!) || b.id - a.id);
  const close = () => setDialog(undefined);

  return (
    <>
      <div className="between">
        <span className="muted">
          {open.length} open · {format(savedTotal(open))} including interest
        </span>
        <button className="outline" onClick={() => setDialog({ kind: 'new' })}>+ New saving account</button>
      </div>
      <section className="cards">
        {open.map((account) => {
          const days = daysBetween(today, account.dueDate);
          const ready = canRenew(account, today);
          return (
            <article className="card" key={account.id}>
              <div className="between top">
                <div>
                  <h2>{account.label}</h2>
                  <span className="muted">Opened {dayLabel(account.openedDate)}</span>
                </div>
                <span className={`chip strong ${ready ? 'warn' : ''}`}>
                  {ready ? 'Ready to renew' : `Due in ${days} ${days === 1 ? 'day' : 'days'}`}
                </span>
              </div>
              <strong className="figure">{format(account.principal + account.interest)}</strong>
              <dl>
                <dt>Principal</dt>
                <dd>{format(account.principal)}</dd>
                <dt>Current interest</dt>
                <dd className={tone(account.interest)}>{signed(account.interest)}</dd>
                <dt>Settlement date</dt>
                <dd>{dayLabel(account.dueDate)}</dd>
              </dl>
              <div className="row actions">
                <button className="primary grow" onClick={() => setDialog({ kind: 'settle', account })}>Settle</button>
                <button className="outline" disabled={!ready} onClick={() => setDialog({ kind: 'renew', account })}>
                  Renew with interest
                </button>
              </div>
              <div className="between">
                <small className="muted">
                  {ready ? 'Settlement date reached' : `Renewal opens on ${dayLabel(account.dueDate)}`}
                </small>
                <span>
                  <button className="link" onClick={() => setDialog({ kind: 'update', account })}>Update</button>
                  <button className="link negative" onClick={() => setDialog({ kind: 'delete', account })}>Delete</button>
                </span>
              </div>
            </article>
          );
        })}
      </section>
      <h2>Closed accounts</h2>
      <section className="card flush">
        <div className="scroll">
          <table>
            <thead>
              <tr>
                <th className="wide">Account</th>
                <th>Closed on</th>
                <th>How</th>
                <th className="number">Principal</th>
                <th className="number">Interest</th>
              </tr>
            </thead>
            <tbody>
              {closed.map((account) => (
                <tr key={account.id}>
                  <td className="strong">{account.label}</td>
                  <td className="nowrap">{dayLabel(account.closedDate!)}</td>
                  <td>{account.closedHow === 'renewed' ? 'Renewed' : 'Settled'}</td>
                  <td className="number">{format(account.principal)}</td>
                  <td className={`number strong ${tone(account.interest)}`}>{signed(account.interest)}</td>
                </tr>
              ))}
              {closed.length === 0 && (
                <tr>
                  <td colSpan={5} className="muted">No closed accounts yet.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
      {(dialog?.kind === 'new' || dialog?.kind === 'update') && (
        <AccountForm
          account={dialog.kind === 'update' ? dialog.account : undefined}
          today={today}
          onClose={close}
          onCreate={props.onCreate}
          onUpdate={props.onUpdate}
        />
      )}
      {(dialog?.kind === 'settle' || dialog?.kind === 'renew') && (
        <CloseForm
          account={dialog.account}
          renewing={dialog.kind === 'renew'}
          today={today}
          onClose={close}
          onSettle={props.onSettle}
          onRenew={props.onRenew}
        />
      )}
      {dialog?.kind === 'delete' && (
        <ConfirmDelete
          title={`Delete ${dialog.account.label}?`}
          text={
            dialog.account.transferTxnId !== null
              ? 'The transfer out of your balance is removed too. To cash the account in, use Settle.'
              : 'This removes the account without adding money to your balance. To cash it in, use Settle.'
          }
          onClose={close}
          onConfirm={() => props.onDelete(dialog.account.id)}
        />
      )}
    </>
  );
}

function AccountForm(props: {
  account?: SavingAccount;
  today: string;
  onClose: () => void;
  onCreate: (input: AccountInput, takeFromBalance: boolean) => string;
  onUpdate: (id: number, input: AccountInput, interest: number) => string;
}) {
  const { account, today } = props;
  const [label, setLabel] = useState(account?.label ?? '');
  const [principal, setPrincipal] = useState(account ? String(account.principal) : '');
  const [openedDate, setOpened] = useState(account?.openedDate ?? today);
  const [dueDate, setDue] = useState(account?.dueDate ?? defaultDueDate(today));
  const [interest, setInterest] = useState(String(account?.interest ?? 0));
  const [take, setTake] = useState(true);
  const [error, setError] = useState('');

  const save = () => {
    const input = { label, principal: Number(principal), openedDate, dueDate };
    const refused = account
      ? props.onUpdate(account.id, input, toInterest(interest))
      : props.onCreate(input, take);
    if (refused) setError(refused);
    else props.onClose();
  };

  return (
    <Dialog title={account ? `Update ${account.label}` : 'New saving account'} onClose={props.onClose} onSubmit={save}>
      <label className="field">
        <span>Name</span>
        <input autoFocus value={label} onChange={(e) => setLabel(e.target.value)} />
      </label>
      <label className="field">
        <span>Principal</span>
        <input
          inputMode="numeric"
          value={principal ? format(Number(principal)) : ''}
          onChange={(e) => setPrincipal(digits(e.target.value))}
        />
      </label>
      <label className="field">
        <span>Opened on</span>
        <input type="date" value={openedDate} onChange={(e) => setOpened(e.target.value)} />
      </label>
      <label className="field">
        <span>Date of settlement</span>
        <input type="date" value={dueDate} onChange={(e) => setDue(e.target.value)} />
      </label>
      {account ? (
        <label className="field">
          <span>Current interest (negative for a loss)</span>
          <input value={interest} onChange={(e) => setInterest(signedDigits(e.target.value))} />
        </label>
      ) : (
        <label className="check">
          <input type="checkbox" checked={take} onChange={(e) => setTake(e.target.checked)} />
          <span>
            <strong>Take the principal from my balance</strong>
            <br />
            <small className="muted">Untick for money saved before you started tracking.</small>
          </span>
        </label>
      )}
      <span role="alert" className="alert">{error}</span>
      <div className="row end">
        <button type="button" onClick={props.onClose}>Cancel</button>
        <button type="submit" className="primary">{account ? 'Save' : 'Create account'}</button>
      </div>
    </Dialog>
  );
}

/** Settling returns the money to the balance; renewing rolls it into a new account. */
function CloseForm(props: {
  account: SavingAccount;
  renewing: boolean;
  today: string;
  onClose: () => void;
  onSettle: (id: number, interest: number) => string;
  onRenew: (id: number, interest: number, dueDate: string) => string;
}) {
  const { account, renewing, today } = props;
  const [interest, setInterest] = useState(String(account.interest));
  const [dueDate, setDue] = useState(() => suggestedDueDate(account, today));
  const [error, setError] = useState('');

  const save = () => {
    const refused = renewing
      ? props.onRenew(account.id, toInterest(interest), dueDate)
      : props.onSettle(account.id, toInterest(interest));
    if (refused) setError(refused);
    else props.onClose();
  };

  return (
    <Dialog title={`${renewing ? 'Renew' : 'Settle'} ${account.label}`} onClose={props.onClose} onSubmit={save}>
      <span className="muted">
        {renewing
          ? 'The interest is added to the principal and a new account starts today. Your balance does not change.'
          : 'Confirm the final interest. Use a negative number if part of the principal is lost, for example on early settlement.'}
        {!renewing && today < account.dueDate && ` This account is not due until ${dayLabel(account.dueDate)}.`}
      </span>
      <label className="field">
        <span>Final interest</span>
        <input autoFocus value={interest} onChange={(e) => setInterest(signedDigits(e.target.value))} />
      </label>
      {renewing && (
        <label className="field">
          <span>New date of settlement</span>
          <input type="date" value={dueDate} onChange={(e) => setDue(e.target.value)} />
        </label>
      )}
      <div className="between summary" aria-live="polite">
        <span>{renewing ? 'New principal' : 'Added to balance'}</span>
        <strong>{format(account.principal + (Number(interest) || 0))}</strong>
      </div>
      <span role="alert" className="alert">{error}</span>
      <div className="row end">
        <button type="button" onClick={props.onClose}>Cancel</button>
        <button type="submit" className="primary">{renewing ? 'Start new account' : 'Settle and add to balance'}</button>
      </div>
    </Dialog>
  );
}
