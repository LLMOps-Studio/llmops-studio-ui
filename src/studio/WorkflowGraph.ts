import YAML from 'yaml';
import type { NodeDescription, Workflow } from '../api/types';
import { nodeHeight } from './nodeSize';
import { SchemaDefaults } from './SchemaDefaults';
import { portColor, type StudioEdge, type StudioNode } from './model';

const COLUMN_PX = 262;
const GAP_PX = 16;

/**
 * Converts between the canvas (React Flow nodes and edges) and the
 * workflow of the API, which is also the YAML file format of the CLI.
 * The workflow has no positions: an imported graph is laid out in
 * columns by its depth.
 */
export class WorkflowGraph {
  constructor(private readonly specs: NodeDescription[]) {}

  spec(type: string): NodeDescription | undefined {
    return this.specs.find((spec) => spec.type === type);
  }

  static toWorkflow(name: string, nodes: StudioNode[], edges: StudioEdge[]): Workflow {
    return {
      name: name.trim() || 'workflow',
      nodes: nodes.map((node) => ({ id: node.id, type: node.data.spec.type, config: node.data.config })),
      edges: edges.map((edge) => ({
        source: edge.source,
        source_port: edge.sourceHandle ?? '',
        target: edge.target,
        target_port: edge.targetHandle ?? '',
      })),
    };
  }

  /** Nodes of unknown types are left out and named in `unknown`. */
  fromWorkflow(workflow: Workflow): { nodes: StudioNode[]; edges: StudioEdge[]; unknown: string[] } {
    const unknown = workflow.nodes.filter((node) => !this.spec(node.type)).map((node) => node.type);
    const known = workflow.nodes.filter((node) => this.spec(node.type));
    const depth = WorkflowGraph.depths(workflow);
    const rows = new Map<number, number>();
    const nodes = known.map((node): StudioNode => {
      const column = depth.get(node.id) ?? 0;
      const row = rows.get(column) ?? 0;
      rows.set(column, row + 1);
      return {
        id: node.id,
        type: 'studio',
        position: { x: column * COLUMN_PX, y: row * (nodeHeight(this.spec(node.type)!) + GAP_PX) },
        data: { spec: this.spec(node.type)!, config: node.config ?? {}, issues: [] },
      };
    });
    const types = new Map(known.map((node) => [node.id, node.type]));
    const edges = (workflow.edges ?? [])
      .filter((edge) => types.has(edge.source) && types.has(edge.target))
      .map((edge) => this.edge(edge.source, edge.source_port, edge.target, edge.target_port, this.outputType(types.get(edge.source)!, edge.source_port)));
    return { nodes, edges, unknown: [...new Set(unknown)] };
  }

  /** The nodes in columns from left to right; a node stays near its inputs. */
  static align(nodes: StudioNode[], edges: StudioEdge[]): StudioNode[] {
    const depth = WorkflowGraph.depths(WorkflowGraph.toWorkflow('', nodes, edges));
    const middle = new Map<string, number>();
    const placed = new Map<string, { x: number; y: number }>();
    const columns = Math.max(0, ...depth.values());
    for (let column = 0; column <= columns; column += 1) {
      const wanted = (node: StudioNode) => {
        const above = edges.filter((edge) => edge.target === node.id).map((edge) => middle.get(edge.source) ?? 0);
        return above.length ? above.reduce((sum, value) => sum + value, 0) / above.length : node.position.y;
      };
      const inColumn = nodes.filter((node) => depth.get(node.id) === column).sort((a, b) => wanted(a) - wanted(b));
      // Every column has its middle on one line.
      let y = -(inColumn.reduce((sum, node) => sum + nodeHeight(node.data.spec) + GAP_PX, 0) - GAP_PX) / 2;
      for (const node of inColumn) {
        const height = nodeHeight(node.data.spec);
        placed.set(node.id, { x: column * COLUMN_PX, y });
        middle.set(node.id, y + height / 2);
        y += height + GAP_PX;
      }
    }
    return nodes.map((node) => ({ ...node, position: placed.get(node.id) ?? node.position }));
  }

  /** A new node of a type, with the defaults of its config schema. */
  createNode(type: string, position: { x: number; y: number }, taken: Set<string>): StudioNode {
    const spec = this.spec(type)!;
    let index = 1;
    while (taken.has(`${type}_${index}`)) index += 1;
    return {
      id: `${type}_${index}`,
      type: 'studio',
      position,
      data: { spec, config: SchemaDefaults.of(spec.config_schema), issues: [] },
    };
  }

  /** An edge styled by the type of the output port. */
  edge(source: string, sourcePort: string, target: string, targetPort: string, portType: string): StudioEdge {
    const color = portColor(portType);
    return {
      id: `${source}.${sourcePort}->${target}.${targetPort}`,
      source,
      sourceHandle: sourcePort,
      target,
      targetHandle: targetPort,
      data: { portType },
      style: { stroke: color, strokeWidth: 2 },
    };
  }

  /** The type of an output port, or "" when the port does not exist. */
  outputType(nodeType: string, port: string): string {
    return this.spec(nodeType)?.outputs.find((output) => output.name === port)?.type ?? '';
  }

  static toYaml(workflow: Workflow): string {
    return YAML.stringify(workflow);
  }

  static fromYaml(text: string): Workflow {
    const value: unknown = YAML.parse(text);
    if (!value || typeof value !== 'object' || !Array.isArray((value as Workflow).nodes)) {
      throw new Error('The file is not a workflow: it needs a "nodes" list.');
    }
    return value as Workflow;
  }

  /** Longest path from a source node: the column of each node. */
  private static depths(workflow: Workflow): Map<string, number> {
    const depth = new Map<string, number>(workflow.nodes.map((node) => [node.id, 0]));
    // Relax the edges as often as there are nodes: enough for any DAG.
    for (let pass = 0; pass < workflow.nodes.length; pass += 1) {
      let changed = false;
      for (const edge of workflow.edges ?? []) {
        const next = (depth.get(edge.source) ?? 0) + 1;
        if (next > (depth.get(edge.target) ?? 0) && next <= workflow.nodes.length) {
          depth.set(edge.target, next);
          changed = true;
        }
      }
      if (!changed) break;
    }
    return depth;
  }
}
