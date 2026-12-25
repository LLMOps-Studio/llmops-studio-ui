import { Check, Pencil, Undo2, Upload, X } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router';
import {
  useAcceptCandidates,
  useAsset,
  useAssets,
  useCandidates,
  useImport,
  useImports,
  useMapImport,
  useSuite,
  useSuites,
  useUpdateCandidate,
  useUploadTraces,
} from '../api/queries';
import type { CandidateRecord, CandidateStatus, ImportDetail, TraceFormat } from '../api/types';
import { Button, Card, CardHeader, EmptyState, ErrorState, Mono, SelectField, Spinner, Table, Td, TextField, Th, useToast } from '../components/ui';
import { ArchiveButton } from '../archive/ArchiveButton';
import { formatDate } from '../lib/format';
import { cn } from '../lib/utils';
import { useCanWrite } from '../projects/ProjectContext';
import { WritesTo } from '../projects/WritesTo';
import { RecordPath } from './recordPath';
import { t } from '../i18n';

const FORMATS: { value: TraceFormat; label: string }[] = [
  { value: 'langfuse', label: t('Langfuse export (JSON or JSONL)') },
  { value: 'otel', label: t('OpenTelemetry OTLP JSON') },
  { value: 'jsonl', label: t('JSONL, one object per line') },
];
const FILTERS: (CandidateStatus | 'all')[] = ['pending', 'accepted', 'rejected', 'all'];

/**
 * Trace files become candidate rows of a golden set: upload, map the
 * fields, review the rows, then add the accepted ones to a dataset.
 */
export function TraceImports() {
  const [params, setParams] = useSearchParams();
  const imports = useImports();
  const canWrite = useCanWrite('asset.write');
  const selectedId = Number(params.get('import')) || imports.data?.[0]?.id || null;
  const open = (id: number) => setParams((current) => {
    current.set('import', String(id));
    return current;
  });

  return (
    <div className="space-y-6">
      {canWrite && <UploadTraces onUploaded={open} />}
      {imports.error ? (
        <ErrorState error={imports.error} />
      ) : imports.isPending ? (
        <Spinner />
      ) : imports.data.length === 0 ? (
        <Card>
          <EmptyState title={t('No trace imports yet.')}>
            {t('Export traces from Langfuse or an OpenTelemetry collector, then upload the file above. Studio reads the file only: it does not connect to the tool.')}
          </EmptyState>
        </Card>
      ) : (
        <>
          <Card>
            <CardHeader title={t('Imports')} />
            <Table>
              <thead>
                <tr>
                  <Th>{t('File')}</Th>
                  <Th>{t('Format')}</Th>
                  <Th>{t('Records')}</Th>
                  <Th>{t('Pending')}</Th>
                  <Th>{t('Accepted')}</Th>
                  <Th>{t('Rejected')}</Th>
                  <Th>{t('Uploaded')}</Th>
                  {canWrite && (
                    <Th>
                      <span className="sr-only">{t('Actions')}</span>
                    </Th>
                  )}
                </tr>
              </thead>
              <tbody>
                {imports.data.map((item) => (
                  <tr
                    key={item.id}
                    onClick={() => open(item.id)}
                    className={cn('cursor-pointer hover:bg-raised/50', item.id === selectedId && 'bg-raised/60')}
                  >
                    <Td>
                      <span className="text-ink">{item.filename}</span> <Mono className="text-ink-muted">#{item.id}</Mono>
                    </Td>
                    <Td>{item.format}</Td>
                    <Td>
                      {item.records}
                      {item.skipped > 0 && <span className="text-xs text-ink-muted"> ({item.skipped} {t('skipped)')}</span>}
                    </Td>
                    <Td>{item.counts.pending}</Td>
                    <Td>{item.counts.accepted}</Td>
                    <Td>{item.counts.rejected}</Td>
                    <Td>
                      {formatDate(item.created_at)} · {item.created_by ?? t('unknown')}
                    </Td>
                    {canWrite && (
                      <Td onClick={(event) => event.stopPropagation()}>
                        <ArchiveButton small thing={{ kind: 'import', key: String(item.id) }} name={item.filename} />
                      </Td>
                    )}
                  </tr>
                ))}
              </tbody>
            </Table>
          </Card>
          {selectedId !== null && <ImportPanel key={selectedId} id={selectedId} canWrite={canWrite} />}
        </>
      )}
    </div>
  );
}

function UploadTraces({ onUploaded }: { onUploaded: (id: number) => void }) {
  const upload = useUploadTraces();
  const toast = useToast();
  const [format, setFormat] = useState<TraceFormat>('langfuse');
  const [file, setFile] = useState<File | null>(null);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!file) return;
    upload.mutate(
      { format, file },
      {
        onSuccess: (detail) => {
          toast(t('{0} records read{1}. Next: map the fields.', detail.records, detail.skipped ? `, ${detail.skipped} skipped` : ''), 'success');
          onUploaded(detail.id);
        },
        onError: (error) => toast(error.message, 'error'),
      },
    );
  };
  return (
    <Card>
      <CardHeader title={t('Import traces')} actions={<WritesTo />} />
      <form onSubmit={submit} className="grid gap-4 p-4 sm:grid-cols-[18rem_1fr_auto] sm:items-end">
        <SelectField label={t('Format')} value={format} onChange={(event) => setFormat(event.target.value as TraceFormat)}>
          {FORMATS.map((item) => (
            <option key={item.value} value={item.value}>
              {item.label}
            </option>
          ))}
        </SelectField>
        <TextField
          label={t('Trace file')}
          type="file"
          accept=".json,.jsonl"
          onChange={(event) => setFile(event.target.files?.[0] ?? null)}
          hint={t('UTF-8, at most 10 MB and 20,000 records.')}
        />
        <Button type="submit" variant="primary" busy={upload.isPending} disabled={!file}>
          <Upload aria-hidden className="size-4" /> {t('Upload')}
        </Button>
      </form>
    </Card>
  );
}

function ImportPanel({ id, canWrite }: { id: number; canWrite: boolean }) {
  const detail = useImport(id);
  if (detail.error) return <ErrorState error={detail.error} />;
  if (detail.isPending) return <Spinner />;
  return (
    <>
      {detail.data.skipped_records.length > 0 && (
        <Card>
          <CardHeader title={t('Skipped records ({0})', detail.data.skipped)} />
          <ul className="space-y-1 p-4 text-sm text-ink-soft">
            {detail.data.skipped_records.map((skip) => (
              <li key={skip.position}>
                {t('Record')} {skip.position}: {skip.reason}
              </li>
            ))}
          </ul>
        </Card>
      )}
      {canWrite && <MappingForm detail={detail.data} />}
      {detail.data.mapping && <Candidates detail={detail.data} canWrite={canWrite} />}
    </>
  );
}

interface MappingRow {
  target: string;
  path: string;
}

/** Target field of the golden set ← path in a trace record, with a preview. */
function MappingForm({ detail }: { detail: ImportDetail }) {
  const suites = useSuites();
  const datasets = useAssets('dataset');
  const map = useMapImport(detail.id);
  const toast = useToast();
  const [source, setSource] = useState('');
  const [rows, setRows] = useState<MappingRow[]>(() =>
    Object.entries(detail.mapping?.fields ?? {}).map(([target, path]) => ({ target, path })),
  );
  const suite = useSuite(source.startsWith('suite:') ? source.slice(6) : null);
  const dataset = useAsset(source.startsWith('dataset:') ? Number(source.slice(8)) : null);
  const fields = source.startsWith('suite:')
    ? suite.data && [...(suite.data.suite.dataset.fields ?? []), ...(suite.data.suite.dataset.expected_field ? [suite.data.suite.dataset.expected_field] : [])]
    : dataset.data?.latest?.fields;

  // A chosen suite or dataset gives the target fields; known paths stay.
  useEffect(() => {
    if (!fields) return;
    setRows((current) => fields.map((target) => ({ target, path: current.find((row) => row.target === target)?.path ?? '' })));
  }, [fields?.join('|')]);

  const complete = rows.length > 0 && rows.every((row) => row.target.trim() && row.path);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    map.mutate(Object.fromEntries(rows.map((row) => [row.target.trim(), row.path])), {
      onSuccess: (result) =>
        toast(t('{0} candidates{1}.', result.created, result.duplicates ? `; ${result.duplicates} records were candidates already` : ''), 'success'),
      onError: (error) => toast(error.message, 'error'),
    });
  };
  const setRow = (index: number, change: Partial<MappingRow>) => setRows((current) => current.map((row, i) => (i === index ? { ...row, ...change } : row)));
  const projectDatasets = (datasets.data ?? []).filter((item) => item.project === detail.project);

  return (
    <Card>
      <CardHeader title={t('Map {0}', detail.filename)} />
      <form onSubmit={submit} className="space-y-4 p-4">
        <div className="max-w-md">
          <SelectField label={t('Fields of')} value={source} onChange={(event) => setSource(event.target.value)} hint={t('The fields that the golden set needs.')}>
            <option value="">{t('Choose a suite or a dataset…')}</option>
            {(suites.data ?? []).map((name) => (
              <option key={name} value={`suite:${name}`}>
                {t('suite')} {name}
              </option>
            ))}
            {projectDatasets.map((item) => (
              <option key={item.id} value={`dataset:${item.id}`}>
                {t('dataset')} {item.name}
              </option>
            ))}
          </SelectField>
        </div>
        {rows.map((row, index) => (
          <div key={index} className="grid gap-3 sm:grid-cols-[14rem_18rem_auto] sm:items-end">
            <TextField label={t('Dataset field')} required value={row.target} onChange={(event) => setRow(index, { target: event.target.value })} />
            <SelectField label={t('From the trace')} value={row.path} onChange={(event) => setRow(index, { path: event.target.value })}>
              <option value="">{t('Choose a path…')}</option>
              {detail.paths.map((path) => (
                <option key={path} value={path}>
                  {path}
                </option>
              ))}
            </SelectField>
            <Button type="button" variant="ghost" onClick={() => setRows((current) => current.filter((_, i) => i !== index))} aria-label={t('Remove {0}', row.target || 'field')}>
              <X aria-hidden className="size-4" />
            </Button>
          </div>
        ))}
        <div className="flex gap-2">
          <Button type="button" onClick={() => setRows((current) => [...current, { target: '', path: '' }])}>
            {t('Add a field')}
          </Button>
          <Button type="submit" variant="primary" busy={map.isPending} disabled={!complete}>
            {detail.mapping ? t('Map again') : t('Make candidates')}
          </Button>
        </div>
        {detail.mapping && <p className="text-xs text-ink-muted">{t('Mapping again replaces the pending candidates. Accepted and rejected rows stay.')}</p>}
        {rows.some((row) => row.path) && (
          <div>
            <p className="mb-2 text-xs font-medium uppercase tracking-wider text-ink-muted">{t('Preview of the first records')}</p>
            <Table>
              <thead>
                <tr>
                  <Th>{t('Trace')}</Th>
                  {rows.map((row, index) => (
                    <Th key={index}>{row.target || '?'}</Th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {detail.samples.map((record) => (
                  <tr key={record.trace_id}>
                    <Td>
                      <Mono>{record.trace_id.slice(0, 16)}</Mono>
                    </Td>
                    {rows.map((row, index) => {
                      const value = row.path ? RecordPath.text(RecordPath.value(record, row.path)) : '';
                      return <Td key={index}>{value ? <span className="line-clamp-2">{value}</span> : <span className="text-warn">{t('empty')}</span>}</Td>;
                    })}
                  </tr>
                ))}
              </tbody>
            </Table>
          </div>
        )}
      </form>
    </Card>
  );
}

/** Review: edit, reject or select candidates, then add them to a dataset. */
function Candidates({ detail, canWrite }: { detail: ImportDetail; canWrite: boolean }) {
  const [filter, setFilter] = useState<CandidateStatus | 'all'>('pending');
  const candidates = useCandidates(detail.id, filter);
  const [chosen, setChosen] = useState<Set<number>>(new Set());
  const fields = Object.keys(detail.mapping?.fields ?? {});
  const rows = candidates.data ?? [];
  const pending = rows.filter((row) => row.status === 'pending');
  const toggle = (id: number) =>
    setChosen((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const selectedRows = pending.filter((row) => chosen.has(row.id));

  return (
    <Card>
      <CardHeader
        title={t('Candidates · {0} pending, {1} accepted, {2} rejected', detail.counts.pending, detail.counts.accepted, detail.counts.rejected)}
        actions={
          <div role="tablist" aria-label={t('Status')} className="flex gap-1">
            {FILTERS.map((item) => (
              <button
                key={item}
                type="button"
                role="tab"
                aria-selected={filter === item}
                onClick={() => {
                  setFilter(item);
                  setChosen(new Set());
                }}
                className={cn('rounded-md px-2 py-1 text-xs', filter === item ? 'bg-amber-soft text-primary-100' : 'text-ink-muted hover:text-ink')}
              >
                {item}
              </button>
            ))}
          </div>
        }
      />
      {candidates.error ? (
        <div className="p-4">
          <ErrorState error={candidates.error} />
        </div>
      ) : candidates.isPending ? (
        <Spinner />
      ) : rows.length === 0 ? (
        <EmptyState title={t('No {0}candidates.', filter === 'all' ? '' : `${filter} `)} />
      ) : (
        <Table>
          <thead>
            <tr>
              {canWrite && (
                <Th>
                  <input
                    type="checkbox"
                    aria-label={t('Select every pending row')}
                    checked={pending.length > 0 && pending.every((row) => chosen.has(row.id))}
                    onChange={(event) => setChosen(new Set(event.target.checked ? pending.map((row) => row.id) : []))}
                  />
                </Th>
              )}
              <Th>{t('Trace')}</Th>
              {fields.map((field) => (
                <Th key={field}>{field}</Th>
              ))}
              <Th>{t('Status')}</Th>
              {canWrite && <Th>{''}</Th>}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <CandidateRow key={row.id} row={row} fields={fields} importId={detail.id} canWrite={canWrite} chosen={chosen.has(row.id)} onToggle={() => toggle(row.id)} />
            ))}
          </tbody>
        </Table>
      )}
      {canWrite && selectedRows.length > 0 && <AcceptForm detail={detail} rows={selectedRows} onDone={() => setChosen(new Set())} />}
    </Card>
  );
}

function CandidateRow({
  row,
  fields,
  importId,
  canWrite,
  chosen,
  onToggle,
}: {
  row: CandidateRecord;
  fields: string[];
  importId: number;
  canWrite: boolean;
  chosen: boolean;
  onToggle: () => void;
}) {
  const update = useUpdateCandidate(importId);
  const toast = useToast();
  const [draft, setDraft] = useState<Record<string, string> | null>(null);
  const pending = row.status === 'pending';
  const fail = (error: Error) => toast(error.message, 'error');
  const save = () =>
    draft && update.mutate({ id: row.id, fields: { ...row.fields, ...draft } }, { onSuccess: () => setDraft(null), onError: fail });

  return (
    <tr className="align-top hover:bg-raised/50">
      {canWrite && (
        <Td>{pending && <input type="checkbox" aria-label={t('Select {0}', row.trace_id)} checked={chosen} onChange={onToggle} disabled={row.missing.length > 0} />}</Td>
      )}
      <Td>
        <Mono>{row.trace_id.slice(0, 16)}</Mono>
      </Td>
      {fields.map((field) => (
        <Td key={field}>
          {draft ? (
            <textarea
              aria-label={t('{0} of {1}', field, row.trace_id)}
              value={draft[field] ?? ''}
              onChange={(event) => setDraft({ ...draft, [field]: event.target.value })}
              className="h-16 w-full min-w-40 rounded-md border border-line-strong bg-canvas p-1.5 text-sm"
            />
          ) : row.missing.includes(field) ? (
            <span className="text-warn">{t('empty')}</span>
          ) : (
            <span className="line-clamp-3">{RecordPath.text(row.fields[field])}</span>
          )}
        </Td>
      ))}
      <Td>
        {row.status}
        {row.missing.length > 0 && pending && <p className="text-xs text-warn">{t('fill')} {row.missing.join(', ')} {t('to accept')}</p>}
        {row.reviewed_by && <p className="text-xs text-ink-muted">{t('by')} {row.reviewed_by}</p>}
      </Td>
      {canWrite && (
        <Td>
          <div className="flex justify-end gap-1">
            {draft ? (
              <>
                <Button size="sm" variant="primary" onClick={save} busy={update.isPending} aria-label={t('Save {0}', row.trace_id)}>
                  <Check aria-hidden className="size-4" />
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setDraft(null)} aria-label={t('Cancel')}>
                  <X aria-hidden className="size-4" />
                </Button>
              </>
            ) : pending ? (
              <>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => setDraft(Object.fromEntries(fields.map((field) => [field, RecordPath.text(row.fields[field])])))}
                  aria-label={t('Edit {0}', row.trace_id)}
                >
                  <Pencil aria-hidden className="size-4" />
                </Button>
                <Button size="sm" variant="ghost" onClick={() => update.mutate({ id: row.id, status: 'rejected' }, { onError: fail })} aria-label={t('Reject {0}', row.trace_id)}>
                  <X aria-hidden className="size-4" />
                </Button>
              </>
            ) : row.status === 'rejected' ? (
              <Button size="sm" variant="ghost" onClick={() => update.mutate({ id: row.id, status: 'pending' }, { onError: fail })} aria-label={t('Undo {0}', row.trace_id)}>
                <Undo2 aria-hidden className="size-4" />
              </Button>
            ) : null}
          </div>
        </Td>
      )}
    </tr>
  );
}

const NEW = 'new';

function AcceptForm({ detail, rows, onDone }: { detail: ImportDetail; rows: CandidateRecord[]; onDone: () => void }) {
  const datasets = useAssets('dataset');
  const suites = useSuites();
  const accept = useAcceptCandidates(detail.id);
  const toast = useToast();
  const [target, setTarget] = useState(NEW);
  const [name, setName] = useState('from-traces');
  const [suite, setSuite] = useState('');
  const [note, setNote] = useState(`From ${detail.filename}`);
  const projectDatasets = (datasets.data ?? []).filter((item) => item.project === detail.project);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    accept.mutate(
      {
        candidate_ids: rows.map((row) => row.id),
        dataset_id: target === NEW ? null : Number(target),
        new_dataset_name: target === NEW ? name : null,
        suite: target === NEW && suite ? suite : null,
        note,
      },
      {
        onSuccess: (result) => {
          toast(t('{0} rows added: version {1} of the dataset.', result.accepted, result.number), 'success');
          onDone();
        },
        onError: (error) => toast(error.message, 'error'),
      },
    );
  };

  return (
    <form onSubmit={submit} className="grid gap-4 border-t border-line p-4 sm:grid-cols-2 xl:grid-cols-[14rem_12rem_12rem_1fr_auto] xl:items-end">
      <SelectField label={t('Add to')} value={target} onChange={(event) => setTarget(event.target.value)}>
        <option value={NEW}>{t('A new dataset')}</option>
        {projectDatasets.map((item) => (
          <option key={item.id} value={item.id}>
            {item.name}
          </option>
        ))}
      </SelectField>
      {target === NEW ? (
        <>
          <TextField label={t('Dataset name')} required pattern="[a-z0-9][a-z0-9._-]*" value={name} onChange={(event) => setName(event.target.value)} />
          <SelectField label={t('Check fields of')} value={suite} onChange={(event) => setSuite(event.target.value)}>
            <option value="">{t('No suite')}</option>
            {(suites.data ?? []).map((item) => (
              <option key={item} value={item}>
                {t('suite')} {item}
              </option>
            ))}
          </SelectField>
        </>
      ) : (
        <p className="text-xs text-ink-muted md:col-span-2">{t('The rows go after the rows of the latest version, as one new version.')}</p>
      )}
      <TextField label={t('Note')} value={note} onChange={(event) => setNote(event.target.value)} />
      <Button type="submit" variant="primary" busy={accept.isPending}>
        {t('Add')} {rows.length} {t('to dataset')}
      </Button>
    </form>
  );
}
