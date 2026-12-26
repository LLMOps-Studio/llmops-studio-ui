import { describe, expect, it } from 'vitest';
import { GateProgress } from '../gates/GateProgress';
import type { Run } from '../api/types';
import { DemoData } from '../demo/data';

describe('findings of the usability test', () => {
  it('shows the kept state of a run that is over, not the last live event', () => {
    const node = { node_id: 'report', status: 'succeeded' } as Run['nodes'][number];
    expect(GateProgress.statusOf({ finished_at: '2026-12-25T10:00:00Z' } as Run, node, { report: 'running' })).toBe('succeeded');
    expect(GateProgress.statusOf({ finished_at: null } as Run, node, { report: 'running' })).toBe('running');
  });

  it('has every row of a demo dataset, so an edit loses none', () => {
    const golden = DemoData.assets.find((asset) => asset.name === 'refund-golden')!;
    for (const version of golden.history) expect(DemoData.rows(golden.id, version.number)).toHaveLength(version.rows!);
  });
});
