import { describe, expect, it } from 'vitest';
import { niceBounds, short } from './scale';

describe('niceBounds', () => {
  it('covers the data with tidy limits', () => {
    expect(niceBounds(0, 87)).toEqual({ low: 0, high: 100 });
    expect(niceBounds(-30, 120)).toEqual({ low: -50, high: 150 });
  });

  it('never returns an empty range', () => {
    for (const value of [0, 500, -500]) {
      const { low, high } = niceBounds(value, value);
      expect(high).toBeGreaterThan(low);
    }
  });
});

describe('short', () => {
  it('abbreviates large amounts', () => {
    expect([short(950), short(-1500), short(32_000_000), short(3_688_399_804)]).toEqual(['950', '-1.5K', '32M', '3.7B']);
  });
});
