import { t } from '../i18n';
import type { CheckSummary, FleetEntry, GateSummary, RateSummary } from '../api/types';

const RATE_NAMES: [name: string, label: string][] = [
  ['match', 'Match rate'],
  ['schema_valid', 'Schema compliance'],
  ['json_valid', 'JSON valid'],
  ['security_recall', 'Security recall'],
];

export type AgentState = 'fails' | 'unchecked' | 'approve' | 'close' | 'running' | 'ok' | 'offline';
const ORDER: AgentState[] = ['fails', 'unchecked', 'approve', 'close', 'running', 'ok', 'offline'];
/** A lower bound less than this above the limit is close to it. */
const CLOSE = 0.02;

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

  /** The state of the agent in one word; the first one that is true. */
  get state(): AgentState {
    const live = this.head.stage === 'production';
    const waiting = this.candidate ?? (this.head.stage === 'candidate' ? this.head : undefined);
    if (live && (this.verdict === 'FAIL' || this.verdict === 'ERROR')) return 'fails';
    if (this.verdict === null) return 'running';
    if (live && this.verdict !== 'PASS') return 'unchecked';
    if (waiting?.gate?.verdict === 'PASS') return 'approve';
    if (!live) return 'offline';
    const limit = this.rate?.check?.threshold;
    return this.rate && limit !== null && limit !== undefined && this.rate.rate.lower - limit < CLOSE ? 'close' : 'ok';
  }

  /** The agents that need a person first; the same state by name. */
  static worstFirst(agents: AgentRelease[]): AgentRelease[] {
    return [...agents].sort((a, b) => ORDER.indexOf(a.state) - ORDER.indexOf(b.state) || a.key.localeCompare(b.key));
  }

  get needsAttention(): boolean {
    return this.verdict !== 'PASS' && this.verdict !== null;
  }

  /** The headline rate of the head gate and its check. */
  get rate(): { label: string; rate: RateSummary; check: CheckSummary | undefined } | undefined {
    for (const [name, label] of RATE_NAMES) {
      const rate = this.summary?.rates.find((item) => item.name === name);
      if (rate) return { label: t(label), rate, check: this.summary?.checks.find((check) => check.name === name) };
    }
    return undefined;
  }

  /** The next thing to do, in a few words. */
  get next(): string {
    if (!this.head.gate) return t('run a gate');
    if (this.head.gate.verdict === null) return t('gate running');
    if (this.candidate && this.head.stage === 'production') return t('v{0} is a candidate', this.candidate.number);
    if (this.head.gate.verdict === 'NOT_ENOUGH_DATA') {
      const check = this.summary?.checks.find((item) => item.n_needed);
      return check?.n_needed ? t('add {0} rows', Math.max(0, check.n_needed - check.n)) : t('add rows');
    }
    if (this.head.gate.verdict === 'FAIL') return t('see why it failed');
    if (this.head.stage === 'candidate') return t('ready to promote');
    if (this.head.stage === 'production') return t('in production');
    return t('make it a candidate');
  }
}
