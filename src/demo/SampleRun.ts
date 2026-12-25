import type { GateRun, NodeRun, Run, SuiteDetail, Version, Workflow } from '../api/types';
import { WorkflowStart } from '../studio/WorkflowStart';
import { t } from '../i18n';
import catalog from './catalog.json';
import recorded from './recorded.json';

const CODE_GATE = 'code_review_set';

/** The run behind a sample gate: the graph of its suite, with the figures of the gate in the nodes. */
export class SampleRun {
  private constructor(
    private readonly gate: GateRun,
    private readonly workflow: Workflow,
  ) {}

  static ofGate(gate: GateRun, version: Version, suite: SuiteDetail['suite']): Run {
    return new SampleRun(gate, SampleRun.graph(version, suite)).run();
  }

  /** The gate of a version as a graph. */
  static graph(version: Version, suite: SuiteDetail['suite']): Workflow {
    if (suite.review) return SampleRun.reviewGate(version);
    return WorkflowStart.ofVersion({ ...version, spec: { ...version.spec, rag: null } }, suite);
  }

  /** What a node gave, from the summary of its gate. */
  static outputs(node: Workflow['nodes'][number], gate: GateRun): NodeRun['outputs'] {
    const rate = (name: string) => gate.summary?.rates.find((item) => item.name === name);
    const rows = gate.summary?.rates[0]?.n ?? 0;
    const right = rate('match')?.k ?? rows;
    const sample = (catalog.samples as unknown as Record<string, { rows: Record<string, unknown>[] }>)[`suites/${gate.suite.split('@')[0]}.jsonl`]?.rows ?? [];
    const answer = catalog.datasets.find((item) => item.path === `suites/${gate.suite.split('@')[0]}.jsonl`)?.expected_field ?? 'label';
    // The sample holds a part of the rows of the suite; it repeats to fill the gate.
    const items = Array.from({ length: rows }, (_, index) => {
      const { id: _id, [answer]: expected, ...fields } = sample[index % Math.max(1, sample.length)] ?? {};
      return { id: `row-${String(index + 1).padStart(3, '0')}`, fields, expected: String(expected ?? '') };
    });
    const outputs: Record<string, Record<string, unknown>> = {
      dataset_loader: { dataset: { name: gate.suite.split('@')[0], items } },
      model_ref: { model: { name: node.config?.alias } },
      prompt_template: { prompt: { ...node.config } },
      generate: { predictions: { rows: items.map((item, index) => ({ item_id: item.id, rerun: 0, output: index < right ? item.expected : SampleRun.other(item.expected), expected: item.expected, error: null })) } },
      schema_check: { schema_valid: rate('schema_valid') },
      match_scorer: { rate: rate('match') },
      determinism_check: { rate: rate('determinism') },
      findings_scorer: { rate: rate('security_recall') },
      model_judge: { rate: rate('judge') },
      service_check: { rate: rate('service') },
      latency_profile: { latency: gate.summary?.latency },
      gate: { verdict: { verdict: gate.verdict } },
    };
    return (outputs[node.type] ?? null) as NodeRun['outputs'];
  }

  /** A wrong answer for the rows that the gate counts as wrong. */
  private static other(expected: string): string {
    return expected === 'yes' ? 'no' : expected === 'no' ? 'yes' : t('(another answer)');
  }

  /** The graph of the recorded code gate, with the model and the prompt of the version. */
  private static reviewGate({ ref, spec }: Version): Workflow {
    const graphs = (recorded as unknown as { run: { workflow: Workflow } }[]).map((item) => item.run.workflow);
    const graph = graphs.find((item) => item.nodes.some((node) => node.type === CODE_GATE))!;
    const own: Record<string, Record<string, unknown>> = { model_ref: { alias: spec.model }, prompt_template: { ...spec.prompt } };
    return {
      ...graph,
      name: `${ref.split('/').pop()!.split('@')[0]}-gate`,
      nodes: graph.nodes.map((node) => ({ ...node, config: { ...node.config, ...own[node.type] } })),
    };
  }

  private run(): Run {
    const { gate, workflow } = this;
    return {
      id: gate.run_id,
      workflow_name: workflow.name,
      workflow_id: null,
      workflow_version: null,
      project: 'support',
      status: 'succeeded',
      created_at: gate.created_at,
      finished_at: gate.created_at,
      params: {},
      error: null,
      workflow,
      nodes: workflow.nodes.map((node) => ({
        node_id: node.id,
        node_type: node.type,
        status: 'succeeded',
        attempts: 1,
        duration_s: ['generate', CODE_GATE].includes(node.type) ? 96.4 : 0.02,
        started_at: gate.created_at,
        finished_at: gate.created_at,
        outputs: SampleRun.outputs(node, gate),
        error_type: null,
        error_message: null,
      })),
      usage: gate.usage,
    } as Run;
  }
}
