import type { AgentDatasets, GateSettingsView, SuiteDetail, Version, Workflow } from '../api/types';
import { t } from '../i18n';
import { nodeValue } from './nodeValue';

type Suite = SuiteDetail['suite'];
type Config = Record<string, unknown>;

/** The main settings of a workflow, shown before it opens. */
export interface Fill {
  label: string;
  value: string;
}

const SHOWN: [type: string, label: string][] = [
  ['dataset_loader', t('Dataset')],
  ['model_ref', t('Model')],
  ['prompt_template', t('Prompt')],
  ['gate', t('Gate')],
];

/** Builds the gate of an agent version as a workflow: the same nodes and settings as the suite uses. */
export class WorkflowStart {
  private readonly nodes: Workflow['nodes'] = [];
  private readonly edges: NonNullable<Workflow['edges']> = [];

  private constructor(private readonly suite: Suite) {}

  /** False for the suites that need nodes outside the usual line, like retrieval or code review. */
  static fits(version: Version, suite: Suite): boolean {
    return !version.spec.rag && !suite.review;
  }

  static ofVersion(version: Version, suite: Suite, settings?: GateSettingsView, datasets?: AgentDatasets): Workflow {
    const { spec } = version;
    const upload = datasets?.versions.find((item) => item.current && item.source !== 'suite');
    const dataset = upload ? { ...WorkflowStart.dataset(suite), path: '', sha256: upload.sha256, name: upload.label.replace(/ v\d+$/, ''), version: String(upload.number) } : WorkflowStart.dataset(suite);
    const params = spec.params ?? {};
    const model = { alias: spec.model, model: '', temperature: params.temperature ?? 0, max_tokens: params.max_tokens ?? 512 };
    const prompt = { name: spec.prompt.name, version: spec.prompt.version ?? '1', system: spec.prompt.system ?? '', template: spec.prompt.template };
    const slug = version.ref.split('/').pop()!.split('@')[0];
    return new WorkflowStart(suite).build(`${slug}-gate`, dataset, model, prompt, settings);
  }

  /** A suite without an agent: the caller gives a model and a prompt. */
  static ofSuite(suite: Suite, model: Config, prompt: Config): Workflow {
    return new WorkflowStart(suite).build(`${suite.name}-gate`, WorkflowStart.dataset(suite), model, prompt);
  }

  static fills(workflow: Workflow): Fill[] {
    return SHOWN.flatMap(([type, label]) => {
      const node = workflow.nodes.find((item) => item.type === type);
      return node ? [{ label, value: nodeValue(type, node.config ?? {}) }] : [];
    });
  }

  /** The lowest accepted end of each rate, and the longest accepted p95. */
  static limits(suite: Suite, settings?: GateSettingsView): { rates: Record<string, number>; p95: number | null } {
    const rates: Record<string, number> = {};
    for (const [name, check] of Object.entries(suite.checks)) if (check && 'min_ci_lower' in check) rates[name] = settings?.settings.rates?.[name] ?? check.min_ci_lower;
    return { rates, p95: settings?.settings.p95_max_s ?? suite.checks.latency?.p95_max_s ?? null };
  }

  private static dataset(suite: Suite): Config {
    const { path, sha256, expected_field: expected, fields } = suite.dataset;
    return { path, sha256: sha256 ?? null, name: '', version: '1', id_field: 'id', expected_field: expected ?? null, fields: fields ?? [] };
  }

  private build(name: string, dataset: Config, model: Config, prompt: Config, settings?: GateSettingsView): Workflow {
    const { suite } = this;
    const { rates, p95 } = WorkflowStart.limits(suite, settings);
    const used: Record<string, number> = {};
    const score = (check: string, from: string) => {
      if (rates[check] === undefined) return;
      used[check] = rates[check];
      this.line(from, 'gate.rates');
      this.line(from, 'report.rates');
    };
    this.node('dataset', 'dataset_loader', dataset);
    this.node('model', 'model_ref', model);
    this.node('prompt', 'prompt_template', prompt);
    this.node('answers', 'generate', { reruns: suite.reruns, concurrency: suite.concurrency });
    this.line('dataset.dataset', 'answers.dataset');
    this.line('model.model', 'answers.model');
    this.line('prompt.prompt', 'answers.prompt');
    if (suite.json_schema) {
      this.check('schema', 'schema_check', { json_schema: suite.json_schema });
      for (const check of ['json_valid', 'schema_valid', 'enum_valid']) score(check, `schema.${check}`);
    }
    if (suite.scorer && rates.match !== undefined) {
      this.check('match', 'match_scorer', { name: 'match', scorer: suite.scorer });
      score('match', 'match.rate');
    }
    if (rates.determinism !== undefined) {
      this.check('determinism', 'determinism_check', {});
      score('determinism', 'determinism.rate');
    }
    if (p95 !== null) {
      this.check('latency', 'latency_profile', {});
      this.line('latency.latency', 'gate.latency');
      this.line('latency.latency', 'report.latency');
    }
    this.node('gate', 'gate', { rates: used, p95_max_s: p95, confidence: 0.95, min_n_rate: suite.min_n.rate, min_n_latency: suite.min_n.latency });
    this.node('report', 'report', {});
    this.line('gate.verdict', 'report.verdict');
    return { name, nodes: this.nodes, edges: this.edges };
  }

  private check(id: string, type: string, config: Config): void {
    this.node(id, type, config);
    this.line('answers.predictions', `${id}.predictions`);
  }

  private node(id: string, type: string, config: Config): void {
    this.nodes.push({ id, type, config });
  }

  private line(from: string, to: string): void {
    const [source, sourcePort] = from.split('.');
    const [target, targetPort] = to.split('.');
    this.edges.push({ source, source_port: sourcePort, target, target_port: targetPort });
  }
}
