import { useLayoutEffect, useRef, useState } from 'react';
import { niceBounds, short } from './scale';

export interface Column {
  label: string;
  /** One bar per series. Negative values hang below zero. */
  values: number[];
}

export function ColumnChart(props: {
  columns: Column[];
  color: (value: number, series: number) => string;
  readout: (index: number) => string;
  /** Shown before the pointer is over a column. */
  initial: number;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const index = hover !== null && hover < props.columns.length ? hover : props.initial;
  const all = props.columns.flatMap((column) => column.values);
  const { low, high } = niceBounds(Math.min(0, ...all), Math.max(0, ...all));
  const percent = (value: number) => ((high - value) / (high - low)) * 100;
  // Long ranges scroll; start at the latest month.
  const scroller = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    scroller.current!.scrollLeft = scroller.current!.scrollWidth;
  }, [props.columns.length]);

  return (
    <>
      <span className="strong readout" aria-live="polite">{props.readout(index)}</span>
      <div className="plot">
        <div className="axis">
          <span>{short(high)}</span>
          <span>{short((low + high) / 2)}</span>
          <span>{short(low)}</span>
        </div>
        <div className="columns" ref={scroller} onMouseLeave={() => setHover(null)}>
          {props.columns.map((column, i) => (
            <div className="column" key={column.label} onMouseEnter={() => setHover(i)}>
              <div className="bars">
                <div className="zero" style={{ top: `${percent(0)}%` }} />
                {column.values.map((value, series) => (
                  <div className="slot" key={series}>
                    <div
                      className={value < 0 ? 'bar down' : 'bar'}
                      style={{
                        top: `${percent(Math.max(value, 0))}%`,
                        height: `${(Math.abs(value) / (high - low)) * 100}%`,
                        background: props.color(value, series),
                      }}
                    />
                  </div>
                ))}
              </div>
              <small className="muted nowrap">{column.label}</small>
            </div>
          ))}
        </div>
      </div>
    </>
  );
}
