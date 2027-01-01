import { useMemo, useState } from 'react';
import { format, monthLabel, signed } from '../format';
import { todayLocal } from '../rules/dates';
import { statistics, type Amounts, type ReasonGrid, type StatsAgg, type StatsMode } from '../rules/statistics';
import type { Reason, Transaction } from '../rules/types';

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];
const MODES: [StatsMode, string][] = [['year', 'Year-wise'], ['month', 'Month-wise']];
const AGGS: [StatsAgg, string][] = [['sum', 'Sum'], ['average', 'Average']];

const money = (value: number) => format(Math.round(value));
const cell = (value: number | null) => (value === null ? '—' : money(value));

export function Statistics(props: { transactions: Transaction[]; reasons: Reason[] }) {
  const [mode, setMode] = useState<StatsMode>('year');
  const [agg, setAgg] = useState<StatsAgg>('sum');
  const today = todayLocal();
  const stats = useMemo(
    () => statistics(props.transactions, props.reasons, mode, agg, today),
    [props.transactions, props.reasons, mode, agg, today],
  );
  const yearly = mode === 'year';
  const average = agg === 'average';
  const byCalendarMonth = !yearly && average;
  const plural = (count: number, unit: string) => `${count} ${unit}${count === 1 ? '' : 's'}`;

  const columns = stats.columns.map((column, i) =>
    yearly ? (column ?? '—') : MONTH_NAMES[i].slice(0, 3),
  );
  const netNote = !average
    ? 'Income dated on or after the 25th counts toward the following month. Upcoming months are not counted.'
    : yearly
      ? 'A typical month in each year. Upcoming months are left out.'
      : 'Each calendar month averaged across the years recorded. Upcoming months are left out.';
  const reasonNote = [
    yearly
      ? `${average ? 'Average per month in each year, including months with nothing.' : 'Total for each year.'} Largest in the latest year first.`
      : `${average ? 'Average per year for each calendar month.' : 'All years added together for each calendar month.'} Scroll sideways for all months.`,
    'Upcoming months are left out.',
  ].join(' ');
  const reasonTitle = (what: 'expenses' | 'income') =>
    `${average ? 'Average' : 'Total'} ${what} by reason${yearly ? '' : ', by calendar month'}`;
  let changeHeading: string | null = null;
  if (yearly) {
    const names = stats.compared?.map((number) => MONTH_NAMES[Number(number) - 1].slice(0, 3));
    changeHeading = !names ? 'Change' : `Change (${names[0] === names[1] ? names[0] : names.join('–')})`;
  }
  const totalLabel = !average ? 'Total' : yearly ? 'Per month' : 'Per year';

  return (
    <>
      <div className="between">
        <Switch label="Group by" options={MODES} value={mode} onChange={setMode} />
        <Switch label="Show as" options={AGGS} value={agg} onChange={setAgg} />
      </div>
      <PeriodTable
        title={
          byCalendarMonth
            ? 'Average net by calendar month'
            : !yearly ? 'Net by month' : average ? 'Average monthly net by year' : 'Net by year'
        }
        note={netNote}
        heading={yearly ? 'Year' : byCalendarMonth ? 'Calendar month' : 'Month'}
        rows={stats.net.map((row) => ({
          key: row.key,
          label: yearly ? row.key : byCalendarMonth ? MONTH_NAMES[Number(row.key) - 1] : monthLabel(row.key),
          tag: row.upcoming
            ? 'upcoming'
            : row.years !== null
              ? plural(row.years, 'year')
              : row.partial !== null ? plural(row.partial, 'month') : '',
          amounts: row.amounts,
          upcoming: row.upcoming,
        }))}
        total={{ label: average ? 'Per month' : 'Total to date', amounts: stats.netTotal }}
      />
      <ReasonTable
        title={reasonTitle('expenses')}
        note={reasonNote}
        columns={columns}
        grid={stats.expenses}
        totalLabel={totalLabel}
        changeHeading={changeHeading}
      />
      <ReasonTable
        title={reasonTitle('income')}
        note={reasonNote}
        columns={columns}
        grid={stats.income}
        totalLabel={totalLabel}
        changeHeading={changeHeading}
      />
    </>
  );
}

function Switch<T extends string>(props: {
  label: string;
  options: [T, string][];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <div className="segmented" role="group" aria-label={props.label}>
      {props.options.map(([key, label]) => (
        <button key={key} aria-pressed={props.value === key} onClick={() => props.onChange(key)}>{label}</button>
      ))}
    </div>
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
  heading: string;
  rows: { key: string; label: string; tag: string; amounts: Amounts | null; upcoming: boolean }[];
  total: { label: string; amounts: Amounts };
}) {
  const cells = (amounts: Amounts | null) =>
    amounts === null ? (
      <>
        <td className="number">—</td>
        <td className="number">—</td>
        <td className="number">—</td>
      </>
    ) : (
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
              <th>{props.heading}</th>
              <th className="number">Income</th>
              <th className="number">Expenses</th>
              <th className="number">Net</th>
            </tr>
          </thead>
          <tbody>
            {props.rows.map((row) => (
              <tr key={row.key} className={row.upcoming ? 'upcoming' : ''}>
                <td className="strong nowrap">
                  {row.label}
                  {row.tag && <small className="muted tag">{row.tag}</small>}
                </td>
                {cells(row.amounts)}
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <td>{props.total.label}</td>
              {cells(props.total.amounts)}
            </tr>
          </tfoot>
        </table>
      </div>
    </section>
  );
}

const percent = (change: number | null) =>
  change === null ? '—' : `${change > 0 ? '+' : ''}${change}%`;

function ReasonTable(props: {
  title: string;
  note: string;
  columns: string[];
  grid: ReasonGrid;
  totalLabel: string;
  /** null when the table has no Change column. */
  changeHeading: string | null;
}) {
  const cells = (values: (number | null)[], change: number | null) => (
    <>
      {values.map((value, i) => (
        <td className="number" key={i}>{cell(value)}</td>
      ))}
      {props.changeHeading !== null && <td className="number">{percent(change)}</td>}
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
              {props.changeHeading !== null && <th className="number nowrap">{props.changeHeading}</th>}
            </tr>
          </thead>
          <tbody>
            {props.grid.rows.map((row) => (
              <tr key={row.label}>
                <td className="strong nowrap">{row.label}</td>
                {cells(row.values, row.change)}
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <td>{props.totalLabel}</td>
              {cells(props.grid.totals, props.grid.totalChange)}
            </tr>
          </tfoot>
        </table>
      </div>
    </section>
  );
}
