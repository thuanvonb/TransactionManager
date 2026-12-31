import { useState, type MouseEvent } from 'react';
import { niceBounds, short } from './scale';

export interface Line {
  label: string;
  color: string;
  values: number[];
}

const WIDTH = 1000;
const HEIGHT = 260;

/**
 * `step` holds each value until the next point, for balances.
 * The first line is filled. `readout` describes the hovered point, or the last one.
 */
export function LineChart(props: {
  lines: Line[];
  labels: string[];
  step?: boolean;
  readout: (index: number) => string;
  legend: (index: number) => string[];
}) {
  const { lines, labels, step } = props;
  const [hover, setHover] = useState<number | null>(null);
  const count = labels.length;
  const index = hover !== null && hover < count ? hover : count - 1;

  const all = lines.flatMap((line) => line.values);
  const { low, high } = niceBounds(Math.min(0, ...all), Math.max(0, ...all));
  const x = (i: number) => (step ? (i / Math.max(1, count - 1)) * WIDTH : ((i + 0.5) / count) * WIDTH);
  const y = (value: number) => HEIGHT - ((value - low) / (high - low)) * HEIGHT;
  const path = (values: number[]) =>
    values
      .map((value, i) => {
        if (i === 0) return `M${x(0).toFixed(1)} ${y(value).toFixed(1)}`;
        if (step) return `H${x(i).toFixed(1)} V${y(value).toFixed(1)}`;
        return `L${x(i).toFixed(1)} ${y(value).toFixed(1)}`;
      })
      .join(' ');

  const follow = (event: MouseEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const at = (event.clientX - box.left) / box.width;
    const nearest = step ? Math.round(at * (count - 1)) : Math.floor(at * count);
    setHover(Math.max(0, Math.min(count - 1, nearest)));
  };

  return (
    <>
      <span className="strong readout" aria-live="polite">{props.readout(index)}</span>
      <div className="plot">
        <div className="axis">
          <span>{short(high)}</span>
          <span>{short((low + high) / 2)}</span>
          <span>{short(low)}</span>
        </div>
        <div className="grow">
          <div className="canvas" onMouseMove={follow} onMouseLeave={() => setHover(null)}>
            <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} preserveAspectRatio="none" role="img" aria-label={props.readout(index)}>
              {[0, HEIGHT / 2, HEIGHT].map((line) => (
                <path key={line} d={`M0 ${line} H${WIDTH}`} stroke="#e3e6ec" vectorEffect="non-scaling-stroke" />
              ))}
              {step && lines[0] && (
                <path d={`${path(lines[0].values)} V${y(low)} H0 Z`} fill={lines[0].color} fillOpacity="0.09" />
              )}
              {lines.map((line) => (
                <path
                  key={line.label}
                  d={path(line.values)}
                  fill="none"
                  stroke={line.color}
                  strokeWidth="2"
                  strokeLinejoin="round"
                  vectorEffect="non-scaling-stroke"
                />
              ))}
              {hover !== null && (
                <path d={`M${x(index)} 0 V${HEIGHT}`} stroke="#566074" strokeDasharray="4" vectorEffect="non-scaling-stroke" />
              )}
            </svg>
          </div>
          <div className="between ticks">
            <span>{labels[0]}</span>
            {count > 2 && <span>{labels[Math.floor(count / 2)]}</span>}
            {count > 1 && <span>{labels[count - 1]}</span>}
          </div>
        </div>
      </div>
      <Legend items={props.legend(index).map((label, i) => ({ label, color: lines[i].color }))} />
    </>
  );
}

export function Legend({ items }: { items: { label: string; color: string }[] }) {
  return (
    <div className="legend">
      {items.map((item) => (
        <span key={item.label}>
          <i style={{ background: item.color }} />
          {item.label}
        </span>
      ))}
    </div>
  );
}
