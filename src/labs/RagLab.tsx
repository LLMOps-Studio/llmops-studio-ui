import { useMutation } from '@tanstack/react-query';
import { Play, Upload } from 'lucide-react';
import { useRef, useState } from 'react';
import { CartesianGrid, Label, ResponsiveContainer, Scatter, ScatterChart, Tooltip, XAxis, YAxis } from 'recharts';
import { Button, Card, CardHeader, EmptyState, ErrorState, Mono, Table, Td, Term, TextAreaField, TextField, Th } from '../components/ui';
import { Kpi } from '../components/release';
import { formatSeconds } from '../lib/format';
import { cn } from '../lib/utils';
import { CorpusPicker } from './CorpusPicker';
import { parseNumbers, score } from './format';
import { LABS } from './labApi';
import { LabShell, type LabInfo } from './LabShell';
import { ModelSelect } from './ModelSelect';
import type { ExtractedDocument, RagBenchmark, RagRow } from './types';

const lab = LABS.rag;

export const RAG_LAB: LabInfo = {
  title: 'RAG lab',
  description: 'Grid-searches chunk size, overlap and model. A judge scores the answers; latency is shown as percentiles.',
  node: 'rag_benchmark',
  standalone: 'rag',
  api: lab,
};

const MAX_BYTES = 10_000_000;
const KNOWLEDGE =
  'Refund policy. A customer gets a full refund when they cancel within 14 days and made at most 500 API calls. After 14 days, or after more than 500 calls, no refund is given. Refunds go back to the original card within 5 business days.';

export function RagLab() {
  const file = useRef<HTMLInputElement>(null);
  const [knowledge, setKnowledge] = useState(KNOWLEDGE);
  const [source, setSource] = useState('sample policy text');
  const [queries, setQueries] = useState('How long is the refund window?\nWhere does the refund money go?');
  const [model, setModel] = useState('');
  const [judge, setJudge] = useState('');
  const [sizes, setSizes] = useState('200, 400');
  const [overlaps, setOverlaps] = useState('20');

  const chunkSizes = parseNumbers(sizes);
  const chunkOverlaps = parseNumbers(overlaps);
  const questions = queries.split('\n').map((line) => line.trim()).filter(Boolean);
  const configs = chunkSizes.length * chunkOverlaps.length;

  const upload = useMutation({
    mutationFn: ({ picked }: { picked: File; label?: string }) => {
      if (picked.size > MAX_BYTES) throw new Error('The file is larger than 10 MB.');
      return lab.upload<ExtractedDocument>('/extract-document', picked);
    },
    onSuccess: (document, { label }) => {
      setKnowledge(document.text);
      setSource(`${label ?? document.filename} · ${document.characters.toLocaleString()} characters`);
    },
  });
  const benchmark = useMutation({
    mutationFn: () =>
      lab.post<RagBenchmark>('/benchmark', {
        raw_text: knowledge,
        test_queries: questions,
        chunk_sizes: chunkSizes,
        chunk_overlaps: chunkOverlaps,
        models: [model],
        judge_model: judge || null,
      }),
  });
  const best = benchmark.data?.results.find((row) => row.run_name === benchmark.data?.best_run);

  return (
    <LabShell info={RAG_LAB}>
      <Card>
        <CardHeader title="Benchmark setup" />
        <div className="grid gap-6 p-4 xl:grid-cols-2">
          <div className="space-y-4">
            <div className="space-y-1.5">
              <p className="text-sm font-medium text-ink-soft">Knowledge base</p>
              <input ref={file} type="file" accept=".pdf,.txt" hidden onChange={(event) => event.target.files?.[0] && upload.mutate({ picked: event.target.files[0] })} />
              <Button size="sm" onClick={() => file.current?.click()} busy={upload.isPending}>
                <Upload aria-hidden className="size-4" /> Choose a file · PDF, TXT · max 10 MB
              </Button>
              <CorpusPicker onPick={(picked, label) => upload.mutate({ picked, label })} />
              <p className="text-xs text-ink-muted">Loaded: {source}</p>
              {upload.error && <ErrorState error={upload.error} />}
            </div>
            <TextAreaField label="Knowledge text" rows={5} value={knowledge} onChange={(event) => setKnowledge(event.target.value)} />
          </div>
          <div className="space-y-4">
            <TextAreaField label="Test questions (one per line)" rows={4} value={queries} onChange={(event) => setQueries(event.target.value)} hint={`${questions.length} questions`} />
            <ModelSelect value={model} onChange={setModel} />
            {!model && <p className="text-xs text-ink-muted">Choose a model: the grid runs each configuration on it.</p>}
            <ModelSelect value={judge} onChange={setJudge} label="Judge model" />
            <div className="grid gap-4 sm:grid-cols-2">
              <TextField label="Chunk sizes" value={sizes} onChange={(event) => setSizes(event.target.value)} />
              <TextField label="Overlaps" value={overlaps} onChange={(event) => setOverlaps(event.target.value)} />
            </div>
            <Button variant="primary" onClick={() => benchmark.mutate()} busy={benchmark.isPending} disabled={!model || !configs || !questions.length || !knowledge.trim()}>
              <Play aria-hidden className="size-4" /> Run grid · {configs} config{configs === 1 ? '' : 's'}
            </Button>
            {benchmark.error && <ErrorState error={benchmark.error} />}
          </div>
        </div>
      </Card>

      {benchmark.data &&
        (benchmark.data.results.length === 0 ? (
          <Card>
            <EmptyState title="No configuration finished.">Check the lab log: the model may be missing or out of memory.</EmptyState>
          </Card>
        ) : (
          <>
            {best && (
              <div className="grid gap-4 sm:grid-cols-3">
                <Kpi label="Best config" value={`${best.chunk_size} / ${best.chunk_overlap}`} hint={best.model} />
                <Kpi label="Faithfulness" value={score(best.avg_faithfulness)} hint={<Term name="faithfulness">judge score</Term>} />
                <Kpi label="Answer p95" value={formatSeconds(best.latency_p95)} hint={`p50 ${formatSeconds(best.latency_p50)} · n = ${best.latency_n}`} />
              </div>
            )}
            <RagLeaderboard rows={benchmark.data.results} best={benchmark.data.best_run} />
            <TradeOffChart rows={benchmark.data.results} />
          </>
        ))}
    </LabShell>
  );
}

function RagLeaderboard({ rows, best }: { rows: RagRow[]; best: string | null }) {
  return (
    <Card>
      <CardHeader title="Leaderboard" />
      <Table>
        <thead>
          <tr>
            <Th>Model</Th>
            <Th>Chunk / overlap</Th>
            <Th>
              <Term name="faithfulness">Faithfulness</Term>
            </Th>
            <Th>Relevance</Th>
            <Th>
              <Term name="p95">p50 / p95</Term>
            </Th>
            <Th>
              <Term name="judge">Judge p50 / p95 · tokens</Term>
            </Th>
            <Th>
              <Term name="pareto">Pareto</Term>
            </Th>
          </tr>
        </thead>
        <tbody>
          {[...rows]
            .sort((a, b) => b.quality - a.quality)
            .map((row) => (
              <tr key={row.run_name} className={cn(row.run_name === best && 'bg-primary-900/20')}>
                <Td>
                  <Mono>{row.model}</Mono>
                </Td>
                <Td>
                  {row.chunk_size} / {row.chunk_overlap}
                </Td>
                <Td>{score(row.avg_faithfulness)}</Td>
                <Td>{score(row.avg_relevance)}</Td>
                <Td>
                  {formatSeconds(row.latency_p50)} / {formatSeconds(row.latency_p95)}
                </Td>
                <Td>
                  {row.judge_calls ? (
                    <span title={`${row.judge_model} · ${row.judge_calls} calls`}>
                      {formatSeconds(row.judge_latency_p50 ?? 0)} / {formatSeconds(row.judge_latency_p95 ?? 0)} ·{' '}
                      {((row.judge_prompt_tokens ?? 0) + (row.judge_completion_tokens ?? 0)).toLocaleString()}
                    </span>
                  ) : (
                    '—'
                  )}
                </Td>
                <Td>{row.pareto ? 'yes' : '—'}</Td>
              </tr>
            ))}
        </tbody>
      </Table>
    </Card>
  );
}

function TradeOffChart({ rows }: { rows: RagRow[] }) {
  const points = rows.map((row) => ({ x: row.latency_p95, y: row.quality, name: `${row.model} ${row.chunk_size}/${row.chunk_overlap}`, pareto: row.pareto }));
  return (
    <Card>
      <CardHeader title="Trade-off: quality vs p95 latency" />
      <div className="h-72 p-4">
        <ResponsiveContainer>
          <ScatterChart margin={{ top: 8, right: 16, bottom: 24, left: 8 }}>
            <CartesianGrid stroke="var(--color-line)" />
            <XAxis type="number" dataKey="x" stroke="var(--color-ink-muted)" tickFormatter={(value: number) => `${value.toFixed(1)} s`}>
              <Label value="p95 latency" position="bottom" fill="var(--color-ink-muted)" />
            </XAxis>
            <YAxis type="number" dataKey="y" domain={[0, 1]} stroke="var(--color-ink-muted)" />
            <Tooltip formatter={(value) => Number(value).toFixed(2)} labelFormatter={() => ''} />
            <Scatter data={points.filter((point) => point.pareto)} fill="var(--color-pass)" name="Pareto" />
            <Scatter data={points.filter((point) => !point.pareto)} fill="var(--color-ink-muted)" name="Other" />
          </ScatterChart>
        </ResponsiveContainer>
      </div>
      <p className="border-t border-line px-4 py-2 text-xs text-ink-muted">Quality is the mean of faithfulness and relevance. Up and to the left is better.</p>
    </Card>
  );
}
