import { TokensLeft } from '../projects/TokensLeft';
import {
  Background,
  BackgroundVariant,
  Controls,
  ReactFlow,
  ReactFlowProvider,
  SelectionMode,
  useEdgesState,
  useNodesState,
  useReactFlow,
  type Connection,
  type IsValidConnection,
  type OnConnectEnd,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { AlignStartHorizontal, AlignStartVertical, Cable, Copy, LayoutGrid, Play, Plus, Redo2, Sparkles, Trash2, Undo2 } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState, type DragEvent, type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router';
import { useFleet, useNodeSpecs, useRun, useRuns, useSavedWorkflows, useSavedWorkflowVersion, useSaveWorkflow, useStartRun, useValidation } from '../api/queries';
import { useRunEvents } from '../api/runEvents';
import type { NodeDescription, NodeRun, ValidationResult } from '../api/types';
import { useAccess } from '../auth/session';
import { useCanWrite, useWriteProject } from '../projects/ProjectContext';
import { Button, ErrorState, Spinner, useToast } from '../components/ui';
import { cn } from '../lib/utils';
import { ContinueRunButton } from '../runs/ContinueRunButton';
import { RunControls } from '../runs/RunControls';
import { useInstalledLabs } from '../labs/installed';
import { LineButtons, NextNodeGhost, OnCanvas, PortMenu, RefusedLine, type Point } from '../studio/CanvasHints';
import { Inspector, type NextChoice } from '../studio/Inspector';
import type { StudioEdge, StudioNode } from '../studio/model';
import { DRAG_TYPE, NodeShelf } from '../studio/NodeShelf';
import { nodeResult } from '../studio/nodeResult';
import { NodeDataWindow } from '../studio/NodeDataWindow';
import { NODE_WIDTH, nodeHeight } from '../studio/nodeSize';
import { stageOf, type StageKey } from '../studio/stages';
import { StartFrom, TEMPLATES, type Template } from '../studio/StartFrom';
import { StudioHeader, StudioStateBar, type StudioState } from '../studio/StudioHeader';
import { SchemaDefaults } from '../studio/SchemaDefaults';
import { useSavedValues } from '../studio/useSavedValues';
import { WorkflowPlan, type MissingStep } from '../studio/WorkflowPlan';
import { useTheme } from '../theme/theme';
import { RunLog } from '../studio/RunLog';
import { SaveForm, VersionSwitch, type SavedRef } from '../studio/SavedWorkflows';
import { StudioNodeCard } from '../studio/StudioNodeCard';
import { UndoHistory } from '../studio/UndoHistory';
import { useDebounced } from '../studio/useDebounced';
import { Wiring, type Link as WiringLink, type OpenPort, type Refusal } from '../studio/Wiring';
import { WorkflowGraph } from '../studio/WorkflowGraph';
import { t } from '../i18n';

const NODE_TYPES = { studio: StudioNodeCard };
const COLUMN = 262;
/** Room for the stage strip, the toolbar and the next node on the right. */
const VIEW = { padding: { top: '64px', bottom: '84px', left: '28px', right: '28px' }, maxZoom: 1, minZoom: 0.4 } as const;
const VIEW_WITH_NEXT = { ...VIEW, padding: { ...VIEW.padding, right: '290px' } } as const;
const DRAFT_KEY = 'evenbeam.studio.draft';

export function StudioPage() {
  const specs = useNodeSpecs();
  if (specs.error) {
    return (
      <div className="p-6">
        <ErrorState error={specs.error} />
      </div>
    );
  }
  if (specs.isPending) return <Spinner label={t('Loading the node catalog')} />;
  return (
    <ReactFlowProvider>
      <StudioEditor specs={specs.data} />
    </ReactFlowProvider>
  );
}

type Positions = Record<string, { x: number; y: number }>;

/**
 * The workflow on the canvas, kept in the browser between visits, so
 * changes that are not saved yet survive a reload. ``saved`` is the saved
 * version it started from; ``baseline`` is that version as JSON.
 */
interface Draft {
  name: string;
  workflow: ReturnType<typeof WorkflowGraph.toWorkflow>;
  positions: Positions;
  saved?: SavedRef | null;
  baseline?: string | null;
  origin?: Origin | null;
}

/** The agent version or suite that filled the workflow, and the values that it gave. */
interface Origin {
  from: string;
  /** "project/agent" when an agent version filled it. */
  agent?: string;
  values: Record<string, Record<string, unknown>>;
}

function StudioEditor({ specs }: { specs: NodeDescription[] }) {
  const graph = useMemo(() => new WorkflowGraph(specs), [specs]);
  const theme = useTheme();
  const access = useAccess();
  const toast = useToast();
  const flow = useReactFlow();
  const [params, setParams] = useSearchParams();
  const runParam = params.get('run');
  const workflowParam = params.get('workflow');
  const versionParam = params.get('version');

  const [name, setName] = useState('workflow');
  const [nodes, setNodes, onNodesChange] = useNodesState<StudioNode>([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState<StudioEdge>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [runId, setRunId] = useState<string | null>(runParam);
  const fileInput = useRef<HTMLInputElement>(null);
  const loaded = useRef(false);
  const [saved, setSaved] = useState<SavedRef | null>(null);
  const [baseline, setBaseline] = useState<string | null>(null);
  const [origin, setOrigin] = useState<Origin | null>(null);
  const [saving, setSaving] = useState(false);
  // Set before a load: the next workflow becomes the saved baseline.
  const takeBaseline = useRef(false);
  const openedVersion = useRef<string | null>(null);
  const history = useRef(new UndoHistory());
  const [, setHistoryTick] = useState(0);
  const labs = useInstalledLabs();
  const usable = useMemo(() => specs.filter((spec) => labs.isInstalled(spec.lab)), [specs, labs]);
  const [chosen, setChosen] = useState<string[]>([]);
  const [refusal, setRefusal] = useState<{ refusal: Refusal; at: Point } | null>(null);
  const [offer, setOffer] = useState<{ open: OpenPort; at: Point; drop: Point } | null>(null);
  const [shelf, setShelf] = useState<StageKey | null>(null);
  const [blank, setBlank] = useState(false);
  // The columns stay tidy until the user moves a node.
  const [own, setOwn] = useState(false);
  // The node whose input and output the window shows.
  const [inside, setInside] = useState<string | null>(null);
  const board = useRef<HTMLDivElement>(null);
  const project = useWriteProject();

  const frame = useCallback(
    (withNext = false) => {
      window.setTimeout(() => void flow.fitView({ ...(withNext ? VIEW_WITH_NEXT : VIEW), duration: 250 }), 60);
    },
    [flow],
  );

  const place = useCallback(
    (workflow: Draft['workflow'], positions?: Positions) => {
      const result = graph.fromWorkflow(workflow);
      setNodes(positions ? result.nodes.map((node) => (positions[node.id] ? { ...node, position: positions[node.id] } : node)) : WorkflowGraph.align(result.nodes, result.edges));
      setEdges(result.edges);
      return result;
    },
    [graph, setNodes, setEdges],
  );

  const load = useCallback(
    (workflowName: string, workflow: Draft['workflow'], positions?: Positions) => {
      const result = place(workflow, positions);
      if (result.unknown.length) toast(t('Unknown node types left out: {0}.', result.unknown.join(', ')), 'error');
      setName(workflowName);
      setSelected(null);
      history.current.reset();
      setOwn(Boolean(positions));
      frame(new WorkflowPlan(usable, result.nodes, result.edges).missing() !== null);
    },
    [place, usable, frame, toast],
  );

  // A run from the URL (e.g. a gate run) opens read-only with its graph.
  const linkedRun = useRun(runParam);
  const openedRun = useRef<string | null>(null);
  useEffect(() => {
    if (!runParam) openedRun.current = null;
    // Once per run: its graph does not change, also when the page draws again.
    if (runParam && linkedRun.data && openedRun.current !== runParam) {
      openedRun.current = runParam;
      load(linkedRun.data.workflow.name, linkedRun.data.workflow);
      setRunId(runParam);
    }
  }, [runParam, linkedRun.data, load]);

  // A saved version from the URL: /studio?workflow=<id>&version=<n>.
  const savedVersion = useSavedWorkflowVersion(workflowParam ? Number(workflowParam) : null, versionParam ? Number(versionParam) : null);
  useEffect(() => {
    const version = savedVersion.data;
    const key = `${workflowParam}@${versionParam}`;
    if (runParam || !version || openedVersion.current === key) return;
    openedVersion.current = key;
    loaded.current = true;
    takeBaseline.current = true;
    load(version.workflow.name, version.workflow, version.layout as Positions);
    setSaved({ id: Number(workflowParam), name: version.workflow.name, number: version.number, versionId: version.id });
    setRunId(null);
  }, [runParam, workflowParam, versionParam, savedVersion.data, load]);

  // Otherwise, the draft of the last visit.
  useEffect(() => {
    if (loaded.current || runParam || workflowParam) return;
    loaded.current = true;
    const text = window.localStorage.getItem(DRAFT_KEY);
    if (!text) return;
    try {
      const draft = JSON.parse(text) as Draft;
      load(draft.name, draft.workflow, draft.positions);
      setSaved(draft.saved ?? null);
      setBaseline(draft.baseline ?? null);
      setOrigin(draft.origin ?? null);
    } catch {
      window.localStorage.removeItem(DRAFT_KEY);
    }
  }, [runParam, workflowParam, load]);

  const workflow = useMemo(() => WorkflowGraph.toWorkflow(name, nodes, edges), [name, nodes, edges]);
  const workflowJson = useMemo(() => JSON.stringify(workflow), [workflow]);
  const positions = useMemo(() => Object.fromEntries(nodes.map((node) => [node.id, node.position])) as Positions, [nodes]);
  const readOnly = Boolean(runParam);
  const unsaved = saved !== null && baseline !== workflowJson;

  useEffect(() => {
    if (!takeBaseline.current) return;
    takeBaseline.current = false;
    setBaseline(workflowJson);
  }, [workflowJson]);

  useEffect(() => {
    if (readOnly || !loaded.current) return;
    window.localStorage.setItem(DRAFT_KEY, JSON.stringify({ name, workflow, positions, saved, baseline, origin } satisfies Draft));
  }, [readOnly, name, workflow, positions, saved, baseline, origin]);

  // Undo history: a state that stays the same for 300 ms is one step.
  const snapshot = useMemo(() => JSON.stringify({ name, workflow, positions }), [name, workflow, positions]);
  const settled = useDebounced(snapshot, 300);
  useEffect(() => {
    if (readOnly || !loaded.current) return;
    history.current.push(settled);
    setHistoryTick((tick) => tick + 1);
  }, [settled, readOnly]);

  const restore = useCallback(
    (state: string | null) => {
      if (state === null) return;
      const parsed = JSON.parse(state) as { name: string; workflow: Draft['workflow']; positions: Positions };
      setName(parsed.name);
      place(parsed.workflow, parsed.positions);
      setSelected(null);
      setHistoryTick((tick) => tick + 1);
    },
    [place],
  );
  const undo = useCallback(() => restore(history.current.undo()), [restore]);
  const redo = useCallback(() => restore(history.current.redo()), [restore]);

  useEffect(() => {
    if (readOnly) return;
    const onKey = (event: KeyboardEvent) => {
      const action = UndoHistory.shortcut(event);
      if (UndoHistory.inTextField(event.target)) return;
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'a' && board.current?.contains(document.activeElement)) {
        event.preventDefault();
        setNodes((current) => current.map((node) => ({ ...node, selected: true })));
      }
      if (!action) return;
      event.preventDefault();
      if (action === 'undo') undo();
      else redo();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [readOnly, undo, redo, setNodes]);

  const checked = useDebounced(workflow, 400);
  const validation = useValidation(checked, checked.nodes.length > 0);
  useIssues(validation.data, setNodes);

  const nodeRuns = useRun(runId);
  const fleet = useFleet();
  const progress = useRunEvents(runId, () => void nodeRuns.refetch());
  useEffect(() => {
    if (!runId) return;
    const recorded = Object.fromEntries((nodeRuns.data?.nodes ?? []).map((node) => [node.node_id, node.status]));
    const statuses = { ...recorded, ...progress.nodes };
    const results = Object.fromEntries((nodeRuns.data?.nodes ?? []).map((node) => [node.node_id, nodeResult(node)]));
    setNodes((current) => current.map((node) => ({ ...node, data: { ...node.data, status: statuses[node.id], result: results[node.id] } })));
  }, [runId, progress.nodes, nodeRuns.data, setNodes]);

  const wiring = useMemo(() => new Wiring(graph, usable, nodes, edges), [graph, usable, nodes, edges]);
  const isValidConnection: IsValidConnection<StudioEdge> = useCallback(
    (connection) => wiring.refuse({ source: connection.source, sourcePort: connection.sourceHandle ?? '', target: connection.target, targetPort: connection.targetHandle ?? '' }) === null,
    [wiring],
  );

  /** A place of the canvas box, with room for a small panel. */
  const inBoard = useCallback((x: number, y: number): Point => {
    const box = board.current?.getBoundingClientRect();
    if (!box) return { x: 0, y: 0 };
    return { x: Math.max(8, Math.min(x - box.left + 14, box.width - 292)), y: Math.max(50, Math.min(y - box.top + 14, box.height - 170)) };
  }, []);

  // A line that ends on a wrong port tells why; one that ends on the empty
  // canvas offers the nodes that fit there.
  const onConnectEnd: OnConnectEnd = useCallback(
    (event, state) => {
      const { fromNode, fromHandle, toNode, toHandle } = state;
      if (state.isValid || !fromNode || !fromHandle?.id) return;
      const point = 'changedTouches' in event ? event.changedTouches[0] : event;
      const at = inBoard(point.clientX, point.clientY);
      const forward = fromHandle.type === 'source';
      if (toNode && toHandle?.id) {
        const ends = [{ node: fromNode.id, port: fromHandle.id }, { node: toNode.id, port: toHandle.id }];
        const [source, target] = forward ? ends : ends.reverse();
        const refused = wiring.refuse({ source: source.node, sourcePort: source.port, target: target.node, targetPort: target.port });
        setOffer(null);
        setRefusal(refused && { refusal: refused, at });
      } else if (!toNode) {
        setRefusal(null);
        setOffer({ open: { node: fromNode.id, port: fromHandle.id, side: forward ? 'output' : 'input' }, at, drop: flow.screenToFlowPosition({ x: point.clientX, y: point.clientY }) });
      }
    },
    [wiring, flow, inBoard],
  );

  const connect = useCallback(
    (link: { source: string; sourcePort: string; target: string; targetPort: string }) => {
      setRefusal(null);
      const source = nodes.find((node) => node.id === link.source);
      const type = source ? graph.outputType(source.data.spec.type, link.sourcePort) : '';
      setEdges(wiring.withLines([graph.edge(link.source, link.sourcePort, link.target, link.targetPort, type)]));
    },
    [nodes, graph, wiring, setEdges],
  );
  const onConnect = useCallback(
    (connection: Connection) => connect({ source: connection.source, sourcePort: connection.sourceHandle ?? '', target: connection.target, targetPort: connection.targetHandle ?? '' }),
    [connect],
  );

  const template = TEMPLATES[nodes.some((node) => node.data.spec.type === 'schema_check') ? 1 : 0];
  const values = useSavedValues(template.key, project?.slug);

  /** Puts nodes and lines on the canvas; the columns stay tidy until the user moves a node. */
  const show = useCallback(
    (nextNodes: StudioNode[], nextEdges: StudioEdge[], free = own) => {
      setNodes(free ? nextNodes : WorkflowGraph.align(nextNodes, nextEdges));
      setEdges(nextEdges);
      setOffer(null);
      setRefusal(null);
      setShelf(null);
      if (!free) frame(new WorkflowPlan(usable, nextNodes, nextEdges).missing() !== null);
    },
    [own, usable, setNodes, setEdges, frame],
  );

  /** Adds one node with every clear line; ``drop`` is a place that the user chose. */
  const add = useCallback(
    (type: string, open?: OpenPort, drop?: Point) => {
      const from = open && nodes.find((node) => node.id === open.node);
      const right = Math.max(-COLUMN, ...nodes.map((node) => node.position.x)) + COLUMN;
      const at = drop ?? (from ? { x: from.position.x + (open.side === 'output' ? COLUMN : -COLUMN), y: from.position.y } : { x: right, y: 0 });
      while (!drop && nodes.some((node) => Math.abs(node.position.x - at.x) < NODE_WIDTH && Math.abs(node.position.y - at.y) < nodeHeight(node.data.spec))) at.y += 40;
      const node = { ...graph.createNode(type, at, new Set(nodes.map((item) => item.id))), selected: true };
      // The new node becomes the selection, so the panel shows its form.
      const lines = new Map([...wiring.connect(node, open), ...wiring.feed(node)].map((edge) => [edge.id, edge]));
      if (drop) setOwn(true);
      const all = wiring.withLines([...lines.values()]);
      show(values.fill([...nodes.map((item) => ({ ...item, selected: false })), node], all), all, own || Boolean(drop));
      setSelected(node.id);
    },
    [graph, nodes, wiring, own, show, values],
  );

  /** Puts a node between two ports of different types. */
  const bridge = useCallback(
    (type: string, { link }: Refusal) => {
      const ends = [link.source, link.target].map((id) => nodes.find((node) => node.id === id)?.position ?? { x: 0, y: 0 });
      const node = graph.createNode(type, { x: (ends[0].x + ends[1].x) / 2, y: Math.max(ends[0].y, ends[1].y) + 210 }, new Set(nodes.map((item) => item.id)));
      const lines = [...wiring.connect(node, { node: link.source, port: link.sourcePort, side: 'output' }, link.target), ...wiring.connect(node, { node: link.target, port: link.targetPort, side: 'input' })];
      show([...nodes, node], wiring.withLines(lines));
    },
    [graph, nodes, wiring, show],
  );

  const tidy = useCallback(() => {
    setOwn(false);
    setNodes((current) => WorkflowGraph.align(current, edges));
    frame(new WorkflowPlan(usable, nodes, edges).missing() !== null);
  }, [usable, nodes, edges, frame, setNodes]);

  /** Adds every node of a template that is not on the canvas, with its lines. */
  const complete = useCallback(
    (template: Template) => {
      let placed: StudioNode[] = nodes.map((node) => ({ ...node, selected: false }));
      let lines = edges;
      for (const type of template.types) {
        if (placed.some((node) => node.data.spec.type === type)) continue;
        const node = graph.createNode(type, { x: 0, y: placed.length * 40 }, new Set(placed.map((item) => item.id)));
        const now = new Wiring(graph, usable, placed, lines);
        lines = now.withLines([...new Map([...now.connect(node), ...now.feed(node)].map((edge) => [edge.id, edge])).values()]);
        placed = [...placed, node];
      }
      setOwn(false);
      show(values.fill(placed, lines), lines, false);
    },
    [nodes, edges, graph, usable, show, values],
  );

  // "Open as Studio node" on a lab page links here with ?add=<node type>.
  const addParam = params.get('add');
  const added = useRef<string | null>(null);
  useEffect(() => {
    if (!addParam || readOnly || added.current === addParam) return;
    added.current = addParam;
    if (specs.some((spec) => spec.type === addParam)) add(addParam);
    else toast(t('Unknown node type: {0}.', addParam), 'error');
    setParams(
      (current) => {
        current.delete('add');
        return current;
      },
      { replace: true },
    );
  }, [addParam, readOnly, specs, add, toast, setParams]);

  // Stable, because the canvas calls it again when the function changes.
  const onSelectionChange = useCallback(({ nodes: picked }: { nodes: StudioNode[] }) => {
    setSelected(picked[0]?.id ?? null);
    setChosen((current) => (current.length === picked.length && picked.every((node, index) => node.id === current[index]) ? current : picked.map((node) => node.id)));
  }, []);

  const onDrop = (event: DragEvent) => {
    event.preventDefault();
    const type = event.dataTransfer.getData(DRAG_TYPE);
    if (type) add(type, undefined, flow.screenToFlowPosition({ x: event.clientX, y: event.clientY }));
  };

  const start = useStartRun();
  // The workflow of the last run: after a change its answers do not fit.
  const [ran, setRan] = useState<string | null>(null);
  const run = () => {
    setRan(workflowJson);
    start.mutate(
      { workflow, versionId: saved && !unsaved ? saved.versionId : null },
      {
        onSuccess: (accepted) => setRunId(accepted.run_id),
        onError: (error) => toast(error.message, 'error'),
      },
    );
  };

  const savedWorkflows = useSavedWorkflows();
  const saveWorkflow = useSaveWorkflow();
  const save = (note: string) => {
    // Same name: a new version of that workflow; a new name: a new workflow.
    const id = saved?.name === name ? saved.id : (savedWorkflows.data?.find((item) => item.name === name)?.id ?? null);
    saveWorkflow.mutate(
      { id, workflow, layout: positions, note },
      {
        onSuccess: ({ workflowId, version }) => {
          setSaving(false);
          setSaved({ id: workflowId, name, number: version.number, versionId: version.id });
          setBaseline(workflowJson);
          openedVersion.current = `${workflowId}@${version.number}`;
          setRunId(null);
          setParams({ workflow: String(workflowId), version: String(version.number) }, { replace: true });
          toast(version.created ? t('{0} v{1} saved.', name, version.number) : t('No change: {0} v{1} is the same workflow.', name, version.number));
        },
        onError: (error) => toast(error.message, 'error'),
      },
    );
  };
  const openSaved = (id: number, number: number) => {
    setRunId(null);
    setOrigin(null);
    setParams({ workflow: String(id), version: String(number) });
  };

  /** Opens the gate of an agent version or a suite, with its values. */
  const begin = (started: Draft['workflow'], from: string, agent?: string) => {
    load(started.name, started);
    setOrigin({ from, agent, values: Object.fromEntries(started.nodes.map((node) => [node.id, node.config ?? {}])) });
  };
  /** Where a value of the selected node comes from. */
  const sourceOf = (field: string): string | undefined => {
    if (!selectedNode) return undefined;
    const same = (other: unknown) => other !== undefined && JSON.stringify(other) === JSON.stringify(selectedNode.data.config[field]);
    if (origin && same(origin.values[selectedNode.id]?.[field])) return t('from {0}', origin.from);
    return same(SchemaDefaults.of(selectedNode.data.spec.config_schema)[field]) ? t('default') : undefined;
  };

  const exportYaml = () => {
    const url = URL.createObjectURL(new Blob([WorkflowGraph.toYaml(workflow)], { type: 'application/yaml' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `${workflow.name}.workflow.yaml`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const importYaml = async (file: File) => {
    try {
      const imported = WorkflowGraph.fromYaml(await file.text());
      setParams({});
      setRunId(null);
      setSaved(null);
      setBaseline(null);
      setOrigin(null);
      load(imported.name, imported);
    } catch (error) {
      toast(error instanceof Error ? error.message : t('The file could not be read.'), 'error');
    }
  };

  /** The graph of a run as a new, unsaved workflow. */
  const editCopy = () => {
    loaded.current = true;
    setSaved(null);
    setBaseline(null);
    setOrigin(null);
    setRunId(null);
    setNodes((current) => current.map((node) => ({ ...node, data: { ...node.data, status: undefined, result: undefined } })));
    setParams({});
  };

  const clear = () => {
    setParams({});
    setRunId(null);
    setNodes([]);
    setEdges([]);
    setName('workflow');
    setSelected(null);
    setSaved(null);
    setBaseline(null);
    setOrigin(null);
    openedVersion.current = null;
    history.current.reset();
    setBlank(false);
    setOwn(false);
  };

  const selectedNode = nodes.find((node) => node.id === selected);
  const running = Boolean(runId) && !progress.finished && nodeRuns.data?.status !== 'succeeded' && nodeRuns.data?.status !== 'failed' && nodeRuns.data?.status !== 'stopped' && nodeRuns.data?.status !== 'paused';
  const paused = Boolean(runId) && nodeRuns.data?.status === 'paused';
  const canRun = useCanWrite('run.create');
  const plan = useMemo(() => new WorkflowPlan(usable, nodes, edges), [usable, nodes, edges]);
  const missing = plan.missing();
  const ready = nodes.length > 0 && !missing;
  const verdict = verdictOf(nodeRuns.data?.nodes);
  // The model was asked at least once: by a run of this workflow, or by a gate of the agent that it comes from.
  const earlier = useRuns(saved?.id ?? null, 0, 1);
  const versions = (fleet.data ?? []).filter((entry) => origin?.agent === `${entry.project}/${entry.agent}` || (runParam !== null && entry.gate?.run_id === runParam));
  const tried = nodeRuns.data?.status === 'succeeded' || versions.some((entry) => entry.gate) || (saved !== null && earlier.data?.runs[0]?.status === 'succeeded');
  const live = versions.some((entry) => entry.stage === 'production');
  const missingLink = runParam ? linkedRun.error : workflowParam ? savedVersion.error : null;
  const starting = nodes.length === 0 && !blank && !readOnly;
  const unused = plan.unused();
  const cards = nodes.map((node) => (Boolean(node.data.unused) === unused.has(node.id) ? node : { ...node, data: { ...node.data, unused: unused.has(node.id) } }));
  const waiting = wiring.waiting();
  const suggestFor = chosen.length > 1 ? undefined : selectedNode && (unused.has(selectedNode.id) || !waiting) ? selectedNode : waiting;
  // A whole workflow still takes more checks: they read the answers.
  const extra = suggestFor ?? (ready && chosen.length === 0 && !verdict ? nodes.find((node) => node.data.spec.category === 'generate') : undefined);
  const next = extra && !starting && !running ? choices(wiring, extra, nodes, add, connect) : [];
  const ghost = !readOnly && !running && !starting && missing && !wiring.suggestions().length ? { spec: missing.spec, at: placeOf(missing, nodes), add: () => add(missing.spec.type, missing.open) } : null;
  const gateNode = nodes.find((node) => node.data.spec.type === 'gate');
  const canStart = canRun && !readOnly && !paused && nodes.length > 0 && !missing && Boolean(validation.data?.valid);
  const suggested = readOnly || running || starting ? [] : wiring.suggestions();
  const accept = (lines: StudioEdge[]) => setEdges(wiring.withLines(lines));
  const removeChosen = () => {
    const gone = new Set(chosen.length > 1 ? chosen : [selected]);
    setNodes((current) => current.filter((node) => !gone.has(node.id)));
    setEdges((current) => current.filter((edge) => !gone.has(edge.source) && !gone.has(edge.target)));
    setSelected(null);
    setChosen([]);
  };
  const alignChosen = (axis: 'x' | 'y') => {
    setOwn(true);
    setNodes((current) => {
      const line = Math.min(...current.filter((node) => chosen.includes(node.id)).map((node) => node.position[axis]));
      return current.map((node) => (chosen.includes(node.id) ? { ...node, position: { ...node.position, [axis]: line } } : node));
    });
  };
  /** Copies the selection with the lines between its nodes. */
  const duplicateChosen = () => {
    const taken = new Set(nodes.map((node) => node.id));
    const names = new Map<string, string>();
    const copies = nodes
      .filter((node) => chosen.includes(node.id))
      .map((node) => {
        const copy = graph.createNode(node.data.spec.type, { x: node.position.x + 40, y: node.position.y + 40 }, taken);
        taken.add(copy.id);
        names.set(node.id, copy.id);
        return { ...copy, selected: true, data: { ...copy.data, config: structuredClone(node.data.config) } };
      });
    const lines = edges
      .filter((edge) => names.has(edge.source) && names.has(edge.target))
      .map((edge) => graph.edge(names.get(edge.source)!, edge.sourceHandle ?? '', names.get(edge.target)!, edge.targetHandle ?? '', edge.data?.portType ?? ''));
    setOwn(true);
    setNodes([...nodes.map((node) => ({ ...node, selected: false })), ...copies]);
    setEdges([...edges, ...lines]);
  };
  const runButton = (className: string) => (
    <Button variant="primary" className={className} onClick={run} busy={start.isPending}>
      <Play aria-hidden className="size-4" /> {t('Run')}
    </Button>
  );

  /** What to do now, for the panel when no node is selected. */
  const nextStep = (): { hint: { title: string; why: string }; action?: ReactNode } | undefined => {
    if (readOnly) return undefined;
    if (starting) return { hint: { title: t('Choose a start'), why: t('It brings the nodes, the lines and the values.') } };
    if (paused) return { hint: { title: t('The run is paused'), why: t('Resume goes on with the same run and asks only for the answers that miss. Stop ends it.') } };
    if (running) return { hint: { title: t('It runs now'), why: t('Each node shows its result when it is done.') } };
    if (suggested.length > 0) {
      return {
        hint: { title: suggested.length === 1 ? t('Connect 1 line') : t('Connect {0} lines', suggested.length), why: t('The dashed lines have one possible place.') },
        action: (
          <Button variant="primary" onClick={() => accept(suggested)}>
            <Cable aria-hidden className="size-4" /> {t('Connect {0}', suggested.length)}
          </Button>
        ),
      };
    }
    if (missing) {
      return {
        hint: missing,
        action: (
          <Button onClick={() => complete(template)}>
            <Sparkles aria-hidden className="size-4" /> {t('Finish it')}
          </Button>
        ),
      };
    }
    if (nodeRuns.data?.can_continue && ran === workflowJson) return { hint: { title: t('The run stopped'), why: t('A new run can take over its answers and ask only for the rest. Run asks for all answers again.') } };
    if (verdict) return { hint: { title: t('The gate says {0}', verdict), why: t('Each node shows what it gave. Select one for its settings.') } };
    return { hint: { title: t('Ready to run'), why: t('The run asks the model each row, and the gate decides.') } };
  };
  const step = nextStep();
  const insideNode = nodes.find((node) => node.id === inside);

  return (
    <div className="mx-auto flex w-full max-w-[1440px] flex-col gap-4 px-4 py-6 sm:px-6">
      <StudioHeader
        name={name}
        project={project?.slug ?? ''}
        readOnly={readOnly}
        nodes={nodes.length}
        lines={edges.length}
        onName={setName}
        onNew={clear}
        onOpen={openSaved}
        onImport={(file) => void importYaml(file)}
        onExport={exportYaml}
        onSave={canRun && !readOnly && !saving ? () => setSaving(true) : undefined}
        note={
          <>
            {readOnly && <span>{t('Read-only: the graph of a run.')}</span>}
            {readOnly && runParam && access?.can('version.create') && (
              <Link to={`/runs/${runParam}/version`} className="text-link hover:underline">
                {t('Create a version from this run')}
              </Link>
            )}
            {!readOnly && saved && <VersionSwitch saved={saved} onOpen={openSaved} />}
            {!readOnly && saved && !unsaved && <span>v{saved.number} {t('· saved')}</span>}
            {!readOnly && unsaved && <span className="rounded-full bg-run-bg px-2.5 py-0.5 text-xs text-run">{t('Unsaved changes')}</span>}
          </>
        }
      />
      {canRun && !readOnly && saving && (
        <div className="eb-pop flex flex-wrap justify-end">
          <SaveForm busy={saveWorkflow.isPending} onSave={save} onCancel={() => setSaving(false)} />
        </div>
      )}
      {missingLink && <ErrorState error={missingLink} />}
      <StudioStateBar name={name} state={stateOf(missing, validation.data, nodes.length, running ? 'running' : nodeRuns.data?.status, verdict, saved, origin, suggested.length)} tried={tried} ready={ready} passed={verdict === 'PASS'} live={live}>
        {!starting && <TokensLeft project={project?.slug} />}
        {(running || paused) && nodeRuns.data && <RunControls runId={nodeRuns.data.id} project={nodeRuns.data.project ?? ''} status={nodeRuns.data.status} stopLabel={t('Stop the run')} />}
        {!running && !paused && nodeRuns.data?.can_continue && (readOnly || ran === workflowJson) && (
          <ContinueRunButton
            runId={nodeRuns.data.id}
            project={nodeRuns.data.project ?? ''}
            onContinue={(next) => (readOnly ? setParams({ run: next }) : setRunId(next))}
          />
        )}
        {readOnly && canRun && !running && !paused && nodes.length > 0 && (
          <Button className="min-h-[38px]" onClick={editCopy} title={t('Opens the same nodes as a workflow that you can change and run.')}>
            <Copy aria-hidden className="size-4" /> {t('Edit and run')}
          </Button>
        )}
        {canRun && !readOnly && !running && !paused && !starting && (
          <Button variant={nodeRuns.data?.can_continue && ran === workflowJson ? 'secondary' : 'primary'} className="min-h-[38px]" onClick={run} busy={start.isPending} disabled={!canStart} title={canStart ? undefined : (missing?.title ?? validation.data?.issues[0]?.message)}>
            <Play aria-hidden className="size-4" /> {t('Run')}
          </Button>
        )}
      </StudioStateBar>
      <div className="flex flex-wrap items-stretch gap-3.5">
        <div className="flex min-w-0 flex-[999_1_640px] flex-col gap-3">
          <div
            ref={board}
            className="relative h-[clamp(500px,calc(100vh-330px),760px)] overflow-hidden rounded-[14px] border border-line bg-surface"
            onDragOver={(event) => event.preventDefault()}
            onDrop={onDrop}
          >
            <ReactFlow<StudioNode, StudioEdge>
              nodes={cards}
              edges={suggested.length ? [...edges, ...suggested.map(asSuggestion)] : edges}
              nodeTypes={NODE_TYPES}
              onNodesChange={onNodesChange}
              onEdgesChange={onEdgesChange}
              onNodeDragStop={() => setOwn(true)}
              onConnect={onConnect}
              isValidConnection={isValidConnection}
              onConnectStart={() => {
                setRefusal(null);
                setOffer(null);
              }}
              onConnectEnd={readOnly ? undefined : onConnectEnd}
              onPaneClick={() => {
                setRefusal(null);
                setOffer(null);
                setShelf(null);
              }}
              onSelectionChange={onSelectionChange}
              connectionRadius={36}
              selectionOnDrag={!readOnly}
              panOnDrag={readOnly ? true : [1, 2]}
              selectionKeyCode={null}
              multiSelectionKeyCode={['Shift', 'Meta', 'Control']}
              selectionMode={SelectionMode.Partial}
              nodesConnectable={!readOnly}
              nodesDraggable
              onNodeDoubleClick={(_, node) => nodeRuns.data && setInside(node.id)}
              zoomOnDoubleClick={false}
              deleteKeyCode={readOnly ? null : ['Backspace', 'Delete']}
              colorMode={theme}
              className="[--xy-background-color:transparent]"
              proOptions={{ hideAttribution: true }}
            >
              <Background variant={BackgroundVariant.Dots} gap={20} size={1.2} color="var(--eb-line-strong)" />
              <Controls showInteractive={false} position="top-right" style={{ top: 42 }} fitViewOptions={VIEW} />
              {!readOnly && !running && chosen.length < 2 && selectedNode && (
                <LineButtons kind="cut" lines={edges.filter((edge) => edge.source === selectedNode.id || edge.target === selectedNode.id)} nodes={nodes} onPick={({ id }) => setEdges((current) => current.filter((edge) => edge.id !== id))} />
              )}
              {suggested.length > 0 && <LineButtons kind="accept" lines={suggested} nodes={nodes} onPick={(line) => accept([line])} />}
              {ghost && <NextNodeGhost spec={ghost.spec} at={ghost.at} onAdd={ghost.add} />}
              {canStart && !running && ready && gateNode && (
                <OnCanvas at={{ x: gateNode.position.x, y: gateNode.position.y + nodeHeight(gateNode.data.spec) + 8 }}>
                  <div style={{ width: NODE_WIDTH }}>{runButton('eb-beckon min-h-[38px] w-full')}</div>
                </OnCanvas>
              )}
            </ReactFlow>
            <div role="group" aria-label={t('Stages')} className="absolute inset-x-0 top-0 z-10 grid h-[42px] grid-cols-4 border-b border-line bg-glass">
              {plan.stages().map((stage) => (
                <button
                  key={stage.key}
                  type="button"
                  disabled={readOnly}
                  onClick={() => setShelf(stage.key)}
                  className={cn('flex items-center justify-center gap-2 text-[13px] font-semibold', stage.state === 'done' ? 'text-pass' : stage.state === 'now' ? 'text-link' : 'text-ink-muted')}
                >
                  <span aria-hidden>{stage.state === 'done' ? '✓' : stage.state === 'now' ? '●' : '○'}</span>
                  {stage.name}
                </button>
              ))}
            </div>
            {starting && (
              <StartFrom
                specs={usable}
                latest={savedWorkflows.data?.[0]}
                values={values}
                onStart={begin}
                onOpen={openSaved}
                onBlank={() => {
                  setBlank(true);
                  frame(true);
                }}
              />
            )}
            {!readOnly && !starting && (
              <div role="toolbar" aria-label={t('Canvas')} className="absolute bottom-4 left-4 z-10 flex max-w-[calc(100%-2rem)] flex-wrap gap-1 rounded-xl border border-line-strong bg-pop p-[5px]">
                <button type="button" aria-expanded={shelf !== null} onClick={() => setShelf(shelf ? null : missing ? stageOf(missing.spec) : 'check')} className={cn(TOOL, 'bg-chip px-3.5 font-semibold text-chip-ink')}>
                  <Plus aria-hidden className="size-4" /> {t('Node')}
                </button>
                <button type="button" onClick={tidy} disabled={nodes.length < 2} className={TOOL} title={t('Put the nodes in order, left to right')}>
                  <LayoutGrid aria-hidden className="size-4" /> {t('Tidy up')}
                </button>
                <button type="button" onClick={undo} disabled={!history.current.canUndo} className={TOOL} title={t('Undo (Ctrl+Z)')}>
                  <Undo2 aria-hidden className="size-4" /> {t('Undo')}
                </button>
                <button type="button" onClick={redo} disabled={!history.current.canRedo} className={TOOL} aria-label={t('Redo')} title={t('Redo (Ctrl+Shift+Z or Ctrl+Y)')}>
                  <Redo2 aria-hidden className="size-4" />
                </button>
                {suggested.length > 0 && (
                  <button type="button" onClick={() => accept(suggested)} className={cn(TOOL, 'text-link')} title={t('Make the dashed lines real')}>
                    <Cable aria-hidden className="size-4" /> {t('Connect {0}', suggested.length)}
                  </button>
                )}
                {missing && (
                  <button type="button" onClick={() => complete(template)} className={cn(TOOL, 'text-link')} title={t('Add the nodes that are missing up to the verdict')}>
                    <Sparkles aria-hidden className="size-4" /> {t('Finish it')}
                  </button>
                )}
              </div>
            )}
            {!readOnly && chosen.length > 1 && (
              <div role="toolbar" aria-label={t('Selection')} className="eb-pop absolute right-4 bottom-4 z-10 flex items-center gap-1.5 rounded-xl border border-line-strong bg-pop py-1.5 pr-2 pl-3.5 text-[13px]">
                <span className="mr-1.5 font-semibold text-link">{t('{0} selected', chosen.length)}</span>
                <button type="button" className={TOOL} onClick={() => alignChosen('x')}>
                  <AlignStartVertical aria-hidden className="size-4" /> {t('Align left')}
                </button>
                <button type="button" className={TOOL} onClick={() => alignChosen('y')}>
                  <AlignStartHorizontal aria-hidden className="size-4" /> {t('Align top')}
                </button>
                <button type="button" className={TOOL} onClick={duplicateChosen}>
                  <Copy aria-hidden className="size-4" /> {t('Duplicate')}
                </button>
                <button type="button" className={cn(TOOL, 'text-fail')} onClick={removeChosen}>
                  <Trash2 aria-hidden className="size-4" /> {t('Delete')}
                </button>
              </div>
            )}
            {shelf && <NodeShelf specs={specs} stage={shelf} onStage={setShelf} wanted={missing?.spec.type} onAdd={(type) => add(type, missing?.spec.type === type ? missing.open : undefined)} onClose={() => setShelf(null)} />}
            {refusal && <RefusedLine refusal={refusal.refusal} at={refusal.at} onBridge={(spec) => bridge(spec.type, refusal.refusal)} onReplace={connect} onClose={() => setRefusal(null)} />}
            {!refusal && offer && <PortMenu port={offer.open.port} options={wiring.fits(offer.open)} at={offer.at} onPick={(spec) => add(spec.type, offer.open, offer.drop)} onClose={() => setOffer(null)} />}
          </div>
          {runId && <RunLog runId={runId} progress={progress} usage={nodeRuns.data?.usage} />}
        </div>
        <Inspector
          node={selectedNode}
          chosen={chosen.length}
          run={nodeRuns.data?.nodes.find((node) => node.node_id === selected)}
          readOnly={readOnly}
          hint={step?.hint}
          action={step?.action}
          next={next}
          saved={selectedNode ? values.for(selectedNode.data.spec.type) : []}
          using={selectedNode && values.chosen(selectedNode.data.spec.type, selectedNode.data.config)}
          source={sourceOf}
          original={origin && selectedNode ? origin.values[selectedNode.id] : undefined}
          onConfig={(config) =>
            setNodes((current) => current.map((node) => (node.id === selected ? { ...node, data: { ...node.data, config } } : node)))
          }
          onDelete={removeChosen}
          onData={nodeRuns.data && selected ? () => setInside(selected) : undefined}
        />
      </div>
      {insideNode && nodeRuns.data && <NodeDataWindow node={insideNode} runs={nodeRuns.data.nodes} lines={edges} onClose={() => setInside(null)} />}
    </div>
  );
}

const TOOL = 'inline-flex min-h-9 items-center gap-2 rounded-lg px-3 text-[13px] text-ink hover:bg-raised disabled:opacity-45';
const SHOWN = 3;

/** A line that the user can accept: dashed, and not a part of the workflow. */
function asSuggestion(edge: StudioEdge): StudioEdge {
  return { ...edge, id: `suggested ${edge.id}`, selectable: false, deletable: false, focusable: false, style: { ...edge.style, strokeWidth: 1.5, strokeDasharray: '5 5', opacity: 0.6 } };
}

/** Lines to nodes of the canvas first, then new nodes. */
function choices(wiring: Wiring, node: StudioNode, nodes: StudioNode[], add: (type: string, open?: OpenPort) => void, connect: (link: WiringLink) => void): NextChoice[] {
  const lines = wiring.links(node).map((link): NextChoice => {
    const target = nodes.find((item) => item.id === link.target)!;
    const alone = nodes.filter((item) => item.data.spec.type === target.data.spec.type).length === 1;
    return { key: `${link.sourcePort}-${link.target}-${link.targetPort}`, label: t('Connect to {0}', alone ? target.data.spec.title : target.id), spec: target.data.spec, line: true, onPick: () => connect(link) };
  });
  const added = wiring.next(node).map(({ spec, open }): NextChoice => ({ key: spec.type, label: spec.title, spec, onPick: () => add(spec.type, open) }));
  return [...lines, ...added].slice(0, Math.max(SHOWN, lines.length));
}

/** The verdict that the gate node of a run recorded. */
function verdictOf(nodes: NodeRun[] | undefined): string | null {
  const output = nodes?.find((node) => node.node_type === 'gate')?.outputs?.verdict;
  const verdict = output && typeof output === 'object' ? (output as { verdict?: unknown }).verdict : output;
  return typeof verdict === 'string' ? verdict.replaceAll('_', ' ') : null;
}

/** Where the missing node will stand: left of an open input, else on the right. */
function placeOf(step: MissingStep, nodes: StudioNode[]): Point {
  if (nodes.length === 0) return { x: 0, y: 0 };
  const waits = step.open && nodes.find((node) => node.id === step.open!.node);
  const data = stageOf(step.spec) === 'data';
  const middle = nodes.reduce((sum, node) => sum + node.position.y + nodeHeight(node.data.spec) / 2, 0) / nodes.length;
  const at = {
    x: waits ? waits.position.x - COLUMN : data ? Math.min(...nodes.map((node) => node.position.x)) : Math.max(...nodes.map((node) => node.position.x)) + COLUMN,
    y: waits ? waits.position.y : middle - nodeHeight(step.spec) / 2,
  };
  while (nodes.some((node) => Math.abs(node.position.x - at.x) < NODE_WIDTH + 16 && at.y < node.position.y + nodeHeight(node.data.spec) + 12 && at.y + nodeHeight(step.spec) + 12 > node.position.y)) at.y += 14;
  return at;
}

/** The state of the workflow in one or two words, and why. */
function stateOf(missing: MissingStep | null, result: ValidationResult | undefined, nodes: number, run: string | undefined, verdict: string | null, saved: SavedRef | null, origin: Origin | null, open: number): StudioState {
  const from = saved ? t('from {0} v{1}', saved.name, saved.number) : origin ? t('from {0}', origin.from) : '';
  if (nodes === 0) return { text: t('EMPTY'), tone: 'none', line: t('choose a start') };
  if (run === 'running') return { text: t('RUNNING'), tone: 'wait', line: from };
  if (run === 'paused') return { text: t('PAUSED'), tone: 'none', line: from };
  if (missing && open > 0) return { text: t('NOT CONNECTED'), tone: 'wait', line: open === 1 ? t('One line is clear.') : t('{0} lines are clear.', open) };
  if (missing) return { text: missing.state, tone: 'wait', line: missing.title };
  if (result && !result.valid) return { text: t('{0} TO FIX', result.issues.length), tone: 'bad', line: result.issues[0].message };
  if (run === 'failed') return { text: t('RUN FAILED'), tone: 'bad', line: from };
  if (run === 'stopped') return { text: t('STOPPED'), tone: 'none', line: from };
  if (run === 'succeeded' && verdict) return { text: verdict, tone: verdict === 'PASS' ? 'good' : verdict === 'FAIL' ? 'bad' : 'wait', line: from };
  if (run === 'succeeded') return { text: t('RUN DONE'), tone: 'good', line: from };
  return { text: result ? t('READY') : t('CHECKING'), tone: result ? 'good' : 'none', line: from };
}

/** Puts the validation issues on their nodes. */
function useIssues(result: ValidationResult | undefined, setNodes: ReturnType<typeof useNodesState<StudioNode>>[1]) {
  useEffect(() => {
    if (!result) return;
    setNodes((current) =>
      current.map((node) => {
        const issues = result.issues.filter((issue) => issue.node === node.id);
        return issues.length === node.data.issues.length && issues.every((issue, i) => issue.message === node.data.issues[i]?.message)
          ? node
          : { ...node, data: { ...node.data, issues } };
      }),
    );
  }, [result, setNodes]);
}
