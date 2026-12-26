import type { CandidateRecord, ImportDetail, TraceRecord } from '../api/types';
import { t } from '../i18n';
import { DemoData } from './data';
import { DemoRefusal, NOT_KEPT } from './DemoSettings';
import { demoWorkshop } from './DemoWorkshop';

type Body = Record<string, unknown>;

/** Rows from production in the demo: it reads the file of the visitor in the page. */
export class DemoImports {
  private readonly imports: ImportDetail[] = [];
  private readonly traces = new Map<number, TraceRecord[]>();
  private candidates: CandidateRecord[] = [];

  async answer(method: string, path: string, url: URL, body: Body): Promise<unknown> {
    if (path === '/api/v1/imports') return method === 'POST' ? this.add(body.file as File, url.searchParams.get('project') ?? DemoData.PROJECT) : this.imports.map((item) => this.counted(item));
    const candidate = path.match(/^\/api\/v1\/candidates\/(\d+)$/);
    if (candidate) return this.review(Number(candidate[1]), body);
    const [, id, part] = path.match(/^\/api\/v1\/imports\/(\d+)(?:\/(mapping|candidates|accept))?$/) ?? [];
    const found = this.imports.find((item) => item.id === Number(id));
    if (!id) return NOT_KEPT;
    if (!found) return undefined;
    if (part === 'mapping') return this.map(found, body.fields as Record<string, string>);
    if (part === 'accept') return this.accept(found, body);
    if (part === 'candidates') {
      const status = url.searchParams.get('status');
      return this.candidates.filter((item) => item.import_id === found.id && (!status || status === 'all' || item.status === status));
    }
    return this.counted(found);
  }

  private counted(item: ImportDetail): ImportDetail {
    const count = (status: CandidateRecord['status']) => this.candidates.filter((row) => row.import_id === item.id && row.status === status).length;
    return { ...item, counts: { pending: count('pending'), accepted: count('accepted'), rejected: count('rejected') } };
  }

  private async add(file: File, project: string): Promise<ImportDetail | DemoRefusal> {
    const content = await file.text();
    let records: Body[];
    try {
      const whole = content.trim().startsWith('[') ? (JSON.parse(content) as Body[]) : content.split('\n').filter((line) => line.trim()).map((line) => JSON.parse(line) as Body);
      records = whole;
    } catch {
      return new DemoRefusal(t('The file is not JSONL: one JSON object per line.'));
    }
    const traces: TraceRecord[] = records.map((record, index) => ({ trace_id: String(record.trace_id ?? record.id ?? `trace-${index + 1}`), source: record, output: typeof record.output === 'string' ? record.output : null, messages: [], metadata: {} }));
    const id = this.imports.length + 1;
    const detail: ImportDetail = {
      id, project, filename: file.name, format: content.trim().startsWith('[') ? 'langfuse' : 'jsonl', records: records.length, skipped: 0, skipped_records: [], samples: traces.slice(0, 3), mapping: null,
      paths: [...new Set(records.flatMap((record) => DemoImports.paths(record)))], counts: { pending: 0, accepted: 0, rejected: 0 }, sha256: String(id).padStart(64, '0'), created_by: 'lena', created_at: new Date().toISOString(),
    };
    this.imports.unshift(detail);
    this.traces.set(id, traces);
    return detail;
  }

  private static paths(value: unknown, before = ''): string[] {
    if (value === null || typeof value !== 'object') return [before];
    return Object.entries(value).flatMap(([name, item]) => DemoImports.paths(item, before ? `${before}.${name}` : name));
  }

  private static read(value: unknown, path: string): unknown {
    return path.split('.').reduce<unknown>((item, name) => (item as Body | undefined)?.[name], value);
  }

  private map(item: ImportDetail, fields: Record<string, string>) {
    item.mapping = { fields };
    this.candidates = this.candidates.filter((row) => row.import_id !== item.id);
    const rows = this.traces.get(item.id)!.map((trace, index): CandidateRecord => {
      const values = Object.fromEntries(Object.entries(fields).map(([name, path]) => [name, DemoImports.read(trace.source, path) ?? null]));
      return { id: item.id * 10_000 + index, import_id: item.id, trace_id: trace.trace_id, fields: values, missing: Object.keys(values).filter((name) => values[name] === null), status: 'pending', reviewed_at: null, reviewed_by: null, dataset_version_id: null };
    });
    this.candidates.push(...rows);
    return { ...this.counted(item), created: rows.length, duplicates: 0 };
  }

  private review(id: number, body: Body): CandidateRecord | undefined {
    const row = this.candidates.find((item) => item.id === id);
    if (!row) return undefined;
    if (body.fields) Object.assign(row, { fields: body.fields, missing: [] });
    if (body.status) Object.assign(row, { status: body.status, reviewed_by: 'lena', reviewed_at: new Date().toISOString() });
    return row;
  }

  private accept(item: ImportDetail, body: Body) {
    const ids = new Set(body.candidate_ids as number[]);
    const rows = this.candidates.filter((row) => ids.has(row.id));
    for (const row of rows) Object.assign(row, { status: 'accepted', reviewed_by: 'lena', reviewed_at: new Date().toISOString() });
    const fields = rows.map((row) => row.fields as Body);
    const note = String(body.note || t('From the import of {0}', item.filename));
    if (body.dataset_id) {
      const id = Number(body.dataset_id);
      const { number } = demoWorkshop.saveRows(id, [...DemoData.rows(id), ...fields], note) as { number: number };
      return { accepted: rows.length, asset_id: id, number };
    }
    const asset = demoWorkshop.newAsset(String(body.new_dataset_name || 'from-production'), 'dataset', '', fields, note, item.project);
    return { accepted: rows.length, asset_id: asset.id, number: 1 };
  }
}
