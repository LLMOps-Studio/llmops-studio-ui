import { useSearchParams } from 'react-router';
import { useAsset, useAssets, useDatasetSample, useDatasets, useMarkOfficial, useProjects } from '../api/queries';
import type { AssetDetail, AssetKind } from '../api/types';
import { RowEditor } from '../assets/RowEditor';
import { UploadForm } from '../assets/UploadForm';
import { TraceImports } from '../imports/TraceImports';
import { useCanWrite } from '../projects/ProjectContext';
import { useAccess } from '../auth/session';
import { Button, Card, CardHeader, EmptyState, ErrorState, Mono, PageHeader, Spinner, Table, Td, Th, useToast } from '../components/ui';
import { Page } from '../layout/AppShell';
import { formatDate } from '../lib/format';
import { cn } from '../lib/utils';

type Tab = AssetKind | 'built-in' | 'imports';

const TABS: { id: Tab; label: string }[] = [
  { id: 'dataset', label: 'Datasets' },
  { id: 'corpus', label: 'Corpora' },
  { id: 'built-in', label: 'Built-in' },
  { id: 'imports', label: 'Import traces' },
];

export function DatasetsPage() {
  const [params, setParams] = useSearchParams();
  const tab = (params.get('tab') as Tab | null) ?? 'dataset';

  return (
    <Page>
      <PageHeader
        title="Datasets"
        description="Golden sets and documents of the project. Every change is a new version with its own sha256; a gate report names the version it used, so an edit never changes an earlier result."
      />
      <div role="tablist" aria-label="Kind" className="mb-6 flex gap-1 border-b border-line">
        {TABS.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={tab === item.id}
            onClick={() => setParams({ tab: item.id })}
            className={cn(
              '-mb-px border-b-2 px-4 py-2 text-sm',
              tab === item.id ? 'border-primary-400 text-ink' : 'border-transparent text-ink-muted hover:text-ink',
            )}
          >
            {item.label}
          </button>
        ))}
      </div>
      {tab === 'built-in' ? <BuiltIn /> : tab === 'imports' ? <TraceImports /> : <Assets key={tab} kind={tab} />}
    </Page>
  );
}

function Assets({ kind }: { kind: AssetKind }) {
  const [params, setParams] = useSearchParams();
  const assets = useAssets(kind);
  const canWrite = useCanWrite('asset.write');
  const selectedId = Number(params.get('id')) || assets.data?.[0]?.id || null;
  const detail = useAsset(selectedId);
  const number = Number(params.get('v')) || detail.data?.latest?.number || null;
  const select = (id: number, version?: number) =>
    setParams({
      tab: kind,
      id: String(id),
      ...(version ? { v: String(version) } : {}),
    });

  return (
    <div className="space-y-6">
      {assets.error ? (
        <ErrorState error={assets.error} />
      ) : assets.isPending ? (
        <Spinner />
      ) : assets.data.length === 0 ? (
        <Card>
          <EmptyState title={kind === 'dataset' ? 'No datasets yet.' : 'No corpora yet.'}>
            {kind === 'dataset'
              ? 'Upload a JSONL golden set below. An agent can then gate on it (Gate settings on the agent page).'
              : 'Upload a PDF or text document below. The RAG lab and workflows read it by its sha256.'}
          </EmptyState>
        </Card>
      ) : (
        <Card>
          <CardHeader title={kind === 'dataset' ? 'Datasets' : 'Corpora'} />
          <Table>
            <thead>
              <tr>
                <Th>Name</Th>
                <Th>Versions</Th>
                <Th>{kind === 'dataset' ? 'Rows' : 'Type'}</Th>
                <Th>Latest sha256</Th>
                <Th>Updated</Th>
              </tr>
            </thead>
            <tbody>
              {assets.data.map((asset) => (
                <tr
                  key={asset.id}
                  onClick={() => select(asset.id)}
                  aria-selected={asset.id === selectedId}
                  className={cn('cursor-pointer hover:bg-raised/50', asset.id === selectedId && 'bg-raised')}
                >
                  <Td>
                    <Mono>{asset.name}</Mono>
                    {asset.official && <span className="ml-2 rounded-full bg-pass-bg px-2 py-0.5 text-xs text-pass">official v{asset.official}</span>}
                  </Td>
                  <Td>{asset.versions}</Td>
                  <Td>{kind === 'dataset' ? asset.latest?.rows : asset.latest?.media_type}</Td>
                  <Td>
                    <Mono className="text-xs" title={asset.latest?.sha256}>
                      {asset.latest?.sha256.slice(0, 12)}…
                    </Mono>
                  </Td>
                  <Td className="text-xs text-ink-muted">{asset.latest && formatDate(asset.latest.created_at)}</Td>
                </tr>
              ))}
            </tbody>
          </Table>
        </Card>
      )}
      {detail.data && <Versions asset={detail.data} selected={number} onSelect={(version) => select(detail.data.id, version)} />}
      {detail.data && kind === 'dataset' && number !== null && (
        <RowEditor assetId={detail.data.id} number={number} canWrite={canWrite} onSaved={(version) => select(detail.data.id, version.number)} />
      )}
      {canWrite && <UploadForm kind={kind} onCreated={(asset) => select(asset.id)} />}
    </div>
  );
}

function Versions({ asset, selected, onSelect }: { asset: AssetDetail; selected: number | null; onSelect: (number: number) => void }) {
  const access = useAccess();
  const projects = useProjects();
  const mark = useMarkOfficial(asset.id);
  const toast = useToast();
  const team = projects.data?.find((project) => project.slug === asset.project)?.team ?? null;
  const canMark = asset.kind === 'dataset' && (access?.canIn('dataset.mark_official', team, asset.project) ?? false);
  const setOfficial = (version: number | null) =>
    mark.mutate(
      { version, reason: '' },
      {
        onSuccess: () => toast(version === null ? `${asset.name} has no official version.` : `${asset.name} v${version} is official.`, 'success'),
        onError: (error) => toast(error.message, 'error'),
      },
    );
  return (
    <Card>
      <CardHeader title={`${asset.name} · versions`} />
      <Table>
        <thead>
          <tr>
            <Th>Version</Th>
            <Th>sha256</Th>
            <Th>{asset.kind === 'dataset' ? 'Rows' : 'Size'}</Th>
            <Th>Note</Th>
            <Th>Gates of</Th>
            <Th>Created</Th>
            {asset.kind === 'dataset' && <Th>Official</Th>}
          </tr>
        </thead>
        <tbody>
          {asset.history.map((version) => (
            <tr
              key={version.number}
              onClick={() => onSelect(version.number)}
              aria-selected={version.number === selected}
              className={cn('cursor-pointer hover:bg-raised/50', version.number === selected && 'bg-raised')}
            >
              <Td>v{version.number}</Td>
              <Td>
                <Mono className="text-xs" title={version.sha256}>
                  {version.sha256.slice(0, 12)}…
                </Mono>
              </Td>
              <Td>{asset.kind === 'dataset' ? version.rows : `${Math.ceil(version.size_bytes / 1024)} KB`}</Td>
              <Td className="text-xs">{version.note || '—'}</Td>
              <Td className="text-xs">{version.used_by?.length ? version.used_by.join(', ') : '—'}</Td>
              <Td className="text-xs text-ink-muted">
                {formatDate(version.created_at)}
                {version.created_by ? ` · ${version.created_by}` : ''}
              </Td>
              {asset.kind === 'dataset' && (
                <Td onClick={(event) => event.stopPropagation()}>
                  {asset.official === version.number ? (
                    <span className="inline-flex items-center gap-2">
                      <span className="rounded-full bg-pass-bg px-2 py-0.5 text-xs text-pass">official</span>
                      {canMark && (
                        <Button size="sm" variant="ghost" busy={mark.isPending} onClick={() => setOfficial(null)}>
                          Clear
                        </Button>
                      )}
                    </span>
                  ) : (
                    canMark && (
                      <Button size="sm" variant="ghost" busy={mark.isPending} onClick={() => setOfficial(version.number)}>
                        Make official
                      </Button>
                    )
                  )}
                </Td>
              )}
            </tr>
          ))}
        </tbody>
      </Table>
    </Card>
  );
}

/** The golden sets of the suites, reviewed in git with the studio code. */
function BuiltIn() {
  const [params, setParams] = useSearchParams();
  const datasets = useDatasets();
  const selected = params.get('path') ?? datasets.data?.[0]?.path ?? null;
  const sample = useDatasetSample(selected);
  if (datasets.error) return <ErrorState error={datasets.error} />;
  if (datasets.isPending) return <Spinner />;
  if (datasets.data.length === 0) {
    return (
      <Card>
        <EmptyState title="No built-in datasets.">The suites of this install have no dataset files.</EmptyState>
      </Card>
    );
  }
  return (
    <div className="space-y-6">
      <Card>
        <CardHeader title="Built-in datasets" />
        <Table>
          <thead>
            <tr>
              <Th>Dataset</Th>
              <Th>Items</Th>
              <Th>Fields</Th>
              <Th>Expected field</Th>
              <Th>Content hash</Th>
              <Th>Used by</Th>
            </tr>
          </thead>
          <tbody>
            {datasets.data.map((dataset) => (
              <tr
                key={dataset.path}
                onClick={() => setParams({ tab: 'built-in', path: dataset.path })}
                aria-selected={dataset.path === selected}
                className={cn('cursor-pointer hover:bg-raised/50', dataset.path === selected && 'bg-raised')}
              >
                <Td>
                  <Mono>{dataset.path}</Mono>
                </Td>
                <Td>{dataset.items}</Td>
                <Td>
                  <Mono className="text-xs">{dataset.fields.join(', ')}</Mono>
                </Td>
                <Td>{dataset.expected_field ? <Mono>{dataset.expected_field}</Mono> : '—'}</Td>
                <Td>
                  <Mono className="text-xs" title={dataset.sha256}>
                    sha {dataset.sha256.slice(0, 8)}…
                  </Mono>
                </Td>
                <Td>{dataset.suites.length ? dataset.suites.join(', ') : <span className="text-ink-muted">no suite</span>}</Td>
              </tr>
            ))}
          </tbody>
        </Table>
      </Card>
      {selected && (
        <Card>
          <CardHeader
            title={`${selected} · sample`}
            actions={
              sample.data && (
                <span className="text-xs text-ink-muted">
                  first {sample.data.rows.length} of {sample.data.total}
                </span>
              )
            }
          />
          {sample.error ? (
            <div className="p-4">
              <ErrorState error={sample.error} />
            </div>
          ) : !sample.data ? (
            <Spinner />
          ) : (
            <pre className="max-h-96 overflow-auto p-4 font-mono text-xs leading-relaxed text-ink-soft">
              {sample.data.rows.map((row) => JSON.stringify(row)).join('\n')}
            </pre>
          )}
        </Card>
      )}
    </div>
  );
}
