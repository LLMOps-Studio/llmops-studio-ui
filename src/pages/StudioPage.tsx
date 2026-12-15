import {
  addEdge,
  Background,
  Controls,
  ReactFlow,
  ReactFlowProvider,
  useEdgesState,
  useNodesState,
  useReactFlow,
  type Connection,
  type IsValidConnection,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { Download, Play, Trash2, Upload } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState, type DragEvent } from 'react';
import { useSearchParams } from 'react-router';
import { useNodeSpecs, useRun, useStartRun, useValidation } from '../api/queries';
import { useRunEvents } from '../api/runEvents';
import type { NodeDescription, ValidationResult } from '../api/types';
import { useAccess } from '../auth/session';
import { Button, ErrorState, Spinner, useToast } from '../components/ui';
import { cn } from '../lib/utils';
import { Inspector } from '../studio/Inspector';
import type { StudioEdge, StudioNode } from '../studio/model';
import { DRAG_TYPE, Palette } from '../studio/Palette';
import { RunLog } from '../studio/RunLog';
import { StudioNodeCard } from '../studio/StudioNodeCard';
import { useDebounced } from '../studio/useDebounced';
import { WorkflowGraph } from '../studio/WorkflowGraph';

const NODE_TYPES = { studio: StudioNodeCard };
const DRAFT_KEY = 'llmops.studio.draft';

export function StudioPage() {
  const specs = useNodeSpecs();
  if (specs.error) {
    return (
      <div className="p-6">
        <ErrorState error={specs.error} />
      </div>
    );
  }
  if (specs.isPending) return <Spinner label="Loading the node catalog" />;
  return (
    <ReactFlowProvider>
      <StudioEditor specs={specs.data} />
    </ReactFlowProvider>
  );
}

/** The workflow on the canvas, saved in the browser between visits. */
interface Draft {
  name: string;
  workflow: ReturnType<typeof WorkflowGraph.toWorkflow>;
  positions: Record<string, { x: number; y: number }>;
}

function StudioEditor({ specs }: { specs: NodeDescription[] }) {
  const graph = useMemo(() => new WorkflowGraph(specs), [specs]);
  const access = useAccess();
  const toast = useToast();
  const flow = useReactFlow();
  const [params, setParams] = useSearchParams();
  const runParam = params.get('run');

  const [name, setName] = useState('workflow');
  const [nodes, setNodes, onNodesChange] = useNodesState<StudioNode>([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState<StudioEdge>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [runId, setRunId] = useState<string | null>(runParam);
  const fileInput = useRef<HTMLInputElement>(null);
  const loaded = useRef(false);

  const load = useCallback(
    (workflowName: string, workflow: Draft['workflow'], positions?: Draft['positions']) => {
      const result = graph.fromWorkflow(workflow);
      if (result.unknown.length) toast(`Unknown node types left out: ${result.unknown.join(', ')}.`, 'error');
      setName(workflowName);
      setNodes(result.nodes.map((node) => (positions?.[node.id] ? { ...node, position: positions[node.id] } : node)));
      setEdges(result.edges);
      setSelected(null);
      window.setTimeout(() => flow.fitView({ padding: 0.2, maxZoom: 1 }), 50);
    },
    [graph, flow, setNodes, setEdges, toast],
  );

  // A run from the URL (e.g. a gate run) opens read-only with its graph.
  const linkedRun = useRun(runParam);
  useEffect(() => {
    if (runParam && linkedRun.data) {
      load(linkedRun.data.workflow.name, linkedRun.data.workflow);
      setRunId(runParam);
    }
  }, [runParam, linkedRun.data, load]);

  // Otherwise, the draft of the last visit.
  useEffect(() => {
    if (loaded.current || runParam) return;
    loaded.current = true;
    const text = window.localStorage.getItem(DRAFT_KEY);
    if (!text) return;
    try {
      const draft = JSON.parse(text) as Draft;
      load(draft.name, draft.workflow, draft.positions);
    } catch {
      window.localStorage.removeItem(DRAFT_KEY);
    }
  }, [runParam, load]);

  const workflow = useMemo(() => WorkflowGraph.toWorkflow(name, nodes, edges), [name, nodes, edges]);
  const readOnly = Boolean(runParam);

  useEffect(() => {
    if (readOnly || !loaded.current) return;
    const positions = Object.fromEntries(nodes.map((node) => [node.id, node.position]));
    window.localStorage.setItem(DRAFT_KEY, JSON.stringify({ name, workflow, positions } satisfies Draft));
  }, [readOnly, name, workflow, nodes]);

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

  const isValidConnection: IsValidConnection<StudioEdge> = useCallback(
    (connection) => {
      const source = nodes.find((node) => node.id === connection.source);
      const target = nodes.find((node) => node.id === connection.target);
      const output = source?.data.spec.outputs.find((port) => port.name === connection.sourceHandle);
      const input = target?.data.spec.inputs.find((port) => port.name === connection.targetHandle);
      const taken = edges.some((edge) => edge.target === connection.target && edge.targetHandle === connection.targetHandle);
      return Boolean(output && input && output.type === input.type && !taken && connection.source !== connection.target);
    },
    [nodes, edges],
  );

  const onConnect = useCallback(
    (connection: Connection) => {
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

  // "Open as Studio node" on a lab page links here with ?add=<node type>.
  const addParam = params.get('add');
  const added = useRef<string | null>(null);
  useEffect(() => {
    if (!addParam || readOnly || added.current === addParam) return;
    added.current = addParam;
    if (specs.some((spec) => spec.type === addParam)) add(addParam, { x: 120, y: 120 });
    else toast(`Unknown node type: ${addParam}.`, 'error');
    setParams(
      (current) => {
        current.delete('add');
        return current;
      },
      { replace: true },
    );
  }, [addParam, readOnly, specs, add, toast, setParams]);

  const onDrop = (event: DragEvent) => {
    event.preventDefault();
    const type = event.dataTransfer.getData(DRAG_TYPE);
    if (type) add(type, flow.screenToFlowPosition({ x: event.clientX, y: event.clientY }));
  };

  const start = useStartRun();
  const run = () =>
    start.mutate(workflow, {
      onSuccess: (accepted) => setRunId(accepted.run_id),
      onError: (error) => toast(error.message, 'error'),
    });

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
      load(imported.name, imported);
    } catch (error) {
      toast(error instanceof Error ? error.message : 'The file could not be read.', 'error');
    }
  };

  const clear = () => {
    setParams({});
    setRunId(null);
    setNodes([]);
    setEdges([]);
    setName('workflow');
    setSelected(null);
  };

  const selectedNode = nodes.find((node) => node.id === selected);
  const running = Boolean(runId) && !progress.finished && nodeRuns.data?.status !== 'succeeded' && nodeRuns.data?.status !== 'failed';
  const canRun = access?.can('run.create') ?? false;

  return (
    <div className="flex h-full flex-col">
      <header className="flex flex-wrap items-center gap-3 border-b border-line px-4 py-2.5">
        <input
          aria-label="Workflow name"
          className="w-80 rounded-md border border-transparent bg-transparent px-2 py-1 font-mono text-sm text-ink hover:border-line focus:border-primary-400 focus:outline-none"
          value={name}
          readOnly={readOnly}
          onChange={(event) => setName(event.target.value)}
        />
        <ValidationChip result={validation.data} empty={nodes.length === 0} nodes={nodes.length} />
        {readOnly && <span className="text-xs text-ink-muted">Read-only: the graph of a run.</span>}
        <div className="ml-auto flex gap-2">
          <input ref={fileInput} type="file" accept=".yaml,.yml" className="hidden" aria-label="Import YAML file" onChange={(event) => event.target.files?.[0] && void importYaml(event.target.files[0])} />
          <Button size="sm" onClick={() => fileInput.current?.click()}>
            <Upload aria-hidden className="size-4" /> Import YAML
          </Button>
          <Button size="sm" onClick={exportYaml} disabled={nodes.length === 0}>
            <Download aria-hidden className="size-4" /> Export YAML
          </Button>
          <Button size="sm" variant="ghost" onClick={clear} aria-label="New workflow">
            <Trash2 aria-hidden className="size-4" /> New
          </Button>
          {canRun && (
            <Button size="sm" variant="primary" onClick={run} busy={start.isPending || running} disabled={readOnly || !validation.data?.valid || nodes.length === 0}>
              <Play aria-hidden className="size-4" /> Run
            </Button>
          )}
        </div>
      </header>
      <div className="flex min-h-0 flex-1">
        {!readOnly && <Palette specs={specs} onAdd={(type) => add(type)} />}
        <div className="flex min-w-0 flex-1 flex-col">
          <div className="min-h-0 flex-1" onDragOver={(event) => event.preventDefault()} onDrop={onDrop}>
            <ReactFlow<StudioNode, StudioEdge>
              nodes={nodes}
              edges={edges}
              nodeTypes={NODE_TYPES}
              onNodesChange={onNodesChange}
              onEdgesChange={onEdgesChange}
              onConnect={onConnect}
              isValidConnection={isValidConnection}
              onSelectionChange={({ nodes: chosen }) => setSelected(chosen[0]?.id ?? null)}
              nodesConnectable={!readOnly}
              nodesDraggable
              deleteKeyCode={readOnly ? null : ['Backspace', 'Delete']}
              colorMode="dark"
              fitView
              fitViewOptions={{ maxZoom: 1, padding: 0.2 }}
              proOptions={{ hideAttribution: true }}
            >
              <Background gap={20} color="#26262c" />
              <Controls showInteractive={false} />
            </ReactFlow>
            {nodes.length === 0 && (
              <p className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 text-sm text-ink-muted">
                Drag a node from the palette, or import a workflow YAML file.
              </p>
            )}
          </div>
          {runId && <RunLog runId={runId} progress={progress} />}
        </div>
        <Inspector
          node={selectedNode}
          run={nodeRuns.data?.nodes.find((node) => node.node_id === selected)}
          readOnly={readOnly}
          onConfig={(config) =>
            setNodes((current) => current.map((node) => (node.id === selected ? { ...node, data: { ...node.data, config } } : node)))
          }
          onDelete={() => {
            setNodes((current) => current.filter((node) => node.id !== selected));
            setEdges((current) => current.filter((edge) => edge.source !== selected && edge.target !== selected));
            setSelected(null);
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
  if (empty) return <span className="text-xs text-ink-muted">Empty workflow</span>;
  if (!result) return <span className="text-xs text-ink-muted">Checking…</span>;
  const general = result.issues.filter((issue) => !issue.node);
  return (
    <span
      className={cn('rounded-full px-2.5 py-0.5 text-xs', result.valid ? 'bg-pass-bg text-pass' : 'bg-fail-bg text-fail')}
      title={result.issues.map((issue) => issue.message).join('\n')}
    >
      {result.valid
        ? `Graph valid · ${nodes} node${nodes === 1 ? '' : 's'} · types match`
        : `${result.issues.length} problem${result.issues.length === 1 ? '' : 's'}${general.length ? `: ${general[0].message}` : ''}`}
    </span>
  );
}
