import { useState, type FormEvent } from 'react';
import { digits, format } from '../format';

export function Settings(props: {
  startingBalance: number;
  balance: number;
  fileName: string;
  /** Another file cannot be opened while this one has unsaved changes. */
  canSwitch: boolean;
  onSave: (amount: number) => string;
  onOpen: () => void;
  onCreate: () => void;
}) {
  const [text, setText] = useState(String(props.startingBalance));
  const [error, setError] = useState('');
  const submit = (event: FormEvent) => {
    event.preventDefault();
    setError(props.onSave(Number(text)));
  };

  return (
    <div className="narrow">
      <form className="card" onSubmit={submit}>
        <h2>Starting balance</h2>
        <label className="field">
          <span>Amount you had before tracking</span>
          <input inputMode="numeric" value={text ? format(Number(text)) : ''} onChange={(e) => setText(digits(e.target.value))} />
        </label>
        <span className="muted">The starting balance is added to your transaction total to show your current balance.</span>
        <div className="between summary">
          <span>Available balance</span>
          <strong>{format(props.balance)}</strong>
        </div>
        <span role="alert" className="alert">{error}</span>
        <div><button type="submit" className="primary">Save settings</button></div>
      </form>
      <section className="card">
        <h2>Data file</h2>
        <span className="muted">{props.fileName}</span>
        <div className="row">
          <button onClick={props.onOpen} disabled={!props.canSwitch}>Open another file</button>
          <button onClick={props.onCreate} disabled={!props.canSwitch}>New file</button>
        </div>
      </section>
    </div>
  );
}
