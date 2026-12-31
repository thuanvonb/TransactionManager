import { useState, type FormEvent } from 'react';
import { ConfirmDelete, Dialog } from '../components/Dialog';
import { signed } from '../format';
import { sumChanges } from '../rules/ledger';
import type { Reason, Transaction } from '../rules/types';

export function Reasons(props: {
  reasons: Reason[];
  transactions: Transaction[];
  onAdd: (label: string) => string;
  onRename: (id: number, label: string) => string;
  onDelete: (id: number) => string;
}) {
  const [label, setLabel] = useState('');
  const [error, setError] = useState('');
  const [renaming, setRenaming] = useState<Reason>();
  const [deleting, setDeleting] = useState<Reason>();
  const mine = (reason: Reason) => props.transactions.filter((t) => t.reasonId === reason.id);

  const add = (event: FormEvent) => {
    event.preventDefault();
    const refused = props.onAdd(label);
    setError(refused);
    if (!refused) setLabel('');
  };

  return (
    <div className="narrow">
      <form className="row" onSubmit={add}>
        <input
          className="grow"
          aria-label="New reason"
          placeholder="New reason, e.g. Education"
          value={label}
          onChange={(event) => setLabel(event.target.value)}
        />
        <button type="submit" className="primary">Add reason</button>
      </form>
      <span role="alert" className="alert">{error}</span>
      <section className="card flush">
        <table>
          <thead>
            <tr>
              <th className="wide">Reason</th>
              <th className="number">Transactions</th>
              <th className="number">Net total</th>
              <th className="number">Actions</th>
            </tr>
          </thead>
          <tbody>
            {props.reasons.map((reason) => {
              const rows = mine(reason);
              const total = sumChanges(rows);
              return (
                <tr key={reason.id}>
                  <td className="strong">{reason.label}</td>
                  <td className="number">{rows.length}</td>
                  <td className={`number ${total > 0 ? 'positive' : ''}`}>{signed(total)}</td>
                  <td className="number">
                    <button className="link" onClick={() => setRenaming(reason)}>Edit</button>
                    <button className="link negative" onClick={() => setDeleting(reason)}>Delete</button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>
      {renaming && (
        <Rename reason={renaming} onClose={() => setRenaming(undefined)} onSave={props.onRename} />
      )}
      {deleting && (
        <ConfirmDelete
          title={`Delete reason ${deleting.label}?`}
          text={`${mine(deleting).length} transactions using it will show as 'Unknown'.`}
          onClose={() => setDeleting(undefined)}
          onConfirm={() => props.onDelete(deleting.id)}
        />
      )}
    </div>
  );
}

function Rename(props: { reason: Reason; onClose: () => void; onSave: (id: number, label: string) => string }) {
  const [label, setLabel] = useState(props.reason.label);
  const [error, setError] = useState('');
  return (
    <Dialog
      title="Edit reason"
      onClose={props.onClose}
      onSubmit={() => {
        const refused = props.onSave(props.reason.id, label);
        if (refused) setError(refused);
        else props.onClose();
      }}
    >
      <label className="field">
        <span>Reason</span>
        <input autoFocus value={label} onChange={(event) => setLabel(event.target.value)} />
      </label>
      <span role="alert" className="alert">{error}</span>
      <div className="row end">
        <button type="button" onClick={props.onClose}>Cancel</button>
        <button type="submit" className="primary">Save</button>
      </div>
    </Dialog>
  );
}
