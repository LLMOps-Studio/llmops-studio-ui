import type { CheckSummary, FleetEntry, GateSummary, RateSummary } from '../api/types';

const RATE_NAMES: [name: string, label: string][] = [
  ['match', 'Match rate'],
  ['schema_valid', 'Schema compliance'],
  ['json_valid', 'JSON valid'],
];

/**
 * One agent of the fleet, from the fleet entries of its versions: the head
 * version (production, else the newest), the candidate, the release step.
 */
export class AgentRelease {
  readonly head: FleetEntry;
  readonly newest: FleetEntry;
  readonly candidate: FleetEntry | undefined;

  private constructor(readonly versions: FleetEntry[]) {
    const byNumber = [...versions].sort((a, b) => b.number - a.number);
    this.newest = byNumber[0];
    this.head = byNumber.find((entry) => entry.stage === 'production') ?? this.newest;
    this.candidate = byNumber.find((entry) => entry.stage === 'candidate' && entry !== this.head);
  }

  /** Groups the entries by agent; the order of first appearance is kept. */
  static fromFleet(entries: FleetEntry[]): AgentRelease[] {
    const groups = new Map<string, FleetEntry[]>();
    for (const entry of entries) {
      const key = `${entry.project}/${entry.agent}`;
      groups.set(key, [...(groups.get(key) ?? []), entry]);
    }
    return [...groups.values()].map((versions) => new AgentRelease(versions));
  }

  get key(): string {
    return `${this.head.project}/${this.head.agent}`;
  }

  get summary(): GateSummary | null | undefined {
    return this.head.gate?.summary;
  }

  /** The verdict of the gate of the head version; undefined when it has none. */
  get verdict(): string | null | undefined {
    return this.head.gate ? this.head.gate.verdict : undefined;
  }

  /** Register, version, gate, candidate, production: how many are done for the newest version. */
  get stepsDone(): number {
    const newest = this.newest;
    return [true, true, Boolean(newest.gate), ['candidate', 'production'].includes(newest.stage), newest.stage === 'production'].filter(Boolean).length;
  }

  get needsAttention(): boolean {
    return this.verdict !== 'PASS' && this.verdict !== null;
  }

  /** The headline rate of the head gate and its check. */
  get rate(): { label: string; rate: RateSummary; check: CheckSummary | undefined } | undefined {
    for (const [name, label] of RATE_NAMES) {
      const rate = this.summary?.rates.find((item) => item.name === name);
      if (rate) return { label, rate, check: this.summary?.checks.find((check) => check.name === name) };
    }
    return undefined;
  }

  /** The next thing to do, in a few words. */
  get next(): string {
    if (!this.head.gate) return 'run a gate';
    if (this.head.gate.verdict === null) return 'gate running';
    if (this.candidate && this.head.stage === 'production') return `v${this.candidate.number} is a candidate`;
    if (this.head.gate.verdict === 'NOT_ENOUGH_DATA') {
      const check = this.summary?.checks.find((item) => item.n_needed);
      return check?.n_needed ? `add ${Math.max(0, check.n_needed - check.n)} rows` : 'add rows';
    }
    if (this.head.gate.verdict === 'FAIL') return 'see why it failed';
    if (this.head.stage === 'candidate') return 'ready to promote';
    if (this.head.stage === 'production') return 'in production';
    return 'make it a candidate';
  }
}
