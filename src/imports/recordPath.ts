import type { TraceRecord } from '../api/types';

/**
 * Reads one mapping path of a trace record, as the server does
 * (`imports/mapping.py`), for the preview of the mapping form.
 */
export class RecordPath {
  static readonly NAMED = ['last_user', 'first_user', 'system', 'output', 'model', 'trace_id'] as const;

  static value(record: TraceRecord, path: string): unknown {
    switch (path) {
      case 'last_user':
        return RecordPath.byRole(record, 'user', true);
      case 'first_user':
        return RecordPath.byRole(record, 'user', false);
      case 'system':
        return RecordPath.byRole(record, 'system', false);
      case 'output':
        return record.output ?? null;
      case 'model':
        return record.model ?? null;
      case 'trace_id':
        return record.trace_id;
    }
    const [head, ...rest] = path.split('.');
    const root = head === 'metadata' ? record.metadata : head === 'source' ? record.source : undefined;
    return RecordPath.walk(root, rest);
  }

  /** The value as one line of text for a table cell. */
  static text(value: unknown): string {
    if (value === null || value === undefined) return '';
    return typeof value === 'string' ? value : JSON.stringify(value);
  }

  private static byRole(record: TraceRecord, role: string, last: boolean): string | null {
    const found = (record.messages ?? []).filter((message) => message.role === role).map((message) => message.content);
    if (found.length === 0) return null;
    return last ? found[found.length - 1] : found[0];
  }

  private static walk(value: unknown, keys: string[]): unknown {
    let current = value;
    for (const key of keys) {
      if (Array.isArray(current) && /^\d+$/.test(key)) current = current[Number(key)];
      else if (current !== null && typeof current === 'object') current = (current as Record<string, unknown>)[key];
      else return null;
    }
    return current ?? null;
  }
}
