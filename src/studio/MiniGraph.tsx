import { useMemo } from 'react';
import type { NodeDescription, Workflow } from '../api/types';
import { NODE_WIDTH, nodeHeight, portTop } from './nodeSize';
import { nodeTag } from './nodeTag';
import { WorkflowGraph } from './WorkflowGraph';

/** A workflow drawn small: its nodes, their lines and their order. */
export function MiniGraph({ workflow, specs }: { workflow: Workflow; specs: NodeDescription[] }) {
  const { nodes, edges, box } = useMemo(() => {
    const graph = new WorkflowGraph(specs).fromWorkflow(workflow);
    const placed = WorkflowGraph.align(graph.nodes, graph.edges);
    const right = Math.max(0, ...placed.map((node) => node.position.x + NODE_WIDTH));
    const top = Math.min(0, ...placed.map((node) => node.position.y));
    const bottom = Math.max(0, ...placed.map((node) => node.position.y + nodeHeight(node.data.spec)));
    return { nodes: placed, edges: graph.edges, box: `-8 ${top - 8} ${right + 16} ${bottom - top + 16}` };
  }, [workflow, specs]);
  const end = (id: string, side: 'inputs' | 'outputs', port?: string | null) => {
    const node = nodes.find((item) => item.id === id)!;
    const index = Math.max(0, node.data.spec[side].findIndex((item) => item.name === port));
    return [node.position.x + (side === 'outputs' ? NODE_WIDTH : 0), node.position.y + portTop(index)];
  };
  return (
    <svg aria-hidden viewBox={box} className="h-[92px] w-full rounded-lg bg-well p-1.5" preserveAspectRatio="xMidYMid meet">
      {edges.map((edge) => {
        const [x1, y1] = end(edge.source, 'outputs', edge.sourceHandle);
        const [x2, y2] = end(edge.target, 'inputs', edge.targetHandle);
        const bend = Math.max(40, (x2 - x1) / 2);
        return <path key={edge.id} d={`M${x1} ${y1} C${x1 + bend} ${y1} ${x2 - bend} ${y2} ${x2} ${y2}`} fill="none" stroke={edge.style?.stroke as string} strokeWidth={5} opacity={0.7} />;
      })}
      {nodes.map(({ id, position, data: { spec } }) => (
        <g key={id}>
          <rect x={position.x} y={position.y} width={NODE_WIDTH} height={nodeHeight(spec)} rx={18} fill="var(--eb-pop)" stroke={nodeTag(spec.category).colour} strokeWidth={6} />
          <rect x={position.x + 22} y={position.y + 28} width={90} height={14} rx={7} fill={nodeTag(spec.category).colour} />
        </g>
      ))}
    </svg>
  );
}
