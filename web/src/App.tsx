import { useState, type FormEvent } from 'react';
import { getStartingBalance, getTotals, setStartingBalance } from './db/settings';
import { useDataFile } from './useDataFile';

const format = (amount: number) => amount.toLocaleString('en-US');
const supported = 'showOpenFilePicker' in window;

export function App() {
  const data = useDataFile();
  const { session, status, error, busy } = data;

  if (!supported) {
    return (
      <main>
        <h1>Transaction Manager</h1>
        <p className="alert">This browser cannot save to a local file. Open the app in Chrome or Edge on a desktop.</p>
      </main>
    );
  }

  return (
    <main>
      <h1>Transaction Manager</h1>
      <section>
        <h2>Data file</h2>
        <span className="muted">{session ? session.name : 'No file open.'}</span>
        <div className="row">
          {!session && data.lastName && (
            <button className="primary" onClick={data.reopen} disabled={busy}>
              Reopen {data.lastName}
            </button>
          )}
          <button onClick={data.openFile} disabled={busy}>Open file</button>
          <button onClick={data.createFile} disabled={busy}>New file</button>
        </div>
        {session && (
          <span role="status" className={status === 'saved' || status === 'saving' ? 'muted' : 'alert'}>
            {status === 'saved' && 'All changes saved.'}
            {status === 'saving' && 'Saving…'}
            {status === 'error' && 'Unsaved changes: the file could not be written.'}
            {status === 'conflict' && 'The file changed on disk. Reload it; your last change is not saved.'}
          </span>
        )}
        {status === 'error' && <button onClick={data.retry} disabled={busy}>Retry save</button>}
        {status === 'conflict' && <button onClick={data.reload} disabled={busy}>Reload file</button>}
        {error && <span role="alert" className="alert">{error}</span>}
      </section>
      {session && (
        <Balance
          // Reset the input when another file is opened or the saved value changes.
          key={`${session.name}:${getStartingBalance(session.db)}`}
          starting={getStartingBalance(session.db)}
          totals={getTotals(session.db)}
          disabled={busy || status === 'conflict'}
          onSave={(amount) => data.change((db) => setStartingBalance(db, amount))}
        />
      )}
    </main>
  );
}

function Balance(props: {
  starting: number;
  totals: { count: number; sum: number };
  disabled: boolean;
  onSave: (amount: number) => void;
}) {
  const [text, setText] = useState(String(props.starting));
  const submit = (event: FormEvent) => {
    event.preventDefault();
    props.onSave(Number(text));
  };

  return (
    <section>
      <h2>Balance {format(props.starting + props.totals.sum)}</h2>
      <span className="muted">{format(props.totals.count)} transactions</span>
      <form className="row" onSubmit={submit}>
        <label htmlFor="starting">Starting balance</label>
        <input
          id="starting"
          inputMode="numeric"
          value={text}
          onChange={(event) => setText(event.target.value.replace(/\D/g, '').slice(0, 9))}
        />
        <button className="primary" type="submit" disabled={props.disabled}>Save</button>
      </form>
    </section>
  );
}
