import type {
  Agent,
  AgentDatasets,
  AssetDetail,
  AssetVersion,
  GateRun,
  NightReport,
  Project,
  ProjectMember,
  ProjectQuota,
  PromptDetail,
  Role,
  Run,
  Stage,
  Suite,
  Version,
  VersionSpec,
  VersionSpecDraft,
  Workflow,
} from '../api/types';
import { t } from '../i18n';
import { DemoData } from './data';
import { DemoModel, type Limits } from './DemoModel';
import { DemoRefusal, demoSettings, NOT_KEPT } from './DemoSettings';
import { SampleRun } from './SampleRun';
import { SimulatedRun } from './SimulatedRun';

type Body = Record<string, unknown>;
type Route = [method: string, path: RegExp, answer: (match: RegExpMatchArray, body: Body, url: URL) => unknown];

const ME = 'lena';
const AGENT = '(?:teams\\/[^/]+\\/)?agents\\/([^/]+)';
const now = () => new Date().toISOString();
const text = (value: unknown) => String(value ?? '');
const hash = (value: string) =>
  Array.from({ length: 8 }, (_, index) => Math.floor(DemoModel.chance(value + index) * 0xffffffff).toString(16).padStart(8, '0')).join('');

/**
 * What a visitor makes in the demo: agents, versions, gates, runs, datasets,
 * prompts, workflows, projects and people. It stays in the memory of the page
 * and a reload brings the first state back. A run goes on with the clock of
 * the page; its answers and figures come from {@link DemoModel}.
 */
export class DemoWorkshop {
  private readonly runs = new Map<string, SimulatedRun>();
  private readonly quotas = new Map<string, Pick<ProjectQuota, 'requests_per_day' | 'tokens_per_day'>>();
  private readonly members = new Map<string, ProjectMember[]>();
  private readonly invites: { token: string; team: string; role: Role; prefix: string }[] = [];
  private nights: NightReport[] = [DemoData.night];
  private last = 100;

  private readonly routes: Route[] = [
    ['POST', /^\/api\/v1\/(?:teams\/[^/]+\/)?agents$/, (_, body, url) => this.addAgent(body, url)],
    ['POST', new RegExp(`^\\/api\\/v1\\/${AGENT}\\/versions$`), (m, body) => this.addVersion(m[1], body as unknown as VersionSpec)],
    ['POST', new RegExp(`^\\/api\\/v1\\/${AGENT}\\/versions\\/(\\d+)\\/gates$`), (m, body) => this.gate(m[1], Number(m[2]), body)],
    ['POST', new RegExp(`^\\/api\\/v1\\/${AGENT}\\/versions\\/(\\d+)\\/stage$`), (m, body) => this.move(m[1], Number(m[2]), body.stage as Stage, text(body.reason))],
    ['POST', new RegExp(`^\\/api\\/v1\\/${AGENT}\\/datasets$`), (m, body) => this.ownDataset(m[1], text(body.name))],
    ['POST', /^\/api\/v1\/gates\/(\d+)\/continue$/, (m) => this.continueGate(Number(m[1]))],
    ['POST', /^\/api\/v1\/runs$/, (_, body, url) => this.run(body, url)],
    ['POST', /^\/api\/v1\/runs\/([^/]+)\/stop$/, (m) => this.stop(m[1])],
    ['POST', /^\/api\/v1\/runs\/([^/]+)\/(pause|resume)$/, (m) => this.hold(m[1], m[2])],
    ['POST', /^\/api\/v1\/runs\/([^/]+)\/continue$/, (m) => this.continueRun(m[1])],
    ['GET', /^\/api\/v1\/runs\/([^/]+)$/, (m) => this.runs.get(m[1])?.record() ?? NOT_KEPT],
    ['GET', /^\/api\/v1\/runs\/([^/]+)\/version-spec$/, (m) => this.specOf(m[1])],
    ['POST', /^\/api\/v1\/assets$/, (_, body, url) => this.addAsset(body, url)],
    ['POST', /^\/api\/v1\/assets\/(\d+)\/versions$/, (m, body) => this.upload(Number(m[1]), body)],
    ['POST', /^\/api\/v1\/assets\/(\d+)\/rows$/, (m, body) => this.saveRows(Number(m[1]), body.rows as Body[], text(body.note))],
    ['POST', /^\/api\/v1\/assets\/(\d+)\/rows:append$/, (m, body) => this.saveRows(Number(m[1]), [...DemoData.rows(Number(m[1])), ...(body.rows as Body[])], text(body.note))],
    ['PUT', /^\/api\/v1\/assets\/(\d+)\/official$/, (m, body) => this.change(DemoData.assets.find((asset) => asset.id === Number(m[1])), { official: (body.version as number | null) ?? null }, 'dataset.official', text(body.reason))],
    ['POST', /^\/api\/v1\/prompts$/, (_, body, url) => this.addPrompt(body, url)],
    ['POST', /^\/api\/v1\/prompts\/(\d+)\/versions$/, (m, body) => this.promptVersion(Number(m[1]), body)],
    ['POST', /^\/api\/v1\/workflows\/validate$/, () => ({ valid: true, issues: [] })],
    ['POST', /^\/api\/v1\/workflows$/, (_, body, url) => this.addWorkflow(body, url)],
    ['POST', /^\/api\/v1\/workflows\/(\d+)\/versions$/, (m, body) => this.workflowVersion(Number(m[1]), body)],
    ['POST', /^\/api\/v1\/projects$/, (_, body) => this.addProject(body)],
    ['PATCH', /^\/api\/v1\/agents\/([^/]+)$/, (m, body) => this.change(DemoData.agents.find((agent) => agent.slug === m[1]), body, 'agent.update')],
    ['PATCH', /^\/api\/v1\/projects\/([^/]+)$/, (m, body) => this.change(DemoData.projects.find((project) => project.slug === m[1]), body, 'project.update')],
    ['GET', /^\/api\/v1\/projects\/([^/]+)\/members$/, (m) => this.membersOf(m[1])],
    ['PUT', /^\/api\/v1\/projects\/([^/]+)\/members\/([^/]+)$/, (m, body) => this.setMember(m[1], m[2], body.role as ProjectMember['role'])],
    ['DELETE', /^\/api\/v1\/projects\/([^/]+)\/members\/([^/]+)$/, (m) => void this.members.set(m[1], this.membersOf(m[1]).filter((member) => member.username !== m[2]))],
    ['GET', /^\/api\/v1\/projects\/([^/]+)\/quota$/, (m) => this.quota(m[1])],
    ['PUT', /^\/api\/v1\/admin\/projects\/([^/]+)\/quota$/, (m, body) => this.setQuota(m[1], body)],
    ['POST', /^\/api\/v1\/teams$/, (_, body) => this.addTeam(body)],
    ['PATCH', /^\/api\/v1\/teams\/([^/]+)$/, (m, body) => this.change(this.team(m[1]), body, 'team.update')],
    ['PUT', /^\/api\/v1\/teams\/([^/]+)\/members\/([^/]+)$/, (m, body) => this.change(this.team(m[1]), { members: { ...this.team(m[1])?.members, [m[2]]: body.role as Role } }, 'team.member')],
    ['DELETE', /^\/api\/v1\/teams\/([^/]+)\/members\/([^/]+)$/, (m) => void delete this.team(m[1])?.members[m[2]]],
    ['GET', /^\/api\/v1\/teams\/([^/]+)\/invites$/, () => []],
    ['POST', /^\/api\/v1\/teams\/([^/]+)\/invites$/, (m, body) => this.invite(m[1], body)],
    ['POST', /^\/api\/v1\/users$/, (_, body) => this.addUser(body)],
    ['PATCH', /^\/api\/v1\/me$/, (_, body) => this.rename(body)],
    ['PATCH', /^\/api\/v1\/users\/([^/]+)$/, (m, body) => this.change(DemoData.users.find((user) => user.username === m[1]), body, 'user.update', 'is_admin' in body ? `is_admin: ${body.is_admin}` : `is_active: ${body.is_active}`)],
    ['PUT', /^\/api\/v1\/me\/password$/, () => null],
    ['POST', /^\/api\/v1\/users\/([^/]+)\/password-link$/, (m) => this.passwordLink(m[1])],
    ['POST', /^\/api\/v1\/users\/([^/]+)\/sign-out$/, (m) => void this.log('user.sign_out', m[1])],
    ['GET', /^\/api\/v1\/me\/password-links$/, () => []],
    ['GET', /^\/api\/v1\/password-links\/demo-([^/]+)$/, (m) => ({ username: m[1], first: !DemoData.users.some((user) => user.username === m[1]), expires_at: DemoData.ago(-24) })],
    ['POST', /^\/api\/v1\/password-links\/demo-[^/]+$/, () => DemoData.me],
    ['POST', /^\/api\/v1\/me\/api-keys$/, (_, body) => this.addKey(body)],
    ['DELETE', /^\/api\/v1\/me\/api-keys\/([^/]+)$/, (m) => void Object.assign(DemoData.apiKeys.find((key) => key.prefix === m[1]) ?? {}, { revoked_at: now() })],
    ['PUT', /^\/api\/v1\/admin\/prices$/, (_, body) => Object.assign(DemoData.prices, body)],
    ['GET', /^\/api\/v1\/admin\/provider-projects$/, () => DemoData.projects.filter((item) => !item.archived).map(({ slug, name, team }) => ({ slug, name, team }))],
    ['PUT', /^\/api\/v1\/admin\/provider-access\/([^/]+)$/, (m, body) => this.access(m[1], (body.projects as string[] | null) ?? null, text(body.reason))],
    ['GET', /^\/api\/v1\/revalidation\/nights$/, () => this.nights.map(({ entries: _entries, ...night }) => night)],
    ['GET', /^\/api\/v1\/revalidation\/nights\/(\d+)$/, (m) => this.nights.find((night) => night.id === Number(m[1]))],
    ['POST', /^\/api\/v1\/revalidation\/nights$/, () => this.night()],
  ];

  answer(method: string, path: string, url: URL, body: Body): unknown {
    this.settle();
    for (const [verb, pattern, answer] of this.routes) {
      const match = verb === method ? path.match(pattern) : null;
      if (match) return answer(match, body, url);
    }
    return NOT_KEPT;
  }

  /** The run that the live events follow. */
  live(id: string): SimulatedRun | undefined {
    return this.runs.get(id);
  }

  // Agents and versions ---------------------------------------------------

  private slug(agent: string): string {
    return decodeURIComponent(agent).split(/[/:]/).pop()!;
  }

  private project(url: URL): string {
    return url.searchParams.get('project') ?? DemoData.PROJECT;
  }

  private log(action: string, target: string, reason = ''): void {
    DemoData.log(action, target, reason);
  }

  private change<T extends object>(thing: T | undefined, patch: object, action: string, reason = ''): T | undefined {
    if (!thing) return undefined;
    Object.assign(thing, Object.fromEntries(Object.entries(patch).filter(([, value]) => value !== undefined)));
    const named = thing as { slug?: string; name?: string; username?: string };
    this.log(action, named.slug ?? named.username ?? named.name ?? '', reason);
    return thing;
  }

  private count(project: string, name: keyof Project['counts']): void {
    const found = DemoData.projects.find((item) => item.slug === project);
    if (found) found.counts[name] += 1;
  }

  private addAgent(body: Body, url: URL): Agent | DemoRefusal {
    const slug = text(body.slug);
    if (DemoData.versions[slug]) return new DemoRefusal(t('An agent named {0} exists.', slug));
    const project = this.project(url);
    const agent: Agent = { slug, type: body.type as Agent['type'], description: text(body.description), latest: null, production: null, project, team: 'support', owner: text(body.owner) || ME, on_call: text(body.on_call) };
    DemoData.agents.push(agent);
    DemoData.versions[slug] = [];
    this.count(project, 'agents');
    this.log('agent.create', `${project}/${slug}`);
    return agent;
  }

  private addVersion(name: string, spec: VersionSpec): unknown {
    const slug = this.slug(name);
    const agent = DemoData.agents.find((item) => item.slug === slug);
    if (!agent) return undefined;
    const versions = DemoData.versions[slug];
    const saved = DemoData.prompts.flatMap((prompt) => prompt.history.map((version) => ({ name: prompt.name, version }))).find(({ version }) => version.id === spec.prompt_ref);
    const prompt = saved ? { name: saved.name, version: String(saved.version.number), system: saved.version.system, template: saved.version.template } : spec.prompt;
    const content = hash(JSON.stringify({ ...spec, prompt }));
    const same = versions.find((version) => version.content_hash === content);
    if (same) return { ...same, created: false };
    const number = versions.length + 1;
    const version: Version = { ref: `${agent.project}/${slug}@v${number}`, number, stage: 'dev', spec: { ...spec, prompt }, content_hash: content, created_by: ME, created_at: now(), last_gate: null, can_roll_back: false, decision: null };
    versions.push(version);
    agent.latest = number;
    this.log('version.create', version.ref);
    return { ...version, created: true };
  }

  private move(name: string, number: number, stage: Stage, reason: string): Version | DemoRefusal | undefined {
    const slug = this.slug(name);
    const versions = DemoData.versions[slug] ?? [];
    const version = versions[number - 1];
    const agent = DemoData.agents.find((item) => item.slug === slug);
    if (!version || !agent) return undefined;
    const back = version.can_roll_back;
    const override = stage === 'production' && version.last_gate !== 'PASS' && !back;
    if (override && !reason) return new DemoRefusal(t('{0} has no PASS: write a reason to go on.', version.ref));
    const live = versions.find((item) => item.stage === 'production' && item !== version);
    if (stage === 'production' && live) Object.assign(live, { stage: 'retired', can_roll_back: true, decision: { stage: 'retired', by: ME, at: now(), reason: '', override: false } });
    Object.assign(version, { stage, can_roll_back: stage === 'retired', decision: { stage, by: ME, at: now(), reason, override } });
    agent.production = versions.find((item) => item.stage === 'production')?.number ?? null;
    this.log('version.stage', version.ref, `${stage}${reason && `: ${reason}`}`);
    return version;
  }

  // Gates and runs --------------------------------------------------------

  private suite(name: string): Suite | undefined {
    const [plain] = name.split('@');
    return DemoData.suite(plain)?.suite ?? demoSettings.suite(plain);
  }

  private gate(name: string, number: number, body: Body, before?: GateRun): GateRun | DemoRefusal | undefined {
    const slug = this.slug(name);
    const agent = DemoData.agents.find((item) => item.slug === slug);
    const version = DemoData.versions[slug]?.[number - 1];
    if (!agent || !version) return undefined;
    const own = demoSettings.gateSettings(slug);
    const suiteName = text(body.suite).split('@')[0] || own?.settings.suite || own?.suite || 'chat';
    const suite = this.suite(suiteName);
    if (!suite) return undefined;
    if (DemoData.gateOf(slug, number).some((gate) => gate.verdict === null)) return new DemoRefusal(t('A gate of this version runs already.'));
    const live = DemoData.versions[slug].find((item) => item.stage === 'production' && item.number !== number);
    const limits: Limits = { rates: {}, p95: own?.settings.p95_max_s ?? suite.checks.latency?.p95_max_s ?? null, baseline: suite.checks.vs_baseline ? live?.spec : null };
    for (const [check, limit] of Object.entries(suite.checks)) if (limit && 'min_ci_lower' in limit) limits.rates[check] = own?.settings.rates?.[check] ?? limit.min_ci_lower;
    const judge = own?.settings.judge ?? suite.judge;
    const service = own?.settings.service ?? suite.service;
    if (judge) limits.rates.judge = judge.min_ci_lower;
    if (service) limits.rates.service = service.min_ci_lower;
    const rows = this.rowsOf(slug);
    const figures = DemoModel.figures(version.spec, limits, rows, suite.min_n?.rate ?? 30);
    const id = Math.max(...DemoData.gates.map((gate) => gate.id)) + 1;
    const model = version.spec.model;
    const remote = model.startsWith('groq');
    const done: GateRun = {
      id, version: version.ref, baseline: limits.baseline && live ? live.ref : null, suite: `${suiteName}@${suite.version}`, suite_hash: hash(suiteName), run_id: this.id(), created_by: ME, created_at: now(),
      reused: false, can_continue: false, trigger: 'manual', changes: null, verdict: figures.verdict, summary: figures.summary, usage: figures.usage,
      resolved: { candidate: { name: model, provider: remote ? 'groq' : 'ollama', digest: remote ? null : `sha256:${hash(model).slice(0, 12)}`, upstream: model }, dataset_sha256: DemoData.agentDatasets(agent).versions[0].sha256, prompt_ref: version.spec.prompt_ref ?? null },
    };
    const kept = before?.run_id ? (this.runs.get(before.run_id)?.answered ?? 0) : 0;
    this.runs.set(done.run_id!, new SimulatedRun(done.run_id!, SampleRun.graph(version, suite), { project: agent.project, workflow_id: null, workflow_version: null }, done, rows, kept));
    const started: GateRun = { ...done, verdict: null, summary: null, usage: null };
    DemoData.gates.unshift(started);
    this.log('gate.run', version.ref, before ? t('continues gate #{0}', before.id) : '');
    return started;
  }

  private continueGate(id: number): unknown {
    const before = DemoData.gates.find((gate) => gate.id === id);
    if (!before?.can_continue) return new DemoRefusal(t('Only a gate that stopped, with answers, can continue.'));
    before.can_continue = false;
    const [, slug, number] = before.version.match(/([^/]+)@v(\d+)$/)!;
    return this.gate(slug, Number(number), { suite: before.suite }, before);
  }

  /** Writes the end of each run in the lists. */
  private settle(): void {
    for (const run of this.runs.values()) {
      const { status } = run;
      const summary = DemoData.runs.find((item) => item.id === run.id);
      if (summary && (status === 'running' || status === 'paused')) summary.status = status;
      if (status === 'running' || status === 'paused') continue;
      if (summary && !summary.finished_at) Object.assign(summary, { status, finished_at: run.record().finished_at });
      const gate = DemoData.gates.find((item) => item.run_id === run.id);
      if (!gate || gate.verdict !== null) continue;
      const { verdict, summary: figures, usage } = run.figures;
      Object.assign(gate, status === 'stopped' ? { verdict: 'STOPPED', can_continue: run.canContinue } : { verdict, summary: figures, usage });
      const [, slug, number] = gate.version.match(/([^/]+)@v(\d+)$/)!;
      DemoData.versions[slug][Number(number) - 1].last_gate = gate.verdict;
    }
    DemoData.status.runs.running = [...this.runs.values()].filter((run) => run.status === 'running').length;
  }

  private id(): string {
    this.last += 1;
    return hash(`run-${this.last}`).slice(0, 32);
  }

  private run(body: Body, url: URL, before?: SimulatedRun): unknown {
    const workflow = body.workflow as Workflow;
    const config = (type: string) => workflow.nodes.find((node) => node.type === type)?.config ?? {};
    const gate = config('gate') as { rates?: Record<string, number>; p95_max_s?: number | null };
    const saved = DemoData.workflows().find((item) => item.history.some((version) => version.id === body.workflow_version_id));
    const number = saved?.history.find((version) => version.id === body.workflow_version_id)?.number;
    const dataset = config('dataset_loader') as { sha256?: string | null; path?: string };
    const rows = DemoData.assets.flatMap((asset) => asset.history).find((version) => version.sha256 === dataset.sha256)?.rows ?? DemoData.builtIn.find((item) => item.path === dataset.path)?.items ?? 40;
    const scorers = workflow.nodes.filter((node) => /scorer|judge|determinism|schema_check|service_check/.test(node.type));
    const rates = Object.keys(gate.rates ?? {}).length ? gate.rates! : Object.fromEntries(scorers.map((node) => [({ schema_check: 'json_valid', determinism_check: 'determinism', model_judge: 'judge', service_check: 'service', findings_scorer: 'security_recall' } as Record<string, string>)[node.type] ?? 'match', 0.7]));
    const prompt = config('prompt_template') as unknown as VersionSpec['prompt'];
    const figures = DemoModel.figures({ model: text(config('model_ref').alias) || 'llama3.2:3b', prompt }, { rates, p95: gate.p95_max_s ?? 10 }, rows);
    const suite = text(dataset.path).match(/([\w-]+)\.jsonl$/)?.[1] ?? 'chat';
    const id = this.id();
    // The figures of a run have the shape of a gate; no version belongs to them.
    const end = { ...DemoData.gates[0], id: 0, version: '', suite: `${suite}@1`, run_id: id, ...figures } as GateRun;
    const about = { project: saved?.project ?? this.project(url), workflow_id: saved?.id ?? null, workflow_version: saved ? `${saved.name}@v${number}` : null };
    const run = new SimulatedRun(id, workflow, about, end, rows, before?.answered ?? 0);
    this.runs.set(id, run);
    const { workflow_name, status, created_at, finished_at } = run.record();
    DemoData.runs.unshift({ id, ...about, workflow_name, status, created_at, finished_at });
    this.log('run.create', workflow.name, before ? t('continues run {0}', before.id.slice(0, 8)) : '');
    return { run_id: id, status: 'running' };
  }

  private stop(id: string): Run | DemoRefusal {
    const run = this.runs.get(id);
    if (run?.status !== 'running' && run?.status !== 'paused') return new DemoRefusal(t('The run has ended already.'));
    run.stop();
    this.settle();
    this.log('run.stop', id.slice(0, 8));
    return run.record();
  }

  private hold(id: string, action: string): unknown {
    const run = this.runs.get(id);
    if (run?.status !== (action === 'pause' ? 'running' : 'paused')) return new DemoRefusal(t('The run is not in this state any more.'));
    if (action === 'pause') run.pause();
    else run.resume();
    this.settle();
    this.log(`run.${action}`, id.slice(0, 8));
    return action === 'pause' ? run.record() : { run_id: id, status: 'running' };
  }

  private continueRun(id: string): unknown {
    const before = this.runs.get(id);
    if (!before?.canContinue) return new DemoRefusal(t('Only a run that stopped, with answers, can continue.'));
    const version = DemoData.workflows()
      .find((item) => item.id === before.about.workflow_id)
      ?.history.find((item) => before.about.workflow_version?.endsWith(`@v${item.number}`));
    return this.run({ workflow: before.workflow, workflow_version_id: version?.id }, new URL(`https://demo/?project=${before.about.project}`), before);
  }

  private specOf(id: string): VersionSpecDraft | typeof NOT_KEPT {
    const run = this.runs.get(id);
    if (!run) return NOT_KEPT;
    const config = (type: string) => run.workflow.nodes.find((node) => node.type === type)?.config as Record<string, unknown> | undefined;
    const model = config('model_ref');
    const prompt = config('prompt_template');
    const spec = { ...(model && { model: model.alias, params: { temperature: model.temperature ?? 0 } }), ...(prompt && { prompt: { name: prompt.name, version: text(prompt.version || '1'), system: prompt.system ?? '', template: prompt.template } }) };
    return { run_id: id, spec, choices: {}, missing: [...(model ? [] : ['model']), ...(prompt ? [] : ['prompt'])] };
  }

  private night(): NightReport {
    const entries: NightReport['entries'] = DemoData.agents.flatMap((agent) =>
      DemoData.versions[agent.slug]
        .filter((version) => version.stage === 'production')
        .map((version) => {
          const last = DemoData.gateOf(agent.slug, version.number)[0];
          return { project: agent.project, version: version.ref, outcome: 'skipped' as const, reason: 'no input changed', gate_id: last?.id ?? null, verdict: last?.verdict ?? null, changes: null };
        }),
    );
    DemoData.night = { id: this.nights[0].id + 1, started_at: now(), started_by: ME, ran: 0, skipped: entries.length, errors: 0, entries };
    this.nights = [DemoData.night, ...this.nights];
    this.log('revalidation.night', `night #${DemoData.night.id}`);
    return DemoData.night;
  }

  // Datasets, prompts and workflows ----------------------------------------

  private rowsOf(slug: string): number {
    const asset = DemoData.assets.find((item) => item.id === DemoData.agentAssets.get(slug));
    return asset?.latest?.rows ?? 40;
  }

  private version(number: number, rows: Body[] | null, note: string, size: number): AssetVersion {
    this.last += 1;
    return { id: this.last, number, rows: rows?.length ?? null, fields: Object.keys(rows?.[0] ?? {}).filter((name) => name !== 'id'), note, media_type: rows ? 'jsonl' : 'pdf', sha256: hash(`${this.last}${JSON.stringify(rows)}`), size_bytes: size, created_by: ME, created_at: now(), used_by: [] };
  }

  /** The rows of a dataset file; null for a corpus. */
  private async read(file: unknown): Promise<Body[] | null | DemoRefusal> {
    if (!(file instanceof File)) return [];
    if (/\.(pdf|txt)$/i.test(file.name)) return null;
    const lines = (await file.text()).split('\n').filter((line) => line.trim());
    const rows: Body[] = [];
    for (const [index, line] of lines.entries()) {
      try {
        rows.push(JSON.parse(line) as Body);
      } catch {
        return new DemoRefusal(t('Line {0} is not JSON.', index + 1));
      }
    }
    return rows;
  }

  private async addAsset(body: Body, url: URL): Promise<AssetDetail | DemoRefusal> {
    const rows = await this.read(body.file);
    if (rows instanceof DemoRefusal) return rows;
    const name = text(body.name);
    if (DemoData.assets.some((asset) => asset.name === name)) return new DemoRefusal(t('A dataset named {0} exists.', name));
    return this.newAsset(name, body.kind === 'corpus' ? 'corpus' : 'dataset', text(body.description), rows, text(body.note), this.project(url));
  }

  newAsset(name: string, kind: AssetDetail['kind'], description: string, rows: Body[] | null, note: string, project: string): AssetDetail {
    const first = this.version(1, rows, note || t('First version'), JSON.stringify(rows ?? name).length);
    const asset: AssetDetail = { id: Math.max(...DemoData.assets.map((item) => item.id)) + 1, name, kind, description, project, created_at: now(), versions: 1, latest: first, official: null, history: [first] };
    DemoData.assets.push(asset);
    if (rows) DemoData.ownRows.set(`${asset.id}@1`, rows);
    this.count(project, kind === 'corpus' ? 'corpora' : 'datasets');
    this.log('asset.create', name);
    return asset;
  }

  private async upload(id: number, body: Body): Promise<unknown> {
    const rows = await this.read(body.file);
    return rows instanceof DemoRefusal ? rows : this.saveRows(id, rows, text(body.note));
  }

  saveRows(id: number, rows: Body[] | null, note: string): unknown {
    const asset = DemoData.assets.find((item) => item.id === id);
    if (!asset) return undefined;
    const next = this.version(asset.versions + 1, rows, note, JSON.stringify(rows ?? '').length);
    Object.assign(asset, { versions: next.number, latest: next, history: [next, ...asset.history] });
    if (rows) DemoData.ownRows.set(`${id}@${next.number}`, rows);
    this.log('asset.version', `${asset.name} v${next.number}`, note);
    return { ...next, created: true };
  }

  /** A copy of the rows of the suite that the agent can change. */
  private ownDataset(name: string, title: string): AgentDatasets | undefined {
    const agent = DemoData.agents.find((item) => item.slug === this.slug(name));
    if (!agent) return undefined;
    const suite = DemoData.gateSettings(agent).suite;
    const sample = DemoData.sample(`suites/${suite}.jsonl`)?.rows ?? [];
    const rows = Array.from({ length: 40 }, (_, index) => ({ ...sample[index % sample.length], id: `row-${String(index + 1).padStart(3, '0')}` }));
    const asset = this.newAsset(title || `${agent.slug}-golden`, 'dataset', '', rows, t('Copy of the suite rows'), agent.project);
    DemoData.agentAssets.set(agent.slug, asset.id);
    return DemoData.agentDatasets(agent);
  }

  private newPromptVersion(number: number, body: Body): PromptDetail['history'][number] {
    this.last += 1;
    const template = text(body.template);
    return { id: this.last, number, system: text(body.system), template, note: text(body.note), variables: [...template.matchAll(/\{(\w+)\}/g)].map((match) => match[1]), content_hash: hash(text(body.system) + template), created_by: ME, created_at: now(), used_by: [] };
  }

  private addPrompt(body: Body, url: URL): PromptDetail | DemoRefusal {
    const name = text(body.name);
    if (DemoData.prompts.some((prompt) => prompt.name === name)) return new DemoRefusal(t('A prompt named {0} exists.', name));
    const first = this.newPromptVersion(1, body);
    const project = this.project(url);
    const prompt: PromptDetail = { id: Math.max(...DemoData.prompts.map((item) => item.id)) + 1, name, description: text(body.description), project, created_at: now(), versions: 1, latest: first, history: [first] };
    DemoData.prompts.push(prompt);
    this.count(project, 'prompts');
    this.log('prompt.create', name);
    return prompt;
  }

  private promptVersion(id: number, body: Body): unknown {
    const prompt = DemoData.prompts.find((item) => item.id === id);
    if (!prompt) return undefined;
    const same = prompt.history.find((version) => version.system === text(body.system) && version.template === text(body.template));
    if (same) return { ...same, created: false };
    const next = this.newPromptVersion(prompt.versions + 1, body);
    Object.assign(prompt, { versions: next.number, latest: next, history: [next, ...prompt.history] });
    this.log('prompt.version', `${prompt.name} v${next.number}`);
    return { ...next, created: true };
  }

  private addWorkflow(body: Body, url: URL): unknown {
    const { name } = body.workflow as Workflow;
    if (DemoData.workflows().some((item) => item.name === name)) return new DemoRefusal(t('A workflow named {0} exists.', name));
    const project = this.project(url);
    const id = Math.max(...DemoData.workflows().map((item) => item.id)) + 1;
    const first = this.newWorkflowVersion(id, 1, body);
    const saved = { id, name, description: text(body.description), project, created_at: now(), versions: 1, latest: first, history: [first] };
    DemoData.workflows().push(saved);
    this.count(project, 'workflows');
    this.log('workflow.create', name);
    return saved;
  }

  private workflowVersion(id: number, body: Body): unknown {
    const saved = DemoData.workflows().find((item) => item.id === id);
    if (!saved) return undefined;
    const same = JSON.stringify(body.workflow) === JSON.stringify(DemoData.workflowVersion(id, saved.latest.number)?.workflow);
    if (same) return { ...saved.latest, created: false };
    const next = this.newWorkflowVersion(id, saved.versions + 1, body);
    Object.assign(saved, { versions: next.number, latest: next, history: [next, ...saved.history] });
    this.log('workflow.version', `${saved.name} v${next.number}`);
    return { ...next, created: true };
  }

  private newWorkflowVersion(id: number, number: number, body: Body) {
    this.last += 1;
    const workflow = body.workflow as Workflow;
    const record = { id: this.last, number, nodes: workflow.nodes.length, note: text(body.note), content_hash: hash(JSON.stringify(workflow)), created_by: ME, created_at: now() };
    DemoData.workflowContents.set(`${id}@${number}`, { ...record, workflow, layout: (body.layout ?? {}) as Record<string, never>, yaml: `name: ${workflow.name}\nnodes: ${workflow.nodes.length}\n` });
    return record;
  }

  // Projects and people ------------------------------------------------------

  private addProject(body: Body): Project | DemoRefusal {
    const slug = text(body.slug);
    if (DemoData.projects.some((project) => project.slug === slug)) return new DemoRefusal(t('A project named {0} exists.', slug));
    const team = (body.team as string | null) ?? null;
    const project: Project = { slug, name: text(body.name), description: text(body.description), kind: team ? 'team' : 'personal', team, owner: team ? null : ME, counts: { agents: 0, datasets: 0, corpora: 0, prompts: 0, workflows: 0 }, archived: false, created_at: now(), member: true, role: 'lead' };
    DemoData.projects.push(project);
    this.log('project.create', slug);
    return project;
  }

  private membersOf(project: string): ProjectMember[] {
    const known = this.members.get(project);
    if (known) return known;
    if (project === DemoData.PROJECT) return DemoData.members;
    const team = this.team(DemoData.projects.find((item) => item.slug === project)?.team ?? '');
    return Object.entries(team?.members ?? { [ME]: 'lead' as Role }).map(([username, role]) => ({
      username,
      display_name: DemoData.users.find((user) => user.username === username)?.display_name ?? username,
      role,
      team_lead: role === 'lead' && Boolean(team),
    }));
  }

  private setMember(project: string, username: string, role: ProjectMember['role']): ProjectMember[] {
    const user = DemoData.users.find((item) => item.username === username);
    const others = this.membersOf(project).filter((member) => member.username !== username);
    const next = [...others, { username, display_name: user?.display_name ?? username, role, team_lead: false }];
    this.members.set(project, next);
    this.log('project.member', `${project}: ${username}`, role);
    return next;
  }

  private quota(project: string): ProjectQuota {
    const used = project === DemoData.PROJECT;
    // Each answer of a run in the demo uses the tokens of a short question.
    const asked = [...this.runs.values()].filter((run) => run.about.project === project).reduce((sum, run) => sum + run.answered - run.kept, 0);
    return { project, day: now().slice(0, 10), requests_today: (used ? 412 : 0) + asked, tokens_today: (used ? 96_300 : 0) + asked * 206, requests_per_day: used ? 2000 : null, tokens_per_day: used ? 200_000 : null, ...this.quotas.get(project) };
  }

  private setQuota(project: string, body: Body): ProjectQuota {
    this.quotas.set(project, body);
    this.log('project.quota', project);
    return this.quota(project);
  }

  private team(slug: string) {
    return DemoData.teams.find((team) => team.slug === slug);
  }

  private addTeam(body: Body): unknown {
    const slug = text(body.slug);
    if (this.team(slug)) return new DemoRefusal(t('A team named {0} exists.', slug));
    const lead = text(body.lead) || ME;
    const team = { slug, name: text(body.name), members: { [lead]: 'lead' as Role }, rollback_needs_gate: false };
    DemoData.teams.push(team);
    if (lead === ME) Object.assign(DemoData.me.roles, { [slug]: 'lead' });
    Object.assign(DemoData.me.permissions, { [slug]: DemoData.me.permissions.support });
    this.addProject({ slug, name: team.name, team: slug, description: '' });
    this.log('team.create', slug);
    return team;
  }

  private invite(team: string, body: Body): unknown {
    const token = `demo-${hash(`${team}${this.invites.length}`).slice(0, 24)}`;
    const role = (body.role as Role) ?? 'engineer';
    this.invites.push({ token, team, role, prefix: token.slice(0, 9) });
    return { token, invite: { prefix: token.slice(0, 9), team, role, project: null, project_role: null, uses: 0, max_uses: body.max_uses ?? 1, created_by: ME, created_at: now(), expires_at: DemoData.ago(-24 * Number(body.expires_in_days ?? 7)), revoked_at: null } };
  }

  /** A reload forgets the demo, so the link itself names the user. */
  private passwordLink(username: string): unknown {
    this.log('user.password_link', username);
    return { token: `demo-${username}`, expires_at: DemoData.ago(-24) };
  }

  private rename(body: Body): unknown {
    const name = text(body.display_name).trim();
    DemoData.me.display_name = name;
    const user = DemoData.users.find((item) => item.username === DemoData.me.username);
    if (user) user.display_name = name;
    this.log('user.profile_change', DemoData.me.username);
    return { ...DemoData.me };
  }

  private addUser(body: Body): unknown {
    const username = text(body.username);
    if (DemoData.users.some((user) => user.username === username)) return new DemoRefusal(t('A user named {0} exists.', username));
    const user = { id: DemoData.users.length + 1, username, display_name: text(body.display_name) || username, is_active: true, is_admin: Boolean(body.is_admin) };
    DemoData.users.push(user);
    this.log('user.create', username);
    return user;
  }

  private addKey(body: Body): unknown {
    const prefix = `eb_${hash(text(body.name) + DemoData.apiKeys.length).slice(0, 6)}`;
    const days = body.expires_in_days as number | null;
    const key = { name: text(body.name), prefix, project: (body.project as string | null) ?? null, role: (body.role as ProjectMember['role'] | null) ?? null, created_at: now(), last_used_at: null, expires_at: days ? DemoData.ago(-24 * days) : null, revoked_at: null };
    DemoData.apiKeys.unshift(key);
    this.log('apikey.create', key.name);
    return { ...key, key: `${prefix}.demo-key-that-opens-nothing` };
  }

  private access(provider: string, projects: string[] | null, reason: string): unknown {
    const unknown = projects?.find((slug) => !DemoData.projects.some((project) => project.slug === slug));
    if (unknown) return new DemoRefusal(t('project \'{0}\' does not exist', unknown));
    const found = DemoData.providerAccess.find((item) => item.provider === provider);
    if (found) found.projects = projects;
    else DemoData.providerAccess.push({ provider, projects });
    this.log('provider.projects', `provider:${provider}`, reason || (projects ? projects.join(', ') : t('every project')));
    return DemoData.providerAccess;
  }
}

/** The one workshop of the page: the API and the live events share it. */
export const demoWorkshop = new DemoWorkshop();
