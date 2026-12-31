/** Rounds the axis out to tidy numbers. */
export function niceBounds(low: number, high: number): { low: number; high: number } {
  const span = high - low || Math.abs(high) || 1;
  const magnitude = 10 ** Math.floor(Math.log10(span / 4));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * magnitude).find((s) => s >= span / 4)!;
  const bottom = Math.floor(low / step) * step;
  const top = Math.ceil(high / step) * step;
  return { low: bottom, high: top === bottom ? bottom + step : top };
}

export function short(amount: number): string {
  const size = Math.abs(amount);
  const sign = amount < 0 ? '-' : '';
  const trim = (value: number) => String(Math.round(value * 10) / 10);
  if (size >= 1e9) return `${sign}${trim(size / 1e9)}B`;
  if (size >= 1e6) return `${sign}${trim(size / 1e6)}M`;
  if (size >= 1e3) return `${sign}${trim(size / 1e3)}K`;
  return `${sign}${Math.round(size)}`;
}
