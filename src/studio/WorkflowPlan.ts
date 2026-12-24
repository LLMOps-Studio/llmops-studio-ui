import type { NodeDescription } from '../api/types';
import { t } from '../i18n';
import type { StudioEdge, StudioNode } from './model';
import { stageOf, STAGES, type StageKey } from './stages';
import type { OpenPort } from './Wiring';

/** The step that is missing before the result of a workflow means something. */
export interface MissingStep {
  spec: NodeDescription;
  /** The input that waits for this node. */
  open?: OpenPort;
  state: string;
  title: string;
  why: string;
}

/** The usual source of each port type. */
const SOURCE: Record<string, string> = {
  dataset: 'dataset_loader',
  model: 'model_ref',
  prompt: 'prompt_template',
  predictions: 'generate',
  scores: 'match_scorer',
  rate: 'match_scorer',
  latency: 'latency_profile',
  comparison: 'compare_paired',
  verdict: 'gate',
};

/** Reads the canvas and tells what comes next. It never blocks a run. */
export class WorkflowPlan {
  constructor(
    private readonly specs: NodeDescription[],
    private readonly nodes: StudioNode[],
    private readonly edges: StudioEdge[],
  ) {}

  missing(): MissingStep | null {
    if (this.nodes.length === 0) return this.step('dataset_loader', t('EMPTY'), t('Start with the rows to answer.'), t('Everything after this works on them.'));
    return this.openInput() ?? this.noAnswer() ?? this.noCheck() ?? this.noDecision();
  }

  /** Nodes that make something that no other node reads. */
  unused(): Set<string> {
    return new Set(this.nodes.filter((node) => stageOf(node.data.spec) !== 'decide' && this.outputs(node).length > 0 && !this.edges.some((edge) => edge.source === node.id)).map((node) => node.id));
  }

  stages(): { key: StageKey; name: string; state: 'done' | 'now' | 'open' }[] {
    const step = this.missing();
    const now = step && stageOf(step.spec);
    return STAGES.map(({ key, name }) => ({ key, name, state: now === key ? 'now' : this.nodes.some((node) => stageOf(node.data.spec) === key) ? 'done' : 'open' }));
  }

  private openInput(): MissingStep | null {
    for (const node of this.nodes) {
      const port = node.data.spec.inputs.find((input) => input.required && !this.edges.some((edge) => edge.target === node.id && edge.targetHandle === input.name));
      const source = port && SOURCE[port.type];
      if (source) return this.step(source, t('OPEN INPUT'), t('{0} has an open input: {1}.', node.data.spec.title, port.name), t('It cannot run before every input has a source.'), { node: node.id, port: port.name, side: 'input' });
    }
    return null;
  }

  private noAnswer(): MissingStep | null {
    if (this.nodes.some((node) => stageOf(node.data.spec) !== 'data')) return null;
    const state = t('NO RESULT YET');
    if (!this.has('dataset_loader')) return this.step('dataset_loader', state, t('A model alone gives no result.'), t('It needs rows to answer. Then something can check the answers.'));
    if (!this.has('model_ref')) return this.step('model_ref', state, t('The rows have no one to answer them.'), t('A model turns each row into an answer.'));
    return this.step('generate', state, t('The model has not been asked yet.'), t('Generate sends each row to the model.'));
  }

  private noCheck(): MissingStep | null {
    if (!this.makes('predictions') || this.nodes.some((node) => stageOf(node.data.spec) === 'check')) return null;
    return this.step('match_scorer', t('NO RESULT YET'), t('You get answers, but nothing checks them.'), t('It would run without an error. You would not know if the answers are right.'));
  }

  private noDecision(): MissingStep | null {
    if (this.has('gate') || !['rate', 'latency', 'comparison'].some((type) => this.makes(type))) return null;
    return this.step('gate', t('NO DECISION YET'), t('You get scores, but no decision.'), t('A gate compares each score with its limit.'));
  }

  private step(type: string, state: string, title: string, why: string, open?: OpenPort): MissingStep | null {
    const spec = this.specs.find((item) => item.type === type);
    return spec ? { spec, open, state, title, why } : null;
  }

  private has(type: string): boolean {
    return this.nodes.some((node) => node.data.spec.type === type);
  }

  private makes(type: string): boolean {
    return this.nodes.some((node) => this.outputs(node).includes(type));
  }

  private outputs(node: StudioNode): string[] {
    return node.data.spec.outputs.map((port) => port.type).filter((type) => type !== 'lab_result');
  }
}
