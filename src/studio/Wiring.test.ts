import type { NodeDescription } from '../api/types';
import type { StudioEdge, StudioNode } from './model';
import { Wiring } from './Wiring';
import { WorkflowGraph } from './WorkflowGraph';

const port = (name: string, type: string, multiple = false) => ({ name, type, required: true, multiple }) as NodeDescription['inputs'][number];
const spec = (type: string, category: string, inputs: NodeDescription['inputs'], outputs: NodeDescription['outputs']) =>
  ({ type, title: type, category, description: '', inputs, outputs, timeout_s: 60, retries: 0, config_schema: { type: 'object', properties: {} } }) as NodeDescription;

const SPECS = [
  spec('dataset_loader', 'source', [], [port('dataset', 'dataset')]),
  // Also gives predictions from a dataset, but needs predictions itself.
  spec('faithfulness', 'check', [port('predictions', 'predictions'), port('dataset', 'dataset')], [port('judgements', 'predictions')]),
  spec('generate', 'generate', [port('dataset', 'dataset')], [port('predictions', 'predictions')]),
  spec('match_scorer', 'check', [port('predictions', 'predictions')], [port('rate', 'rate'), port('scores', 'scores')]),
  spec('latency_profile', 'check', [port('predictions', 'predictions')], [port('latency', 'latency')]),
  spec('compare_paired', 'stats', [port('baseline', 'scores', true), port('candidate', 'scores', true)], [port('comparison', 'comparison')]),
  spec('gate', 'decide', [port('rates', 'rate', true), port('latency', 'latency')], [port('verdict', 'verdict')]),
];
const graph = new WorkflowGraph(SPECS);

/** A canvas with one node per type; a line is "source.port>target.port". */
function canvas(types: string[], lines: string[] = []): { nodes: StudioNode[]; edges: StudioEdge[]; wiring: Wiring } {
  const nodes = types.map((type, index) => ({ ...graph.createNode(type, { x: index * 300, y: 0 }, new Set()), id: type }));
  const edges = lines.map((line) => {
    const [[source, sourcePort], [target, targetPort]] = line.split('>').map((end) => end.split('.'));
    return graph.edge(source, sourcePort, target, targetPort, '');
  });
  return { nodes, edges, wiring: new Wiring(graph, SPECS, nodes, edges) };
}
const link = (text: string) => {
  const [[source, sourcePort], [target, targetPort]] = text.split('>').map((end) => end.split('.'));
  return { source, sourcePort, target, targetPort };
};
const ids = (edges: StudioEdge[]) => edges.map((edge) => edge.id).sort();

describe('Wiring', () => {
  it('accepts ports of one type', () => {
    expect(canvas(['dataset_loader', 'generate']).wiring.refuse(link('dataset_loader.dataset>generate.dataset'))).toBeNull();
  });

  it('refuses other types and names the node that goes between', () => {
    const refusal = canvas(['dataset_loader', 'match_scorer']).wiring.refuse(link('dataset_loader.dataset>match_scorer.predictions'))!;
    expect(refusal.reason).toContain('dataset');
    expect(refusal.bridge?.type).toBe('generate');
  });

  it('refuses a second line on a single input, but not on a multiple one', () => {
    const { wiring } = canvas(['generate', 'match_scorer', 'gate'], ['generate.predictions>match_scorer.predictions', 'match_scorer.rate>gate.rates']);
    expect(wiring.refuse(link('generate.predictions>match_scorer.predictions'))?.reason).toContain('one line only');
    expect(wiring.refuse(link('match_scorer.rate>gate.rates'))).toBeNull();
  });

  it('refuses a loop', () => {
    const specs = [spec('a', 'check', [port('x', 'rate')], [port('y', 'rate')]), spec('b', 'check', [port('x', 'rate')], [port('y', 'rate')])];
    const own = new WorkflowGraph(specs);
    const nodes = specs.map((item) => ({ ...own.createNode(item.type, { x: 0, y: 0 }, new Set()), id: item.type }));
    const wiring = new Wiring(own, specs, nodes, [own.edge('a', 'y', 'b', 'x', 'rate')]);
    expect(wiring.refuse(link('b.y>a.x'))?.reason).toContain('loop');
  });

  it('suggests the usual next nodes and leaves out the used ones', () => {
    const { nodes, wiring } = canvas(['generate', 'match_scorer'], ['generate.predictions>match_scorer.predictions']);
    expect(wiring.next(nodes[0]).map((item) => item.spec.type)).toEqual(['latency_profile', 'faithfulness']);
    expect(wiring.next(nodes[1]).map((item) => item.spec.type)).toEqual(['gate', 'compare_paired']);
  });

  it('offers a line to a node on the canvas before a second one like it', () => {
    const { nodes, wiring } = canvas(['match_scorer', 'latency_profile', 'gate'], ['match_scorer.rate>gate.rates']);
    expect(wiring.links(nodes[1])).toEqual([link('latency_profile.latency>gate.latency')]);
    expect(wiring.next(nodes[1])).toEqual([]);
    expect(wiring.waiting()?.id).toBe('latency_profile');
  });

  it('draws every line of a new gate', () => {
    const { wiring } = canvas(['match_scorer', 'latency_profile']);
    const gate = graph.createNode('gate', { x: 0, y: 0 }, new Set());
    const lines = wiring.connect(gate, { node: 'latency_profile', port: 'latency', side: 'output' });
    expect(ids(lines)).toEqual(['latency_profile.latency->gate_1.latency', 'match_scorer.rate->gate_1.rates']);
  });

  it('replaces the old line of a single input', () => {
    const { wiring } = canvas(['generate', 'match_scorer'], ['generate.predictions>match_scorer.predictions']);
    const other = graph.edge('other', 'predictions', 'match_scorer', 'predictions', 'predictions');
    expect(ids(wiring.withLines([other]))).toEqual(['other.predictions->match_scorer.predictions']);
  });

  it('keeps every line of an input that takes many', () => {
    const { wiring } = canvas(['match_scorer', 'gate'], ['match_scorer.rate>gate.rates']);
    expect(wiring.withLines([graph.edge('other', 'rate', 'gate', 'rates', 'rate')])).toHaveLength(2);
  });

  it('leaves two inputs of one type to the user', () => {
    const { wiring } = canvas(['match_scorer']);
    const compare = graph.createNode('compare_paired', { x: 0, y: 0 }, new Set());
    expect(ids(wiring.connect(compare, { node: 'match_scorer', port: 'scores', side: 'output' }))).toEqual(['match_scorer.scores->compare_paired_1.baseline']);
  });
});

describe('WorkflowGraph.align', () => {
  it('puts each node on the right of its inputs, without overlap', () => {
    const { nodes, edges } = canvas(
      ['gate', 'match_scorer', 'latency_profile', 'generate'],
      ['generate.predictions>match_scorer.predictions', 'generate.predictions>latency_profile.predictions', 'match_scorer.rate>gate.rates', 'latency_profile.latency>gate.latency'],
    );
    const at = Object.fromEntries(WorkflowGraph.align(nodes, edges).map((node) => [node.id, node.position]));
    expect(at.generate.x).toBeLessThan(at.match_scorer.x);
    expect(at.match_scorer.x).toBe(at.latency_profile.x);
    expect(at.match_scorer.x).toBeLessThan(at.gate.x);
    expect(Math.abs(at.match_scorer.y - at.latency_profile.y)).toBeGreaterThan(150);
  });

  it('suggests the lines that have one possible source', () => {
    expect(ids(canvas(['dataset_loader', 'generate']).wiring.suggestions())).toEqual(['dataset_loader.dataset->generate.dataset']);
    expect(ids(canvas(['match_scorer', 'latency_profile', 'gate'], ['match_scorer.rate>gate.rates']).wiring.suggestions())).toEqual(['latency_profile.latency->gate.latency']);
  });

  it('leaves two inputs of one type to the user', () => {
    expect(canvas(['match_scorer', 'compare_paired']).wiring.suggestions()).toEqual([]);
  });
});
