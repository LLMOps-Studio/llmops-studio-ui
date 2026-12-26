import type { ChatReply, ConsistencyReport, Extraction, LeaderboardRow, ProbeReport, PromptRun, RagBenchmark, RagRow, ReviewFinding, ReviewResult, SchemaField } from '../labs/types';
import { t } from '../i18n';
import { DemoData } from './data';
import { DemoModel } from './DemoModel';

type Body = Record<string, unknown>;

/** Rules of the review sample: a pattern of a line, and what an analyzer says about it. */
const RULES: [pattern: RegExp, severity: ReviewFinding['severity'], agent: ReviewFinding['agent'], source: ReviewFinding['source'], rule: string, message: string][] = [
  [/\beval\(|\bexec\(/, 'high', 'security', 'bandit', 'B307', 'eval or exec runs text as code.'],
  [/shell\s*=\s*True|os\.system\(/, 'high', 'security', 'bandit', 'B602', 'The command goes through a shell: text in it can add a command.'],
  [/pickle\.loads?\(/, 'medium', 'security', 'bandit', 'B301', 'pickle can run code from the data.'],
  [/yaml\.load\((?!.*Safe)/, 'medium', 'security', 'bandit', 'B506', 'yaml.load can make any object. Use safe_load.'],
  [/(?:execute|query)\(\s*(?:f["']|.*["']\s*[+%])|f["'].*\b(?:SELECT|INSERT|DELETE|UPDATE)\b/i, 'high', 'security', 'bandit', 'B608', 'The SQL has text of the caller in it. Use parameters.'],
  [/(?:password|secret|api_key|token)\s*=\s*["'][^"']+["']/i, 'medium', 'security', 'bandit', 'B105', 'A secret is in the code.'],
  [/verify\s*=\s*False/, 'high', 'security', 'bandit', 'B501', 'The certificate is not checked.'],
  [/\bmd5\(|\bsha1\(/, 'medium', 'security', 'bandit', 'B324', 'A weak hash.'],
  [/^\s*except\s*:/, 'low', 'style', 'pylint', 'bare-except', 'No exception type specified'],
  [/^\s*from \S+ import \*/, 'low', 'style', 'pylint', 'wildcard-import', 'Wildcard import'],
];

/** The labs of the demo. Rules in the browser read what the visitor writes; no model runs. */
export class DemoLabs {
  private readonly facts = new Map<string, string[]>();
  private readonly scores: LeaderboardRow[] = [];

  /** The answer of a lab, or undefined when the demo does not have the call. */
  async answer(lab: string, path: string, body: Body): Promise<unknown> {
    const model = (body.model as string | null) || 'llama3.2:3b';
    await new Promise((resolve) => setTimeout(resolve, 700));
    if (lab === 'review' && path === '/review') return this.review(String(body.code_snippet ?? ''), model);
    if (lab === 'schema' && path === '/extract') return this.extract(String(body.raw_text ?? ''), (body.schema_fields as SchemaField[] | null) ?? [], model);
    if (lab === 'schema' && path === '/probe/empty-input') return this.probe((body.schema_fields as SchemaField[] | null) ?? [], model);
    if (lab === 'memory' && path === '/chat') return this.chat(String(body.message ?? ''), String(body.session_id));
    if (lab === 'memory' && path === '/feedback') return { id: 1, session_id: body.session_id, rating: body.rating };
    if (lab === 'memory' && path === '/consistency') return this.consistency();
    if (lab === 'prompt' && path === '/run') return this.run(body, model);
    if (lab === 'prompt' && path === '/evaluate') return this.score(body, model);
    if (lab === 'prompt' && path === '/leaderboard') return this.scores;
    if (lab === 'rag' && path === '/benchmark') return this.benchmark(body);
    if (lab === 'rag' && path === '/extract-document') return this.document(body.file as File);
    return undefined;
  }

  private review(code: string, model: string): ReviewResult {
    const findings: ReviewFinding[] = code.split('\n').flatMap((text, index) => RULES.filter(([pattern]) => pattern.test(text)).map(([, severity, agent, source, rule, message]) => ({ severity, agent, source, rule, message, line: index + 1 })));
    if (/^( *)(?:for|while)\b.*:\s*\n(?:\1 +.*\n)*?\1 +(?:for|while)\b/m.test(code)) findings.push({ severity: 'medium', agent: 'performance', source: 'ast', rule: 'nested-loop', line: null, message: 'A loop holds another loop: O(n^2) or worse.' });
    const order = ['high', 'medium', 'low'];
    findings.sort((a, b) => order.indexOf(a.severity) - order.indexOf(b.severity));
    const steps = (['security', 'style', 'performance'] as const).map((agent) => ({ agent, findings: findings.filter((finding) => finding.agent === agent).length, seconds: 0.4, error: null }));
    const worst = findings[0];
    return { model, findings, steps, review: worst ? t('{0} findings. Fix line {1} first: {2}', findings.length, worst.line ?? '-', worst.message) : t('No finding. The code follows the rules that the analyzers know.') };
  }

  private extract(text: string, fields: SchemaField[], model: string): Extraction {
    const found = Object.fromEntries(fields.map((field) => [field.name, DemoLabs.value(text, field)] as const).filter(([, value]) => value !== undefined));
    return { extracted_data: found, model, latency_s: DemoModel.seconds(text, model) };
  }

  /** The part of the text that fits the name and the type of a field. */
  private static value(text: string, { name, type, description, enum_values }: SchemaField): unknown {
    const about = `${name} ${description}`.toLowerCase();
    if (type === 'enum') {
      const said = enum_values?.find((value) => text.toLowerCase().includes(value.toLowerCase()));
      const urgent = /urgent|asap|broken|locked|this week|acil|kırık/i.test(text);
      return said ?? enum_values?.find((value) => value === (urgent ? 'high' : 'medium')) ?? enum_values?.[0];
    }
    if (type === 'boolean') return !/\b(no|not|never|değil|yok)\b/i.test(text);
    if (type === 'integer' || type === 'number') {
      const number = text.match(/(?<![\w-])\d+(?:\.\d+)?(?![\w-])/)?.[0];
      return number === undefined ? undefined : Number(number);
    }
    if (type === 'array') return [...new Set(text.match(/\b[A-ZÇĞİÖŞÜ][\p{L}]{2,}\b/gu) ?? [])];
    if (/mail/.test(about)) return text.match(/[\w.+-]+@[\w-]+\.[\w.]+/)?.[0];
    if (/order|number|code|_id|sipariş/.test(about)) return text.match(/\b[A-Z]{2,}-?\d+\b|#\d+/)?.[0];
    if (/phone|tel/.test(about)) return text.match(/\+?\d[\d ()-]{7,}\d/)?.[0];
    if (/name|customer|person|isim|müşteri/.test(about)) return text.match(/\b[A-ZÇĞİÖŞÜ]\p{Ll}+ [A-ZÇĞİÖŞÜ]\p{Ll}+\b/u)?.[0];
    return text.split(/(?<=[.!?])\s+/)[0]?.slice(0, 120);
  }

  private probe(fields: SchemaField[], model: string): ProbeReport {
    const inputs = ['', '   ', '...', 'n/a', 'asdf', '-', '???', 'hello', '{}', 'null'];
    const samples: ProbeReport['samples'] = inputs.map((input) =>
      DemoModel.chance(input + model) < DemoModel.skill(model)[0] - 0.12
        ? { input, outcome: 'refused', output: null, error: t('no data in the text') }
        : { input, outcome: 'invented', output: Object.fromEntries(fields.slice(0, 2).map((field) => [field.name, field.enum_values?.[0] ?? 'John Doe'])), error: null },
    );
    const rate = DemoData.rate('refused', samples.filter((sample) => sample.outcome === 'refused').length, samples.length);
    return { model, n: rate.n, refused: rate.k, refusal_rate: rate.proportion, ci_lower: rate.lower, ci_upper: rate.upper, samples };
  }

  private chat(message: string, session: string): ChatReply {
    const facts = this.facts.get(session) ?? [];
    const told = message.match(/\b(?:my|benim)\s+(.{2,40}?)\s+(?:is|are)\s+(.{1,60}?)[.!]?$/i);
    const lives = message.match(/\bI\s+(live in|work at|work as|like|use)\s+(.{1,60}?)[.!]?$/i);
    const asks = /\?\s*$/.test(message);
    if (!asks && (told || lives)) {
      const fact = told ? `${told[1]} = ${told[2]}` : `${lives![1]} = ${lives![2]}`;
      this.facts.set(session, [...facts, fact]);
      return { response: t('Got it. I will remember: {0}.', fact), session_id: session, saved_fact: fact, recalled_facts: [] };
    }
    const words = message.toLowerCase().match(/[\p{L}]{4,}/gu) ?? [];
    const known = facts.filter((fact) => words.some((word) => fact.toLowerCase().includes(word)));
    if (known.length) return { response: t('You told me: {0}.', known.join(', ')), session_id: session, saved_fact: null, recalled_facts: known };
    return { response: asks ? t('You have not told me that yet.') : t('All right. Tell me a fact, for example “My name is Elif”.'), session_id: session, saved_fact: null, recalled_facts: [] };
  }

  private consistency(): ConsistencyReport {
    const turn = (scenario: string, index: number, message: string, response: string, expected: string[] | null, consistent: boolean | null) => ({ scenario_name: scenario, turn_index: index, message, response, expected_facts: expected, consistent });
    const turns = [
      turn('name', 1, 'My name is Elif.', 'Nice to meet you, Elif.', null, null),
      turn('name', 2, 'What is my name?', 'Your name is Elif.', ['Elif'], true),
      turn('city', 1, 'I live in Ankara.', 'Ankara, noted.', null, null),
      turn('city', 2, 'Tell me a fact about tea.', 'Tea came from China.', null, null),
      turn('city', 3, 'Where do I live?', 'You live in Ankara.', ['Ankara'], true),
      turn('change', 1, 'I moved to Izmir.', 'Good luck in Izmir.', null, null),
      turn('change', 2, 'Where do I live now?', 'You live in Ankara.', ['Izmir'], false),
    ];
    const recall = turns.filter((item) => item.consistent !== null);
    const rate = DemoData.rate('consistency', recall.filter((item) => item.consistent).length, recall.length);
    return { turn_results: turns, consistent_count: rate.k, total_recall_turns: rate.n, consistency_rate: rate.proportion, consistency_rate_ci_lower: rate.lower, consistency_rate_ci_upper: rate.upper };
  }

  private run(body: Body, model: string): PromptRun {
    const question = String(body.question ?? '');
    const answer = DemoModel.answer(question, model, String(body.context ?? ''));
    const repeats = Number(body.repeats ?? 1);
    // A small model says it in other words now and then.
    const outputs = Array.from({ length: repeats }, (_, index) => (DemoModel.chance(`${question}${model}${index}`) > DemoModel.skill(model)[0] ? answer.split(/(?<=[.])\s+/)[0] : answer));
    return { outputs, identical: Math.max(...outputs.map((output) => outputs.filter((other) => other === output).length)), latency_p50_s: DemoModel.seconds(question, model), model };
  }

  private score(body: Body, model: string): LeaderboardRow {
    const version = String(body.prompt_version ?? body.version ?? body.name ?? 'custom');
    const good = Math.min(0.98, DemoModel.skill(model)[0] + (DemoModel.chance(version + model) - 0.5) * 0.1);
    const n = 20;
    const invented = DemoData.rate('hallucination', Math.round((1 - good) * n), n);
    const same = DemoData.rate('determinism', Math.round(Math.min(1, good + 0.04) * n), n);
    const row: LeaderboardRow = {
      prompt_version: version, model, n,
      avg_faithfulness: good, avg_relevance: Math.min(1, good + 0.02), avg_hallucination: invented.proportion,
      hallucination_ci_lower: invented.lower, hallucination_ci_upper: invented.upper,
      determinism_rate: same.proportion, determinism_rate_ci_lower: same.lower, determinism_rate_ci_upper: same.upper,
      latency_p95_seconds: DemoModel.skill(model)[1] * 2.4,
    };
    const before = this.scores.findIndex((item) => item.prompt_version === version && item.model === model);
    if (before >= 0) this.scores.splice(before, 1);
    this.scores.unshift(row);
    return row;
  }

  private benchmark(body: Body): RagBenchmark {
    const models = (body.models as string[]) ?? ['llama3.2:3b'];
    const n = (body.test_queries as string[]).length;
    const rows = models.flatMap((model) =>
      (body.chunk_sizes as number[]).flatMap((size) =>
        (body.chunk_overlaps as number[]).map((overlap): RagRow => {
          // A chunk near 500 with some overlap is the best place of the grid.
          const fit = Math.max(0, 1 - Math.abs(Math.log2(size / 500)) * 0.13) - Math.abs(overlap / size - 0.12) * 0.2;
          const faith = Math.min(0.98, DemoModel.skill(model)[0] * fit);
          const p50 = DemoModel.skill(model)[1] * (1.2 + size / 700);
          return { run_name: `chunk_${size}_${overlap}_${model}`, chunk_size: size, chunk_overlap: overlap, model, latency_p50: p50, latency_p95: p50 * 1.8, latency_p99: p50 * 2.2, latency_n: n, avg_faithfulness: faith, avg_relevance: Math.min(1, faith + 0.03), vram_mb: 2300, judge_model: String(body.judge_model ?? model), judge_calls: n * 2, quality: faith, pareto: false };
        }),
      ),
    );
    for (const row of rows) row.pareto = !rows.some((other) => other.quality >= row.quality && other.latency_p95 <= row.latency_p95 && (other.quality > row.quality || other.latency_p95 < row.latency_p95));
    rows.sort((a, b) => b.quality - a.quality);
    return { experiment_name: 'demo', best_run: rows[0]?.run_name ?? null, results: rows };
  }

  private async document(file: File): Promise<unknown> {
    const text = /\.txt$/i.test(file.name) ? await file.text() : t('Refunds are accepted within 45 days of delivery with a receipt. A repair takes ten days. Shipping is free over 50 euros.');
    return { filename: file.name, characters: text.length, text };
  }
}
