import {
  addEdge,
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
import { AlignHorizontalDistributeCenter, BoxSelect, Download, FilePlus2, Hand, Play, Redo2, Save, Undo2, Upload } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState, type DragEvent } from 'react';
import { Link, useSearchParams } from 'react-router';
import { useNodeSpecs, useRun, useSavedWorkflows, useSavedWorkflowVersion, useSaveWorkflow, useStartRun, useValidation } from '../api/queries';
import { useRunEvents } from '../api/runEvents';
import type { NodeDescription, ValidationResult } from '../api/types';
import { useAccess } from '../auth/session';
import { useCanWrite } from '../projects/ProjectContext';
import { Button, ErrorState, Spinner, useToast } from '../components/ui';
import { cn } from '../lib/utils';
import { StopRunButton } from '../runs/StopRunButton';
import { useInstalledLabs } from '../labs/installed';
import { EmptyCanvas, NextNodes, RefusedLine } from '../studio/CanvasHints';
import { Inspector } from '../studio/Inspector';
import type { StudioEdge, StudioNode } from '../studio/model';
import { DRAG_TYPE, NodeMenu } from '../studio/Palette';
import { useTheme } from '../theme/theme';
import { RunLog } from '../studio/RunLog';
import { OpenWorkflow, SaveForm, VersionSwitch, type SavedRef } from '../studio/SavedWorkflows';
import { StudioNodeCard } from '../studio/StudioNodeCard';
import { UndoHistory } from '../studio/UndoHistory';
import { useDebounced } from '../studio/useDebounced';
import { Wiring, type OpenPort, type Refusal } from '../studio/Wiring';
import { WorkflowGraph } from '../studio/WorkflowGraph';
import { t } from '../i18n';

const NODE_TYPES = { studio: StudioNodeCard };
/** The node types of "Start with a gate", in the order they are added. */
const STARTER = ['dataset_loader', 'model_ref', 'prompt_template', 'generate', 'match_scorer', 'latency_profile', 'gate', 'report'];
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
  const [saving, setSaving] = useState(false);
  // Set before a load: the next workflow becomes the saved baseline.
  const takeBaseline = useRef(false);
  const openedVersion = useRef<string | null>(null);
  const history = useRef(new UndoHistory());
  const [, setHistoryTick] = useState(0);
  const labs = useInstalledLabs();
  const usable = useMemo(() => specs.filter((spec) => labs.isInstalled(spec.lab)), [specs, labs]);
  const [chosen, setChosen] = useState<string[]>([]);
  const [boxSelect, setBoxSelect] = useState(false);
  const [refusal, setRefusal] = useState<Refusal | null>(null);
  const [offer, setOffer] = useState<{ open: OpenPort; at: { x: number; y: number } } | null>(null);

  const place = useCallback(
    (workflow: Draft['workflow'], positions?: Positions) => {
      const result = graph.fromWorkflow(workflow);
      setNodes(result.nodes.map((node) => (positions?.[node.id] ? { ...node, position: positions[node.id] } : node)));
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
      window.setTimeout(() => flow.fitView({ padding: 0.2, maxZoom: 1 }), 50);
    },
    [place, flow, toast],
  );

  // A run from the URL (e.g. a gate run) opens read-only with its graph.
  const linkedRun = useRun(runParam);
  useEffect(() => {
    if (runParam && linkedRun.data) {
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
    window.localStorage.setItem(DRAFT_KEY, JSON.stringify({ name, workflow, positions, saved, baseline } satisfies Draft));
  }, [readOnly, name, workflow, positions, saved, baseline]);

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
      if (!action || UndoHistory.inTextField(event.target)) return;
      event.preventDefault();
      if (action === 'undo') undo();
      else redo();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [readOnly, undo, redo]);

  const checked = useDebounced(workflow, 400);
  const validation = useValidation(checked, checked.nodes.length > 0);
  useIssues(validation.data, setNodes);

  const nodeRuns = useRun(runId);
  const progress = useRunEvents(runId, () => void nodeRuns.refetch());
  useEffect(() => {
    if (!runId) return;
    const recorded = Object.fromEntries((nodeRuns.data?.nodes ?? []).map((node) => [node.node_id, node.status]));
    const statuses = { ...recorded, ...progress.nodes };
    setNodes((current) => current.map((node) => ({ ...node, data: { ...node.data, status: statuses[node.id] } })));
  }, [runId, progress.nodes, nodeRuns.data, setNodes]);

  const wiring = useMemo(() => new Wiring(graph, usable, nodes, edges), [graph, usable, nodes, edges]);
  const isValidConnection: IsValidConnection<StudioEdge> = useCallback(
    (connection) => wiring.refuse({ source: connection.source, sourcePort: connection.sourceHandle ?? '', target: connection.target, targetPort: connection.targetHandle ?? '' }) === null,
    [wiring],
  );

  // A line that ends on a wrong port tells why; one that ends on the empty
  // canvas offers the nodes that fit there.
  const onConnectEnd: OnConnectEnd = useCallback(
    (event, state) => {
      const { fromNode, fromHandle, toNode, toHandle } = state;
      if (state.isValid || !fromNode || !fromHandle?.id) return;
      const forward = fromHandle.type === 'source';
      if (toNode && toHandle?.id) {
        const ends = [{ node: fromNode.id, port: fromHandle.id }, { node: toNode.id, port: toHandle.id }];
        const [source, target] = forward ? ends : ends.reverse();
        setOffer(null);
        setRefusal(wiring.refuse({ source: source.node, sourcePort: source.port, target: target.node, targetPort: target.port }));
      } else if (!toNode) {
        const point = 'changedTouches' in event ? event.changedTouches[0] : event;
        setRefusal(null);
        setOffer({ open: { node: fromNode.id, port: fromHandle.id, side: forward ? 'output' : 'input' }, at: flow.screenToFlowPosition({ x: point.clientX, y: point.clientY }) });
      }
    },
    [wiring, flow],
  );

  const onConnect = useCallback(
    (connection: Connection) => {
      setRefusal(null);
      const source = nodes.find((node) => node.id === connection.source);
      const type = source ? graph.outputType(source.data.spec.type, connection.sourceHandle ?? '') : '';
      const edge = graph.edge(connection.source, connection.sourceHandle ?? '', connection.target, connection.targetHandle ?? '', type);
      setEdges((current) => addEdge(edge, current));
    },
    [nodes, graph, setEdges],
  );

  const add = useCallback(
    (type: string, position?: { x: number; y: number }) => {
      const at = position ?? flow.screenToFlowPosition({ x: window.innerWidth / 2, y: window.innerHeight / 2 });
      const node = { ...graph.createNode(type, at, new Set(nodes.map((item) => item.id))), selected: true };
      // The new node becomes the selection, so the inspector shows its form.
      setNodes((current) => [...current.map((item) => ({ ...item, selected: false })), node]);
      setSelected(node.id);
    },
    [flow, graph, nodes, setNodes],
  );

  /** Adds a node next to a port and draws its lines. */
  const addAt = useCallback(
    (type: string, open: OpenPort, position?: { x: number; y: number }) => {
      const from = nodes.find((node) => node.id === open.node);
      const beside = { x: (from?.position.x ?? 0) + (open.side === 'output' ? 300 : -300), y: from?.position.y ?? 0 };
      while (!position && nodes.some((node) => Math.abs(node.position.x - beside.x) < 240 && Math.abs(node.position.y - beside.y) < 180)) beside.y += 210;
      const node = { ...graph.createNode(type, position ?? beside, new Set(nodes.map((item) => item.id))), selected: true };
      setNodes((current) => [...current.map((item) => ({ ...item, selected: false })), node]);
      setEdges(wiring.withLines(wiring.connect(node, open)));
      setSelected(node.id);
      setOffer(null);
    },
    [graph, nodes, wiring, setNodes, setEdges],
  );

  /** Puts a node between two ports of different types. */
  const bridge = useCallback(
    (type: string, { link }: Refusal) => {
      const ends = [link.source, link.target].map((id) => nodes.find((node) => node.id === id)?.position ?? { x: 0, y: 0 });
      const node = graph.createNode(type, { x: (ends[0].x + ends[1].x) / 2, y: Math.max(ends[0].y, ends[1].y) + 210 }, new Set(nodes.map((item) => item.id)));
      const lines = [...wiring.connect(node, { node: link.source, port: link.sourcePort, side: 'output' }, link.target), ...wiring.connect(node, { node: link.target, port: link.targetPort, side: 'input' })];
      setNodes((current) => [...current, node]);
      setEdges(wiring.withLines(lines));
      setRefusal(null);
    },
    [graph, nodes, wiring, setNodes, setEdges],
  );

  const align = useCallback(() => {
    setNodes((current) => WorkflowGraph.align(current, edges));
    window.setTimeout(() => flow.fitView({ padding: 0.2, maxZoom: 1, duration: 250 }), 50);
  }, [edges, flow, setNodes]);

  /** A whole gate on the empty canvas: rows, answers, checks, verdict. */
  const startGate = useCallback(() => {
    const placed: StudioNode[] = [];
    const lines: StudioEdge[] = [];
    for (const type of STARTER) {
      const node = graph.createNode(type, { x: 0, y: placed.length * 210 }, new Set(placed.map((item) => item.id)));
      lines.push(...new Wiring(graph, usable, placed, lines).connect(node));
      placed.push(node);
    }
    setNodes(WorkflowGraph.align(placed, lines));
    setEdges(lines);
    window.setTimeout(() => flow.fitView({ padding: 0.2, maxZoom: 1 }), 50);
  }, [graph, usable, flow, setNodes, setEdges]);

  // "Open as Studio node" on a lab page links here with ?add=<node type>.
  const addParam = params.get('add');
  const added = useRef<string | null>(null);
  useEffect(() => {
    if (!addParam || readOnly || added.current === addParam) return;
    added.current = addParam;
    if (specs.some((spec) => spec.type === addParam)) add(addParam, { x: 120, y: 120 });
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
    if (type) add(type, flow.screenToFlowPosition({ x: event.clientX, y: event.clientY }));
  };

  const start = useStartRun();
  const run = () =>
    start.mutate(
      { workflow, versionId: saved && !unsaved ? saved.versionId : null },
      {
        onSuccess: (accepted) => setRunId(accepted.run_id),
        onError: (error) => toast(error.message, 'error'),
      },
    );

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
    setParams({ workflow: String(id), version: String(number) });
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
      load(imported.name, imported);
    } catch (error) {
      toast(error instanceof Error ? error.message : t('The file could not be read.'), 'error');
    }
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
    openedVersion.current = null;
    history.current.reset();
  };

  const selectedNode = nodes.find((node) => node.id === selected);
  const running = Boolean(runId) && !progress.finished && nodeRuns.data?.status !== 'succeeded' && nodeRuns.data?.status !== 'failed' && nodeRuns.data?.status !== 'stopped';
  const canRun = useCanWrite('run.create');
  const suggestFor = chosen.length > 1 ? undefined : (selectedNode ?? wiring.waiting());
  const titleOf = (id: string) => nodes.find((node) => node.id === id)?.data.spec.title ?? id;
  const suggestions = suggestFor ? wiring.next(suggestFor) : [];

  return (
    <div className="flex h-[calc(100vh-57px)] w-full flex-col gap-3 px-3 py-3 sm:px-5">
      <header className="flex flex-wrap items-center gap-2 rounded-[14px] border border-line bg-surface px-3 py-2">
        <input
          aria-label={t('Workflow name')}
          className="w-44 rounded-md border border-transparent bg-transparent px-1 py-0.5 text-lg font-semibold text-strong hover:border-line focus:border-primary-500 focus:outline-none"
          value={name}
          readOnly={readOnly}
          onChange={(event) => setName(event.target.value)}
        />
        <ValidationChip result={validation.data} empty={nodes.length === 0} nodes={nodes.length} />
        {readOnly && <span className="text-xs text-ink-muted">{t('Read-only: the graph of a run.')}</span>}
        {readOnly && runParam && access?.can('version.create') && (
          <Link to={`/runs/${runParam}/version`} className="text-xs text-link hover:underline">
            {t('Create a version from this run')}
          </Link>
        )}
        {!readOnly && saved && <VersionSwitch saved={saved} onOpen={openSaved} />}
        {!readOnly && saved && !unsaved && <span className="rounded-md border border-line bg-surface px-2 py-0.5 text-xs text-ink-muted">v{saved.number} {t('· saved')}</span>}
        {!readOnly && unsaved && <span className="rounded-full bg-run-bg px-2.5 py-0.5 text-xs text-run">{t('Unsaved changes')}</span>}
        {!readOnly && (
          <div className="flex gap-1">
            <Button size="sm" variant="ghost" onClick={undo} disabled={!history.current.canUndo} aria-label={t('Undo')} title={t('Undo (Ctrl+Z)')}>
              <Undo2 aria-hidden className="size-4" />
            </Button>
            <Button size="sm" variant="ghost" onClick={redo} disabled={!history.current.canRedo} aria-label={t('Redo')} title={t('Redo (Ctrl+Shift+Z or Ctrl+Y)')}>
              <Redo2 aria-hidden className="size-4" />
            </Button>
            <Button
              size="sm"
              variant="ghost"
              aria-pressed={boxSelect}
              aria-label={t('Select with a box')}
              title={boxSelect ? t('Drag on the canvas to select. Click to move the canvas again.') : t('Select many nodes with a box (or hold Shift and drag)')}
              onClick={() => setBoxSelect(!boxSelect)}
            >
              {boxSelect ? <BoxSelect aria-hidden className="size-4 text-link" /> : <Hand aria-hidden className="size-4" />}
            </Button>
            <Button size="sm" variant="ghost" onClick={align} disabled={nodes.length < 2} aria-label={t('Align')} title={t('Put the nodes in order, left to right')}>
              <AlignHorizontalDistributeCenter aria-hidden className="size-4" /> <span className="hidden 2xl:inline">{t('Align')}</span>
            </Button>
          </div>
        )}
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <OpenWorkflow onOpen={openSaved} />
          <input ref={fileInput} type="file" accept=".yaml,.yml" className="hidden" aria-label={t('Import YAML file')} onChange={(event) => event.target.files?.[0] && void importYaml(event.target.files[0])} />
          <Button size="sm" variant="ghost" onClick={() => fileInput.current?.click()} aria-label={t('Import YAML')} title={t('Import YAML')}>
            <Upload aria-hidden className="size-4" /> <span className="hidden 2xl:inline">{t('Import YAML')}</span>
          </Button>
          <Button size="sm" variant="ghost" onClick={exportYaml} disabled={nodes.length === 0} aria-label={t('Export YAML')} title={t('Export YAML')}>
            <Download aria-hidden className="size-4" /> <span className="hidden 2xl:inline">{t('Export YAML')}</span>
          </Button>
          <Button size="sm" variant="ghost" onClick={clear} aria-label={t('New workflow')} title={t('New workflow')}>
            <FilePlus2 aria-hidden className="size-4" /> <span className="hidden 2xl:inline">{t('New')}</span>
          </Button>
          {!readOnly && <NodeMenu specs={specs} onAdd={(type) => add(type)} />}
          {canRun && !readOnly && saving && <SaveForm busy={saveWorkflow.isPending} onSave={save} onCancel={() => setSaving(false)} />}
          {canRun && !readOnly && !saving && (
            <Button className="min-h-[38px]" onClick={() => setSaving(true)} disabled={nodes.length === 0}>
              <Save aria-hidden className="size-4" /> {t('Save')}
            </Button>
          )}
          {running && nodeRuns.data && <StopRunButton runId={nodeRuns.data.id} project={nodeRuns.data.project ?? ''} label={t('Stop the run')} />}
          {canRun && (
            <Button variant="primary" className="min-h-[38px]" onClick={run} busy={start.isPending || running} disabled={readOnly || !validation.data?.valid || nodes.length === 0}>
              <Play aria-hidden className="size-4" /> {t('Run')}
            </Button>
          )}
        </div>
      </header>
      <div className="flex min-h-0 flex-1 gap-4">
        <div className="flex min-w-0 flex-1 flex-col gap-3">
          <div
            className="eb-enter relative min-h-0 flex-1 overflow-hidden rounded-[14px] border border-line bg-surface"
            onDragOver={(event) => event.preventDefault()}
            onDrop={onDrop}
          >
            <ReactFlow<StudioNode, StudioEdge>
              nodes={nodes}
              edges={edges}
              nodeTypes={NODE_TYPES}
              onNodesChange={onNodesChange}
              onEdgesChange={onEdgesChange}
              onConnect={onConnect}
              isValidConnection={isValidConnection}
              onConnectStart={() => {
                setRefusal(null);
                setOffer(null);
              }}
              onConnectEnd={readOnly ? undefined : onConnectEnd}
              onSelectionChange={onSelectionChange}
              selectionOnDrag={boxSelect}
              panOnDrag={boxSelect ? [1, 2] : true}
              selectionMode={SelectionMode.Partial}
              nodesConnectable={!readOnly}
              nodesDraggable
              deleteKeyCode={readOnly ? null : ['Backspace', 'Delete']}
              colorMode={theme}
              className="[--xy-background-color:transparent]"
              fitView
              fitViewOptions={{ maxZoom: 1.4, padding: 0.08 }}
              proOptions={{ hideAttribution: true }}
            >
              <Background variant={BackgroundVariant.Dots} gap={20} size={1.2} color="var(--eb-line-strong)" />
              <Controls showInteractive={false} />
            </ReactFlow>
            {nodes.length === 0 && !readOnly && <EmptyCanvas onStart={startGate} canStart={STARTER.every((type) => graph.spec(type))} />}
            {!readOnly && refusal && <RefusedLine refusal={refusal} onBridge={(spec) => bridge(spec.type, refusal)} onClose={() => setRefusal(null)} />}
            {!readOnly && !refusal && offer && (
              <NextNodes
                title={offer.open.side === 'output' ? t('Fits after {0}:', offer.open.port) : t('Fits before {0}:', offer.open.port)}
                options={wiring.fits(offer.open)}
                onAdd={(spec) => addAt(spec.type, offer.open, offer.at)}
                onClose={() => setOffer(null)}
              />
            )}
            {!readOnly && !refusal && !offer && !running && suggestFor && (
              <NextNodes
                title={t('After {0}:', suggestFor.data.spec.title)}
                options={suggestions.map((item) => item.spec)}
                links={wiring.links(suggestFor).map((link) => ({ link, label: nodes.filter((node) => node.data.spec.title === titleOf(link.target)).length > 1 ? link.target : titleOf(link.target) }))}
                onLink={(link) => onConnect({ source: link.source, sourceHandle: link.sourcePort, target: link.target, targetHandle: link.targetPort })}
                onAdd={(spec) => addAt(spec.type, suggestions.find((item) => item.spec === spec)!.open)}
              />
            )}
          </div>
          {runId && <RunLog runId={runId} progress={progress} usage={nodeRuns.data?.usage} />}
        </div>
        <Inspector
          node={selectedNode}
          chosen={chosen.length}
          run={nodeRuns.data?.nodes.find((node) => node.node_id === selected)}
          readOnly={readOnly}
          onConfig={(config) =>
            setNodes((current) => current.map((node) => (node.id === selected ? { ...node, data: { ...node.data, config } } : node)))
          }
          onDelete={() => {
            const gone = new Set(chosen.length > 1 ? chosen : [selected]);
            setNodes((current) => current.filter((node) => !gone.has(node.id)));
            setEdges((current) => current.filter((edge) => !gone.has(edge.source) && !gone.has(edge.target)));
            setSelected(null);
            setChosen([]);
          }}
        />
      </div>
    </div>
  );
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

function ValidationChip({ result, empty, nodes }: { result: ValidationResult | undefined; empty: boolean; nodes: number }) {
  if (empty) return <span className="text-xs text-ink-muted">{t('Empty workflow')}</span>;
  if (!result) return <span className="text-xs text-ink-muted">{t('Checking…')}</span>;
  const general = result.issues.filter((issue) => !issue.node);
  return (
    <span
      className={cn('rounded-full px-2.5 py-0.5 text-xs', result.valid ? 'bg-pass-bg text-pass' : 'bg-fail-bg text-fail')}
      title={result.issues.map((issue) => issue.message).join('\n')}
    >
      {result.valid
        ? t('Graph valid · {0} node{1} · types match', nodes, nodes === 1 ? '' : 's')
        : t('{0} problem{1}{2}', result.issues.length, result.issues.length === 1 ? '' : 's', general.length ? `: ${general[0].message}` : '')}
    </span>
  );
}
