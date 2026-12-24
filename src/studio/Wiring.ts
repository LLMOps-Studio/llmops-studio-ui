import type { NodeDescription } from '../api/types';
import { t } from '../i18n';
import type { StudioEdge, StudioNode } from './model';
import type { WorkflowGraph } from './WorkflowGraph';

export interface Link {
  source: string;
  sourcePort: string;
  target: string;
  targetPort: string;
}

/** Why two ports do not connect, and the node type that would connect them. */
export interface Refusal {
  reason: string;
  bridge?: NodeDescription;
  /** The input has a line already; a new one can take its place. */
  replaces?: boolean;
  link: Link;
}

/** The port that a suggested node connects to. */
export interface OpenPort {
  node: string;
  port: string;
  side: 'output' | 'input';
}

/** The nodes that most workflows use, the first choice of a suggestion. */
const USUAL = ['generate', 'match_scorer', 'latency_profile', 'schema_check', 'determinism_check', 'gate', 'report'];
const AFTER = ['generate', 'check', 'stats', 'decide', 'output', 'labs', 'source'];

/** The rules of a connection, and the nodes that fit next to a port. */
export class Wiring {
  constructor(
    private readonly graph: WorkflowGraph,
    private readonly specs: NodeDescription[],
    private readonly nodes: StudioNode[],
    private readonly edges: StudioEdge[],
  ) {}

  /** Null when the ports connect. */
  refuse(link: Link): Refusal | null {
    const output = this.spec(link.source)?.outputs.find((port) => port.name === link.sourcePort);
    const input = this.spec(link.target)?.inputs.find((port) => port.name === link.targetPort);
    if (!output || !input) return { reason: t('Connect an output on the right side to an input on the left side.'), link };
    if (link.source === link.target) return { reason: t('A node cannot connect to itself.'), link };
    if (output.type !== input.type) {
      return { reason: t('“{0}” gives {1}, but “{2}” needs {3}.', this.spec(link.source)!.title, t(output.type), this.spec(link.target)!.title, t(input.type)), bridge: this.between(output.type, input.type), link };
    }
    if (this.reaches(link.target, link.source)) return { reason: t('This makes a loop. A workflow goes from left to right only.'), link };
    if (!input.multiple && this.edges.some((edge) => edge.target === link.target && edge.targetHandle === link.targetPort)) {
      return { reason: t('“{0}” takes one line only.', link.targetPort), replaces: true, link };
    }
    return null;
  }

  /** The node type that makes ``to`` from ``from``, and does not need ``to`` itself. */
  private between(from: string, to: string): NodeDescription | undefined {
    const fits = this.specs.filter((spec) => spec.inputs.some((port) => port.type === from) && spec.outputs.some((port) => port.type === to) && !spec.inputs.some((port) => port.type === to));
    return fits.sort(Wiring.usualFirst)[0];
  }

  private static usualFirst(a: NodeDescription, b: NodeDescription): number {
    const rank = (spec: NodeDescription) => (USUAL.includes(spec.type) ? USUAL.indexOf(spec.type) : USUAL.length);
    return rank(a) - rank(b);
  }

  /** The node types that fit to a port, the usual next step first. */
  fits(open: OpenPort): NodeDescription[] {
    const spec = this.spec(open.node);
    const type = (open.side === 'output' ? spec?.outputs : spec?.inputs)?.find((port) => port.name === open.port)?.type;
    if (!type) return [];
    const order = open.side === 'output' ? AFTER : [...AFTER].reverse();
    return this.specs
      .filter((item) => (open.side === 'output' ? item.inputs : item.outputs).some((port) => port.type === type))
      .sort((a, b) => order.indexOf(a.category) - order.indexOf(b.category) || Wiring.usualFirst(a, b));
  }

  /** What can come after a node: its outputs without a line first. */
  next(node: StudioNode): { spec: NodeDescription; open: OpenPort }[] {
    const outputs = node.data.spec.outputs;
    const free = outputs.filter((port) => !this.edges.some((edge) => edge.source === node.id && edge.sourceHandle === port.name));
    const used = new Set(this.edges.filter((edge) => edge.source === node.id).map((edge) => this.spec(edge.target)?.type));
    const found = new Map<string, { spec: NodeDescription; open: OpenPort }>();
    for (const port of free.length ? free : outputs) {
      const open: OpenPort = { node: node.id, port: port.name, side: 'output' };
      for (const spec of this.fits(open)) if (!used.has(spec.type) && !found.has(spec.type)) found.set(spec.type, { spec, open });
    }
    // A node of the canvas that takes the line comes before a second one like it.
    const ready = new Set(this.links(node).map((link) => this.spec(link.target)?.type));
    return [...found.values()].filter((item) => !ready.has(item.spec.type));
  }

  /** Lines from the free outputs of a node to nodes that are on the canvas. */
  links(node: StudioNode): Link[] {
    const free = node.data.spec.outputs.filter((port) => !this.edges.some((edge) => edge.source === node.id && edge.sourceHandle === port.name));
    return free.flatMap((output) =>
      this.nodes.flatMap((target) =>
        target.data.spec.inputs
          .filter((input) => input.type === output.type)
          .map((input): Link => ({ source: node.id, sourcePort: output.name, target: target.id, targetPort: input.name }))
          .filter((link) => this.refuse(link) === null),
      ),
    );
  }

  /** The clear lines that are missing: an input with one possible source, or one that takes them all. */
  suggestions(): StudioEdge[] {
    const found: Link[] = [];
    for (const target of this.nodes) {
      const { inputs } = target.data.spec;
      for (const input of inputs) {
        if (inputs.filter((port) => port.type === input.type).length > 1) continue;
        const offers = this.nodes
          .flatMap((source) => source.data.spec.outputs.filter((port) => port.type === input.type).map((port): Link => ({ source: source.id, sourcePort: port.name, target: target.id, targetPort: input.name })))
          .filter((link) => this.refuse(link) === null && !this.edges.some((edge) => edge.source === link.source && edge.sourceHandle === link.sourcePort && edge.target === link.target && edge.targetHandle === link.targetPort));
        if (offers.length === 1 || input.multiple) found.push(...offers);
      }
    }
    return found.map((link) => this.graph.edge(link.source, link.sourcePort, link.target, link.targetPort, this.graph.outputType(this.spec(link.source)!.type, link.sourcePort)));
  }

  /** The node that waits for a next step: the last one with a free output. */
  waiting(): StudioNode | undefined {
    const free = this.nodes.filter((node) => node.data.spec.outputs.length > 0 && !this.edges.some((edge) => edge.source === node.id));
    return free.filter((node) => this.next(node).length > 0 || this.links(node).length > 0).sort((a, b) => b.position.x - a.position.x)[0];
  }

  /**
   * The lines of a new node: to ``open``, and to every other node when only
   * one output fits an input. An input that takes many lines gets them all.
   * ``before`` is a node that stays on the right of the new one.
   */
  connect(added: StudioNode, open?: OpenPort, before = open?.side === 'input' ? open.node : undefined): StudioEdge[] {
    const links: Link[] = [];
    if (open?.side === 'input') {
      const type = this.spec(open.node)?.inputs.find((port) => port.name === open.port)?.type;
      const output = added.data.spec.outputs.find((port) => port.type === type);
      if (output) links.push({ source: added.id, sourcePort: output.name, target: open.node, targetPort: open.port });
    }
    const typed = (type: string) => added.data.spec.inputs.filter((port) => port.type === type);
    const taken = new Set<string>();
    if (open?.side === 'output') {
      const type = this.spec(open.node)?.outputs.find((port) => port.name === open.port)?.type ?? '';
      const input = typed(type)[0];
      if (input) {
        links.push({ source: open.node, sourcePort: open.port, target: added.id, targetPort: input.name });
        taken.add(input.name);
      }
    }
    for (const input of added.data.spec.inputs) {
      // Two inputs of one type (old and new scores): the user decides.
      if (typed(input.type).length > 1 || (taken.has(input.name) && !input.multiple)) continue;
      const offers = this.nodes.flatMap((node) =>
        // A node on the right of the new one cannot feed it.
        before !== undefined && this.reaches(before, node.id) ? [] : node.data.spec.outputs.filter((port) => port.type === input.type).map((port) => ({ source: node.id, sourcePort: port.name })),
      );
      if (offers.length !== 1 && !input.multiple) continue;
      for (const offer of offers) links.push({ ...offer, target: added.id, targetPort: input.name });
    }
    const unique = new Map(links.map((link) => [`${link.source}.${link.sourcePort}->${link.target}.${link.targetPort}`, link]));
    return [...unique.values()].map((link) => {
      const source = link.source === added.id ? added.data.spec : this.spec(link.source);
      return this.graph.edge(link.source, link.sourcePort, link.target, link.targetPort, source ? this.graph.outputType(source.type, link.sourcePort) : '');
    });
  }

  /** Lines from a new node to the inputs of the canvas that wait for it. */
  feed(added: StudioNode): StudioEdge[] {
    const all = new Wiring(this.graph, this.specs, [...this.nodes, added], this.edges);
    return all
      .links(added)
      .filter((link) => {
        const inputs = this.spec(link.target)!.inputs;
        const input = inputs.find((port) => port.name === link.targetPort)!;
        // Old and new scores: the user decides. Rows that a check has already stay.
        return inputs.filter((port) => port.type === input.type).length === 1;
      })
      .map((link) => this.graph.edge(link.source, link.sourcePort, link.target, link.targetPort, this.graph.outputType(added.data.spec.type, link.sourcePort)));
  }

  /** The lines of the canvas with new ones; a new line takes the place of the old one on a single input. */
  withLines(lines: StudioEdge[]): StudioEdge[] {
    const single = (edge: StudioEdge) => !this.spec(edge.target)?.inputs.find((port) => port.name === edge.targetHandle)?.multiple;
    const replaced = (edge: StudioEdge) => single(edge) && lines.some((line) => line.target === edge.target && line.targetHandle === edge.targetHandle);
    return [...new Map([...this.edges.filter((edge) => !replaced(edge)), ...lines].map((edge) => [edge.id, edge])).values()];
  }

  private spec(id: string): NodeDescription | undefined {
    return this.nodes.find((node) => node.id === id)?.data.spec;
  }

  private reaches(from: string, to: string): boolean {
    const seen = new Set<string>();
    const queue = [from];
    while (queue.length) {
      const id = queue.pop()!;
      if (id === to) return true;
      if (seen.has(id)) continue;
      seen.add(id);
      queue.push(...this.edges.filter((edge) => edge.source === id).map((edge) => edge.target));
    }
    return false;
  }
}
