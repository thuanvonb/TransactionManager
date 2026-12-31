import { format } from '../format';
import type { ReasonSpend } from '../rules/charts';
import { short } from './scale';

export function RankChart({ rows }: { rows: ReasonSpend[] }) {
  const total = rows.reduce((sum, row) => sum + row.total, 0);
  return (
    <>
      <span className="strong readout">Total spent: {format(total)}</span>
      <div className="rank">
        {rows.map((row) => (
          <div key={row.label} title={format(row.total)}>
            <span className="rank-label">{row.label}</span>
            <div className="grow">
              <div className="rank-bar" style={{ width: `${(row.total / rows[0].total) * 100}%` }} />
            </div>
            <strong>{short(row.total)}</strong>
            <span className="muted">{(row.share * 100).toFixed(1)}%</span>
          </div>
        ))}
      </div>
    </>
  );
}
