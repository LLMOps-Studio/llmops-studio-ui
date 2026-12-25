import type {
  ModelList,
  Agent,
  AgentDatasets,
  ApiKey,
  AssetDetail,
  AssetVersion,
  AuditEntry,
  CheckSummary,
  DatasetSample,
  DatasetSummary,
  FleetEntry,
  GateRun,
  GateSettingsView,
  Me,
  NightReport,
  NodeDescription,
  NoteRecord,
  ObservabilityReport,
  PriceList,
  Project,
  ProjectMember,
  PromptDetail,
  PromptEntry,
  ProviderAccess,
  ProviderReport,
  RateSummary,
  Run,
  RunSummary,
  SavedWorkflowDetail,
  SavedWorkflowVersion,
  SuiteDetail,
  SystemStatus,
  Team,
  User,
  Version,
  Workflow,
} from '../api/types';
import { SampleRun } from './SampleRun';
import catalog from './catalog.json';

/** Sample records of the demo. Times are relative to now, so the pages look fresh. */
export class DemoData {
  private static readonly NOW = Date.now();
  static readonly PROJECT = 'support';

  static ago(hours: number): string {
    return new Date(DemoData.NOW - hours * 3_600_000).toISOString();
  }

  /** Wilson 95% interval of k of n, as the gate gives it. */
  static rate(name: string, k: number, n: number): RateSummary {
    const z = 1.96;
    const p = k / n;
    const centre = (p + (z * z) / (2 * n)) / (1 + (z * z) / n);
    const half = (z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n))) / (1 + (z * z) / n);
    const round = (value: number) => Math.round(value * 1000) / 1000;
    return { name, k, n, proportion: round(p), lower: round(Math.max(0, centre - half)), upper: round(Math.min(1, centre + half)) };
  }

  static check(rate: RateSummary, threshold: number, minN = 30): CheckSummary {
    const verdict = rate.n < minN ? 'NOT_ENOUGH_DATA' : rate.lower >= threshold ? 'PASS' : 'FAIL';
    return { name: rate.name, kind: 'rate', verdict, n: rate.n, observed: rate.lower, threshold, n_needed: verdict === 'NOT_ENOUGH_DATA' ? minN : null };
  }

  static readonly me: Me = {
    user_id: 2,
    username: 'lena',
    display_name: 'Lena (lead)',
    is_admin: true,
    roles: { support: 'lead' },
    permissions: {
      support: [
        'team.read', 'agent.read', 'version.read', 'gate.read', 'run.read', 'asset.read', 'agent.create', 'version.create',
        'version.stage_candidate', 'gate.run', 'run.create', 'asset.write', 'note.write', 'lab.use', 'project.write',
        'agent.update', 'team.members', 'project.members', 'dataset.mark_official', 'version.promote', 'version.retire', 'run.stop',
      ],
    },
    admin_permissions: ['platform.admin', 'user.manage', 'team.create', 'audit.read', 'gate.override'],
    project_roles: {},
    project_permissions: {},
  };

  static readonly projects: Project[] = [
    DemoData.project('lena-personal', 'Lena (lead) (personal)', 'personal', null, 'Experiments before they go to the team.', { agents: 0, datasets: 0, corpora: 0, prompts: 0, workflows: 0 }, 'lead'),
    DemoData.project('support', 'Customer Support', 'team', 'support', 'Refund, triage and help-center agents of the support team.', { agents: 4, datasets: 2, corpora: 1, prompts: 2, workflows: 2 }, 'lead'),
    DemoData.project('refund-assistant', 'Refund assistant', 'team', 'support', 'The next refund agent, in design.', { agents: 0, datasets: 0, corpora: 0, prompts: 0, workflows: 0 }, 'lead'),
    DemoData.project('ticket-triage', 'Ticket triage', 'team', 'support', 'Ticket fields as JSON for the help desk.', { agents: 0, datasets: 0, corpora: 0, prompts: 0, workflows: 0 }, 'lead'),
  ];

  private static project(slug: string, name: string, kind: 'personal' | 'team', team: string | null, description: string, counts: Project['counts'], role: Project['role']): Project {
    return { slug, name, kind, team, owner: kind === 'personal' ? 'lena' : null, description, counts, archived: false, created_at: DemoData.ago(24 * 20), member: true, role };
  }

  static readonly teams: Team[] = [
    { slug: 'support', name: 'Customer Support', members: { lena: 'lead', can: 'engineer', ece: 'engineer', vic: 'viewer', ali: 'viewer' }, rollback_needs_gate: false },
  ];

  static readonly users: User[] = [
    { id: 1, username: 'admin', display_name: 'Admin', is_active: true, is_admin: true },
    { id: 2, username: 'lena', display_name: 'Lena (lead)', is_active: true, is_admin: true },
    { id: 3, username: 'can', display_name: 'Can (engineer)', is_active: true, is_admin: false },
    { id: 4, username: 'ece', display_name: 'Ece (engineer)', is_active: true, is_admin: false },
    { id: 5, username: 'vic', display_name: 'Vic (viewer)', is_active: true, is_admin: false },
    { id: 6, username: 'ali', display_name: 'Ali (viewer)', is_active: true, is_admin: false },
  ];

  static readonly members: ProjectMember[] = [
    { username: 'lena', display_name: 'Lena (lead)', role: 'lead', team_lead: true },
    { username: 'can', display_name: 'Can (engineer)', role: 'engineer', team_lead: false },
    { username: 'ece', display_name: 'Ece (engineer)', role: 'engineer', team_lead: false },
    { username: 'vic', display_name: 'Vic (viewer)', role: 'viewer', team_lead: false },
  ];

  static readonly agents: Agent[] = [
    DemoData.agent('refund-bot', 'chat', 'Answers refund questions under the 14-day / 500-call policy.', 3, 1),
    DemoData.agent('ticket-triage', 'extraction', 'Reads a support ticket and returns its fields as JSON.', 2, 1),
    DemoData.agent('docs-qa', 'rag', 'Answers questions from the help-center documents.', 1, null),
    DemoData.agent('code-reviewer', 'code', 'Reviews pull requests of the support tools for security issues.', 1, null),
  ];

  private static agent(slug: string, type: Agent['type'], description: string, latest: number, production: number | null): Agent {
    return { slug, type, description, latest, production, project: 'support', team: 'support', owner: 'lena', on_call: '#support-oncall' };
  }

  // Version specs ---------------------------------------------------------

  private static readonly REFUND_V1 = "You are a helpful support agent. Answer the customer's question with yes or no.";
  private static readonly REFUND_V2 =
    'You check refund requests against a policy.\nStep 1: compare the cancel day with 14.\nStep 2: compare the API calls with 500.\nThe customer gets a full refund only when the day is at most 14 and the calls are at most 500.\nReply with one word: yes or no.';

  static readonly versions: Record<string, Version[]> = {
    'refund-bot': [
      DemoData.version('refund-bot', 1, 'production', 'groq-gpt-oss-120b', { name: 'refund-answer', version: '1', system: DemoData.REFUND_V1, template: '{question}' }, 24 * 9, 'PASS'),
      DemoData.version('refund-bot', 2, 'candidate', 'llama3.2:3b', { name: 'refund-answer', version: '2', system: DemoData.REFUND_V2, template: '{question}' }, 30, 'PASS'),
      DemoData.version('refund-bot', 3, 'dev', 'llama3.2:1b', { name: 'refund-answer', version: '2', system: DemoData.REFUND_V2, template: '{question}' }, 5, 'FAIL'),
    ],
    'ticket-triage': [
      DemoData.version('ticket-triage', 1, 'production', 'qwen2.5:7b', { name: 'triage-json', version: '1', system: 'Return the fields of the ticket as JSON.', template: 'Ticket: {text}' }, 24 * 6, 'PASS'),
      DemoData.version('ticket-triage', 2, 'candidate', 'llama3.2:3b', { name: 'triage-json', version: '1', system: 'Return the fields of the ticket as JSON.', template: 'Ticket: {text}' }, 20, 'NOT_ENOUGH_DATA'),
    ],
    'docs-qa': [
      DemoData.version('docs-qa', 1, 'dev', 'llama3.2:3b', { name: 'docs-answer', version: '1', system: 'Answer from the context only.', template: 'Context: {context}\nQuestion: {question}' }, 48, 'FAIL'),
    ],
    'code-reviewer': [
      DemoData.version('code-reviewer', 1, 'candidate', 'qwen2.5-coder:7b', { name: 'review', version: '1', system: 'Find security issues by line.', template: '{code}' }, 12, 'PASS'),
    ],
  };

  private static version(agent: string, number: number, stage: Version['stage'], model: string, prompt: Version['spec']['prompt'], hours: number, lastGate: string): Version {
    const decided = stage === 'dev' ? null : { stage, by: 'lena', at: DemoData.ago(hours - 1), reason: stage === 'production' ? 'PASS on chat@1 with margin; on-call agreed.' : '', override: false };
    return {
      ref: `support/${agent}@v${number}`,
      number,
      stage,
      spec: { model, prompt, params: { temperature: 0 }, rag: agent === 'docs-qa' ? { chunk_size: 512, chunk_overlap: 64, top_k: 4, embedder: 'nomic-embed-text' } : null },
      content_hash: `${agent}-${number}`.padEnd(64, '0').replace(/[^0-9a-f]/g, 'a'),
      created_by: number === 1 ? 'lena' : 'can',
      created_at: DemoData.ago(hours),
      last_gate: lastGate,
      can_roll_back: false,
      decision: decided,
    };
  }

  // Gates -------------------------------------------------------------

  static readonly gates: GateRun[] = [
    DemoData.gate(7, 'code-reviewer', 1, 'code@1', 'ci', 'can', 10, [DemoData.rate('security_recall', 41, 50), DemoData.rate('finding_precision', 39, 50)], [0.6, 0.6], { p50: 18.2, p95: 41.5 }),
    DemoData.gate(6, 'refund-bot', 3, 'chat@1', 'manual', 'can', 4, [DemoData.rate('match', 25, 40), DemoData.rate('determinism', 37, 40)], [0.7, 0.8], { p50: 0.38, p95: 0.91 }, 'support/refund-bot@v1'),
    DemoData.gate(5, 'ticket-triage', 2, 'extraction@1', 'nightly', null, 19, [DemoData.rate('json_valid', 18, 18), DemoData.rate('schema_valid', 17, 18), DemoData.rate('match', 15, 18)], [0.9, 0.85, 0.7], { p50: 0.72, p95: 1.6 }),
    DemoData.gate(4, 'refund-bot', 2, 'chat@1', 'manual', 'lena', 29, [DemoData.rate('match', 38, 40), DemoData.rate('determinism', 40, 40)], [0.7, 0.8], { p50: 0.41, p95: 0.88 }, 'support/refund-bot@v1'),
    DemoData.gate(3, 'docs-qa', 1, 'rag@1', 'manual', 'ece', 47, [DemoData.rate('match', 27, 40)], [0.7], { p50: 1.9, p95: 4.2 }),
    DemoData.gate(2, 'ticket-triage', 1, 'extraction@1', 'ci', 'can', 24 * 6 - 1, [DemoData.rate('json_valid', 40, 40), DemoData.rate('schema_valid', 39, 40), DemoData.rate('match', 36, 40)], [0.9, 0.85, 0.7], { p50: 0.66, p95: 1.4 }),
    DemoData.gate(1, 'refund-bot', 1, 'chat@1', 'manual', 'lena', 24 * 9 - 1, [DemoData.rate('match', 37, 40), DemoData.rate('determinism', 39, 40)], [0.7, 0.8], { p50: 0.82, p95: 1.7 }),
  ];

  /** The gates that read a dataset of the project: triage-tickets@1 and refund-golden@2. */
  private static get GATE_DATA(): Record<number, string> {
    return { 4: DemoData.assetSha(2), 5: DemoData.assetSha(1), 6: DemoData.assetSha(2) };
  }

  static assetSha(number: number): string {
    return `${number}a7d3e9f0c4b18265d9e0f7a3c6b2d1e4f5a6b7c8d9e0f1a2b3c4d5e6f7a8b9`.slice(0, 64);
  }

  static suiteSha(suite: string): string | null {
    return (catalog.datasets as unknown as DatasetSummary[]).find((item) => item.path.endsWith(`/${suite}.jsonl`))?.sha256 ?? null;
  }

  private static gate(
    id: number, agent: string, number: number, suite: string, trigger: GateRun['trigger'], by: string | null, hours: number,
    rates: RateSummary[], thresholds: number[], latency: { p50: number; p95: number }, baseline: string | null = null,
  ): GateRun {
    const checks = rates.map((rate, index) => DemoData.check(rate, thresholds[index]));
    checks.push({ name: 'latency_p95', kind: 'latency', verdict: rates[0].n < 20 ? 'NOT_ENOUGH_DATA' : 'PASS', n: rates[0].n, observed: latency.p95, threshold: suite.startsWith('code') ? 60 : 10 });
    if (baseline) {
      const worse = rates[0].proportion < 0.9;
      checks.push({ name: 'vs_baseline:match', kind: 'paired', verdict: worse ? 'FAIL' : 'PASS', n: rates[0].n, observed: worse ? -0.3 : 0.025, threshold: -0.05, difference: worse ? -0.3 : 0.025 });
    }
    const verdicts = checks.map((check) => check.verdict);
    const verdict = verdicts.includes('FAIL') ? 'FAIL' : verdicts.includes('NOT_ENOUGH_DATA') ? 'NOT_ENOUGH_DATA' : 'PASS';
    const model = DemoData.versions[agent][number - 1].spec.model;
    const tokens = rates[0].n * 180;
    return {
      id,
      version: `support/${agent}@v${number}`,
      baseline,
      suite,
      suite_hash: `${suite}`.padEnd(64, '7').replace(/[^0-9a-f]/g, 'c'),
      run_id: `run-gate-${id}`,
      verdict,
      created_by: by,
      created_at: DemoData.ago(hours),
      reused: false,
      can_continue: false,
      trigger,
      summary: { rates, checks, latency: { n: rates[0].n, p50: latency.p50, p95: latency.p95, ttft_n: rates[0].n, ttft_p50: latency.p50 / 3, ttft_p95: latency.p95 / 3, tokens_per_s: 62 } },
      resolved: {
        candidate: { name: model, provider: model.startsWith('groq') ? 'groq' : 'ollama', digest: model.startsWith('groq') ? null : model.startsWith('qwen') ? 'sha256:845dbda0ea48' : 'sha256:a80c4f17acd5', upstream: model.startsWith('groq') ? 'openai/gpt-oss-120b' : model },
        dataset_sha256: DemoData.GATE_DATA[id] ?? DemoData.suiteSha(suite.split('@')[0]),
        prompt_ref: null,
      },
      usage: { prompt_tokens: tokens, completion_tokens: Math.round(tokens / 6), cost: model.startsWith('groq') ? 0.0042 : null, models: [{ model, provider: model.startsWith('groq') ? 'groq' : 'ollama', calls: rates[0].n * 2, prompt_tokens: tokens, completion_tokens: Math.round(tokens / 6) }] },
      changes: id === 5 ? [{ field: 'model', before: 'qwen2.5:7b', after: 'llama3.2:3b' }] : null,
    };
  }

  static gateOf(agent: string, number: number): GateRun[] {
    return DemoData.gates.filter((gate) => gate.version.endsWith(`/${agent}@v${number}`));
  }

  /** What the last gate of a version proves today. */
  static proof(gate: GateRun | null, live: boolean): Pick<FleetEntry, 'gate' | 'failing' | 'not_checked' | 'checked_at' | 'last_passed_at'> {
    const passed = gate?.verdict === 'PASS' ? gate.created_at : null;
    const entry = DemoData.night?.entries.find((item) => item.version === gate?.version);
    const checked = entry && entry.outcome !== 'error' ? DemoData.night.started_at : (gate?.created_at ?? null);
    return { gate, failing: gate?.verdict === 'FAIL', not_checked: live && (gate === null || entry?.outcome === 'error'), checked_at: checked, last_passed_at: passed };
  }

  static get fleet(): FleetEntry[] {
    return DemoData.agents.flatMap((agent) => {
      const all = DemoData.versions[agent.slug] ?? [];
      const out = all.filter((version) => version.stage === 'production' || version.stage === 'candidate');
      const newest = all.at(-1);
      const last = newest?.stage === 'dev' ? DemoData.gateOf(agent.slug, newest.number)[0] : undefined;
      const failed = newest && last?.verdict === 'FAIL' ? { ref: newest.ref, number: newest.number, model: newest.spec.model, gate: last } : null;
      return (out.length ? out : all.slice(-1)).map((version, index) => ({
          ref: version.ref,
          project: agent.project,
          team: 'support',
          agent: agent.slug,
          agent_type: agent.type,
          number: version.number,
          stage: version.stage,
          model: version.spec.model,
          ...DemoData.proof(DemoData.gateOf(agent.slug, version.number)[0] ?? null, version.stage === 'production'),
          failed_newest: index === 0 ? failed : null,
      }));
    });
  }

  static gateSettings(agent: Agent): GateSettingsView {
    const suite = { chat: 'chat', extraction: 'extraction', rag: 'rag', code: 'code' }[agent.type as string] ?? 'chat';
    const detail = DemoData.suite(suite);
    const rates: Record<string, number> = {};
    for (const [name, value] of Object.entries(detail?.suite.checks ?? {})) if (value && 'min_ci_lower' in value) rates[name] = value.min_ci_lower;
    return {
      suite,
      dataset: DemoData.datasetName(agent) ?? `${suite}.jsonl`,
      required_fields: detail?.suite.dataset.fields ?? [],
      settings: { suite },
      suite_rates: rates,
      suite_p95_max_s: suite === 'code' ? 60 : 10,
      suite_margin: 0.05,
    };
  }

  private static datasetName(agent: Agent): string | undefined {
    const own = DemoData.assets.find((asset) => asset.id === DemoData.agentAssets.get(agent.slug));
    return own && `${own.name}@${own.latest!.number}`;
  }

  /** The own dataset of an agent, and the rows that a visitor wrote. */
  static readonly agentAssets = new Map<string, number>([
    ['refund-bot', 1],
    ['ticket-triage', 2],
  ]);
  /** By dataset and version: "1@3". */
  static readonly ownRows = new Map<string, Record<string, unknown>[]>();

  static agentDatasets(agent: Agent): AgentDatasets {
    const own = DemoData.assets.find((asset) => asset.id === DemoData.agentAssets.get(agent.slug));
    const gates = DemoData.gates.filter((gate) => gate.version.includes(`/${agent.slug}@`));
    return {
      agent: agent.slug,
      project: agent.project,
      suite: DemoData.gateSettings(agent).suite,
      versions: [
        {
          label: own ? `${own.name} v${own.latest!.number}` : `${agent.type}.jsonl`,
          source: own ? 'uploaded' : 'suite',
          asset_id: own?.id ?? null,
          number: own?.latest?.number ?? 1,
          rows: own?.latest?.rows ?? 40,
          sha256: own?.latest?.sha256 ?? DemoData.suiteSha(DemoData.gateSettings(agent).suite) ?? '',
          current: true,
          gates: gates.length,
          last_gate_id: gates[0]?.id ?? null,
          last_verdict: gates[0]?.verdict ?? null,
          last_at: gates[0]?.created_at ?? null,
        },
      ],
    };
  }

  // Catalog (from a real studio) ----------------------------------------------

  static readonly models: ModelList = (() => {
    const models = ['llama3.2:3b', 'llama3.2:1b', 'qwen2.5:7b', 'qwen2.5-coder:7b', 'groq-gpt-oss-120b'];
    const details = models.map((name) => (name.startsWith('groq') ? { name, provider: 'groq', local: false } : { name, provider: 'ollama', local: true }));
    return { reachable: true, models, details };
  })();
  static readonly nodes = catalog.nodes as unknown as NodeDescription[];
  static readonly suiteNames = catalog.suites;
  static suite(name: string): SuiteDetail | undefined {
    return (catalog.suite as unknown as Record<string, SuiteDetail>)[name];
  }
  static readonly builtIn = catalog.datasets as unknown as DatasetSummary[];
  static sample(path: string): DatasetSample | undefined {
    return (catalog.samples as unknown as Record<string, DatasetSample>)[path];
  }

  // Datasets and corpora -------------------------------------------------------

  static readonly assets: AssetDetail[] = [
    DemoData.asset(1, 'refund-golden', 'dataset', 'Refund questions with the policy answer (yes / no).', [
      DemoData.assetVersion(1, 30, ['question', 'label'], 'First 30 questions from tickets', 24 * 12, []),
      DemoData.assetVersion(2, 40, ['question', 'label'], 'Ten edge cases: day 14 and exactly 500 calls', 24 * 4, ['support/refund-bot@v2']),
    ], 2),
    DemoData.asset(2, 'triage-tickets', 'dataset', 'Tickets with the expected category.', [DemoData.assetVersion(1, 18, ['text', 'category'], 'From the trace import of last week', 24 * 2, ['support/ticket-triage@v2'])], null),
    DemoData.asset(3, 'help-center', 'corpus', 'Help-center articles of the product (PDF).', [DemoData.assetVersion(1, null, [], 'Export of 2026-12', 24 * 3, ['support/docs-qa@v1'])], null),
  ];

  private static asset(id: number, name: string, kind: 'dataset' | 'corpus', description: string, history: AssetVersion[], official: number | null): AssetDetail {
    return { id, name, kind, description, project: 'support', created_at: history[0].created_at, versions: history.length, latest: history[history.length - 1], official, history: [...history].reverse() };
  }

  private static assetVersion(number: number, rows: number | null, fields: string[], note: string, hours: number, usedBy: string[]): AssetVersion {
    return {
      id: number * 10 + (rows ?? 0),
      number,
      rows,
      fields,
      note,
      media_type: rows === null ? 'pdf' : 'jsonl',
      sha256: DemoData.assetSha(number),
      size_bytes: rows === null ? 1_482_113 : rows * 140,
      created_by: 'can',
      created_at: DemoData.ago(hours),
      used_by: usedBy,
    };
  }

  /** Every row of a version; without a number, of the newest one. */
  static rows(assetId: number, number?: number): Record<string, unknown>[] {
    const asset = DemoData.assets.find((item) => item.id === assetId);
    const version = asset?.history.find((item) => item.number === (number ?? asset.latest?.number));
    const own = DemoData.ownRows.get(`${assetId}@${version?.number}`);
    if (own) return own;
    if (assetId === 2) return (DemoData.sample('suites/extraction.jsonl')?.rows ?? []).slice(0, version?.rows ?? 0);
    if (assetId !== 1) return [];
    const sample = DemoData.sample('suites/chat.jsonl')?.rows ?? [];
    return Array.from({ length: version?.rows ?? 0 }, (_, index) => sample[index] ?? DemoData.refundRow(index));
  }

  /** The sample file holds 20 rows; the others follow the same policy. */
  private static refundRow(index: number): Record<string, unknown> {
    const day = 9 + ((index * 5) % 9);
    const calls = [500, 120, 501, 340][index % 4];
    return { id: `refund-${String(index).padStart(3, '0')}`, question: `I cancel my subscription on day ${day} after ${calls} API calls. Do I get a full refund?`, label: day <= 14 && calls <= 500 ? 'yes' : 'no' };
  }

  // Prompts -----------------------------------------------------------------

  static readonly prompts: PromptDetail[] = [
    {
      id: 1,
      name: 'refund-answer',
      description: 'The answer of the refund bot.',
      project: 'support',
      created_at: DemoData.ago(24 * 10),
      versions: 2,
      latest: DemoData.promptVersion(2, DemoData.REFUND_V2, '{question}', 'States the policy in steps', 31, ['support/refund-bot@v2', 'support/refund-bot@v3']),
      history: [
        DemoData.promptVersion(2, DemoData.REFUND_V2, '{question}', 'States the policy in steps', 31, ['support/refund-bot@v2', 'support/refund-bot@v3']),
        DemoData.promptVersion(1, DemoData.REFUND_V1, '{question}', 'First prompt', 24 * 10, ['support/refund-bot@v1']),
      ],
    },
    {
      id: 2,
      name: 'triage-json',
      description: 'Ticket fields as JSON.',
      project: 'support',
      created_at: DemoData.ago(24 * 7),
      versions: 1,
      latest: DemoData.promptVersion(1, 'Return the fields of the ticket as JSON.', 'Ticket: {text}', 'First prompt', 24 * 7, ['support/ticket-triage@v1', 'support/ticket-triage@v2']),
      history: [DemoData.promptVersion(1, 'Return the fields of the ticket as JSON.', 'Ticket: {text}', 'First prompt', 24 * 7, ['support/ticket-triage@v1', 'support/ticket-triage@v2'])],
    },
  ];

  private static promptVersion(number: number, system: string, template: string, note: string, hours: number, usedBy: string[]) {
    return { id: number + template.length, number, system, template, note, variables: [...template.matchAll(/\{(\w+)\}/g)].map((match) => match[1]), content_hash: `${number}${template.length}`.padEnd(64, 'b'), created_by: 'can', created_at: DemoData.ago(hours), used_by: usedBy };
  }

  static get inUse(): PromptEntry[] {
    return Object.values(DemoData.versions)
      .flat()
      .map((version) => ({
        version: version.ref,
        name: version.spec.prompt.name,
        project: version.ref.split('/')[0],
        team: 'support',
        system: version.spec.prompt.system ?? '',
        template: version.spec.prompt.template,
        variables: [...version.spec.prompt.template.matchAll(/\{(\w+)\}/g)].map((match) => match[1]),
        used_by: [version.ref],
        created_at: version.created_at,
      }));
  }

  // Workflows and runs ------------------------------------------------------

  static readonly gateWorkflow: Workflow = {
    name: 'refund-gate',
    nodes: [
      { id: 'golden', type: 'dataset_loader', config: { name: 'refund-golden', version: 2, expected_field: 'label', fields: ['question'] } },
      { id: 'model', type: 'model_ref', config: { alias: 'llama3.2:3b', temperature: 0 } },
      { id: 'prompt', type: 'prompt_template', config: { name: 'refund-answer', version: '2', system: DemoData.REFUND_V2, template: '{question}' } },
      { id: 'answers', type: 'generate', config: { reruns: 2, concurrency: 4 } },
      { id: 'match', type: 'match_scorer', config: { name: 'match' } },
      { id: 'latency', type: 'latency_profile', config: {} },
      { id: 'gate', type: 'gate', config: { rates: { match: 0.7 }, p95_max_s: 10, confidence: 0.95 } },
      { id: 'report', type: 'report', config: {} },
    ],
    edges: [
      { source: 'golden', source_port: 'dataset', target: 'answers', target_port: 'dataset' },
      { source: 'model', source_port: 'model', target: 'answers', target_port: 'model' },
      { source: 'prompt', source_port: 'prompt', target: 'answers', target_port: 'prompt' },
      { source: 'answers', source_port: 'predictions', target: 'match', target_port: 'predictions' },
      { source: 'answers', source_port: 'predictions', target: 'latency', target_port: 'predictions' },
      { source: 'match', source_port: 'rate', target: 'gate', target_port: 'rates' },
      { source: 'latency', source_port: 'latency', target: 'gate', target_port: 'latency' },
      { source: 'gate', source_port: 'verdict', target: 'report', target_port: 'verdict' },
      { source: 'match', source_port: 'rate', target: 'report', target_port: 'rates' },
      { source: 'latency', source_port: 'latency', target: 'report', target_port: 'latency' },
    ],
  };

  static readonly gateLayout: Record<string, { x: number; y: number }> = {
    golden: { x: 0, y: 0 },
    model: { x: 0, y: 165 },
    prompt: { x: 0, y: 330 },
    answers: { x: 260, y: 165 },
    match: { x: 520, y: 60 },
    latency: { x: 520, y: 260 },
    gate: { x: 780, y: 60 },
    report: { x: 1040, y: 160 },
  };

  static readonly ragWorkflow: Workflow = {
    name: 'help-center-chunking',
    nodes: [
      {
        id: 'sweep',
        type: 'rag_benchmark',
        config: { test_queries: ['How do I rotate an API key?', 'What is the refund window?'], chunk_sizes: [256, 512, 1024], chunk_overlaps: [32, 64], models: ['llama3.2:3b'], judge_model: 'groq-gpt-oss-120b' },
      },
    ],
    edges: [],
  };

  /** The graphs that a visitor saved, by "id@number". */
  static readonly workflowContents = new Map<string, SavedWorkflowVersion>();
  private static saved: SavedWorkflowDetail[] | null = null;

  static workflows(): SavedWorkflowDetail[] {
    return (DemoData.saved ??= DemoData.firstWorkflows());
  }

  private static firstWorkflows(): SavedWorkflowDetail[] {
    const version = (id: number, workflow: Workflow, hours: number) => ({ id, number: 1, nodes: workflow.nodes.length, note: 'First version', content_hash: `${id}`.padEnd(64, 'e'), created_by: 'can', created_at: DemoData.ago(hours) });
    return [
      { id: 1, name: 'refund-gate', description: 'The chat gate of the refund bot as a graph.', project: 'support', created_at: DemoData.ago(50), versions: 1, latest: version(1, DemoData.gateWorkflow, 50), history: [version(1, DemoData.gateWorkflow, 50)] },
      { id: 2, name: 'help-center-chunking', description: 'Chunk sizes for the help-center corpus.', project: 'support', created_at: DemoData.ago(26), versions: 1, latest: version(2, DemoData.ragWorkflow, 26), history: [version(2, DemoData.ragWorkflow, 26)] },
    ];
  }

  static workflowVersion(id: number, number = 1): SavedWorkflowVersion | undefined {
    const own = DemoData.workflowContents.get(`${id}@${number}`);
    if (own || id > 2) return own;
    const workflow = id === 1 ? DemoData.gateWorkflow : DemoData.ragWorkflow;
    const record = DemoData.workflows()[id - 1].history.at(-1)!;
    return { ...record, workflow, layout: id === 1 ? DemoData.gateLayout : { sweep: { x: 0, y: 0 } }, yaml: `name: ${workflow.name}\nnodes: ${workflow.nodes.length}\n` };
  }

  static readonly runs: RunSummary[] = [
    { id: 'c41f2a9e-5b7d-4f0a-9e21-7d3b8a6c1f02', workflow_name: 'refund-gate', workflow_id: 1, workflow_version: 'v1', project: 'support', status: 'succeeded', created_at: DemoData.ago(3), finished_at: DemoData.ago(2.97) },
    { id: '8e0b7d13-2c4a-4b6e-8f19-3a5c7e9d0b24', workflow_name: 'help-center-chunking', workflow_id: 2, workflow_version: 'v1', project: 'support', status: 'succeeded', created_at: DemoData.ago(25), finished_at: DemoData.ago(24.9) },
    { id: '5a9c3e71-0f2b-4d8a-b6c4-e1f7a3d5b908', workflow_name: 'refund-gate', workflow_id: 1, workflow_version: 'v1', project: 'support', status: 'failed', created_at: DemoData.ago(27), finished_at: DemoData.ago(26.99) },
    { id: 'f2d6b8a0-7e3c-4a1f-9b5d-0c8e2a4f6d13', workflow_name: 'refund-gate', workflow_id: 1, workflow_version: 'v1', project: 'support', status: 'succeeded', created_at: DemoData.ago(49), finished_at: DemoData.ago(48.95) },
  ];

  /** The run of a sample gate: its graph and its figures. */
  private static gateRun(id: string): Run | undefined {
    const gate = DemoData.gates.find((item) => item.run_id === id);
    if (!gate) return undefined;
    const [agent, number] = gate.version.split('/')[1].split('@v');
    const suite = DemoData.suite(gate.suite.split('@')[0])?.suite;
    return suite && SampleRun.ofGate(gate, DemoData.versions[agent][Number(number) - 1], suite);
  }

  static run(id: string): Run | undefined {
    const summary = DemoData.runs.find((run) => run.id === id);
    if (!summary) return DemoData.gateRun(id);
    const gate = summary.workflow_id === 1 && summary.status === 'succeeded' ? DemoData.gateOf('refund-bot', 2)[0] : undefined;
    const workflow = summary.workflow_id === 2 ? DemoData.ragWorkflow : DemoData.gateWorkflow;
    const failed = summary.status === 'failed';
    return {
      ...summary,
      can_continue: false,
      params: {},
      error: failed ? 'answers: the model llama3.2:1b is not on the gateway' : null,
      workflow,
      nodes: workflow.nodes.map((node, index) => ({
        node_id: node.id,
        node_type: node.type,
        status: failed && index >= 3 ? (index === 3 ? 'failed' : 'skipped') : 'succeeded',
        attempts: failed && index === 3 ? 3 : 1,
        duration_s: node.type === 'generate' || node.type === 'rag_benchmark' ? 96.4 : 0.02,
        started_at: summary.created_at,
        finished_at: summary.finished_at,
        outputs: gate ? SampleRun.outputs(node, gate) : null,
        error_type: failed && index === 3 ? 'ModelNotFound' : null,
        error_message: failed && index === 3 ? 'the model llama3.2:1b is not on the gateway' : null,
      })),
      usage: { prompt_tokens: 14_200, completion_tokens: 2_310, cost: null, models: [{ model: 'llama3.2:3b', provider: 'ollama', calls: 80, prompt_tokens: 14_200, completion_tokens: 2_310 }] },
    };
  }

  // Operate -----------------------------------------------------------------

  static readonly status: SystemStatus = {
    nightly_on: true,
    executor: 'celery',
    gateway: { reachable: true, egress_mode: 'allowlist', providers: ['ollama', 'groq'] },
    runs: { running: 0, waiting: 0 },
    labs: ['rag', 'prompt', 'schema', 'memory', 'review'].map((name) => ({ name, profile: `lab-${name}`, installed: true, healthy: true, off: false })),
  };

  static readonly observability: ObservabilityReport = {
    reachable: true,
    window: '24h',
    runs: { running: 0, waiting: 0 },
    totals: { n: 1_284, p50_s: 0.62, p95_s: 2.9, overhead_p95_s: 0.004, queue_wait_p95_s: 0.21, rejected: 3 },
    rows: [
      { key: 'studio-gates', model: 'llama3.2:3b', n: 812, p50_s: 0.48, p95_s: 1.5, p99_s: 2.4, tokens: 146_000, ttft_p95_s: 0.31 },
      { key: 'studio-gates', model: 'groq-gpt-oss-120b', n: 240, p50_s: 0.71, p95_s: 1.9, p99_s: 3.1, tokens: 52_800, ttft_p95_s: 0.22 },
      { key: 'lab-rag', model: 'llama3.2:3b', n: 160, p50_s: 1.9, p95_s: 4.6, p99_s: 6.2, tokens: 88_000, ttft_p95_s: 0.6 },
      { key: 'lab-review', model: 'qwen2.5-coder:7b', n: 72, p50_s: 9.8, p95_s: 22.4, p99_s: 31.0, tokens: 61_400, ttft_p95_s: 1.4 },
    ],
    rejections: [{ key: 'lab-prompt', reason: 'project quota', count: 3 }],
  };

  static readonly providers: ProviderReport = {
    egress_mode: 'allowlist',
    egress_locked: false,
    models: [{ name: 'groq-gpt-oss-120b', provider: 'groq', model: 'openai/gpt-oss-120b', added: true }],
    allowlist: ['api.groq.com'],
    providers: [
      { name: 'ollama', kind: 'ollama', local: true, host: 'ollama', key_env: '', key_set: false, key_source: '', added: false, allowed: true },
      { name: 'groq', kind: 'openai_compat', local: false, host: 'api.groq.com', key_env: 'GROQ_API_KEY', key_set: true, key_source: 'app', added: false, allowed: true },
      { name: 'openai', kind: 'openai_compat', local: false, host: 'api.openai.com', key_env: 'OPENAI_API_KEY', key_set: false, key_source: '', added: false, allowed: false },
    ],
  };

  static readonly prices: PriceList = {
    prices: [
      { provider: 'ollama', input_per_million: 0, output_per_million: 0 },
      { provider: 'groq', input_per_million: 0.15, output_per_million: 0.6 },
      { provider: 'openai', input_per_million: 0, output_per_million: 0 },
    ],
  };

  static readonly providerAccess: ProviderAccess[] = [
    { provider: 'ollama', projects: null },
    { provider: 'groq', projects: ['support'] },
    { provider: 'openai', projects: null },
  ];

  static readonly apiKeys: ApiKey[] = [
    { name: 'github-actions', prefix: 'eb_4f9a2c', project: 'support', role: 'engineer', created_at: DemoData.ago(24 * 14), last_used_at: DemoData.ago(10), expires_at: DemoData.ago(-24 * 76), revoked_at: null },
    { name: 'nightly-script', prefix: 'eb_81d03e', project: null, role: null, created_at: DemoData.ago(24 * 30), last_used_at: DemoData.ago(19), expires_at: null, revoked_at: null },
  ];

  static readonly notes: NoteRecord[] = [
    { id: 1, project: 'support', target_kind: 'agent', target: 'refund-bot', body: 'v2 fixes the day-14 edge case. Keep v1 in production until on-call agrees.', author: 'lena', created_at: DemoData.ago(28), edited_at: null, needs_answer: false, solved_by: null, solved_at: null, can_edit: true, can_delete: true },
  ];

  static readonly audit: AuditEntry[] = [
    DemoData.entry(40, 2, 'lena', 'version.stage', 'support/refund-bot@v2', 'candidate after PASS gate #4'),
    DemoData.entry(39, 5, 'can', 'gate.run', 'support/refund-bot@v3', ''),
    DemoData.entry(38, 10, 'can', 'gate.run', 'support/code-reviewer@v1', 'from CI'),
    DemoData.entry(37, 19, null, 'revalidation.night', 'night #12', 'model digest changed'),
    DemoData.entry(36, 25, 'ece', 'asset.version', 'triage-tickets v1', ''),
    DemoData.entry(35, 29, 'lena', 'gate.run', 'support/refund-bot@v2', ''),
    DemoData.entry(34, 30, 'can', 'version.create', 'support/refund-bot@v2', ''),
    DemoData.entry(33, 47, 'ece', 'gate.run', 'support/docs-qa@v1', ''),
    DemoData.entry(32, 50, 'lena', 'gateway.egress', 'api.groq.com', 'Groq for the judge model'),
    DemoData.entry(31, 96, 'lena', 'dataset.official', 'refund-golden v2', 'Edge cases reviewed'),
    DemoData.entry(30, 24 * 9 - 1, 'lena', 'version.stage', 'support/refund-bot@v1', 'production'),
  ];

  static log(action: string, target: string, reason = ''): void {
    DemoData.audit.unshift({ id: Math.max(...DemoData.audit.map((entry) => entry.id)) + 1, at: new Date().toISOString(), actor: DemoData.me.username, action, target, reason, detail: {} });
  }

  private static entry(id: number, hours: number, actor: string | null, action: string, target: string, reason: string): AuditEntry {
    return { id, at: DemoData.ago(hours), actor, action, target, reason, detail: {} };
  }

  static night: NightReport = {
    id: 12,
    started_at: DemoData.ago(19),
    started_by: null,
    ran: 1,
    skipped: 1,
    errors: 1,
    entries: [
      { project: 'support', version: 'support/ticket-triage@v2', outcome: 'ran', reason: 'model digest changed', gate_id: 5, verdict: 'NOT_ENOUGH_DATA', changes: [{ field: 'model', before: 'qwen2.5:7b', after: 'llama3.2:3b' }] },
      { project: 'support', version: 'support/refund-bot@v1', outcome: 'skipped', reason: 'no input changed', gate_id: 1, verdict: 'PASS', changes: null },
      { project: 'support', version: 'support/ticket-triage@v1', outcome: 'error', reason: 'the model server did not answer', gate_id: null, verdict: null, changes: null },
    ],
  };
}
