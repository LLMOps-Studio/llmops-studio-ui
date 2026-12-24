import { useMemo, type ReactNode } from 'react';
import { useAgentDatasets, useFleet, useGateSettings, useSavedWorkflowVersion, useSuite, useSuites, useVersions } from '../api/queries';
import type { FleetEntry, NodeDescription, SavedWorkflow, Workflow } from '../api/types';
import { Button } from '../components/ui';
import { AgentRelease } from '../fleet/AgentRelease';
import { t } from '../i18n';
import { MiniGraph } from './MiniGraph';
import type { SavedValues } from './SavedValues';
import { WorkflowStart } from './WorkflowStart';

export interface Template {
  key: string;
  title: string;
  types: string[];
}

/** Workflows that work from the start. */
export const TEMPLATES: Template[] = [
  { key: 'chat', title: t('Answer questions'), types: ['dataset_loader', 'model_ref', 'prompt_template', 'generate', 'match_scorer', 'latency_profile', 'gate'] },
  { key: 'extraction', title: t('Extract fields as JSON'), types: ['dataset_loader', 'model_ref', 'prompt_template', 'generate', 'schema_check', 'match_scorer', 'latency_profile', 'gate'] },
];

const CARDS = 3;
/** The agent types whose gate is a straight line of nodes. */
const PLAIN = ['chat', 'extraction'];

interface StartFromProps {
  specs: NodeDescription[];
  latest?: SavedWorkflow;
  values: SavedValues;
  onStart: (workflow: Workflow, from: string, agent?: string) => void;
  onOpen: (id: number, version: number) => void;
  onBlank: () => void;
}

/** What an empty canvas offers: the gates of your agents and suites, filled and drawn before you open them. */
export function StartFrom({ specs, latest, values, onStart, onOpen, onBlank }: StartFromProps) {
  const fleet = useFleet().data;
  const suites = useSuites().data;
  const agents = useMemo(() => {
    const newest = (entry: FleetEntry) => entry.gate?.created_at ?? '';
    return AgentRelease.fromFleet(fleet ?? [])
      .map((agent) => agent.candidate ?? agent.head)
      .filter((entry) => PLAIN.includes(entry.agent_type))
      .sort((a, b) => newest(b).localeCompare(newest(a)));
  }, [fleet]);
  const free = CARDS - (latest ? 1 : 0);
  const shown = agents.slice(0, free);
  const templates = TEMPLATES.filter((template) => suites?.includes(template.key)).slice(0, free - shown.length);
  return (
    <div className="eb-pop absolute inset-0 z-10 overflow-y-auto bg-canvas/55 p-4">
      <div className="mx-auto flex min-h-full w-full max-w-[900px] flex-col justify-center gap-[18px] pt-10">
        <h2 className="text-lg font-semibold text-strong">{t('Start from')}</h2>
        <div className="grid gap-3.5 md:grid-cols-3">
          {latest && <SavedCard specs={specs} saved={latest} onOpen={onOpen} />}
          {shown.map((entry) => (
            <AgentCard key={entry.ref} specs={specs} entry={entry} onStart={onStart} />
          ))}
          {templates.map((template) => (
            <SuiteCard key={template.key} specs={specs} template={template} values={values} onStart={onStart} />
          ))}
        </div>
        <Button className="self-start" onClick={onBlank}>
          {t('Blank canvas')}
        </Button>
      </div>
    </div>
  );
}

function AgentCard({ specs, entry, onStart }: { specs: NodeDescription[]; entry: FleetEntry; onStart: StartFromProps['onStart'] }) {
  const version = useVersions(entry.project, entry.agent).data?.find((item) => item.number === entry.number);
  const settings = useGateSettings(entry.project, entry.agent);
  const datasets = useAgentDatasets(entry.project, entry.agent);
  const suite = useSuite(settings.data?.suite.split('@')[0] ?? null).data?.suite;
  const workflow = useMemo(
    () => (version && suite && settings.data && !datasets.isPending && WorkflowStart.fits(version, suite) ? WorkflowStart.ofVersion(version, suite, settings.data, datasets.data) : undefined),
    [version, suite, settings.data, datasets.isPending, datasets.data],
  );
  const from = `${entry.agent}@v${entry.number}`;
  return <StartCard specs={specs} title={`${entry.agent} v${entry.number}`} workflow={workflow} onPick={() => workflow && onStart(workflow, from, `${entry.project}/${entry.agent}`)} />;
}

function SuiteCard({ specs, template, values, onStart }: { specs: NodeDescription[]; template: Template; values: SavedValues; onStart: StartFromProps['onStart'] }) {
  const suite = useSuite(template.key).data?.suite;
  const workflow = useMemo(() => {
    if (!suite) return undefined;
    const field = suite.dataset.fields?.[0] ?? 'question';
    const prompt = values.for('prompt_template').find((item) => String(item.config.template).includes(`{${field}}`))?.config ?? { name: `${suite.name}-prompt`, version: '1', system: '', template: `{${field}}` };
    return WorkflowStart.ofSuite(suite, { ...values.for('model_ref')[0]?.config, temperature: 0, max_tokens: 512 }, prompt);
  }, [suite, values]);
  return <StartCard specs={specs} title={template.title} workflow={workflow} onPick={() => workflow && onStart(workflow, t('suite {0}', template.key))} />;
}

function SavedCard({ specs, saved, onOpen }: { specs: NodeDescription[]; saved: SavedWorkflow; onOpen: StartFromProps['onOpen'] }) {
  const version = useSavedWorkflowVersion(saved.id, saved.latest.number).data;
  return <StartCard specs={specs} title={saved.name} tag={t('LAST SAVED')} workflow={version?.workflow} onPick={() => onOpen(saved.id, saved.latest.number)} />;
}

/** One start: the workflow drawn small, and the settings that it brings. */
function StartCard({ specs, title, tag, workflow, onPick }: { specs: NodeDescription[]; title: string; tag?: ReactNode; workflow: Workflow | undefined; onPick: () => void }) {
  return (
    <button
      type="button"
      onClick={onPick}
      disabled={!workflow}
      className={`flex cursor-pointer flex-col gap-3 rounded-[14px] border bg-pop p-[18px] text-left hover:border-primary-500 disabled:cursor-default ${tag ? 'border-primary-500' : 'border-line-strong'}`}
    >
      <span className="flex w-full items-center justify-between gap-2">
        <span className="truncate text-[15px] font-semibold text-strong">{title}</span>
        {tag && <span className="shrink-0 text-[11px] font-bold text-link">{tag}</span>}
      </span>
      {workflow ? <MiniGraph workflow={workflow} specs={specs} /> : <span className="h-[92px] w-full animate-pulse rounded-lg bg-well" />}
      <span className="flex w-full flex-col gap-1.5">
        {workflow &&
          WorkflowStart.fills(workflow).map(({ label, value }) => (
            <span key={label} className="flex justify-between gap-2 text-xs">
              <span className="text-ink-muted">{label}</span>
              <span className="truncate font-mono text-ink">{value}</span>
            </span>
          ))}
      </span>
    </button>
  );
}
