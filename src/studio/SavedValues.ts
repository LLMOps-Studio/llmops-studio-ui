import type { DatasetSummary, ModelList, SuiteDetail } from '../api/types';
import type { StudioEdge, StudioNode } from './model';
import { WorkflowStart } from './WorkflowStart';

type Config = Record<string, unknown>;

/** A value of the project that a node can take with one click. */
export interface SavedValue {
  key: string;
  label: string;
  config: Config;
}

interface SavedAsset {
  name: string;
  latest?: { number: number; sha256: string; rows: number | null; fields: string[] } | null;
}
interface SavedPrompt {
  name: string;
  latest: { number: number; system: string; template: string };
}

/** The datasets, models and prompts that the empty nodes of a workflow can use. */
export class SavedValues {
  constructor(
    private readonly assets: SavedAsset[],
    private readonly builtIn: DatasetSummary[],
    private readonly models: ModelList | undefined,
    private readonly prompts: SavedPrompt[],
    private readonly suite: SuiteDetail['suite'] | undefined,
  ) {}

  for(type: string): SavedValue[] {
    if (type === 'dataset_loader') return this.datasets();
    if (type === 'model_ref') return this.localFirst().map((name) => ({ key: name, label: name, config: { alias: name, model: '' } }));
    if (type === 'prompt_template') {
      return this.prompts.map(({ name, latest }) => ({ key: `${name}@${latest.number}`, label: `${name}@${latest.number}`, config: { name, version: String(latest.number), system: latest.system, template: latest.template } }));
    }
    return [];
  }

  /** The saved value that a node uses now. */
  chosen(type: string, config: Config): SavedValue | undefined {
    const same: Record<string, string[]> = { dataset_loader: ['path', 'sha256'], model_ref: ['alias'], prompt_template: ['name', 'version', 'template'] };
    return this.for(type).find((value) => same[type].every((key) => (value.config[key] || null) === (config[key] || null)));
  }

  /** The nodes with a value in each main setting that is still empty. */
  fill(nodes: StudioNode[], edges: StudioEdge[]): StudioNode[] {
    return nodes.map((node) => {
      const config = this.config(node, nodes, edges);
      return config ? { ...node, data: { ...node.data, config: { ...node.data.config, ...config } } } : node;
    });
  }

  private config(node: StudioNode, nodes: StudioNode[], edges: StudioEdge[]): Config | undefined {
    const { spec, config } = node.data;
    switch (spec.type) {
      case 'dataset_loader':
        return config.path || config.sha256 ? undefined : this.for(spec.type)[0]?.config;
      case 'model_ref':
        return config.alias ? undefined : this.for(spec.type)[0]?.config;
      case 'prompt_template':
        return config.template ? undefined : this.for(spec.type)[0]?.config;
      case 'schema_check':
        return config.json_schema || !this.suite?.json_schema ? undefined : { json_schema: this.suite.json_schema };
      case 'gate':
        return this.limits(node, nodes, edges);
      default:
        return undefined;
    }
  }

  /** A limit for each score that comes in: without one the gate does not start. */
  private limits(gate: StudioNode, nodes: StudioNode[], edges: StudioEdge[]): Config | undefined {
    if (!this.suite) return undefined;
    const known = WorkflowStart.limits(this.suite);
    const now = (gate.data.config.rates as Record<string, number> | undefined) ?? {};
    const rates = { ...now };
    for (const edge of edges.filter((item) => item.target === gate.id && item.targetHandle === 'rates')) {
      const source = nodes.find((node) => node.id === edge.source);
      if (!source) continue;
      const name = edge.sourceHandle !== 'rate' ? edge.sourceHandle! : source.data.spec.type === 'determinism_check' ? 'determinism' : String(source.data.config.name ?? 'match');
      if (known.rates[name] !== undefined) rates[name] ??= known.rates[name];
    }
    const timed = edges.some((edge) => edge.target === gate.id && edge.targetHandle === 'latency');
    return { rates, ...(timed && !gate.data.config.p95_max_s ? { p95_max_s: known.p95 } : {}) };
  }

  private datasets(): SavedValue[] {
    const expected = new Set(this.builtIn.map((item) => item.expected_field));
    const uploaded = this.assets.flatMap(({ name, latest }): SavedValue[] =>
      latest
        ? [{ key: latest.sha256 + name, label: `${name}@${latest.number}`, config: { path: '', sha256: latest.sha256, name, version: String(latest.number), expected_field: latest.fields.find((field) => expected.has(field)) ?? null, fields: [] } }]
        : [],
    );
    const files = this.builtIn.map((item): SavedValue => ({ key: item.path, label: item.path.split('/').pop()!, config: { path: item.path, sha256: null, name: '', version: '1', expected_field: item.expected_field, fields: item.fields } }));
    return [...uploaded, ...files];
  }

  /** A model of this machine is the first choice: it costs nothing and no data leaves. */
  private localFirst(): string[] {
    const local = new Set((this.models?.details ?? []).filter((place) => place.local).map((place) => place.name));
    return [...(this.models?.models ?? [])].sort((a, b) => Number(local.has(b)) - Number(local.has(a)));
  }
}
