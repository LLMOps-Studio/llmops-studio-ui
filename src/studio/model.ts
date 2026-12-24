import type { Edge, Node } from '@xyflow/react';
import type { NodeDescription, ValidationIssue } from '../api/types';

/** The data of one node on the canvas. */
export interface StudioNodeData extends Record<string, unknown> {
  spec: NodeDescription;
  config: Record<string, unknown>;
  /** Status in the run that the canvas shows, if any. */
  status?: string;
  issues: ValidationIssue[];
  /** What it gave in that run. */
  result?: string;
  /** No other node reads its result. */
  unused?: boolean;
}

export type StudioNode = Node<StudioNodeData, 'studio'>;
export type StudioEdge = Edge<{ portType: string }>;

/** A JSON Schema as Pydantic writes it for a node config. */
export interface JsonSchema {
  type?: string;
  title?: string;
  description?: string;
  default?: unknown;
  enum?: unknown[];
  const?: unknown;
  items?: JsonSchema;
  anyOf?: JsonSchema[];
  properties?: Record<string, JsonSchema>;
  required?: string[];
  minimum?: number;
  maximum?: number;
  exclusiveMinimum?: number;
  minLength?: number;
  $ref?: string;
  $defs?: Record<string, JsonSchema>;
  additionalProperties?: boolean | JsonSchema;
}

/** Colours of the port types, for handles and edges. */
export const PORT_COLORS: Record<string, string> = {
  dataset: '#60a5fa',
  model: '#f472b6',
  prompt: '#c084fc',
  predictions: '#a78bfa',
  rate: '#5eead4',
  latency: '#fbbf24',
  scores: '#34d399',
  comparison: '#fb923c',
  verdict: '#f87171',
  report: '#d4d4d8',
  lab_result: '#38bdf8',
};

export function portColor(type: string): string {
  return PORT_COLORS[type] ?? '#a1a1aa';
}
