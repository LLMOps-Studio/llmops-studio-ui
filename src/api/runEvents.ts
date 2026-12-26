import { useEffect, useRef, useState } from 'react';
import type { NodeRun, Run } from './types';

/** One SSE event of `/api/v1/runs/{id}/events` (the `RunEvent` model). */
export interface RunEvent {
  run_id: string;
  kind: string;
  node_id: string | null;
  status: string;
  at: string;
  detail: Record<string, unknown>;
}

export interface RunProgress {
  /** Status per node id, from the snapshot and later events. */
  nodes: Record<string, string>;
  /** Node events in the order they arrived, newest last. */
  log: RunEvent[];
  finished: boolean;
  /** The stream closed with an error before the run finished. */
  lost: boolean;
}

const EVENT_KINDS = ['run_started', 'node_started', 'node_finished', 'run_paused', 'run_finished'] as const;
/** A run in one of these states goes on; its stream stays open. */
const OPEN: Run['status'][] = ['queued', 'running', 'paused'];
const EMPTY: RunProgress = { nodes: {}, log: [], finished: false, lost: false };

/** A paused run has no node that works. */
function held(nodes: Record<string, string>): Record<string, string> {
  return Object.fromEntries(Object.entries(nodes).map(([id, status]) => [id, status === 'running' ? 'pending' : status]));
}

/**
 * Follows a run over SSE. The first event is a snapshot of the run, so a
 * page opened during the run starts from the right state.
 */
export function useRunEvents(runId: string | null | undefined, onChange?: () => void): RunProgress {
  const [progress, setProgress] = useState<RunProgress>(EMPTY);
  // The latest callback, so a new closure from the page does not reconnect.
  const changeRef = useRef(onChange);
  changeRef.current = onChange;

  useEffect(() => {
    if (!runId) return undefined;
    setProgress(EMPTY);
    const source = new EventSource(`/api/v1/runs/${encodeURIComponent(runId)}/events`);

    source.addEventListener('snapshot', (message) => {
      const run = JSON.parse((message as MessageEvent<string>).data) as Run;
      const nodes = Object.fromEntries(run.nodes.map((node: NodeRun) => [node.node_id, node.status]));
      setProgress((current) => ({ ...current, nodes: { ...nodes, ...current.nodes }, finished: !OPEN.includes(run.status) }));
      if (!OPEN.includes(run.status)) source.close();
    });
    for (const kind of EVENT_KINDS) {
      source.addEventListener(kind, (message) => {
        const event = JSON.parse((message as MessageEvent<string>).data) as RunEvent;
        setProgress((current) => ({
          ...current,
          nodes: event.node_id ? { ...current.nodes, [event.node_id]: event.status } : kind === 'run_paused' ? held(current.nodes) : current.nodes,
          log: event.node_id ? [...current.log, event] : current.log,
          finished: current.finished || kind === 'run_finished',
        }));
        if (kind === 'run_finished') source.close();
        // The page reads the run again when it ends, pauses or goes on.
        if (event.node_id === null) changeRef.current?.();
      });
    }
    source.onerror = () => {
      // EventSource reconnects by itself; a closed source does not come back.
      if (source.readyState === EventSource.CLOSED) setProgress((current) => ({ ...current, lost: !current.finished }));
    };
    return () => source.close();
  }, [runId]);

  return progress;
}
