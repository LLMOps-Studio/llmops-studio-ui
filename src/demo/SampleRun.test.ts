import { nodeResult } from '../studio/nodeResult';
import { DemoData } from './data';

describe('the runs of the sample gates', () => {
  it.each(DemoData.gates.map((gate) => [gate.version, gate] as const))('%s opens as a graph with its results', (_, gate) => {
    const run = DemoData.run(gate.run_id!)!;
    expect(run.workflow.nodes.length).toBeGreaterThan(5);
    const verdict = run.nodes.find((node) => node.node_type === 'gate')!;
    expect(nodeResult(verdict)).toBe(gate.verdict!.replaceAll('_', ' '));
    for (const edge of run.workflow.edges ?? []) {
      const ids = run.workflow.nodes.map((node) => node.id);
      expect(ids).toContain(edge.source);
      expect(ids).toContain(edge.target);
    }
  });

  it('every run of the list opens too', () => {
    for (const { id } of DemoData.runs) expect(DemoData.run(id)!.workflow.nodes.length).toBeGreaterThan(0);
  });
});
