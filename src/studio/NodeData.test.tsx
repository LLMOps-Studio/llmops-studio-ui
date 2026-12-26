import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { NodeDescription, NodeRun } from '../api/types';
import { renderRoutes } from '../test/render';
import type { StudioEdge, StudioNode } from './model';
import { NodeData } from './NodeData';
import { NodeDataWindow } from './NodeDataWindow';

const DATASET = { name: 'd', items: Array.from({ length: 30 }, (_, i) => ({ id: `t${i}`, fields: { question: `Question ${i}` }, expected: 'yes' })) };
const run = (node_id: string, outputs: Record<string, unknown> | null, more = {}) =>
  ({ node_id, node_type: 'x', status: 'succeeded', attempts: 1, duration_s: 2, started_at: null, finished_at: null, error_type: null, error_message: null, outputs, ...more }) as unknown as NodeRun;
const RUNS = [run('data', { dataset: DATASET }), run('gen', { predictions: { rows: [{ item_id: 't0', rerun: 0, output: 'yes', expected: 'yes', latency_s: 0.5, error: null }] } })];
const LINES = [{ id: 'e', source: 'data', sourceHandle: 'dataset', target: 'gen', targetHandle: 'dataset' }] as StudioEdge[];
const NODE = {
  id: 'gen',
  position: { x: 0, y: 0 },
  data: {
    spec: {
      type: 'generate',
      title: 'Generate',
      category: 'generate',
      inputs: [{ name: 'dataset', type: 'dataset' }],
      outputs: [{ name: 'predictions', type: 'predictions' }],
    } as unknown as NodeDescription,
    config: {},
    issues: [],
  },
} as unknown as StudioNode;

describe('NodeData', () => {
  it('takes the input from the other end of the line', () => {
    const [input] = new NodeData(RUNS, LINES).inputs('gen', NODE.data.spec.inputs);
    expect(input).toMatchObject({ port: 'dataset', from: 'data', value: DATASET });
  });

  it('shows the columns that have a value', () => {
    expect(NodeData.table(DATASET)?.columns).toEqual(['id', 'question', 'expected']);
    expect(NodeData.table({ rows: [{ item_id: 'a', rerun: 0, output: 'x', expected: null, latency_s: null, error: null }] })?.columns).toEqual(['item_id', 'output']);
    expect(NodeData.table({ passed: { a: true, b: false } })?.rows).toEqual([
      ['a', '✓'],
      ['b', '✕'],
    ]);
    expect(NodeData.table({ k: 1 })).toBeNull();
  });
});

describe('NodeDataWindow', () => {
  it('shows input and output side by side, with a search', async () => {
    renderRoutes([{ path: '/', element: <NodeDataWindow node={NODE} runs={RUNS} lines={LINES} onClose={vi.fn()} /> }], '/');
    const input = await screen.findByRole('region', { name: 'Input' });
    expect(within(input).getByText('Question 3')).toBeInTheDocument();
    expect(within(input).queryByText('Question 25')).not.toBeInTheDocument();
    await userEvent.type(within(input).getByRole('searchbox'), 'question 25');
    expect(within(input).getByText('Question 25')).toBeInTheDocument();
    expect(within(screen.getByRole('region', { name: 'Output' })).getByText('0.50 s')).toBeInTheDocument();
  });

  it('shows the error of a failed node', async () => {
    renderRoutes([{ path: '/', element: <NodeDataWindow node={NODE} runs={[RUNS[0], run('gen', null, { status: 'failed', error_message: 'model is down' })]} lines={LINES} onClose={vi.fn()} /> }], '/');
    expect(await screen.findByRole('alert')).toHaveTextContent('model is down');
  });
});
