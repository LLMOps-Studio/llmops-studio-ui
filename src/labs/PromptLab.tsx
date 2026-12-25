import { ModelName } from '../agent/ModelPlace';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Play, Repeat, Save } from 'lucide-react';
import { useEffect, useState } from 'react';
import { usePrompts, useSavePrompt } from '../api/queries';
import { Button, Card, CardHeader, EmptyState, ErrorState, Mono, SelectField, Spinner, Table, Td, Term, TextAreaField, TextField, Th, useToast } from '../components/ui';
import { formatSeconds } from '../lib/format';
import { cn } from '../lib/utils';
import { rateWithInterval, score } from './format';
import { LABS } from './labApi';
import { LabBar } from './LabBar';
import { LabShell, type LabInfo } from './LabShell';
import { ModelSelect } from './ModelSelect';
import type { LeaderboardRow, PromptDiff, PromptRun, PromptVersion } from './types';
import { t } from '../i18n';

const lab = LABS.prompt;

export const PROMPT_LAB: LabInfo = {
  title: t('Prompt lab'),
  description: t('Edits, versions and tests prompts. Run a prompt once or five times, compare two versions, and score versions on the golden set.'),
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

/** A prompt to start from: a seed of the lab, or a prompt saved in studio. */
interface Option {
  key: string;
  label: string;
  template: string;
  // The lab knows its seeds by version; studio prompts go as text.
  labVersion: string | null;
  // The name in the leaderboard, e.g. "v2" or "rag-answer@v3".
  scoreName: string;
}

const SAVE_NAME = 'rag-answer';

/** The first field of a template that the lab has no value for. */
function strangeField(template: string): string | null {
  const names = [...template.matchAll(/\{([A-Za-z_][A-Za-z0-9_]*)\}/g)].map((match) => match[1]);
  return names.find((name) => name !== 'context' && name !== 'question') ?? null;
}

function Editor({ versions }: { versions: PromptVersion[] }) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const saved = usePrompts();
  const savePrompt = useSavePrompt();
  const options: Option[] = [
    ...versions.map((item) => ({
      key: `lab:${item.version}`,
      label: t('{0}@{1} (lab seed)', item.name, item.version),
      template: item.template,
      labVersion: item.version,
      scoreName: item.version,
    })),
    ...(saved.data ?? []).map((prompt) => ({
      key: `studio:${prompt.id}`,
      label: t('{0} v{1} (saved)', prompt.name, prompt.latest.number),
      template: prompt.latest.template,
      labVersion: null,
      scoreName: `${prompt.name}@v${prompt.latest.number}`,
    })),
  ];
  // A saved prompt with other fields cannot run here, so it is not the first choice.
  const [selected, setSelected] = useState(([...options].reverse().find((item) => strangeField(item.template) === null) ?? options.at(-1))?.key ?? CUSTOM);
  const [model, setModel] = useState('');
  const stored = options.find((item) => item.key === selected);
  const [template, setTemplate] = useState(stored?.template ?? '');
  const [name, setName] = useState(SAVE_NAME);
  const [context, setContext] = useState('Refunds are accepted within 45 days of delivery with a receipt.');
  const [question, setQuestion] = useState('Can I return an item after 60 days?');
  const storedTemplate = stored?.template;

  useEffect(() => {
    if (storedTemplate !== undefined) setTemplate(storedTemplate);
  }, [storedTemplate]);

  const edited = !stored || template !== stored.template;
  const strange = strangeField(template);
  const asLabVersion = !edited && stored?.labVersion ? stored.labVersion : null;

  const saveToPrompts = () =>
    savePrompt.mutate(
      {
        name,
        text: { system: '', template, note: 'Saved from the Prompt lab' },
      },
      {
        onSuccess: async (version) => {
          const list = await saved.refetch();
          const prompt = list.data?.find((item) => item.name === name);
          if (prompt) setSelected(`studio:${prompt.id}`);
          toast(version.created ? t('Saved as {0} v{1} in Prompts.', name, version.number) : t('Same text as {0} v{1}: no new version.', name, version.number));
        },
      },
    );
  const run = useMutation({
    mutationFn: (repeats: number) =>
      lab.post<PromptRun>('/run', {
        ...(asLabVersion ? { version: asLabVersion } : { template }),
        context,
        question,
        model: model || null,
        repeats,
      }),
  });
  const evaluate = useMutation({
    mutationFn: () =>
      lab.post('/evaluate', {
        prompt_version: asLabVersion ?? (edited ? CUSTOM : (stored?.scoreName ?? CUSTOM)),
        custom_template: asLabVersion ? null : template,
        model: model || null,
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: keys.leaderboard }),
  });

  const result = run.data;
  return (
    <>
      <LabBar
        busy={run.isPending || evaluate.isPending}
        missing={!template.trim() ? t('The template is empty.') : strange ? t('This lab fills only {context} and {question}. The template also has {{0}}.', strange) : null}
        result={
          result && {
            text: result.outputs.length === 1 ? t('ANSWERED') : result.identical === result.outputs.length ? t('STABLE') : t('NOT STABLE'),
            tone: result.identical === result.outputs.length ? 'good' : 'wait',
            line: result.outputs.length === 1 ? t('Run it 5 times to see if the answer stays the same.') : t('{0} of {1} answers are the same', result.identical, result.outputs.length),
          }
        }
        ready={edited ? t('Edited: runs use this text, not the stored version.') : t('Same text as {0}', stored?.label ?? '')}
      >
        <Button onClick={() => evaluate.mutate()} busy={evaluate.isPending}>
          <Play aria-hidden className="size-4" /> {evaluate.isPending ? t('Scoring the golden set…') : t('Run suite')}
        </Button>
        <Button variant="primary" onClick={() => run.mutate(1)} busy={run.isPending && run.variables === 1}>
          <Play aria-hidden className="size-4" /> {t('Run once')}
        </Button>
        <Button onClick={() => run.mutate(5)} busy={run.isPending && run.variables === 5}>
          <Repeat aria-hidden className="size-4" /> {t('Run 5×')}
        </Button>
        <Term name="determinism">{t('determinism')}</Term>
      </LabBar>
      <div className="grid items-start gap-3.5 lg:grid-cols-2">
        <Card>
          <CardHeader title={t('Prompt under test')} />
          <div className="space-y-4 px-[18px] pb-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <SelectField label={t('Version')} value={selected} onChange={(event) => setSelected(event.target.value)}>
                {options.map((item) => (
                  <option key={item.key} value={item.key}>
                    {item.label}
                  </option>
                ))}
                <option value={CUSTOM}>{t('custom (unsaved)')}</option>
              </SelectField>
              <ModelSelect value={model} onChange={setModel} />
            </div>
            <TextAreaField
              label={t('Template')}
              rows={8}
              value={template}
              onChange={(event) => setTemplate(event.target.value)}
              hint={edited ? t('Edited: runs use this text, not the stored version.') : t('Must contain {context} and {question}.')}
            />
            {savePrompt.error && <ErrorState error={savePrompt.error} />}
            {evaluate.error && <ErrorState error={evaluate.error} />}
            <div className="flex flex-wrap items-end gap-2">
              <div className="w-48">
                <TextField label={t('Save as prompt')} value={name} onChange={(event) => setName(event.target.value)} />
              </div>
              <Button onClick={saveToPrompts} busy={savePrompt.isPending} disabled={!edited || !template.trim() || !name.trim()}>
                <Save aria-hidden className="size-4" /> {t('Save to Prompts')}
              </Button>
            </div>
            <p className="text-xs text-ink-muted">{t('Run suite scores every golden item with a judge model. It takes about a minute on a 3B model.')}</p>
          </div>
        </Card>
        <Card>
          <CardHeader title={t('Sandbox')} />
          <div className="space-y-4 px-[18px] pb-4">
            <TextAreaField label={t('Context')} rows={3} value={context} onChange={(event) => setContext(event.target.value)} />
            <TextField label={t('Question')} value={question} onChange={(event) => setQuestion(event.target.value)} />
            {run.error && <ErrorState error={run.error} />}
            {run.data && (
              <div className="space-y-2 rounded-lg border border-line bg-well p-3">
                <p className="whitespace-pre-wrap text-sm text-ink">{run.data.outputs[0]}</p>
                <p className="flex flex-wrap gap-3 text-xs text-ink-muted">
                  <span className={cn(run.data.identical === run.data.outputs.length ? 'text-pass' : 'text-warn')}>
                    {run.data.identical} / {run.data.outputs.length} {t('identical')}
                  </span>
                  <span>p50 {formatSeconds(run.data.latency_p50_s)}</span>
                  <ModelName name={run.data.model} />
                </p>
              </div>
            )}
          </div>
        </Card>
      </div>
    </>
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
        title={t('Diff {0} → {1}', base, head)}
        actions={
          <div className="flex gap-2">
            <VersionPicker label={t('Base')} names={names} value={base} onChange={setBase} />
            <VersionPicker label={t('Head')} names={names} value={head} onChange={setHead} />
          </div>
        }
      />
      {base === head ? (
        <EmptyState title={t('Choose two different versions.')} />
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
    <select aria-label={label} value={value} onChange={(event) => onChange(event.target.value)} className="h-8 rounded-lg border border-line-strong bg-canvas px-2 text-sm">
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
      <CardHeader title={t('Leaderboard')} />
      {rows.error ? (
        <div className="p-4">
          <ErrorState error={rows.error} />
        </div>
      ) : !rows.data ? (
        <Spinner />
      ) : rows.data.length === 0 ? (
        <EmptyState title={t('No scores yet.')}>{t('Choose a version and press Run suite. Each version and model gets one row.')}</EmptyState>
      ) : (
        <Table>
          <thead>
            <tr>
              <Th>{t('Version')}</Th>
              <Th>{t('Model')}</Th>
              <Th>
                <Term name="faithfulness">{t('Faithfulness')}</Term>
              </Th>
              <Th>
                <Term name="hallucination">{t('Hallucination rate (experimental)')}</Term>
              </Th>
              <Th>
                <Term name="determinism">{t('Determinism')}</Term>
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
                  <ModelName name={row.model} />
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
        {t('The leaderboard lives in the lab process and resets when the lab restarts. Release decisions use the gate, not this table.')}
      </p>
    </Card>
  );
}
