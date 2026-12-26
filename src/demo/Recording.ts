import type { Agent, AgentDatasets, FleetEntry, GateRun, GateSettingsView, Project, Run, Stage, Version } from '../api/types';
import { t } from '../i18n';
import { DemoData } from './data';
import recorded from './recorded.json';

/** One gate that ran on a real studio, with the answers of its model. */
interface RecordedGate {
  id: number;
  agent: string;
  type: Agent['type'];
  number: number;
  spec: Version['spec'];
  gate: Pick<GateRun, 'suite' | 'suite_hash' | 'verdict' | 'created_at' | 'trigger' | 'summary' | 'resolved' | 'usage'>;
  run: Pick<Run, 'status' | 'created_at' | 'finished_at' | 'error' | 'workflow' | 'nodes'>;
}

/** One model answer of a recorded gate, next to the right one. */
export interface RecordedAnswer {
  question: string;
  answer: string;
  expected: string;
  right: boolean;
}

/** A moment of the replay: a node starts or ends. */
export interface ReplayEvent {
  at: number;
  node: string;
  status: string;
  duration: number | null;
}

/** Marks a request that the recording does not answer. */
export const NOT_RECORDED = Symbol('not recorded');

/**
 * The project "Recorded runs" of the demo: gates that ran on real models,
 * played again at a higher speed. It starts empty; a scenario says which
 * recorded gate each version gets when someone clicks Run gate.
 */
export class Recording {
  static readonly PROJECT = 'recorded';
  private static readonly GATES = recorded as unknown as RecordedGate[];
  /** Keeps the numbers of the recorded gates apart from the sample ones. */
  private static readonly FIRST_ID = 100;
  private static readonly STEP_MS = 300;
  /** A node that took longer than this many seconds plays for LONG_MS. */
  private static readonly LONG_S = 5;
  private static readonly LONG_MS = 4500;

  private static readonly DESCRIPTIONS: Record<string, string> = {
    'refund-bot': t('Answers refund questions: 14 days and at most 500 API calls.'),
    'support-bot': t('The same refund questions, with a small local model.'),
    'code-reviewer': t('Finds security issues in Python code.'),
  };

  /** The recorded gate of each version, by "agent@v1". */
  private plan: Record<string, number> = {};
  private readonly started = new Map<number, number>();
  private readonly stages = new Map<string, NonNullable<Version['decision']>>();

  static readonly project: Project = {
    slug: Recording.PROJECT,
    name: t('Recorded runs'),
    kind: 'team',
    team: 'support',
    owner: null,
    description: t('Gates that ran on real models, played again.'),
    counts: { agents: 3, datasets: 0, corpora: 0, prompts: 0, workflows: 0 },
    archived: false,
    created_at: Recording.GATES[0].gate.created_at,
    member: true,
    role: 'lead',
  };

  constructor() {
    this.reset();
  }

  /** Back to the start: no gate ran yet. */
  reset(gates: number[] = [2, 3, 7, 10]): void {
    this.plan = Object.fromEntries(gates.map((id) => Recording.source(id)).map((item) => [`${item.agent}@v${item.number}`, item.id]));
    this.started.clear();
    this.stages.clear();
  }

  /** The recorded gate that the user started last. */
  get last(): GateRun | undefined {
    const id = [...this.started.keys()].pop();
    return id === undefined ? undefined : this.gate(id);
  }

  /** Model answers of a recorded gate, by question id. */
  static answers(id: number, items: string[]): RecordedAnswer[] {
    const outputs = Object.assign({}, ...Recording.source(id).run.nodes.map((node) => node.outputs ?? {})) as {
      dataset: { items: { id: string; fields: { question: string }; expected: string }[] };
      predictions: { rows: { item_id: string; rerun: number; output: string | null }[] };
    };
    return items.map((item) => {
      const row = outputs.dataset.items.find((entry) => entry.id === item)!;
      const answer = outputs.predictions.rows.find((entry) => entry.item_id === item && entry.rerun === 0)!.output ?? '';
      return { question: row.fields.question, answer, expected: row.expected, right: answer.toLowerCase() === row.expected };
    });
  }

  /** Answers a call of the studio API, or gives NOT_RECORDED. */
  answer(method: string, path: string, project: string | null, body: Record<string, unknown>): unknown {
    const gate = path.match(/^\/api\/v1\/gates\/(\d+)$/);
    if (gate) return this.gate(Number(gate[1]) - Recording.FIRST_ID) ?? NOT_RECORDED;
    const run = path.match(/^\/api\/v1\/runs\/(recorded-\d+)$/);
    if (run) return this.run(run[1]) ?? NOT_RECORDED;
    if (project !== Recording.PROJECT) return NOT_RECORDED;
    if (method === 'GET' && /^\/api\/v1\/agents$/.test(path)) return this.agents();
    if (/^\/api\/v1\/fleet$/.test(path)) return this.fleet();
    if (/^\/api\/v1\/gates$/.test(path)) return this.gates();
    const agent = path.match(/^\/api\/v1\/agents\/([^/]+)(?:\/(versions|gate-settings|datasets)(?:\/(\d+)(?:\/(gates|stage))?)?)?$/);
    const record = agent && this.agents().find((item) => item.slug === decodeURIComponent(agent[1]).split(/[/:]/).pop());
    if (!record) return NOT_RECORDED;
    const [, , part, number, action] = agent;
    const version = number ? this.versions(record.slug).find((item) => item.number === Number(number)) : undefined;
    if (method === 'POST') {
      if (action === 'gates' && version) return this.start(version) ?? NOT_RECORDED;
      if (action === 'stage' && version) return this.move(version, body.stage as Stage, String(body.reason ?? ''));
      return NOT_RECORDED;
    }
    if (method !== 'GET') return NOT_RECORDED;
    if (action === 'gates') return this.gates().filter((item) => item.version === version?.ref);
    if (version) return version;
    if (part === 'versions') return this.versions(record.slug).reverse();
    if (part === 'gate-settings') return this.settings(record);
    if (part === 'datasets') return this.datasets(record);
    return record;
  }

  run(runId: string): Run | undefined {
    const id = Number(runId.split('-')[1]);
    if (!this.started.has(id)) return undefined;
    const { run, gate } = Recording.source(id);
    const seen = new Map(this.events(id).filter((event) => event.at <= this.elapsed(id)).map((event) => [event.node, event.status]));
    const done = this.done(id);
    const nodes = run.nodes.map((node) => {
      if (done) return node;
      const status = (seen.get(node.node_id) ?? 'pending') as typeof node.status;
      return status === node.status ? node : { ...node, status, duration_s: null, finished_at: null, outputs: null, error_type: null, error_message: null };
    });
    return {
      ...run,
      id: runId,
      workflow_name: run.workflow.name,
      workflow_id: null,
      workflow_version: null,
      project: Recording.PROJECT,
      params: {},
      status: done ? run.status : 'running',
      finished_at: done ? run.finished_at : null,
      error: done ? run.error : null,
      usage: done ? gate.usage : null,
      nodes,
    } as Run;
  }

  /** The nodes in their recorded order; a slow node plays longer than a fast one. */
  events(id: number): ReplayEvent[] {
    const { nodes } = Recording.source(id).run;
    const moments = nodes
      .filter((node) => node.started_at && node.finished_at)
      .flatMap((node) => [
        { real: Date.parse(node.started_at!), node: node.node_id, status: 'running', duration: null },
        { real: Date.parse(node.finished_at!), node: node.node_id, status: node.status as string, duration: node.duration_s ?? null },
      ])
      .sort((a, b) => a.real - b.real);
    let at = 0;
    return moments.map(({ real, ...event }, index) => {
      const gap = index ? (real - moments[index - 1].real) / 1000 : 0;
      at += gap > Recording.LONG_S ? Recording.LONG_MS : Recording.STEP_MS;
      return { ...event, at };
    });
  }

  elapsed(id: number): number {
    return Date.now() - (this.started.get(id) ?? Date.now());
  }

  private done(id: number): boolean {
    return this.elapsed(id) >= (this.events(id).at(-1)?.at ?? 0);
  }

  private static source(id: number): RecordedGate {
    return Recording.GATES.find((item) => item.id === id)!;
  }

  private start(version: Version): GateRun | undefined {
    const id = this.plan[version.ref.split('/')[1]];
    if (id === undefined) return undefined;
    // The same gate again plays from the start.
    this.started.delete(id);
    this.started.set(id, Date.now());
    return this.gate(id);
  }

  private gate(id: number): GateRun | undefined {
    if (!this.started.has(id)) return undefined;
    const { gate, agent, number } = Recording.source(id);
    const done = this.done(id);
    return {
      ...gate,
      id: Recording.FIRST_ID + id,
      version: `${Recording.PROJECT}/${agent}@v${number}`,
      baseline: null,
      run_id: `recorded-${id}`,
      created_by: 'lena',
      reused: false,
      can_continue: false,
      changes: null,
      verdict: done ? gate.verdict : null,
      summary: done ? gate.summary : null,
      usage: done ? gate.usage : null,
    };
  }

  private gates(): GateRun[] {
    return [...this.started.keys()].reverse().map((id) => this.gate(id)!);
  }

  private move(version: Version, stage: Stage, reason: string): Version {
    const now = new Date().toISOString();
    if (stage === 'production') {
      for (const other of this.versions(version.ref.split('/')[1].split('@')[0])) {
        if (other.stage === 'production') this.stages.set(other.ref, { stage: 'retired', by: 'lena', at: now, reason: '', override: false });
      }
    }
    this.stages.set(version.ref, { stage, by: 'lena', at: now, reason, override: stage === 'production' && version.last_gate !== 'PASS' });
    return this.versions(version.ref.split('/')[1].split('@')[0]).find((item) => item.ref === version.ref)!;
  }

  private agents(): Agent[] {
    const slugs = [...new Set(Object.keys(this.plan).map((key) => key.split('@')[0]))];
    return slugs.map((slug): Agent => {
      const versions = this.versions(slug);
      return {
        slug,
        type: Recording.GATES.find((item) => item.agent === slug)!.type,
        description: Recording.DESCRIPTIONS[slug],
        latest: versions.length,
        production: versions.find((version) => version.stage === 'production')?.number ?? null,
        project: Recording.PROJECT,
        team: 'support',
        owner: 'lena',
        on_call: '#support-oncall',
      };
    });
  }

  /** The versions of an agent, the oldest first. */
  private versions(slug: string): Version[] {
    return Recording.GATES.filter((item, index, all) => item.agent === slug && all.findIndex((other) => other.agent === slug && other.number === item.number) === index).map((item): Version => {
      const ref = `${Recording.PROJECT}/${slug}@v${item.number}`;
      const decision = this.stages.get(ref) ?? null;
      return {
        ref,
        number: item.number,
        stage: (decision?.stage as Stage | undefined) ?? 'dev',
        spec: item.spec,
        content_hash: item.gate.suite_hash,
        created_by: 'lena',
        created_at: item.gate.created_at,
        last_gate: this.gates().find((gate) => gate.version === ref)?.verdict ?? null,
        can_roll_back: false,
        decision,
      };
    });
  }

  private fleet(): FleetEntry[] {
    return this.agents().flatMap((agent) => {
      const versions = this.versions(agent.slug);
      const staged = versions.filter((version) => version.stage === 'production' || version.stage === 'candidate');
      return (staged.length ? staged : versions.slice(-1)).map((version) => ({
        ref: version.ref,
        project: Recording.PROJECT,
        team: 'support',
        agent: agent.slug,
        agent_type: agent.type,
        number: version.number,
        stage: version.stage,
        model: version.spec.model,
        ...DemoData.proof(this.gates().find((gate) => gate.version === version.ref) ?? null, version.stage === 'production'),
      }));
    });
  }

  private rows(agent: Agent): number {
    const source = Recording.GATES.find((item) => item.agent === agent.slug)!;
    const node = source.run.nodes.find((item) => item.node_type === 'dataset_loader');
    return (node?.outputs as { dataset: { items: unknown[] } }).dataset.items.length;
  }

  private settings(agent: Agent): GateSettingsView {
    const own = agent.slug === 'support-bot';
    return { ...DemoData.gateSettings(agent), ...(own ? { dataset: 'golden@1' } : {}) };
  }

  private datasets(agent: Agent): AgentDatasets {
    const gates = this.gates().filter((gate) => gate.version.startsWith(`${Recording.PROJECT}/${agent.slug}@`));
    const { suite, dataset } = this.settings(agent);
    const own = agent.slug === 'support-bot';
    const sha256 = own ? Recording.source(7).gate.resolved!.dataset_sha256! : DemoData.builtIn.find((item) => item.path.endsWith(`/${suite}.jsonl`))!.sha256;
    const version = { label: dataset, source: own ? 'uploaded' : 'suite', asset_id: null, number: 1, rows: this.rows(agent), sha256, current: true, gates: gates.length, last_gate_id: gates[0]?.id ?? null, last_verdict: gates[0]?.verdict ?? null, last_at: gates[0]?.created_at ?? null };
    return { agent: agent.slug, project: Recording.PROJECT, suite, versions: [version] } as AgentDatasets;
  }
}

/** The one recording of the page: the API, the events and the player share it. */
export const recording = new Recording();
