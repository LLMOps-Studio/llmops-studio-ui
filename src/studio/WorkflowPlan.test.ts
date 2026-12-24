import { describe, expect, it } from 'vitest';
import { DemoData } from '../demo/data';
import type { StudioEdge, StudioNode } from './model';
import { TEMPLATES } from './StartFrom';
import { Wiring } from './Wiring';
import { WorkflowGraph } from './WorkflowGraph';
import { WorkflowPlan } from './WorkflowPlan';

const graph = new WorkflowGraph(DemoData.nodes);

/** The canvas after these node types, each added with its clear lines. */
function canvas(types: string[]) {
  let nodes: StudioNode[] = [];
  let edges: StudioEdge[] = [];
  for (const type of types) {
    const node = graph.createNode(type, { x: 0, y: 0 }, new Set(nodes.map((item) => item.id)));
    const wiring = new Wiring(graph, DemoData.nodes, nodes, edges);
    edges = wiring.withLines([...wiring.connect(node), ...wiring.feed(node)]);
    nodes = [...nodes, node];
  }
  return { edges, plan: new WorkflowPlan(DemoData.nodes, nodes, edges) };
}
const wanted = (types: string[]) => canvas(types).plan.missing()?.spec.type;

describe('WorkflowPlan', () => {
  it('leads from an empty canvas to a verdict, one node at a time', () => {
    const types: string[] = [];
    for (let step = wanted(types); step && types.length < 10; step = wanted(types)) types.push(step);
    expect(types).toEqual(['dataset_loader', 'model_ref', 'generate', 'prompt_template', 'match_scorer', 'gate']);
    expect(canvas(types).plan.missing()).toBeNull();
  });

  it('names the input that waits and draws the line when the node comes', () => {
    const { plan } = canvas(['dataset_loader', 'model_ref', 'generate']);
    expect(plan.missing()).toMatchObject({ state: 'OPEN INPUT', open: { node: 'generate_1', port: 'prompt', side: 'input' } });
    expect(canvas(['dataset_loader', 'model_ref', 'generate', 'prompt_template']).edges.map((edge) => edge.id)).toContain('prompt_template_1.prompt->generate_1.prompt');
  });

  it('asks nothing more of a lab node on its own', () => {
    expect(canvas(['memory_chat']).plan.missing()).toBeNull();
  });

  it('shows the stage that waits and the nodes that nobody reads', () => {
    const { plan } = canvas(['dataset_loader', 'model_ref', 'prompt_template', 'generate']);
    expect(plan.stages().map((stage) => stage.state)).toEqual(['done', 'done', 'now', 'open']);
    expect([...plan.unused()]).toEqual(['generate_1']);
  });

  it('has templates that need nothing more', () => {
    for (const template of TEMPLATES) expect(wanted(template.types)).toBeUndefined();
  });
});
