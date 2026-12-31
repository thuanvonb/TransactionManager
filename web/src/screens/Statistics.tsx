import { useMemo, useState } from 'react';
import { format, monthLabel, signed } from '../format';
import { todayLocal } from '../rules/dates';
import { statistics, type Amounts, type PeriodRow, type ReasonGrid, type StatsMode } from '../rules/statistics';
import type { Reason, Transaction } from '../rules/types';

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];
const MODES: [StatsMode, string][] = [['year', 'Year-wise'], ['month', 'Month-wise']];

const money = (value: number) => format(Math.round(value));
const cell = (value: number | null) => (value === null ? '—' : money(value));
const plural = (count: number, unit: string) => `${count} ${unit}${count === 1 ? '' : 's'}`;

export function Statistics(props: { transactions: Transaction[]; reasons: Reason[] }) {
  const [mode, setMode] = useState<StatsMode>('year');
  const today = todayLocal();
  const stats = useMemo(
    () => statistics(props.transactions, props.reasons, mode, today),
    [props.transactions, props.reasons, mode, today],
  );
  const yearly = mode === 'year';

  const netLabel = (row: PeriodRow) => ({
    label: yearly ? row.key : monthLabel(row.key),
    tag: row.upcoming ? 'upcoming' : '',
  });
  const averageLabel = (row: PeriodRow) =>
    yearly
      ? { label: row.key, tag: row.count < 12 ? plural(row.count, 'month') : '' }
      : { label: MONTH_NAMES[Number(row.key) - 1], tag: plural(row.count, 'year') };

  const columns = stats.columns.map((column, i) =>
    yearly ? (column ?? '—') : MONTH_NAMES[i].slice(0, 3),
  );
  const note = yearly
    ? 'Average per month in each year, including months with nothing. Largest in the latest year first.'
    : 'Each calendar month averaged across the years recorded. Largest overall first. Scroll sideways for all months.';

  return (
    <>
      <div className="between">
        <div className="segmented" role="group" aria-label="Group by">
          {MODES.map(([key, label]) => (
            <button key={key} aria-pressed={mode === key} onClick={() => setMode(key)}>{label}</button>
          ))}
        </div>
        <span className="muted">All recorded history</span>
      </div>
      <div className="pair">
        <PeriodTable
          title={yearly ? 'Net by year' : 'Net by month'}
          note="Income dated on or after the 25th counts toward the following month."
          headings={[yearly ? 'Year' : 'Month', 'Income', 'Expenses', 'Net']}
          rows={stats.net.map((row) => ({ ...row, ...netLabel(row) }))}
          total={{ label: 'Total', ...stats.netTotal }}
        />
        <PeriodTable
          title={yearly ? 'Average per month, by year' : 'Average by calendar month'}
          note={`${yearly ? 'What a typical month looked like in each year.' : 'Each month averaged across the years recorded.'} Upcoming months are left out.`}
          headings={[yearly ? 'Year' : 'Calendar month', 'Avg income', 'Avg spending', 'Avg net']}
          rows={stats.averages.map((row) => ({ ...row, ...averageLabel(row) }))}
          total={{ label: yearly ? 'All years' : 'All months', ...stats.averageTotal }}
        />
      </div>
      <ReasonTable
        title={yearly ? 'Average monthly expenses by reason' : 'Expenses by reason, average per calendar month'}
        note={note}
        columns={columns}
        grid={stats.expenses}
        change={yearly}
      />
      <ReasonTable
        title={yearly ? 'Average monthly income by reason' : 'Income by reason, average per calendar month'}
        note={note}
        columns={columns}
        grid={stats.income}
        change={yearly}
      />
    </>
  );
}

function Heading({ title, note }: { title: string; note: string }) {
  return (
    <div className="table-heading">
      <h2>{title}</h2>
      <small className="muted">{note}</small>
    </div>
  );
}

function PeriodTable(props: {
  title: string;
  note: string;
  headings: string[];
  rows: (Amounts & { key: string; label: string; tag: string })[];
  total: Amounts & { label: string };
}) {
  const cells = (amounts: Amounts) => (
    <>
      <td className="number">{money(amounts.income)}</td>
      <td className="number">{money(amounts.expenses)}</td>
      <td className={`number strong ${amounts.net < 0 ? 'negative' : 'positive'}`}>{signed(Math.round(amounts.net))}</td>
    </>
  );
  return (
    <section className="card flush">
      <Heading title={props.title} note={props.note} />
      <div className="scroll tall">
        <table>
          <thead>
            <tr>
              {props.headings.map((heading, i) => (
                <th key={heading} className={i ? 'number' : ''}>{heading}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {props.rows.map((row) => (
              <tr key={row.key}>
                <td className="strong nowrap">
                  {row.label}
                  {row.tag && <small className="muted tag">{row.tag}</small>}
                </td>
                {cells(row)}
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <td>{props.total.label}</td>
              {cells(props.total)}
            </tr>
          </tfoot>
        </table>
      </div>
    </section>
  );
}

/** The change from the second-latest year to the latest. */
function changeText(values: (number | null)[]): string {
  const [before, after] = values.slice(-2);
  if (!before || after === null) return '—';
  const percent = Math.round(((after - before) / before) * 100);
  return `${percent > 0 ? '+' : ''}${percent}%`;
}

function ReasonTable(props: {
  title: string;
  note: string;
  columns: string[];
  grid: ReasonGrid;
  change: boolean;
}) {
  const cells = (values: (number | null)[]) => (
    <>
      {values.map((value, i) => (
        <td className="number" key={i}>{cell(value)}</td>
      ))}
      {props.change && <td className="number">{changeText(values)}</td>}
    </>
  );
  return (
    <section className="card flush">
      <Heading title={props.title} note={props.note} />
      <div className="scroll">
        <table className="frozen">
          <thead>
            <tr>
              <th>Reason</th>
              {props.columns.map((column, i) => (
                <th className="number" key={i}>{column}</th>
              ))}
              {props.change && <th className="number">Change</th>}
            </tr>
          </thead>
          <tbody>
            {props.grid.rows.map((row) => (
              <tr key={row.label}>
                <td className="strong nowrap">{row.label}</td>
                {cells(row.values)}
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <td>Total</td>
              {cells(props.grid.totals)}
            </tr>
          </tfoot>
        </table>
      </div>
    </section>
  );
}
