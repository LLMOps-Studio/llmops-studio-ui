import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Play, Repeat, Save } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Button, Card, CardHeader, EmptyState, ErrorState, Mono, SelectField, Spinner, Table, Td, Term, TextAreaField, TextField, Th, useToast } from '../components/ui';
import { formatSeconds } from '../lib/format';
import { cn } from '../lib/utils';
import { rateWithInterval, score } from './format';
import { LABS } from './labApi';
import { LabShell, type LabInfo } from './LabShell';
import { ModelSelect } from './ModelSelect';
import type { LeaderboardRow, PromptDiff, PromptRun, PromptVersion } from './types';

const lab = LABS.prompt;

export const PROMPT_LAB: LabInfo = {
  title: 'Prompt lab',
  description: 'Edits, versions and tests prompts. Run a prompt once or five times, compare two versions, and score versions on the golden set.',
  node: 'prompt_evaluate',
  standalone: 'prompt',
  api: lab,
};

const CUSTOM = 'custom';
const keys = {
  versions: ['lab', 'prompt', 'versions'] as const,
  leaderboard: ['lab', 'prompt', 'leaderboard'] as const,
};

export function PromptLab() {
  const versions = useQuery({ queryKey: keys.versions, queryFn: () => lab.get<PromptVersion[]>('/prompts') });
  return (
    <LabShell info={PROMPT_LAB}>
      {versions.error ? (
        <ErrorState error={versions.error} />
      ) : versions.isPending ? (
        <Spinner />
      ) : (
        <>
          <Editor versions={versions.data} />
          <DiffCard versions={versions.data} />
          <Leaderboard />
        </>
      )}
    </LabShell>
  );
}

function Editor({ versions }: { versions: PromptVersion[] }) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const [version, setVersion] = useState(versions.at(-1)?.version ?? CUSTOM);
  const [model, setModel] = useState('');
  const stored = versions.find((item) => item.version === version);
  const [template, setTemplate] = useState(stored?.template ?? '');
  const [context, setContext] = useState('Refunds are accepted within 45 days of delivery with a receipt.');
  const [question, setQuestion] = useState('Can I return an item after 60 days?');

  useEffect(() => {
    if (stored) setTemplate(stored.template);
  }, [stored]);

  const edited = !stored || template !== stored.template;
  const nextVersion = `v${versions.length + 1}`;

  const save = useMutation({
    mutationFn: () => lab.post<PromptVersion>('/prompts', { template, description: 'Saved from the Prompt lab' }),
    onSuccess: async (saved) => {
      await queryClient.invalidateQueries({ queryKey: keys.versions });
      setVersion(saved.version);
      toast(`Saved as ${saved.version}. A saved version cannot change.`);
    },
  });
  const run = useMutation({
    mutationFn: (repeats: number) =>
      lab.post<PromptRun>('/run', {
        ...(edited ? { template } : { version }),
        context,
        question,
        model: model || null,
        repeats,
      }),
  });
  const evaluate = useMutation({
    mutationFn: () =>
      lab.post('/evaluate', {
        prompt_version: edited ? CUSTOM : version,
        custom_template: edited ? template : null,
        model: model || null,
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: keys.leaderboard }),
  });

  return (
    <div className="grid gap-6 xl:grid-cols-2">
      <Card>
        <CardHeader title="Prompt under test" />
        <div className="space-y-4 p-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <SelectField label="Version" value={version} onChange={(event) => setVersion(event.target.value)}>
              {versions.map((item) => (
                <option key={item.version} value={item.version}>
                  {item.name}@{item.version} {item.source === 'saved' ? '(saved)' : ''}
                </option>
              ))}
              <option value={CUSTOM}>custom (unsaved)</option>
            </SelectField>
            <ModelSelect value={model} onChange={setModel} />
          </div>
          <TextAreaField
            label="Template"
            rows={8}
            value={template}
            onChange={(event) => setTemplate(event.target.value)}
            hint={edited ? 'Edited: runs use this text, not the stored version.' : 'Must contain {context} and {question}.'}
          />
          {save.error && <ErrorState error={save.error} />}
          {evaluate.error && <ErrorState error={evaluate.error} />}
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => save.mutate()} busy={save.isPending} disabled={!edited || !template.trim()}>
              <Save aria-hidden className="size-4" /> Save as {nextVersion}
            </Button>
            <Button variant="primary" onClick={() => evaluate.mutate()} busy={evaluate.isPending}>
              <Play aria-hidden className="size-4" /> {evaluate.isPending ? 'Scoring the golden set…' : 'Run suite'}
            </Button>
          </div>
          <p className="text-xs text-ink-muted">Run suite scores every golden item with a judge model. It takes about a minute on a 3B model.</p>
        </div>
      </Card>
      <Card>
        <CardHeader title="Sandbox" />
        <div className="space-y-4 p-4">
          <TextAreaField label="Context" rows={3} value={context} onChange={(event) => setContext(event.target.value)} />
          <TextField label="Question" value={question} onChange={(event) => setQuestion(event.target.value)} />
          <div className="flex flex-wrap gap-2">
            <Button variant="primary" onClick={() => run.mutate(1)} busy={run.isPending && run.variables === 1}>
              <Play aria-hidden className="size-4" /> Run once
            </Button>
            <Button onClick={() => run.mutate(5)} busy={run.isPending && run.variables === 5}>
              <Repeat aria-hidden className="size-4" /> Run 5× (<Term name="determinism">determinism</Term>)
            </Button>
          </div>
          {run.error && <ErrorState error={run.error} />}
          {run.data && (
            <div className="space-y-2 rounded-lg border border-line bg-canvas p-3">
              <p className="whitespace-pre-wrap text-sm text-ink">{run.data.outputs[0]}</p>
              <p className="flex flex-wrap gap-3 text-xs text-ink-muted">
                <span className={cn(run.data.identical === run.data.outputs.length ? 'text-pass' : 'text-warn')}>
                  {run.data.identical} / {run.data.outputs.length} identical
                </span>
                <span>p50 {formatSeconds(run.data.latency_p50_s)}</span>
                <Mono>{run.data.model}</Mono>
              </p>
            </div>
          )}
        </div>
      </Card>
    </div>
  );
}

function DiffCard({ versions }: { versions: PromptVersion[] }) {
  const names = versions.map((item) => item.version);
  const [base, setBase] = useState(names.at(-2) ?? names[0] ?? '');
  const [head, setHead] = useState(names.at(-1) ?? '');
  const diff = useQuery({
    queryKey: ['lab', 'prompt', 'diff', base, head],
    enabled: Boolean(base && head && base !== head),
    queryFn: () => lab.get<PromptDiff>('/diff', { base, head }),
  });
  return (
    <Card>
      <CardHeader
        title={`Diff ${base} → ${head}`}
        actions={
          <div className="flex gap-2">
            <VersionPicker label="Base" names={names} value={base} onChange={setBase} />
            <VersionPicker label="Head" names={names} value={head} onChange={setHead} />
          </div>
        }
      />
      {base === head ? (
        <EmptyState title="Choose two different versions." />
      ) : diff.error ? (
        <div className="p-4">
          <ErrorState error={diff.error} />
        </div>
      ) : !diff.data ? (
        <Spinner />
      ) : (
        <pre className="overflow-x-auto p-4 font-mono text-xs leading-relaxed">
          {diff.data.lines.map((line, index) => (
            <div key={index} className={cn(line.op === '+' && 'bg-pass-bg text-pass', line.op === '-' && 'bg-fail-bg text-fail')}>
              {line.op} {line.text}
            </div>
          ))}
        </pre>
      )}
    </Card>
  );
}

function VersionPicker({ label, names, value, onChange }: { label: string; names: string[]; value: string; onChange: (name: string) => void }) {
  return (
    <select
      aria-label={label}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      className="h-8 rounded-lg border border-line-strong bg-canvas px-2 text-sm"
    >
      {names.map((name) => (
        <option key={name}>{name}</option>
      ))}
    </select>
  );
}

function Leaderboard() {
  const rows = useQuery({ queryKey: keys.leaderboard, queryFn: () => lab.get<LeaderboardRow[]>('/leaderboard') });
  return (
    <Card>
      <CardHeader title="Leaderboard" />
      {rows.error ? (
        <div className="p-4">
          <ErrorState error={rows.error} />
        </div>
      ) : !rows.data ? (
        <Spinner />
      ) : rows.data.length === 0 ? (
        <EmptyState title="No scores yet.">Choose a version and press Run suite. Each version and model gets one row.</EmptyState>
      ) : (
        <Table>
          <thead>
            <tr>
              <Th>Version</Th>
              <Th>Model</Th>
              <Th>
                <Term name="faithfulness">Faithfulness</Term>
              </Th>
              <Th>
                <Term name="hallucination">Hallucination rate</Term>
              </Th>
              <Th>
                <Term name="determinism">Determinism</Term>
              </Th>
              <Th>
                <Term name="p95">p95</Term>
              </Th>
              <Th>
                <Term name="n">n</Term>
              </Th>
            </tr>
          </thead>
          <tbody>
            {rows.data.map((row) => (
              <tr key={`${row.prompt_version}-${row.model}`}>
                <Td>
                  <Mono>{row.prompt_version}</Mono>
                </Td>
                <Td>
                  <Mono>{row.model}</Mono>
                </Td>
                <Td>{score(row.avg_faithfulness)}</Td>
                <Td>{rateWithInterval(row.avg_hallucination, row.hallucination_ci_lower, row.hallucination_ci_upper)}</Td>
                <Td>{rateWithInterval(row.determinism_rate, row.determinism_rate_ci_lower, row.determinism_rate_ci_upper)}</Td>
                <Td>{formatSeconds(row.latency_p95_seconds)}</Td>
                <Td>{row.n}</Td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
      <p className="border-t border-line px-4 py-2 text-xs text-ink-muted">
        The leaderboard lives in the lab process and resets when the lab restarts. Release decisions use the gate, not this table.
      </p>
    </Card>
  );
}
