import type { GateRun } from '../api/types';

export type GateGroup = 'look' | 'running' | 'passed';

/** The gates of one agent, the newest first. */
export class AgentGates {
  private constructor(
    readonly key: string,
    readonly gates: GateRun[],
  ) {}

  /** Groups gates by agent; the agents that need a person come first. */
  static group(gates: GateRun[]): AgentGates[] {
    const found = new Map<string, GateRun[]>();
    for (const gate of [...gates].sort((a, b) => b.created_at.localeCompare(a.created_at))) {
      const key = gate.version.split('@')[0];
      found.set(key, [...(found.get(key) ?? []), gate]);
    }
    const order: GateGroup[] = ['look', 'running', 'passed'];
    return [...found].map(([key, own]) => new AgentGates(key, own)).sort((a, b) => order.indexOf(a.state) - order.indexOf(b.state));
  }

  get name(): string {
    return this.key.split('/')[1];
  }

  get newest(): GateRun {
    return this.gates[0];
  }

  get state(): GateGroup {
    const { verdict } = this.newest;
    return verdict === null ? 'running' : verdict === 'PASS' ? 'passed' : 'look';
  }

  /** The last gates, the oldest first: read from left to right. */
  trend(count: number): GateRun[] {
    return this.gates.slice(0, count).reverse();
  }
}
