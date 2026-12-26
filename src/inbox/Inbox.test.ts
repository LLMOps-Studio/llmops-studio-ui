import type { FleetEntry, GateRun, Me, SystemStatus } from '../api/types';
import { Access } from '../auth/access';
import { AgentRelease } from '../fleet/AgentRelease';
import { FLEET, ME } from '../test/fixtures';
import { Inbox } from './Inbox';

const LEAD = new Access(ME);
const VIEWER = new Access({ ...ME, roles: { support: 'viewer' }, permissions: { support: ['agent.read'] } } as Me);
const UP = { gateway: { reachable: true }, labs: [] } as unknown as SystemStatus;
const entry = (agent: string, stage: FleetEntry['stage'], verdict: string | null | 'none', number = 1): FleetEntry => ({
  ...FLEET[0],
  agent,
  ref: `support/${agent}@v${number}`,
  number,
  stage,
  gate: verdict === 'none' ? null : ({ ...FLEET[0].gate, verdict } as GateRun),
});

describe('Inbox', () => {
  it('puts broken parts first, then failures, approvals and unchecked agents', () => {
    const down = {
      gateway: { reachable: true },
      labs: [
        { name: 'rag', installed: true, healthy: false, profile: 'x' },
        { name: 'memory', installed: false, healthy: false, profile: 'y' },
      ],
    } as unknown as SystemStatus;
    const fleet = [entry('a', 'production', 'none'), entry('b', 'candidate', 'PASS'), entry('c', 'production', 'FAIL')];
    expect(Inbox.of(fleet, down, LEAD).map((item) => item.key)).toEqual(['lab-rag', 'support/c-fails', 'support/b-approve', 'support/a-unchecked']);
  });

  it('shows only what the user can do', () => {
    expect(Inbox.of([entry('b', 'candidate', 'PASS'), entry('c', 'production', 'FAIL')], UP, VIEWER)).toEqual([]);
  });

  it('names a newer version that failed, while the live one stays', () => {
    const live = { ...entry('b', 'production', 'PASS'), failed_newest: { ref: 'support/b@v3', number: 3, model: 'm', gate: { ...FLEET[0].gate!, id: 9, verdict: 'FAIL' } as GateRun } };
    const engineer = new Access({ ...ME, permissions: { support: ['agent.read', 'version.create'] } } as Me);
    expect(Inbox.of([live], UP, engineer)).toMatchObject([{ key: 'support/b-rejected', to: '/gates/9', version: { number: 3, stage: 'dev' } }]);
    expect(Inbox.of([live], UP, VIEWER)).toEqual([]);
  });

  it('does not ask for approval of a candidate that did not pass', () => {
    expect(Inbox.of([entry('b', 'candidate', 'FAIL')], UP, LEAD)).toEqual([]);
  });
});

describe('AgentRelease.state', () => {
  const state = (...entries: FleetEntry[]) => AgentRelease.fromFleet(entries)[0].state;

  it('names the worst thing first', () => {
    expect(state(entry('a', 'production', 'FAIL'), entry('a', 'candidate', 'PASS', 2))).toBe('fails');
    expect(state(entry('a', 'production', 'NOT_ENOUGH_DATA'))).toBe('unchecked');
    expect(state(entry('a', 'candidate', 'PASS'))).toBe('approve');
    expect(state(entry('a', 'production', null))).toBe('running');
    expect(state(entry('a', 'candidate', 'FAIL'))).toBe('offline');
  });

  it('sorts the agents that fail to the top', () => {
    const agents = AgentRelease.fromFleet([entry('a', 'candidate', 'FAIL'), entry('b', 'production', 'FAIL')]);
    expect(AgentRelease.worstFirst(agents).map((agent) => agent.head.agent)).toEqual(['b', 'a']);
  });
});
