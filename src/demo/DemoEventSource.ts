import { DemoData } from './data';
import { recording } from './Recording';

/**
 * Stands in for EventSource in the demo. It replays a saved run of the
 * sample data as live events: each node starts, then ends, one after the other.
 */
export class DemoEventSource extends EventTarget {
  static readonly CONNECTING = 0;
  static readonly OPEN = 1;
  static readonly CLOSED = 2;
  private static readonly STEP_MS = 350;

  readonly url: string;
  readyState = DemoEventSource.OPEN;
  onerror: ((event: Event) => void) | null = null;
  private readonly timers: number[] = [];

  constructor(url: string | URL) {
    super();
    this.url = String(url);
    const match = this.url.match(/\/api\/v1\/runs\/([^/]+)\/events/);
    const played = match?.[1].match(/^recorded-(\d+)$/);
    if (played) {
      this.replay(Number(played[1]));
      return;
    }
    const run = match ? DemoData.run(decodeURIComponent(match[1])) : undefined;
    if (!run) {
      this.later(0, () => this.fail());
      return;
    }
    const at = new Date().toISOString();
    const send = (kind: string, nodeId: string | null, status: string, detail: Record<string, unknown> = {}) => this.emit(kind, { run_id: run.id, kind, node_id: nodeId, status, at, detail });
    let step = 1;
    this.later(0, () => send('run_started', null, 'running'));
    for (const node of run.nodes) {
      if (node.status === 'skipped') continue;
      this.later(step++, () => send('node_started', node.node_id, 'running'));
      this.later(step++, () => send('node_finished', node.node_id, node.status, { duration_s: node.duration_s }));
    }
    this.later(step, () => {
      send('run_finished', null, run.status);
      this.close();
    });
  }

  close(): void {
    this.readyState = DemoEventSource.CLOSED;
    this.timers.forEach((timer) => window.clearTimeout(timer));
  }

  /** Follows a recorded gate at the speed of the {@link recording}. */
  private replay(id: number): void {
    const runId = `recorded-${id}`;
    const passed = recording.elapsed(id);
    const events = recording.events(id);
    const at = new Date().toISOString();
    const send = (delay: number, kind: string, nodeId: string | null, status: string, detail: Record<string, unknown> = {}) =>
      this.timers.push(window.setTimeout(() => this.readyState !== DemoEventSource.CLOSED && this.emit(kind, { run_id: runId, kind, node_id: nodeId, status, at, detail }), Math.max(0, delay)));
    for (const event of events) {
      send(event.at - passed, event.status === 'running' ? 'node_started' : 'node_finished', event.node, event.status, event.duration === null ? {} : { duration_s: event.duration });
    }
    send(events.at(-1)!.at - passed + 50, 'run_finished', null, 'finished');
  }

  /** Puts EventSource of the page in the place of the browser one. */
  static install(): void {
    globalThis.EventSource = DemoEventSource as unknown as typeof EventSource;
  }

  private later(step: number, action: () => void): void {
    this.timers.push(window.setTimeout(() => this.readyState !== DemoEventSource.CLOSED && action(), 300 + step * DemoEventSource.STEP_MS));
  }

  private emit(kind: string, data: unknown): void {
    this.dispatchEvent(new MessageEvent(kind, { data: JSON.stringify(data) }));
  }

  private fail(): void {
    this.readyState = DemoEventSource.CLOSED;
    const event = new Event('error');
    this.onerror?.(event);
    this.dispatchEvent(event);
  }
}
