import { useSearchParams } from 'react-router';
import { useAsset, useAssets, useDatasetSample, useDatasets, useMarkOfficial, useProjects } from '../api/queries';
import type { AssetDetail, AssetKind } from '../api/types';
import { RowEditor } from '../assets/RowEditor';
import { UploadForm } from '../assets/UploadForm';
import { TraceImports } from '../imports/TraceImports';
import { useCanWrite } from '../projects/ProjectContext';
import { useAccess } from '../auth/session';
import { BUTTON_BASE, BUTTON_SIZES, BUTTON_VARIANTS, Button, Card, CardHeader, Chips, EmptyState, ErrorState, Mono, PageHeader, Spinner, Table, Tag, Td, Th, useToast } from '../components/ui';
import { Page } from '../layout/AppShell';
import { formatDate } from '../lib/format';
import { cn } from '../lib/utils';
import { t } from '../i18n';

type Tab = 'all' | AssetKind | 'built-in' | 'imports';
const TABS: Tab[] = ['all', 'dataset', 'corpus', 'built-in', 'imports'];

/** Golden sets, corpora, built-in suite files and trace imports (canvas: Datasets). */
export function DatasetsPage() {
  const [params, setParams] = useSearchParams();
  const raw = params.get('tab') as Tab | null;
  const tab: Tab = raw && TABS.includes(raw) ? raw : 'all';
  const datasets = useAssets('dataset');
  const corpora = useAssets('corpus');
  const builtIn = useDatasets();
  const canWrite = useCanWrite('asset.write');
  const count = (items: unknown[] | undefined) => (items ? ` ${items.length}` : '');

  return (
    <Page>
      <PageHeader
        title={t('Datasets')}
        description={t('Golden sets, corpora and suites. Each edit is a new version with its own sha256, so an edit never changes an earlier gate result.')}
        actions={
          <>
            <Button onClick={() => setParams({ tab: 'imports' })}>{t('Import traces')}</Button>
            {canWrite && tab !== 'built-in' && tab !== 'imports' && (
              <a href="#upload" className={cn(BUTTON_BASE, BUTTON_SIZES.md, BUTTON_VARIANTS.primary)}>
                {t('Upload')}
              </a>
            )}
          </>
        }
      />
      <Chips
        label={t('Kind')}
        value={tab}
        onChange={(value) => setParams(value === 'all' ? {} : { tab: value })}
        options={[
          { value: 'all', label: t('All{0}', datasets.data && corpora.data ? ` ${datasets.data.length + corpora.data.length}` : '') },
          { value: 'dataset', label: t('Golden sets{0}', count(datasets.data)) },
          { value: 'corpus', label: t('Corpora{0}', count(corpora.data)) },
          { value: 'built-in', label: t('Built-in suites{0}', count(builtIn.data)) },
          { value: 'imports', label: t('Trace candidates') },
        ]}
      />
      {tab === 'built-in' ? <BuiltIn /> : tab === 'imports' ? <TraceImports /> : <Assets key={tab} kinds={tab === 'all' ? ['dataset', 'corpus'] : [tab]} />}
    </Page>
  );
}

function Assets({ kinds }: { kinds: AssetKind[] }) {
  const [params, setParams] = useSearchParams();
  const datasets = useAssets('dataset');
  const corpora = useAssets('corpus');
  const canWrite = useCanWrite('asset.write');
  const lists = kinds.map((kind) => (kind === 'dataset' ? datasets : corpora));
  const error = lists.find((list) => list.error)?.error;
  const pending = lists.some((list) => list.isPending);
  const assets = lists.flatMap((list) => list.data ?? []);
  const selectedId = Number(params.get('id')) || assets[0]?.id || null;
  const detail = useAsset(selectedId);
  const number = Number(params.get('v')) || detail.data?.latest?.number || null;
  const select = (id: number, version?: number) =>
    setParams((current) => {
      const next = new URLSearchParams(current);
      next.set('id', String(id));
      if (version) next.set('v', String(version));
      else next.delete('v');
      return next;
    });

  return (
    <>
      {error ? (
        <ErrorState error={error} />
      ) : pending ? (
        <Spinner />
      ) : assets.length === 0 ? (
        <Card>
          <EmptyState title={kinds.length > 1 ? t('No datasets or corpora yet.') : kinds[0] === 'dataset' ? t('No datasets yet.') : t('No corpora yet.')}>
            {kinds.includes('dataset')
              ? t('Upload a JSONL golden set below. An agent can then gate on it (Gate settings on the agent page).')
              : t('Upload a PDF or text document below. The RAG lab and workflows read it by its sha256.')}
          </EmptyState>
        </Card>
      ) : (
        <div className="grid gap-4 lg:grid-cols-3">
          <ul aria-label={t('Datasets')} className="grid content-start gap-3.5 sm:grid-cols-2 lg:col-span-2">
            {assets.map((asset) => (
              <li key={asset.id}>
                <button
                  type="button"
                  onClick={() => select(asset.id)}
                  aria-pressed={asset.id === selectedId}
                  className={cn(
                    'eb-enter flex h-full w-full flex-col gap-2.5 rounded-[14px] border bg-surface p-4 text-left text-ink backdrop-blur-sm transition hover:-translate-y-0.5 hover:shadow-lg',
                    asset.id === selectedId ? 'border-primary-500' : 'border-line hover:border-line-strong',
                  )}
                >
                  <span className="flex w-full items-center gap-2">
                    <Mono className="truncate text-[15px] font-semibold text-strong">{asset.name}</Mono>
                    <Tag>{asset.kind === 'dataset' ? t('golden set') : t('corpus')}</Tag>
                    <span className="flex-1" />
                    {asset.official && <span className="rounded-full bg-amber-soft px-2 py-0.5 text-[11px] font-bold text-link">{t('official v')}{asset.official}</span>}
                  </span>
                  <span className="flex gap-3.5 text-xs text-ink-muted">
                    <span>{asset.kind === 'dataset' ? t('{0} rows', asset.latest?.rows ?? '–') : asset.latest?.media_type}</span>
                    <span>v{asset.latest?.number ?? asset.versions}</span>
                    <span>{asset.versions} {t('versions')}</span>
                    {asset.latest && <span>{formatDate(asset.latest.created_at)}</span>}
                  </span>
                  <Mono className="text-[11px] text-ink-muted" title={asset.latest?.sha256}>
                    sha256 {asset.latest ? `${asset.latest.sha256.slice(0, 4)}…${asset.latest.sha256.slice(-4)}` : '–'}
                  </Mono>
                </button>
              </li>
            ))}
          </ul>
          {detail.data && <Versions asset={detail.data} selected={number} onSelect={(version) => select(detail.data.id, version)} />}
        </div>
      )}
      {detail.data && detail.data.kind === 'dataset' && number !== null && (
        <div id="rows" className="scroll-mt-24">
          <RowEditor assetId={detail.data.id} number={number} canWrite={canWrite} onSaved={(version) => select(detail.data.id, version.number)} />
        </div>
      )}
      {canWrite && (
        // "All" uploads a golden set; the Corpora chip uploads a document.
        <div id="upload" className="scroll-mt-24">
          <UploadForm kind={kinds[0]} onCreated={(asset) => select(asset.id)} />
        </div>
      )}
    </>
  );
}

/** The versions of one asset as a timeline (canvas: Datasets aside). */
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
        onSuccess: () => toast(version === null ? t('{0} has no official version.', asset.name) : t('{0} v{1} is official.', asset.name, version), 'success'),
        onError: (error) => toast(error.message, 'error'),
      },
    );
  const latest = asset.history[0];
  return (
    <Card aria-label={t('{0}, versions', asset.name)} className="flex flex-col gap-3.5 self-start p-[18px]">
      <div className="flex items-center gap-2">
        <Mono className="text-[15px] font-semibold text-strong">{asset.name}</Mono>
        <span className="text-xs text-ink-muted">
          {asset.kind === 'dataset' ? t('golden set · {0} rows', latest?.rows ?? '–') : t('corpus · {0}', latest?.media_type ?? '')}
        </span>
      </div>
      <ol className="flex flex-col">
        {asset.history.map((version) => {
          const official = asset.official === version.number;
          const chosen = version.number === selected;
          return (
            <li key={version.number} className="flex gap-3">
              <span className="flex flex-col items-center">
                <span aria-hidden className={cn('mt-[3px] size-3 rounded-full', official || chosen ? 'bg-primary-500' : 'bg-ink-muted')} />
                <span aria-hidden className="w-0.5 flex-1 bg-line-strong" />
              </span>
              <button type="button" onClick={() => onSelect(version.number)} aria-pressed={chosen} className="flex flex-col gap-0.5 pb-3.5 text-left">
                <span className={cn('text-[13px] font-semibold', chosen ? 'text-link' : 'text-strong')}>
                  v{version.number} · {version.note || t('upload')}
                </span>
                <span className="text-xs text-ink-muted">
                  {version.created_by ?? t('unknown')} · {formatDate(version.created_at)}
                  {version.used_by?.length ? t(' · gates of {0}', version.used_by.join(', ')) : ''}
                  {official ? t(' · official') : ''}
                </span>
                <Mono className="text-[11px] text-ink-muted" title={version.sha256}>
                  {version.sha256.slice(0, 12)}… · {asset.kind === 'dataset' ? t('{0} rows', version.rows) : t('{0} KB', Math.ceil(version.size_bytes / 1024))}
                </Mono>
              </button>
            </li>
          );
        })}
      </ol>
      <div className="flex flex-wrap gap-2">
        {asset.kind === 'dataset' && (
          <a href="#rows" className={cn(BUTTON_BASE, BUTTON_SIZES.sm, 'min-h-[34px]', BUTTON_VARIANTS.secondary)}>
            {t('Open rows')}
          </a>
        )}
        {canMark &&
          selected !== null &&
          (asset.official === selected ? (
            <Button size="sm" className="min-h-[34px]" busy={mark.isPending} onClick={() => setOfficial(null)}>
              {t('Clear official')}
            </Button>
          ) : (
            <Button size="sm" className="min-h-[34px]" busy={mark.isPending} onClick={() => setOfficial(selected)}>
              {t('Make official')}
            </Button>
          ))}
      </div>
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
        <EmptyState title={t('No built-in datasets.')}>{t('The suites of this install have no dataset files.')}</EmptyState>
      </Card>
    );
  }
  return (
    <div className="space-y-6">
      <Card>
        <CardHeader title={t('Built-in datasets')} />
        <Table>
          <thead>
            <tr>
              <Th>{t('Dataset')}</Th>
              <Th>{t('Items')}</Th>
              <Th>{t('Fields')}</Th>
              <Th>{t('Expected field')}</Th>
              <Th>{t('Content hash')}</Th>
              <Th>{t('Used by')}</Th>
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
                <Td>{dataset.suites.length ? dataset.suites.join(', ') : <span className="text-ink-muted">{t('no suite')}</span>}</Td>
              </tr>
            ))}
          </tbody>
        </Table>
      </Card>
      {selected && (
        <Card>
          <CardHeader
            title={t('{0} · sample', selected)}
            actions={
              sample.data && (
                <span className="text-xs text-ink-muted">
                  {t('first')} {sample.data.rows.length} {t('of')} {sample.data.total}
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
