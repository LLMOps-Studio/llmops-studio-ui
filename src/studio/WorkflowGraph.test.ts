import type { NodeDescription, Workflow } from '../api/types';
import { SchemaDefaults } from './SchemaDefaults';
import type { JsonSchema } from './model';
import { WorkflowGraph } from './WorkflowGraph';

const port = (name: string, type: string) => ({ name, type, required: true }) as NodeDescription['inputs'][number];

const SPECS = [
  {
    type: 'dataset_loader',
    title: 'Dataset',
    category: 'source',
    description: '',
    inputs: [],
    outputs: [port('dataset', 'dataset')],
    timeout_s: 60,
    retries: 0,
    config_schema: { type: 'object', properties: { path: { type: 'string' }, limit: { type: 'integer', default: 100 } }, required: ['path'] },
  },
  {
    type: 'generate',
    title: 'Generate',
    category: 'generate',
    description: '',
    inputs: [port('dataset', 'dataset')],
    outputs: [port('predictions', 'predictions')],
    timeout_s: 60,
    retries: 0,
    config_schema: { type: 'object', properties: { reruns: { type: 'integer', default: 1 } } },
  },
] as NodeDescription[];

const WORKFLOW: Workflow = {
  name: 'demo',
  nodes: [
    { id: 'gen', type: 'generate', config: { reruns: 3 } },
    { id: 'data', type: 'dataset_loader', config: { path: 'a.jsonl' } },
    { id: 'old', type: 'run_dag_node', config: {} },
  ],
  edges: [{ source: 'data', source_port: 'dataset', target: 'gen', target_port: 'dataset' }],
};

describe('workflow graph', () => {
  const graph = new WorkflowGraph(SPECS);

  it('lays out nodes in columns by depth and keeps the edges', () => {
    const { nodes, edges, unknown } = graph.fromWorkflow(WORKFLOW);
    const at = Object.fromEntries(nodes.map((node) => [node.id, node.position.x]));
    expect(at.data).toBeLessThan(at.gen);
    expect(unknown).toEqual(['run_dag_node']);
    expect(edges[0]).toMatchObject({ sourceHandle: 'dataset', targetHandle: 'dataset', data: { portType: 'dataset' } });
  });

  it('gives back the same workflow, also through YAML', () => {
    const { nodes, edges } = graph.fromWorkflow({ ...WORKFLOW, nodes: WORKFLOW.nodes.slice(0, 2) });
    const workflow = WorkflowGraph.toWorkflow('demo', nodes, edges);
    expect(workflow.edges).toEqual(WORKFLOW.edges);
    expect(WorkflowGraph.fromYaml(WorkflowGraph.toYaml(workflow))).toEqual(workflow);
  });

  it('rejects a file without a node list', () => {
    expect(() => WorkflowGraph.fromYaml('name: x')).toThrow('needs a "nodes" list');
  });

  it('names new nodes uniquely and fills their defaults', () => {
    const node = graph.createNode('dataset_loader', { x: 0, y: 0 }, new Set(['dataset_loader_1']));
    expect(node.id).toBe('dataset_loader_2');
    expect(node.data.config).toEqual({ limit: 100 });
  });
});

describe('schema helpers', () => {
  it('unwraps optional fields and follows $ref', () => {
    const root: JsonSchema = { $defs: { Mode: { enum: ['a', 'b'] } } };
    const field: JsonSchema = { anyOf: [{ $ref: '#/$defs/Mode' }, { type: 'null' }], title: 'Mode' };
    expect(SchemaDefaults.unwrap(field, root)).toEqual({
      schema: expect.objectContaining({ enum: ['a', 'b'], title: 'Mode' }),
      nullable: true,
    });
  });
});
