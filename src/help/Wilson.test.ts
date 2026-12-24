import { FAILED_GATE } from '../test/fixtures';
import { Wilson } from './Wilson';

describe('Wilson', () => {
  it('gives the interval of the gate', () => {
    // 24 of 40: the figures of a gate that the API calculated.
    const rate = FAILED_GATE.summary!.rates.find((item) => item.name === 'match')!;
    const band = Wilson.interval(rate.k, rate.n);
    expect(band.lower).toBeCloseTo(rate.lower, 2);
    expect(band.upper).toBeCloseTo(rate.upper, 2);
  });

  it('stays between 0 and 1', () => {
    expect(Wilson.interval(10, 10).upper).toBeLessThanOrEqual(1);
    expect(Wilson.interval(0, 10).lower).toBeCloseTo(0, 6);
  });
});
