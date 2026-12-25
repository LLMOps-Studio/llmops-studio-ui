import type { ProjectQuota } from '../api/types';
import { allowanceOf } from './TokensLeft';

const quota = (part: Partial<ProjectQuota>): ProjectQuota => ({ project: 'support', day: '2026-12-25', requests_today: 400, tokens_today: 50_000, requests_per_day: null, tokens_per_day: null, ...part });

describe('allowanceOf', () => {
  it('names the limit that ends first', () => {
    expect(allowanceOf(quota({ tokens_per_day: 200_000 }))).toEqual({ text: '150,000 tokens left', left: 0.75 });
    expect(allowanceOf(quota({ tokens_per_day: 200_000, requests_per_day: 500 }))).toEqual({ text: '100 requests left', left: 0.2 });
  });

  it('never goes under zero, and tells the use when there is no limit', () => {
    expect(allowanceOf(quota({ tokens_per_day: 10_000 }))).toEqual({ text: '0 tokens left', left: 0 });
    expect(allowanceOf(quota({}))).toEqual({ text: '50,000 tokens used', left: null });
  });
});
