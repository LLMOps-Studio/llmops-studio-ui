import type { GateComparison, MetricPair, PromptDiff, RunComparison, VersionSpecDraft } from '../api/types';
import { t } from '../i18n';
import { DemoData } from './data';
import { DemoRefusal, demoSettings, NOT_KEPT } from './DemoSettings';
import { DemoImports } from './DemoImports';
import { DemoLabs } from './DemoLabs';
import { demoWorkshop } from './DemoWorkshop';
import { DemoEventSource } from './DemoEventSource';
import { NOT_RECORDED, Recording, recording } from './Recording';

type Handler = (match: RegExpMatchArray, url: URL) => unknown;

/**
 * The studio API of the demo, in the browser: it answers every /api/v1 call
 * from {@link DemoData}, and keeps what the visitor makes in the page: see
 * {@link DemoWorkshop}. The project of {@link Recording} plays recorded gates.
 */
export class DemoApi {
  private static readonly PROJECT_LISTS = /^\/api\/v1\/(agents|fleet|gates|assets|prompts|prompts\/in-use|workflows|runs|notes|imports)$/;
  private readonly labs = new DemoLabs();
  private readonly imports = new DemoImports();

  private readonly routes: [RegExp, Handler][] = [
    [/^\/api\/v1\/me$/, () => DemoData.me],
    [/^\/api\/v1\/system\/status$/, () => DemoData.status],
    [/^\/api\/v1\/projects$/, () => [...DemoData.projects, Recording.project]],
    [/^\/api\/v1\/projects\/([^/]+)$/, (m) => [...DemoData.projects, Recording.project].find((project) => project.slug === m[1])],
    [/^\/api\/v1\/projects\/([^/]+)\/activity$/, (m) => DemoData.audit.filter((entry) => m[1] === DemoData.PROJECT || entry.target.split(/[/: ]/)[0] === m[1])],
    [/^\/api\/v1\/teams$/, () => DemoData.teams],
    [/^\/api\/v1\/users$/, () => DemoData.users],
    [/^\/api\/v1\/fleet$/, () => DemoData.fleet],
    [/^\/api\/v1\/(?:teams\/[^/]+\/)?agents$/, () => DemoData.agents],
    [/^\/api\/v1\/(?:teams\/[^/]+\/)?agents\/([^/]+)$/, (m) => this.agent(m[1])],
    [/^\/api\/v1\/(?:teams\/[^/]+\/)?agents\/([^/]+)\/versions$/, (m) => [...(DemoData.versions[this.slug(m[1])] ?? [])].reverse()],
    [/^\/api\/v1\/(?:teams\/[^/]+\/)?agents\/([^/]+)\/versions\/(\d+)$/, (m) => DemoData.versions[this.slug(m[1])]?.[Number(m[2]) - 1]],
    [/^\/api\/v1\/(?:teams\/[^/]+\/)?agents\/([^/]+)\/versions\/(\d+)\/gates$/, (m) => DemoData.gateOf(this.slug(m[1]), Number(m[2]))],
    [/^\/api\/v1\/(?:teams\/[^/]+\/)?agents\/([^/]+)\/datasets$/, (m) => this.withAgent(m[1], (agent) => DemoData.agentDatasets(agent))],
    [/^\/api\/v1\/gates$/, (_, url) => this.gates(url)],
    [/^\/api\/v1\/gates\/compare$/, (_, url) => this.compareGates(Number(url.searchParams.get('a')), Number(url.searchParams.get('b')))],
    [/^\/api\/v1\/gates\/(\d+)$/, (m) => DemoData.gates.find((gate) => gate.id === Number(m[1]))],
    [/^\/api\/v1\/suites$/, () => DemoData.suiteNames],
    [/^\/api\/v1\/suites\/([^/]+)$/, (m) => DemoData.suite(m[1])],
    [/^\/api\/v1\/datasets$/, () => DemoData.builtIn],
    [/^\/api\/v1\/datasets\/sample$/, (_, url) => DemoData.sample(url.searchParams.get('path') ?? '')],
    [/^\/api\/v1\/assets$/, (_, url) => DemoData.assets.filter((asset) => !url.searchParams.get('kind') || asset.kind === url.searchParams.get('kind'))],
    [/^\/api\/v1\/assets\/(\d+)$/, (m) => DemoData.assets.find((asset) => asset.id === Number(m[1]))],
    [/^\/api\/v1\/assets\/(\d+)\/versions\/(\d+)\/rows$/, (m) => this.rows(Number(m[1]), Number(m[2]))],
    [/^\/api\/v1\/prompts$/, () => DemoData.prompts],
    [/^\/api\/v1\/prompts\/in-use$/, () => DemoData.inUse],
    [/^\/api\/v1\/prompts\/(\d+)$/, (m) => DemoData.prompts.find((prompt) => prompt.id === Number(m[1]))],
    [/^\/api\/v1\/prompts\/(\d+)\/diff$/, (m, url) => this.promptDiff(Number(m[1]), Number(url.searchParams.get('base') ?? 1), Number(url.searchParams.get('head') ?? 2))],
    [/^\/api\/v1\/workflows$/, () => DemoData.workflows()],
    [/^\/api\/v1\/workflows\/(\d+)$/, (m) => DemoData.workflows().find((item) => item.id === Number(m[1]))],
    [/^\/api\/v1\/workflows\/(\d+)\/versions\/(\d+)$/, (m) => DemoData.workflowVersion(Number(m[1]), Number(m[2]))],
    [/^\/api\/v1\/nodes$/, () => DemoData.nodes],
    [/^\/api\/v1\/models$/, () => DemoData.models],
    [/^\/api\/v1\/runs$/, () => DemoData.runs],
    [/^\/api\/v1\/runs\/queue$/, () => []],
    [/^\/api\/v1\/runs\/compare$/, (_, url) => this.compareRuns(url.searchParams.get('a') ?? '', url.searchParams.get('b') ?? '')],
    [/^\/api\/v1\/runs\/([^/]+)$/, (m) => DemoData.run(m[1])],
    [/^\/api\/v1\/runs\/([^/]+)\/version-spec$/, (m) => this.versionSpec(m[1])],
    [/^\/api\/v1\/revalidation\/preview$/, () => []],
    [/^\/api\/v1\/observability$/, () => DemoData.observability],
    [/^\/api\/v1\/audit$/, (_, url) => this.audit(url)],
    [/^\/api\/v1\/me\/api-keys$/, () => DemoData.apiKeys],
    [/^\/api\/v1\/admin\/prices$/, () => DemoData.prices],
    [/^\/api\/v1\/admin\/provider-access$/, () => DemoData.providerAccess],
  ];

  /** Replaces the global fetch and EventSource. Other URLs (fonts, assets) go to the network. */
  static install(): void {
    const api = new DemoApi();
    DemoEventSource.install();
    // The demo opens on the team project, where the sample data is.
    const key = `evenbeam.project.${DemoData.me.username}`;
    if (!window.localStorage.getItem(key)) window.localStorage.setItem(key, DemoData.PROJECT);
    const network = globalThis.fetch.bind(globalThis);
    globalThis.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
      const request = input instanceof Request ? input : new Request(input, init);
      const url = new URL(request.url, window.location.href);
      const at = url.pathname.indexOf('/api/v1/');
      if (at < 0) return network(input, init);
      const body = request.method === 'GET' ? {} : ((await DemoApi.sent(request)));
      return api.answer(request.method, url, url.pathname.slice(at), body);
    };
  }

  /** The body of a request: JSON, or a form with a file. */
  private static async sent(request: Request): Promise<Record<string, unknown>> {
    if (request.headers.get('content-type')?.includes('form-data')) return Object.fromEntries(await request.clone().formData());
    return (await request.clone().json().catch(() => ({}))) as Record<string, unknown>;
  }

  private async answer(method: string, url: URL, path: string, sent: Record<string, unknown>): Promise<Response> {
    await new Promise((resolve) => setTimeout(resolve, 120));
    const played = recording.answer(method, path, url.searchParams.get('project'), sent);
    if (played !== NOT_RECORDED) return this.json(played);
    if (path === '/api/v1/auth/login') return this.json(DemoData.me);
    if (path === '/api/v1/auth/logout') return this.json(null, 204);
    if (path.startsWith('/api/v1/labs/')) return this.lab(method, path, url, sent);
    for (const part of [demoWorkshop, demoSettings, this.imports]) {
      const kept = await part.answer(method, path, url, sent);
      if (kept instanceof DemoRefusal) return this.json({ error: { code: 'demo', message: kept.message } }, 409);
      if (kept === undefined && method === 'DELETE') return this.json(null, 204);
      if (kept === undefined) return this.notFound();
      if (kept !== NOT_KEPT) return this.json(this.ofProject(path, url, kept), kept === null ? 204 : 200);
    }
    if (method !== 'GET') return this.json({ error: { code: 'demo', message: t('This step is not part of the demo.') } }, 409);
    for (const [pattern, handler] of this.routes) {
      const match = path.match(pattern);
      if (!match) continue;
      const body = handler(match, url);
      return body === undefined ? this.notFound() : this.json(demoSettings.withoutArchived(path, this.ofProject(path, url, body)));
    }
    return this.notFound();
  }

  private notFound(): Response {
    return this.json({ error: { code: 'not_found', message: t('Not in the demo data.') } }, 404);
  }

  /** The things of the chosen project in a list. */
  private ofProject(path: string, url: URL, body: unknown): unknown {
    const project = url.searchParams.get('project');
    if (!project || project === '*' || !Array.isArray(body) || !DemoApi.PROJECT_LISTS.test(path)) return body;
    return body.filter((item: { project?: string; version?: string }) => (item.project ?? item.version?.split('/')[0]) === project);
  }

  /** The prompts of the Prompt lab are the saved ones; {@link DemoLabs} does the rest. */
  private async lab(method: string, path: string, url: URL, sent: Record<string, unknown>): Promise<Response> {
    const prompt = DemoData.prompts[0];
    const text = (version: { system: string; template: string }) => `${version.system}\n\n${version.template}`.trim();
    if (method === 'GET' && path.endsWith('/prompts')) {
      const versions = [...prompt.history].sort((a, b) => a.number - b.number);
      return this.json(versions.map((version) => ({ version: `v${version.number}`, name: prompt.name, description: version.note, input_variables: version.variables, template: text(version), source: 'saved' })));
    }
    if (method === 'GET' && path.endsWith('/diff')) {
      const number = (side: string) => Number(url.searchParams.get(side)?.slice(1));
      const diff = this.promptDiff(prompt.id, number('base'), number('head'));
      return diff ? this.json({ base: `v${diff.base}`, head: `v${diff.head}`, lines: [...diff.system, ...diff.template] }) : this.json({ detail: t('Not in the demo data.') }, 404);
    }
    const [, lab, call] = path.match(/^\/api\/v1\/labs\/([^/]+)(\/.*)$/) ?? [];
    const body = await this.labs.answer(lab, call, sent);
    return body === undefined ? this.json({ detail: t('Not in the demo data.') }, 404) : this.json(body);
  }

  private json(body: unknown, status = 200): Response {
    return new Response(status === 204 || body === null ? null : JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
  }

  /** "support/refund-bot", "support:refund-bot" or "refund-bot" to the slug. */
  private slug(agent: string): string {
    return decodeURIComponent(agent).split(/[/:]/).pop()!;
  }

  private agent(agent: string) {
    return DemoData.agents.find((item) => item.slug === this.slug(agent));
  }

  private withAgent<T>(agent: string, make: (record: NonNullable<ReturnType<DemoApi['agent']>>) => T): T | undefined {
    const record = this.agent(agent);
    return record ? make(record) : undefined;
  }

  private gates(url: URL) {
    const version = url.searchParams.get('version');
    const trigger = url.searchParams.get('trigger');
    const verdict = url.searchParams.get('verdict');
    const agent = url.searchParams.get('agent')?.toLowerCase();
    return DemoData.gates.filter(
      (gate) => (!version || gate.version === version) && (!trigger || gate.trigger === trigger) && (!verdict || gate.verdict === verdict) && (!agent || gate.version.toLowerCase().includes(agent)),
    );
  }

  private audit(url: URL) {
    const before = Number(url.searchParams.get('before') ?? Infinity);
    const action = url.searchParams.get('action');
    const actor = url.searchParams.get('actor');
    const since = Date.parse(url.searchParams.get('since') ?? '') || 0;
    const until = Date.parse(url.searchParams.get('until') ?? '') || Infinity;
    const fits = (entry: (typeof DemoData.audit)[number]) => (!action || entry.action === action) && (!actor || entry.actor === actor) && Date.parse(entry.at) >= since && Date.parse(entry.at) < until;
    return DemoData.audit.filter((entry) => entry.id < before && fits(entry)).slice(0, Number(url.searchParams.get('limit') ?? 100));
  }

  private rows(assetId: number, number: number) {
    const rows = DemoData.rows(assetId, number);
    return { number, offset: 0, total: rows.length, rows };
  }

  private promptDiff(id: number, base: number, head: number): PromptDiff | undefined {
    const prompt = DemoData.prompts.find((item) => item.id === id);
    const a = prompt?.history.find((version) => version.number === base);
    const b = prompt?.history.find((version) => version.number === head);
    if (!a || !b) return undefined;
    const lines = (before: string, after: string) => [
      ...before.split('\n').filter((line) => !after.split('\n').includes(line)).map((text) => ({ op: '-' as const, text })),
      ...after.split('\n').map((text) => ({ op: before.split('\n').includes(text) ? (' ' as const) : ('+' as const), text })),
    ];
    return { base, head, system: lines(a.system, b.system), template: lines(a.template, b.template) };
  }

  private compareGates(a: number, b: number): GateComparison | undefined {
    const first = DemoData.gates.find((gate) => gate.id === a);
    const second = DemoData.gates.find((gate) => gate.id === b);
    if (!first || !second) return undefined;
    const names = [...new Set([...(first.summary?.rates ?? []), ...(second.summary?.rates ?? [])].map((rate) => rate.name))];
    const value = (gate: typeof first, name: string) => {
      const rate = gate.summary?.rates.find((item) => item.name === name);
      return rate ? { value: rate.proportion, lower: rate.lower, upper: rate.upper, n: rate.n } : null;
    };
    const metrics: MetricPair[] = names.map((name) => ({ metric: name, node_id: 'gate', a: value(first, name), b: value(second, name) }));
    metrics.push({ metric: 'latency_p95_s', node_id: 'gate', a: { value: first.summary?.latency?.p95 ?? null }, b: { value: second.summary?.latency?.p95 ?? null } });
    const spec = (gate: typeof first) => DemoData.versions[gate.version.split('/')[1].split('@')[0]][Number(gate.version.split('@v')[1]) - 1].spec;
    const sa = spec(first);
    const sb = spec(second);
    const diffs = [
      { field: 'model', a: sa.model, b: sb.model },
      { field: 'prompt.version', a: sa.prompt.version, b: sb.prompt.version },
    ].filter((diff) => diff.a !== diff.b);
    return { a: first, b: second, metrics, spec: diffs, warning: first.suite === second.suite ? null : t('The gates use different suites.') };
  }

  private compareRuns(a: string, b: string): RunComparison | undefined {
    const first = DemoData.runs.find((run) => run.id === a);
    const second = DemoData.runs.find((run) => run.id === b);
    if (!first || !second) return undefined;
    const seconds = (run: typeof first) => (run.finished_at ? (Date.parse(run.finished_at) - Date.parse(run.created_at)) / 1000 : null);
    return {
      a: first,
      b: second,
      duration_s: [seconds(first), seconds(second)],
      metrics: [{ metric: 'match', node_id: 'match', a: { value: 0.95, lower: 0.835, upper: 0.986, n: 40 }, b: { value: 0.925, lower: 0.801, upper: 0.974, n: 40 } }],
      only_a: [],
      only_b: [],
      settings: [{ node_id: 'model', field: 'alias', a: 'llama3.2:3b', b: 'llama3.2:1b' }],
    };
  }

  private versionSpec(runId: string): VersionSpecDraft | undefined {
    if (!DemoData.runs.some((run) => run.id === runId)) return undefined;
    return {
      run_id: runId,
      spec: { model: 'llama3.2:3b', prompt: { name: 'refund-answer', version: '2', template: '{question}' } },
      choices: {},
      missing: [],
    };
  }
}
