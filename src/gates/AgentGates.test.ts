import type { GateRun } from '../api/types';
import { AgentGates } from './AgentGates';

const gate = (id: number, version: string, verdict: string | null) => ({ id, version, verdict, created_at: `2026-12-${10 + id}T00:00:00Z` }) as GateRun;

describe('AgentGates', () => {
  it('groups by agent, the newest gate gives the state, and trouble comes first', () => {
    const groups = AgentGates.group([gate(1, 's/a@v1', 'FAIL'), gate(3, 's/a@v2', 'PASS'), gate(2, 's/b@v1', 'NOT_ENOUGH_DATA'), gate(4, 's/c@v1', null)]);
    expect(groups.map((group) => [group.name, group.state])).toEqual([['b', 'look'], ['c', 'running'], ['a', 'passed']]);
    expect(groups[2].trend(14).map((item) => item.id)).toEqual([1, 3]);
  });
});
