import { useState } from 'react';
import { ConfirmDelete } from '../components/Dialog';
import { dayLabel, signed } from '../format';
import { reasonName, searchTransactions, sumChanges } from '../rules/ledger';
import type { Reason, Transaction } from '../rules/types';

const PAGE_SIZE = 50;
type Filter = Parameters<typeof searchTransactions>[3];

export function Transactions(props: {
  reasons: Reason[];
  transactions: Transaction[];
  onEdit: (transaction: Transaction) => void;
  onDelete: (id: number) => string;
  onShowSavings: () => void;
}) {
  const { reasons, transactions } = props;
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('');
  const [page, setPage] = useState(0);
  const [deleting, setDeleting] = useState<Transaction>();

  const chosen: Filter =
    filter === '' ? null : filter === 'savings_transfer' || filter === 'savings_interest' ? filter : Number(filter);
  const found = searchTransactions(transactions, reasons, query, chosen);
  const pages = Math.max(1, Math.ceil(found.length / PAGE_SIZE));
  const current = Math.min(page, pages - 1);

  return (
    <>
      <div className="row">
        <input
          type="search"
          className="search"
          aria-label="Search transactions"
          placeholder="Search description or reason"
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setPage(0);
          }}
        />
        <select
          aria-label="Filter by reason"
          value={filter}
          onChange={(event) => {
            setFilter(event.target.value);
            setPage(0);
          }}
        >
          <option value="">All reasons</option>
          {reasons.map((reason) => (
            <option key={reason.id} value={reason.id}>{reason.label}</option>
          ))}
          <option value="savings_transfer">Savings transfer</option>
          <option value="savings_interest">Savings interest</option>
        </select>
        <span className="muted push">
          {found.length} shown · net {signed(sumChanges(found))}
        </span>
      </div>
      <section className="card flush">
        <div className="scroll">
          <table>
            <thead>
              <tr>
                <th>Date</th>
                <th>Reason</th>
                <th className="wide">Description</th>
                <th className="number">Amount</th>
                <th className="number">Actions</th>
              </tr>
            </thead>
            <tbody>
              {found.slice(current * PAGE_SIZE, (current + 1) * PAGE_SIZE).map((t) => (
                <tr key={t.id}>
                  <td className="nowrap">{dayLabel(t.date)}</td>
                  <td><span className="chip">{reasonName(t, reasons)}</span></td>
                  <td className="muted">{t.description || '—'}</td>
                  <td className={`number strong ${t.change > 0 ? 'positive' : ''}`}>{signed(t.change)}</td>
                  <td className="number">
                    {t.kind === 'normal' ? (
                      <>
                        <button className="link" onClick={() => props.onEdit(t)}>Edit</button>
                        <button className="link negative" onClick={() => setDeleting(t)}>Delete</button>
                      </>
                    ) : (
                      <button className="link muted" onClick={props.onShowSavings}>In Savings</button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="between pager">
          <span className="muted">Page {current + 1} of {pages} · {PAGE_SIZE} per page</span>
          <div className="row">
            <button disabled={current === 0} onClick={() => setPage(current - 1)}>Previous</button>
            <button disabled={current >= pages - 1} onClick={() => setPage(current + 1)}>Next</button>
          </div>
        </div>
      </section>
      {deleting && (
        <ConfirmDelete
          title="Delete this transaction?"
          text={`${dayLabel(deleting.date)} · ${reasonName(deleting, reasons)} · ${signed(deleting.change)}. This cannot be undone.`}
          onClose={() => setDeleting(undefined)}
          onConfirm={() => props.onDelete(deleting.id)}
        />
      )}
    </>
  );
}
