import type {
  ArchivedThing,
  CheckServiceRecord,
  GateSettingsView,
  LabMode,
  LabPowerReport,
  NoteRecord,
  OllamaReport,
  OperationSettings,
  OutboundHost,
  OwnSuite,
  ProjectChannel,
  ProviderReport,
  Suite,
  SuiteTrialRow,
  TeamChannel,
  TrialAnswer,
} from '../api/types';
import { t } from '../i18n';
import asked from './asked.json';
import { DemoData } from './data';
import { DemoModel } from './DemoModel';

export const NOT_KEPT = Symbol('not kept');

/** An answer that is an error, with its text. */
export class DemoRefusal {
  constructor(readonly message: string) {}
}

/** The lists that an archived thing leaves: path, kind and the field with its key. */
const LISTS: [string, ArchivedThing['kind'], string][] = [
  ['agents', 'agent', 'slug'],
  ['fleet', 'agent', 'agent'],
  ['assets', 'asset', 'id'],
  ['prompts', 'prompt', 'id'],
  ['workflows', 'workflow', 'id'],
  ['teams', 'team', 'slug'],
];

type Body = Record<string, unknown>;
type Route = [method: string, path: RegExp, answer: (match: RegExpMatchArray, body: Body, url: URL) => unknown];

/**
 * The settings, notes and own gates of the demo. A change stays in the memory
 * of the page, so that a visitor can try the forms; a reload brings the first
 * state back. No model runs here: an answer is a recorded one, or
 * one that {@link DemoModel} makes.
 */
export class DemoSettings {
  private operation: OperationSettings = { nightly_on: true, nightly_hour_utc: 0, max_running: 4, max_running_per_project: 2, proof_hours: 26, max_age_days: 7, morning_hour_utc: 6, public_url: '' };
  private providers: ProviderReport = structuredClone(DemoData.providers);
  private ollama: OllamaReport = {
    url: 'http://ollama:11434',
    connected: true,
    changed: false,
    found: [{ url: 'http://host.docker.internal:11434', models: ['llama3.2:3b', 'nomic-embed-text:latest'], this_computer: true }],
  };
  private hosts: OutboundHost[] = [
    { host: 'checks.example.com', purpose: 'check service tone', state: 'asked', asked_by: 'can', asked_at: DemoData.ago(3) },
    { host: 'hooks.example.com', purpose: 'messages of the team support', state: 'allowed', asked_by: 'lena', asked_at: DemoData.ago(90), decided_by: 'lena' },
  ];
  private labs: LabPowerReport = {
    sleep_after_min: 15,
    labs: (
      [
        ['rag', 'needed', false, []],
        ['prompt', 'needed', true, []],
        ['schema', 'needed', false, []],
        ['memory', 'needed', false, []],
        ['review', 'always', true, ['support/code-reviewer@v1']],
      ] as [string, LabMode, boolean, string[]][]
    ).map(([name, mode, running, needed_by]) => ({ name, mode, running, needed_by, installed: true, switchable: true, memory_mb: running ? 190 : null })),
  };
  private team: TeamChannel = { team: 'support', host: 'hooks.example.com', state: 'allowed', on_action: true, morning: true, last_sent_at: DemoData.ago(9), last_error: '' };
  private readonly channels = new Map<string, ProjectChannel>();
  private services: CheckServiceRecord[] = [{ project: 'support', name: 'tone', host: 'checks.example.com', state: 'asked', created_by: 'can', created_at: DemoData.ago(3) }];
  private notes: NoteRecord[] = [
    ...DemoData.notes,
    {
      ...DemoData.notes[0],
      id: 2,
      author: 'can',
      target_kind: 'suite',
      target: 'triage-strict',
      body: 'Does 0.75 for the category fit the old tickets too?',
      needs_answer: true,
      can_edit: false,
      created_at: DemoData.ago(2),
    },
  ];
  private suites: OwnSuite[] = [];
  private readonly settings = new Map<string, GateSettingsView['settings']>();

  private archived: ArchivedThing[] = [];

  private readonly routes: Route[] = [
    ['GET', /^\/api\/v1\/archive$/, () => this.archived],
    ['PUT', /^\/api\/v1\/archive$/, (_, body) => this.archive(body)],
    ['PUT', /^\/api\/v1\/descriptions$/, (_, body) => this.describe(body)],
    ['GET', /^\/api\/v1\/admin\/operation$/, () => this.operation],
    ['PUT', /^\/api\/v1\/admin\/operation$/, (_, { reason, ...body }) => {
        DemoData.log('operation.settings', 'installation', String(reason ?? ''));
        this.operation = { ...this.operation, ...body };
        DemoData.status.nightly_on = this.operation.nightly_on;
        return this.operation;
      }],
    ['GET', /^\/api\/v1\/admin\/providers$/, () => this.providers],
    ['PUT', /^\/api\/v1\/admin\/egress$/, (_, body) => this.egress(body)],
    ['PUT', /^\/api\/v1\/admin\/providers\/([^/]+)\/key$/, (m) => this.key(m[1], true)],
    ['DELETE', /^\/api\/v1\/admin\/providers\/([^/]+)\/key$/, (m) => this.key(m[1], false)],
    ['GET', /^\/api\/v1\/admin\/providers\/([^/]+)\/models$/, (m) => ({ models: m[1] === 'openai' ? ['gpt-5.2', 'gpt-5.2-mini'] : ['openai/gpt-oss-120b', 'openai/gpt-oss-20b', 'qwen/qwen3.8-27b', 'llama-3.3-70b-versatile'] })],
    ['DELETE', /^\/api\/v1\/admin\/models\/(.+)$/, (m) => (this.providers = { ...this.providers, models: this.providers.models?.filter((model) => model.name !== decodeURIComponent(m[1])) })],
    ['GET', /^\/api\/v1\/admin\/ollama$/, () => this.ollama],
    ['PUT', /^\/api\/v1\/admin\/ollama$/, (_, body) => (this.ollama = { ...this.ollama, url: (body.url as string | null) ?? 'http://ollama:11434', changed: Boolean(body.url) })],
    ['GET', /^\/api\/v1\/admin\/outbound$/, () => this.hosts],
    ['PUT', /^\/api\/v1\/admin\/outbound\/([^/]+)$/, (m, body) => this.decide(decodeURIComponent(m[1]), body.state as OutboundHost['state'])],
    ['GET', /^\/api\/v1\/admin\/labs$/, () => this.labs],
    ['PUT', /^\/api\/v1\/admin\/labs$/, (_, body) => this.power(body.modes as Record<string, LabMode>, Number(body.sleep_after_min))],
    ['GET', /^\/api\/v1\/teams\/[^/]+\/messages$/, () => this.team],
    ['PUT', /^\/api\/v1\/teams\/[^/]+\/messages$/, (_, body) => (this.team = { ...this.team, ...this.address(this.team, body), on_action: Boolean(body.on_action), morning: Boolean(body.morning), last_sent_at: body.url ? null : this.team.last_sent_at })],
    ['GET', /^\/api\/v1\/projects\/([^/]+)\/messages$/, (m) => this.channel(m[1])],
    ['PUT', /^\/api\/v1\/projects\/([^/]+)\/messages$/, (m, body) => this.saveChannel(m[1], body)],
    ['POST', /^\/api\/v1\/teams\/[^/]+\/messages\/test$/, () => (this.team = { ...this.team, last_sent_at: new Date().toISOString(), last_error: '' })],
    ['POST', /^\/api\/v1\/projects\/([^/]+)\/messages\/test$/, (m) => this.sent(m[1])],
    ['PUT', /^\/api\/v1\/admin\/providers\/([^/]+)$/, (m, body) => this.addProvider(m[1], String(body.base_url))],
    ['DELETE', /^\/api\/v1\/admin\/providers\/([^/]+)$/, (m) => (this.providers = { ...this.providers, providers: this.providers.providers.filter((item) => item.name !== m[1]) })],
    ['POST', /^\/api\/v1\/admin\/models$/, (_, body) => this.addModel(body)],
    ['PUT', /^\/api\/v1\/projects\/([^/]+)\/check-services\/([^/]+)$/, (m, body) => this.addService(m[1], m[2], String(body.url))],
    ['POST', /^\/api\/v1\/projects\/[^/]+\/check-services\/[^/]+\/test$/, (_, body) => this.verdict(body)],
    ['GET', /^\/api\/v1\/projects\/([^/]+)\/check-services$/, (m) => this.services.filter((service) => service.project === m[1])],
    ['DELETE', /^\/api\/v1\/projects\/([^/]+)\/check-services\/([^/]+)$/, (m) => (this.services = this.services.filter((service) => service.name !== m[2]))],
    ['GET', /^\/api\/v1\/notes$/, (_m, _body, url) => this.readNotes(url)],
    ['POST', /^\/api\/v1\/notes$/, (_m, body, url) => this.addNote(body, url.searchParams.get('project') ?? DemoData.PROJECT)],
    ['PATCH', /^\/api\/v1\/notes\/(\d+)$/, (m, body) => this.note(Number(m[1]), { body: String(body.body), needs_answer: Boolean(body.needs_answer), edited_at: new Date().toISOString() })],
    ['POST', /^\/api\/v1\/notes\/(\d+)\/solve$/, (m, body) => this.note(Number(m[1]), body.solved ? { solved_by: 'lena', solved_at: new Date().toISOString() } : { solved_by: null, solved_at: null })],
    ['DELETE', /^\/api\/v1\/notes\/(\d+)$/, (m) => void (this.notes = this.notes.filter((note) => note.id !== Number(m[1])))],
    ['GET', /^\/api\/v1\/projects\/([^/]+)\/suites$/, (m) => this.own().filter((suite) => m[1] === '*' || suite.project === m[1])],
    ['GET', /^\/api\/v1\/projects\/([^/]+)\/suites\/([^/]+)$/, (m) => this.own().find((suite) => suite.name === m[2])],
    ['PUT', /^\/api\/v1\/projects\/([^/]+)\/suites\/([^/]+)$/, (m, body) => this.saveSuite(m[1], m[2], String(body.base), body.suite as Suite)],
    ['GET', /^\/api\/v1\/projects\/([^/]+)\/suites\/([^/]+)\/trial$/, (m) => this.trial(m[2])],
    ['POST', /^\/api\/v1\/projects\/([^/]+)\/suites\/([^/]+)\/(propose|publish|return)$/, (m, body) => this.moveSuite(m[2], m[3], String(body.reason ?? ''))],
    ['DELETE', /^\/api\/v1\/projects\/([^/]+)\/suites\/([^/]+)$/, (m) => void (this.suites = this.own().filter((suite) => suite.name !== m[2]))],
    ['GET', /^\/api\/v1\/agents\/([^/]+)\/gate-settings$/, (m) => this.gateSettings(this.slug(m[1]))],
    ['PUT', /^\/api\/v1\/agents\/([^/]+)\/gate-settings$/, (m, body) => this.saveGateSettings(this.slug(m[1]), body as GateSettingsView['settings'])],
    [
      'GET',
      /^\/api\/v1\/agents\/([^/]+)\/judge\/samples$/,
      (m) =>
        this.slug(m[1]) === 'refund-bot'
          ? { gate_id: 1, samples: asked.judge.samples.map(({ item_id, fields, expected, answer }) => ({ item_id, fields, expected, answer })) }
          : { gate_id: null, samples: [] },
    ],
    ['POST', /^\/api\/v1\/agents\/[^/]+\/judge\/ask$/, (_, body) => this.opinion(body)],
    ['POST', /^\/api\/v1\/projects\/[^/]+\/try$/, (_, body) => this.ask(body)],
  ];

  answer(method: string, path: string, url: URL, body: Body): unknown {
    for (const [verb, pattern, answer] of this.routes) {
      const match = verb === method ? path.match(pattern) : null;
      if (match) return answer(match, body, url);
    }
    return NOT_KEPT;
  }

  /** A list of the demo without the things that the visitor archived. */
  withoutArchived(path: string, body: unknown): unknown {
    const [, kind, field] = LISTS.find(([list]) => path === `/api/v1/${list}`) ?? [];
    if (!kind || !field || !Array.isArray(body)) return body;
    const gone = new Set(this.archived.filter((thing) => thing.kind === kind).map((thing) => thing.key));
    return body.filter((item: Record<string, unknown>) => !gone.has(String(item[field])));
  }

  private archive(body: Body): ArchivedThing | DemoRefusal {
    const kind = body.kind as ArchivedThing['kind'];
    const key = String(body.key);
    if (body.archived && kind === 'agent' && DemoData.agents.find((agent) => agent.slug === key)?.production) return new DemoRefusal(t('A version of {0} is live. Retire it first.', key));
    const before = this.archived.find((thing) => thing.kind === kind && thing.key === key);
    const names: Partial<Record<ArchivedThing['kind'], { id: number; name: string }[]>> = { asset: DemoData.assets, prompt: DemoData.prompts, workflow: DemoData.workflows() };
    const name = names[kind]?.find((item) => String(item.id) === key)?.name ?? key;
    const thing = before ?? { kind, key, name, project: kind === 'team' ? null : DemoData.PROJECT, archived_at: new Date().toISOString() };
    this.archived = this.archived.filter((item) => item !== before);
    if (body.archived) this.archived = [thing, ...this.archived];
    return thing;
  }

  private describe(body: Body): Body {
    const lists: Record<string, { id: number; description: string }[]> = { asset: DemoData.assets, prompt: DemoData.prompts, workflow: DemoData.workflows() };
    const item = lists[String(body.kind)]?.find((entry) => String(entry.id) === String(body.key));
    if (item) item.description = String(body.description);
    return body;
  }

  private slug(agent: string): string {
    return decodeURIComponent(agent).split(/[/:]/).pop()!;
  }

  private egress(body: Body): ProviderReport {
    DemoData.log('gateway.egress', 'gateway:allowlist', String(body.reason ?? ''));
    const allowlist = (body.allowlist as string[] | undefined) ?? this.providers.allowlist;
    return (this.providers = {
      ...this.providers,
      egress_mode: (body.mode as string | undefined) ?? this.providers.egress_mode,
      allowlist,
      providers: this.providers.providers.map((provider) => ({ ...provider, allowed: provider.local || allowlist.includes(provider.host) })),
    });
  }

  private key(name: string, set: boolean): ProviderReport {
    DemoData.log(set ? 'provider.key.set' : 'provider.key.remove', `provider:${name}`);
    return (this.providers = {
      ...this.providers,
      providers: this.providers.providers.map((provider) => (provider.name === name ? { ...provider, key_set: set, key_source: set ? 'app' : '' } : provider)),
    });
  }

  private decide(host: string, state: OutboundHost['state']): OutboundHost[] {
    DemoData.log(`outbound.${state}`, `host:${host}`);
    this.hosts = this.hosts.map((item) => (item.host === host ? { ...item, state, decided_by: 'lena' } : item));
    this.services = this.services.map((service) => (service.host === host ? { ...service, state } : service));
    if (this.team.host === host) this.team = { ...this.team, state };
    return this.hosts;
  }

  private power(modes: Record<string, LabMode>, sleep: number): LabPowerReport {
    DemoData.log('labs.power', 'labs', this.labs.labs.filter((lab) => modes[lab.name] && modes[lab.name] !== lab.mode).map((lab) => `${lab.name}: ${modes[lab.name]}`).join(', '));
    return (this.labs = {
      sleep_after_min: sleep,
      labs: this.labs.labs.map((lab) => {
        const mode = modes[lab.name] ?? lab.mode;
        const running = mode === 'always' || (mode === 'needed' && lab.running);
        return { ...lab, mode, running, memory_mb: running ? 190 : null };
      }),
    });
  }

  private address(now: { host?: string; state?: TeamChannel['state'] }, body: Body): { host: string; state: TeamChannel['state'] } {
    if (body.url === null || body.url === undefined) return { host: now.host ?? '', state: now.state };
    const host = body.url ? new URL(String(body.url)).host : '';
    return { host, state: host ? 'allowed' : null };
  }

  private channel(project: string): ProjectChannel {
    return (
      this.channels.get(project) ?? {
        project,
        way: project === 'refund-assistant' ? 'inbox' : 'team',
        host: '',
        state: null,
        also_team: false,
        on_action: true,
        morning: true,
        last_sent_at: null,
        last_error: '',
      }
    );
  }

  private saveChannel(project: string, body: Body): ProjectChannel {
    const now = this.channel(project);
    const next = { ...now, ...this.address(now, body), way: body.way as ProjectChannel['way'], also_team: Boolean(body.also_team) };
    this.channels.set(project, next);
    return next;
  }

  private readNotes(url: URL): NoteRecord[] {
    const project = url.searchParams.get('project');
    const kind = url.searchParams.get('target_kind');
    const target = url.searchParams.get('target');
    const open = url.searchParams.get('open') === 'true';
    return this.notes.filter(
      (note) =>
        (!project || project === '*' || note.project === project) && (!kind || note.target_kind === kind) && (!target || note.target === target) && (!open || (note.needs_answer && !note.solved_at)),
    );
  }

  private addNote(body: Body, project: string): NoteRecord {
    const note = {
      ...DemoData.notes[0],
      id: Math.max(0, ...this.notes.map((item) => item.id)) + 1,
      project,
      target_kind: body.target_kind as NoteRecord['target_kind'],
      target: String(body.target),
      body: String(body.body),
      needs_answer: Boolean(body.needs_answer),
      created_at: new Date().toISOString(),
    };
    this.notes = [note, ...this.notes];
    return note;
  }

  private note(id: number, change: Partial<NoteRecord>): NoteRecord | undefined {
    this.notes = this.notes.map((note) => (note.id === id ? { ...note, ...change } : note));
    return this.notes.find((note) => note.id === id);
  }

  /** The own gates; the first one is made when the page asks. */
  private own(): OwnSuite[] {
    if (this.suites.length === 0) {
      const base = DemoData.suite('extraction')!.suite;
      this.suites = [
        {
          project: 'support',
          name: 'triage-strict',
          base: 'extraction@1',
          base_suite: base,
          state: 'proposed',
          draft: {
            ...base,
            name: 'triage-strict',
            checks: { ...base.checks, match: { min_ci_lower: 0.75 } },
            judge: { model: 'groq-gpt-oss-120b', question: 'Does the category fit the ticket? Answer yes or no.', min_ci_lower: 0.7 },
          },
          versions: [],
          used_by: [],
          created_by: 'can',
          changed_by: 'can',
          changed_at: DemoData.ago(2),
        },
      ];
    }
    return this.suites;
  }

  private saveSuite(project: string, name: string, base: string, suite: Suite): OwnSuite {
    const before = this.own().find((item) => item.name === name);
    const next: OwnSuite = {
      project,
      name,
      base,
      base_suite: before?.base_suite ?? DemoData.suite(base.split('@')[0])?.suite ?? null,
      state: 'draft',
      draft: suite,
      versions: before?.versions ?? [],
      used_by: before?.used_by ?? [],
      created_by: before?.created_by ?? 'lena',
      changed_by: 'lena',
      changed_at: new Date().toISOString(),
    };
    this.suites = [...this.own().filter((item) => item.name !== name), next];
    return next;
  }

  private moveSuite(name: string, move: string, reason: string): OwnSuite | undefined {
    this.suites = this.own().map((suite) => {
      if (suite.name !== name) return suite;
      const changed = { ...suite, changed_by: 'lena', changed_at: new Date().toISOString() };
      if (move === 'publish')
        return {
          ...changed,
          state: 'published' as const,
          versions: [...suite.versions, { number: suite.versions.length + 1, published_by: 'lena', published_at: changed.changed_at, suite: suite.draft }],
        };
      if (move === 'return') this.addNote({ target_kind: 'suite', target: name, body: reason }, suite.project);
      return { ...changed, state: move === 'propose' ? ('proposed' as const) : ('draft' as const) };
    });
    return this.suites.find((suite) => suite.name === name);
  }

  /** The verdict of the last gates with the match limit of the draft, as the studio does. */
  private trial(name: string): SuiteTrialRow[] {
    const suite = this.own().find((item) => item.name === name);
    if (!suite) return [];
    const base = suite.base.split('@')[0];
    return DemoData.gates
      .filter((gate) => gate.suite.startsWith(base) && gate.summary)
      .slice(0, 5)
      .map((gate) => {
        const low = gate.summary!.rates.find((rate) => rate.name === 'match')?.lower;
        const limit = suite.draft.checks.match?.min_ci_lower;
        const fails = low !== undefined && limit !== undefined && low < limit;
        const unknown = !fails && Boolean(suite.draft.judge || suite.draft.service);
        return {
          version: gate.version.split('/')[1],
          gate_id: gate.id,
          before: gate.verdict ?? '',
          after: fails ? 'FAIL' : unknown ? 'UNKNOWN' : (gate.verdict ?? ''),
          why: fails ? `match: ${low.toFixed(2)} < ${limit.toFixed(2)}` : unknown ? t('the judge did not read these answers') : '',
        };
      });
  }

  gateSettings(slug: string): GateSettingsView | undefined {
    const agent = DemoData.agents.find((item) => item.slug === slug);
    if (!agent) return undefined;
    const view = DemoData.gateSettings(agent);
    return { ...view, settings: this.settings.get(slug) ?? view.settings };
  }

  private saveGateSettings(slug: string, settings: GateSettingsView['settings']): GateSettingsView | undefined {
    this.settings.set(slug, settings);
    return this.gateSettings(slug);
  }

  /** The own gate of a visitor, by name. */
  suite(name: string): Suite | undefined {
    const own = this.own().find((item) => item.name === name);
    return own?.versions.at(-1)?.suite ?? own?.draft;
  }

  private sent(project: string): ProjectChannel {
    const next = { ...this.channel(project), last_sent_at: new Date().toISOString(), last_error: '' };
    this.channels.set(project, next);
    return next;
  }

  private addProvider(name: string, url: string): ProviderReport {
    const provider = { name, kind: 'openai_compat', local: false, host: new URL(url).host, key_env: '', key_set: false, key_source: '', added: true, allowed: false };
    return (this.providers = { ...this.providers, providers: [...this.providers.providers.filter((item) => item.name !== name), provider] as ProviderReport['providers'] });
  }

  private addModel(body: Body): ProviderReport {
    const [name, provider] = [String(body.name), String(body.provider)];
    if (!DemoData.models.models.includes(name)) {
      DemoData.models.models.push(name);
      DemoData.models.details.push({ name, provider, local: false });
    }
    return (this.providers = { ...this.providers, models: [...(this.providers.models ?? []).filter((model) => model.name !== name), { name, provider, model: String(body.model), added: true }] });
  }

  private addService(project: string, name: string, url: string): unknown {
    const { host } = new URL(url);
    if (!this.hosts.some((item) => item.host === host)) this.hosts = [...this.hosts, { host, purpose: `check service ${name}`, state: 'asked', asked_by: 'lena', asked_at: new Date().toISOString() }];
    const record: CheckServiceRecord = { project, name, host, state: this.hosts.find((item) => item.host === host)!.state, created_by: 'lena', created_at: new Date().toISOString() };
    this.services = [...this.services.filter((service) => service.name !== name), record];
    return { ...record, secret: `demo-${DemoModel.chance(host).toString(36).slice(2)}-secret` };
  }

  private verdict(body: Body): unknown {
    const good = !body.expected || String(body.answer).toLowerCase().includes(String(body.expected).toLowerCase());
    return { good, text: good ? t('The answer fits the expected one.') : t('The answer does not have “{0}”.', String(body.expected)), latency_s: 0.12 };
  }

  /** What llama3.2:3b said about the recorded answers; the rule of the demo for any other question or model. */
  private opinion(body: Body): unknown {
    const sample = asked.judge.samples.find((item) => item.item_id === body.item_id);
    if (!sample) return undefined;
    if (body.model === asked.model && body.question === asked.judge.question) return { item_id: sample.item_id, good: sample.good, text: sample.text };
    const right = sample.answer.trim().toLowerCase().startsWith(sample.expected.toLowerCase());
    const sees = DemoModel.chance(`${sample.item_id}${String(body.model)}`) < DemoModel.skill(String(body.model))[0];
    const good = sees ? right : !right;
    return { item_id: sample.item_id, good, text: good ? t('Yes. The answer fits the policy.') : t('No. The policy says “{0}”.', sample.expected) };
  }

  private ask(body: Body): TrialAnswer {
    const [question, model] = [String(body.question).trim(), String(body.model)];
    const found = model === asked.model ? asked.tries.find((item) => item.question === question) : undefined;
    const output = found?.output ?? DemoModel.answer(question, model, String(body.system ?? ''));
    const latency = found?.latency_s ?? DemoModel.seconds(question, model);
    const tokens = found?.completion_tokens ?? Math.round(output.length / 4);
    return { model, output, latency_s: latency, tokens_per_s: found?.tokens_per_s ?? Math.round((tokens / latency) * 10) / 10, prompt_tokens: found?.prompt_tokens ?? Math.round(question.length / 4) + 24, completion_tokens: tokens, ttft_s: null };
  }
}

export const demoSettings = new DemoSettings();
