import { Copy } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import type { NodeRun } from '../api/types';
import { Button, IntervalTrack, Modal, Mono, Pager, SearchBox, Segmented, StateChip, Table, Td, Th, useToast } from '../components/ui';
import { I18n, t } from '../i18n';
import { formatSeconds } from '../lib/format';
import { portColor, type StudioEdge, type StudioNode } from './model';
import { NodeData, type PortData } from './NodeData';

const PAGE = 20;

/** A window with what a node got before it ran and what it gave after. */
export function NodeDataWindow({ node, runs, lines, onClose }: { node: StudioNode; runs: NodeRun[]; lines: StudioEdge[]; onClose: () => void }) {
  const [view, setView] = useState<'table' | 'json'>('table');
  const data = new NodeData(runs, lines);
  const run = runs.find((item) => item.node_id === node.id);
  const { spec, config } = node.data;
  const settings = Object.fromEntries(Object.entries(config).filter(([, value]) => value !== null && value !== undefined && value !== ''));
  return (
    <Modal
      title={
        <span className="flex flex-wrap items-center gap-2.5">
          {spec.title}
          {run && <StateChip tone={run.status === 'succeeded' ? 'good' : run.status === 'failed' ? 'bad' : run.status === 'running' ? 'wait' : 'none'}>{t(run.status).toLocaleUpperCase(I18n.language)}</StateChip>}
          {run?.duration_s != null && <span className="text-xs font-normal text-ink-muted">{formatSeconds(run.duration_s)}</span>}
        </span>
      }
      size="xl"
      onClose={onClose}
    >
      <div className="mb-3 flex justify-end">
        <Segmented
          label={t('View')}
          value={view}
          onChange={setView}
          options={[
            { value: 'table', label: t('Table') },
            { value: 'json', label: 'JSON' },
          ]}
        />
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Side title={t('Input')} note={t('before it ran')}>
          {data.inputs(node.id, spec.inputs).map((item) => (
            <PortValue key={`${item.port}-${item.from}`} item={item} view={view} />
          ))}
          {spec.inputs.length === 0 && <PortValue item={{ port: t('Settings'), type: 'settings', from: '', value: settings }} view={view} />}
        </Side>
        <Side title={t('Output')} note={t('after it ran')}>
          {run?.error_message ? (
            <p role="alert" className="rounded-xl border border-fail-bar px-3 py-2.5 text-[13px] break-words text-fail">
              {run.error_message}
            </p>
          ) : (
            data.outputs(node.id, spec.outputs).map((item) => <PortValue key={item.port} item={item} view={view} />)
          )}
        </Side>
      </div>
    </Modal>
  );
}

function Side({ title, note, children }: { title: string; note: string; children: ReactNode }) {
  return (
    <section aria-label={title} className="flex min-w-0 flex-col gap-3 rounded-xl bg-well p-3.5">
      <h3 className="flex items-baseline gap-2 text-sm font-semibold text-strong">
        {title}
        <span className="text-xs font-normal text-ink-muted">{note}</span>
      </h3>
      {children}
    </section>
  );
}

function PortValue({ item, view }: { item: PortData; view: 'table' | 'json' }) {
  const toast = useToast();
  const json = JSON.stringify(item.value, null, 2);
  return (
    <div className="flex min-w-0 flex-col gap-2 rounded-xl border border-line bg-pop p-3">
      <div className="flex min-w-0 items-center gap-2 text-[13px]">
        <span aria-hidden className="size-2 shrink-0 rounded-full" style={{ background: portColor(item.type) }} />
        <span className="font-semibold text-strong">{item.port}</span>
        {item.from && <Mono className="truncate text-[11px] text-ink-muted">← {item.from}</Mono>}
        <span className="flex-1" />
        {item.value !== undefined && (
          <Button size="sm" variant="ghost" aria-label={t('Copy {0}', item.port)} onClick={() => void navigator.clipboard?.writeText(json).then(() => toast(t('Copied')))}>
            <Copy aria-hidden className="size-3.5" />
          </Button>
        )}
      </div>
      {item.value === undefined ? (
        <p className="text-xs text-ink-muted">{t('No value yet.')}</p>
      ) : view === 'json' ? (
        <pre className="max-h-96 overflow-auto rounded-lg bg-canvas p-2.5 font-mono text-[11px] leading-relaxed text-ink-soft">{json}</pre>
      ) : (
        <Value value={item.value} />
      )}
    </div>
  );
}

function Value({ value }: { value: unknown }) {
  const table = NodeData.table(value);
  if (table) return <Rows {...table} />;
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return <Text>{NodeData.text(value)}</Text>;
  const bag = value as Record<string, unknown>;
  if (typeof bag.lower === 'number' && typeof bag.upper === 'number' && typeof bag.n === 'number')
    return (
      <div className="flex flex-col gap-2">
        <span className="font-mono text-lg text-strong">
          {String(bag.k)}/{bag.n} <span className="text-xs text-ink-muted">{`[${bag.lower.toFixed(2)}, ${bag.upper.toFixed(2)}]`}</span>
        </span>
        <IntervalTrack lower={bag.lower} upper={bag.upper} tone="pass" label={t('from {0} to {1}', bag.lower.toFixed(2), bag.upper.toFixed(2))} />
      </div>
    );
  return (
    <dl className="flex flex-col gap-2">
      {Object.entries(bag)
        .filter(([, field]) => field !== null && field !== '')
        .map(([name, field]) => (
          <div key={name} className="min-w-0">
            <dt className="text-[11px] text-ink-muted">{name}</dt>
            <dd className="min-w-0">
              <Text>{typeof field === 'object' ? JSON.stringify(field, null, 1) : NodeData.text(field)}</Text>
            </dd>
          </div>
        ))}
    </dl>
  );
}

function Text({ children }: { children: string }) {
  return <p className="max-h-52 overflow-auto text-[13px] break-words whitespace-pre-wrap text-ink">{children}</p>;
}

function Rows({ columns, rows }: { columns: string[]; rows: string[][] }) {
  const [search, setSearch] = useState('');
  const [offset, setOffset] = useState(0);
  const wanted = search.trim().toLowerCase();
  const found = wanted ? rows.filter((row) => row.some((cell) => cell.toLowerCase().includes(wanted))) : rows;
  return (
    <div className="flex min-w-0 flex-col gap-2">
      {rows.length > PAGE && (
        <SearchBox
          label={t('Search {0} rows', rows.length)}
          value={search}
          onChange={(value) => {
            setSearch(value);
            setOffset(0);
          }}
        />
      )}
      <div className="max-h-96 overflow-auto">
        <Table>
          <thead>
            <tr>
              {columns.map((column) => (
                <Th key={column}>{column}</Th>
              ))}
            </tr>
          </thead>
          <tbody>
            {found.slice(offset, offset + PAGE).map((row, index) => (
              <tr key={`${row[0]}-${offset + index}`}>
                {row.map((cell, column) => (
                  <Td key={columns[column]} className="max-w-72 min-w-0 align-top font-mono text-xs break-words whitespace-pre-wrap text-ink">
                    {cell}
                  </Td>
                ))}
              </tr>
            ))}
          </tbody>
        </Table>
      </div>
      <Pager offset={offset} limit={PAGE} total={found.length} onChange={setOffset} />
    </div>
  );
}
