/** The five charts, each fed by the rules in rules/charts.ts. */
import { dayLabel, format, monthLabel, signed } from '../format';
import { balanceSeries, monthlyFlows, spendingByReason, spendingTrend, type Range } from '../rules/charts';
import { monthOf } from '../rules/dates';
import type { Reason, SavingAccount, Transaction } from '../rules/types';
import { ColumnChart } from './ColumnChart';
import { Legend, LineChart } from './LineChart';
import { RankChart } from './RankChart';

export const CHARTS = {
  balance: { tab: 'Balance', title: 'Balance over time' },
  reasons: { tab: 'By reason', title: 'Spending by reason' },
  flows: { tab: 'Income vs expenses', title: 'Monthly income vs expenses' },
  net: { tab: 'Net cash flow', title: 'Net cash flow by month' },
  trend: { tab: 'Category trend', title: 'Spending trend by category' },
};
export type ChartKind = keyof typeof CHARTS;

const BLUE = '#257de0';
const ORANGE = '#f47230';
const SERIES = [BLUE, ORANGE, '#00b894', '#f2a600', '#ee7fac', '#008a17'];
const EMPTY = <span className="muted">No transactions in this range.</span>;

export function Chart(props: {
  kind: ChartKind;
  range: Range;
  today: string;
  startingBalance: number;
  transactions: Transaction[];
  reasons: Reason[];
  accounts: SavingAccount[];
}) {
  const { kind, range, today, transactions, reasons } = props;
  if (!transactions.some((t) => t.date >= range.from && t.date <= range.to)) return EMPTY;

  if (kind === 'balance') {
    const points = balanceSeries(props.startingBalance, transactions, props.accounts, range, today);
    return (
      <LineChart
        step
        labels={points.map((p) => dayLabel(p.date))}
        lines={[
          { label: 'Available balance', color: BLUE, values: points.map((p) => p.balance) },
          { label: 'Net worth', color: ORANGE, values: points.map((p) => p.netWorth) },
        ]}
        readout={(i) =>
          `${dayLabel(points[i].date)}: balance ${format(points[i].balance)} · net worth ${format(points[i].netWorth)}`
        }
        legend={() => ['Available balance', 'Net worth (with savings)']}
      />
    );
  }

  if (kind === 'reasons') {
    const rows = spendingByReason(transactions, reasons, range);
    return rows.length ? <RankChart rows={rows} /> : EMPTY;
  }

  if (kind === 'trend') {
    const { months, series } = spendingTrend(transactions, reasons, range);
    if (!months.length) return EMPTY;
    return (
      <LineChart
        labels={months.map(monthLabel)}
        lines={series.map((s, i) => ({ ...s, color: SERIES[i] }))}
        readout={(i) => `Values for ${monthLabel(months[i])}`}
        legend={(i) => series.map((s) => `${s.label} ${format(s.values[i])}`)}
      />
    );
  }

  const flows = monthlyFlows(transactions, range);
  if (!flows.length) return EMPTY;
  const current = flows.findIndex((f) => f.month === monthOf(today));
  const paired = kind === 'flows';
  return (
    <>
      <ColumnChart
        initial={current >= 0 ? current : flows.length - 1}
        columns={flows.map((f) => ({ label: monthLabel(f.month), values: paired ? [f.income, f.expenses] : [f.net] }))}
        color={(value, series) => (paired ? [BLUE, ORANGE][series] : value >= 0 ? BLUE : ORANGE)}
        readout={(i) => {
          const f = flows[i];
          return paired
            ? `${monthLabel(f.month)}: income ${format(f.income)} · expenses ${format(f.expenses)}`
            : `${monthLabel(f.month)}: net ${signed(f.net)}`;
        }}
      />
      <Legend
        items={[
          { label: paired ? 'Income' : 'Surplus (above zero)', color: BLUE },
          { label: paired ? 'Expenses' : 'Deficit (below zero)', color: ORANGE },
        ]}
      />
      <small className="muted">Income dated on or after the 25th counts toward the following month.</small>
    </>
  );
}
