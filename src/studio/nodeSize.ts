import type { NodeDescription } from '../api/types';

export const NODE_WIDTH = 172;
const PORTS_TOP = 122;
const PORT_ROW = 20;

/** The middle of a port, from the top of its node. */
export function portTop(index: number): number {
  return PORTS_TOP + index * PORT_ROW;
}

export function nodeHeight(spec: NodeDescription): number {
  return PORTS_TOP + Math.max(1, spec.inputs.length, spec.outputs.length) * PORT_ROW;
}
