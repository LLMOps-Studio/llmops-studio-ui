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

const EVENT_KINDS = ['run_started', 'node_started', 'node_finished', 'run_finished'] as const;
const EMPTY: RunProgress = { nodes: {}, log: [], finished: false, lost: false };

/**
 * Follows a run over SSE. The first event is a snapshot of the run, so a
 * page opened during the run starts from the right state.
 */
export function useRunEvents(runId: string | null | undefined, onFinished?: () => void): RunProgress {
  const [progress, setProgress] = useState<RunProgress>(EMPTY);
  // The latest callback, so a new closure from the page does not reconnect.
  const finishedRef = useRef(onFinished);
  finishedRef.current = onFinished;

  useEffect(() => {
    if (!runId) return undefined;
    setProgress(EMPTY);
    const source = new EventSource(`/api/v1/runs/${encodeURIComponent(runId)}/events`);

    source.addEventListener('snapshot', (message) => {
      const run = JSON.parse((message as MessageEvent<string>).data) as Run;
      const nodes = Object.fromEntries(run.nodes.map((node: NodeRun) => [node.node_id, node.status]));
      setProgress((current) => ({ ...current, nodes: { ...nodes, ...current.nodes }, finished: run.status !== 'running' && run.status !== 'queued' }));
      if (run.status !== 'running' && run.status !== 'queued') source.close();
    });
    for (const kind of EVENT_KINDS) {
      source.addEventListener(kind, (message) => {
        const event = JSON.parse((message as MessageEvent<string>).data) as RunEvent;
        setProgress((current) => ({
          ...current,
          nodes: event.node_id ? { ...current.nodes, [event.node_id]: event.status } : current.nodes,
          log: event.node_id ? [...current.log, event] : current.log,
          finished: current.finished || kind === 'run_finished',
        }));
        if (kind === 'run_finished') {
          source.close();
          finishedRef.current?.();
        }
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
