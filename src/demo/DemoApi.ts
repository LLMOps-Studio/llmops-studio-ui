import type { GateComparison, MetricPair, ProjectQuota, PromptDiff, RunComparison, VersionSpecDraft } from '../api/types';
import { t } from '../i18n';
import { DemoData } from './data';
import { DemoEventSource } from './DemoEventSource';
import { NOT_RECORDED, Recording, recording } from './Recording';

type Handler = (match: RegExpMatchArray, url: URL) => unknown;

/**
 * The studio API of the demo, in the browser: it answers every /api/v1 call
 * from {@link DemoData}. Reads work; a change gets 403 with a short note.
 * The project of {@link Recording} also runs gates: it plays recorded ones.
 */
export class DemoApi {
  private static readonly PROJECT_LISTS = /^\/api\/v1\/(agents|fleet|gates|assets|prompts|prompts\/in-use|workflows|runs|notes|imports)$/;
  private static readonly ACCEPTED_WRITES = [/^\/api\/v1\/auth\/(login|logout)$/, /^\/api\/v1\/workflows\/validate$/];

  private readonly routes: [RegExp, Handler][] = [
    [/^\/api\/v1\/me$/, () => DemoData.me],
    [/^\/api\/v1\/system\/status$/, () => DemoData.status],
    [/^\/api\/v1\/projects$/, () => [...DemoData.projects, Recording.project]],
    [/^\/api\/v1\/projects\/([^/]+)$/, (m) => [...DemoData.projects, Recording.project].find((project) => project.slug === m[1])],
    [/^\/api\/v1\/projects\/([^/]+)\/members$/, () => DemoData.members],
    [/^\/api\/v1\/projects\/([^/]+)\/activity$/, () => DemoData.audit],
    [/^\/api\/v1\/projects\/([^/]+)\/quota$/, (m) => this.quota(m[1])],
    [/^\/api\/v1\/teams$/, () => DemoData.teams],
    [/^\/api\/v1\/users$/, () => DemoData.users],
    [/^\/api\/v1\/fleet$/, () => DemoData.fleet],
    [/^\/api\/v1\/(?:teams\/[^/]+\/)?agents$/, () => DemoData.agents],
    [/^\/api\/v1\/(?:teams\/[^/]+\/)?agents\/([^/]+)$/, (m) => this.agent(m[1])],
    [/^\/api\/v1\/(?:teams\/[^/]+\/)?agents\/([^/]+)\/versions$/, (m) => [...(DemoData.versions[this.slug(m[1])] ?? [])].reverse()],
    [/^\/api\/v1\/(?:teams\/[^/]+\/)?agents\/([^/]+)\/versions\/(\d+)$/, (m) => DemoData.versions[this.slug(m[1])]?.[Number(m[2]) - 1]],
    [/^\/api\/v1\/(?:teams\/[^/]+\/)?agents\/([^/]+)\/versions\/(\d+)\/gates$/, (m) => DemoData.gateOf(this.slug(m[1]), Number(m[2]))],
    [/^\/api\/v1\/(?:teams\/[^/]+\/)?agents\/([^/]+)\/gate-settings$/, (m) => this.withAgent(m[1], (agent) => DemoData.gateSettings(agent))],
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
    [/^\/api\/v1\/workflows\/(\d+)$/, (m) => DemoData.workflows()[Number(m[1]) - 1]],
    [/^\/api\/v1\/workflows\/(\d+)\/versions\/(\d+)$/, (m) => DemoData.workflowVersion(Number(m[1]))],
    [/^\/api\/v1\/workflows\/validate$/, () => ({ valid: true, issues: [] })],
    [/^\/api\/v1\/nodes$/, () => DemoData.nodes],
    [/^\/api\/v1\/models$/, () => DemoData.models],
    [/^\/api\/v1\/runs$/, () => DemoData.runs],
    [/^\/api\/v1\/runs\/queue$/, () => []],
    [/^\/api\/v1\/runs\/compare$/, (_, url) => this.compareRuns(url.searchParams.get('a') ?? '', url.searchParams.get('b') ?? '')],
    [/^\/api\/v1\/runs\/([^/]+)$/, (m) => DemoData.run(m[1])],
    [/^\/api\/v1\/runs\/([^/]+)\/version-spec$/, (m) => this.versionSpec(m[1])],
    [/^\/api\/v1\/notes$/, (_match, url) => DemoData.notes.filter((note) => note.target_kind === url.searchParams.get('target_kind') && note.target === url.searchParams.get('target'))],
    [/^\/api\/v1\/imports$/, () => []],
    [/^\/api\/v1\/revalidation\/nights$/, () => [{ ...DemoData.night, entries: undefined }]],
    [/^\/api\/v1\/revalidation\/nights\/(\d+)$/, () => DemoData.night],
    [/^\/api\/v1\/revalidation\/preview$/, () => []],
    [/^\/api\/v1\/observability$/, () => DemoData.observability],
    [/^\/api\/v1\/audit$/, (_, url) => this.audit(url)],
    [/^\/api\/v1\/me\/api-keys$/, () => DemoData.apiKeys],
    [/^\/api\/v1\/teams\/[^/]+\/invites$/, () => []],
    [/^\/api\/v1\/admin\/providers$/, () => DemoData.providers],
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
      const body = request.method === 'GET' ? {} : ((await request.clone().json().catch(() => ({}))) as Record<string, unknown>);
      return api.answer(request.method, url, url.pathname.slice(at), body);
    };
  }

  private async answer(method: string, url: URL, path: string, sent: Record<string, unknown>): Promise<Response> {
    await new Promise((resolve) => setTimeout(resolve, 120));
    const played = recording.answer(method, path, url.searchParams.get('project'), sent);
    if (played !== NOT_RECORDED) return this.json(played);
    if (path.startsWith('/api/v1/labs/')) return this.lab(method, path, url);
    if (method !== 'GET') {
      if (DemoApi.ACCEPTED_WRITES.some((pattern) => pattern.test(path))) return this.json(path.endsWith('login') ? DemoData.me : path.endsWith('validate') ? { valid: true, issues: [] } : null, path.endsWith('logout') ? 204 : 200);
      return this.json({ error: { code: 'demo_read_only', message: t('The demo does not save this change. Click “Watch a real run” to see gates run.') } }, 403);
    }
    const project = url.searchParams.get('project');
    if (project && project !== DemoData.PROJECT && DemoApi.PROJECT_LISTS.test(path)) return this.json([]);
    for (const [pattern, handler] of this.routes) {
      const match = path.match(pattern);
      if (!match) continue;
      const body = handler(match, url);
      return body === undefined ? this.json({ error: { code: 'not_found', message: t('Not in the demo data.') } }, 404) : this.json(body);
    }
    return this.json({ error: { code: 'not_found', message: t('Not in the demo data.') } }, 404);
  }

  /** The labs need a model. The demo has none: it shows the saved prompts and says so for the rest. */
  private lab(method: string, path: string, url: URL): Response {
    const prompt = DemoData.prompts[0];
    const text = (version: { system: string; template: string }) => `${version.system}\n\n${version.template}`.trim();
    if (method === 'GET' && path.endsWith('/prompts')) {
      const versions = [...prompt.history].sort((a, b) => a.number - b.number);
      return this.json(versions.map((version) => ({ version: `v${version.number}`, name: prompt.name, description: version.note, input_variables: version.variables, template: text(version), source: 'saved' })));
    }
    if (method === 'GET' && path.endsWith('/leaderboard')) return this.json([]);
    if (method === 'GET' && path.endsWith('/diff')) {
      const number = (side: string) => Number(url.searchParams.get(side)?.slice(1));
      const diff = this.promptDiff(prompt.id, number('base'), number('head'));
      return diff ? this.json({ base: `v${diff.base}`, head: `v${diff.head}`, lines: [...diff.system, ...diff.template] }) : this.json({ detail: t('Not in the demo data.') }, 404);
    }
    return this.json({ detail: t('The labs need a model, and this demo has none. Install Evenbeam to run them.') }, 503);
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
    return DemoData.audit.filter((entry) => entry.id < before && (!action || entry.action === action)).slice(0, Number(url.searchParams.get('limit') ?? 100));
  }

  private quota(project: string): ProjectQuota {
    const used = project === DemoData.PROJECT;
    return { project, day: new Date().toISOString().slice(0, 10), requests_today: used ? 412 : 0, requests_per_day: used ? 2000 : null, tokens_today: used ? 96_300 : 0, tokens_per_day: null };
  }

  private rows(assetId: number, number: number) {
    const rows = DemoData.rows(assetId);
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
