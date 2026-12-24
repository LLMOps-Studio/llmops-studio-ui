import type { GateRun, Run } from '../api/types';
import { FAILED_GATE, RUN } from '../test/fixtures';
import { GateProgress } from './GateProgress';

const run = (statuses: Record<string, string>): Run =>
  ({ ...RUN, nodes: Object.entries(statuses).map(([type, status]) => ({ ...RUN.nodes[0], node_id: type, node_type: type, status })) }) as Run;
const states = (verdict: string | null, statuses: Record<string, string>, live: Record<string, string> = {}) =>
  GateProgress.steps({ ...FAILED_GATE, verdict } as GateRun, run(statuses), live).map((step) => step.state);

describe('GateProgress', () => {
  it('follows the nodes of a running gate, live states first', () => {
    const nodes = { dataset_loader: 'succeeded', model_ref: 'succeeded', generate: 'pending', match_scorer: 'pending', gate: 'pending' };
    expect(states(null, nodes, { generate: 'running' })).toEqual(['done', 'runs', 'waits', 'waits']);
  });

  it('shows where a gate broke', () => {
    expect(states('ERROR', { dataset_loader: 'succeeded', generate: 'failed', match_scorer: 'skipped', gate: 'skipped' })).toEqual(['done', 'failed', 'waits', 'waits']);
  });

  it('shows a stopped gate as stopped, not as done', () => {
    expect(states('STOPPED', { dataset_loader: 'succeeded', generate: 'stopped', match_scorer: 'skipped', gate: 'skipped' })).toEqual(['done', 'stopped', 'stopped', 'stopped']);
  });
});
