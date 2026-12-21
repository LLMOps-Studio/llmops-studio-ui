import { Check, Play, X } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import { useAgent, useChangeStage, useGateSettings, useStartGate, useSuites, useVersionGates, useVersions } from '../api/queries';
import type { Agent, Stage, Version } from '../api/types';
import { useAccess } from '../auth/session';
import { GateLink } from '../components/release';
import {
  Button,
  Card,
  CardHeader,
  EmptyState,
  ErrorState,
  Mono,
  SelectField,
  Spinner,
  TextAreaField,
  StageBadge,
  Table,
  Td,
  Th,
  VerdictBadge,
  useToast,
} from '../components/ui';
import { Page } from '../layout/AppShell';
import { NewVersion } from './AgentForms';
import { CompareVersionsCard } from './CompareVersionsCard';
import { VersionExport } from './VersionExport';
import { AgentDatasetsCard } from './AgentDatasetsCard';
import { GateSettingsCard } from './GateSettingsCard';
import { NotesCard } from './NotesCard';
import { formatAgo, formatDate } from '../lib/format';
import { cn } from '../lib/utils';

export function AgentDetailPage() {
  const { project = '', agent = '' } = useParams();
  const [params, setParams] = useSearchParams();
  const record = useAgent(project, agent);
  const versions = useVersions(project, agent);
  const access = useAccess();

  const error = record.error ?? versions.error;
  if (error) {
    return (
      <Page>
        <ErrorState error={error} />
      </Page>
    );
  }
  if (!record.data || !versions.data) return <Spinner />;

  const list = [...versions.data].sort((a, b) => b.number - a.number);
  const wanted = Number(params.get('v'));
  const selected = list.find((version) => version.number === wanted) ?? list[0];
  const production = list.find((version) => version.stage === 'production');
  const canCreate = access?.canIn('version.create', record.data.team, record.data.project) ?? false;
  const newVersion = canCreate && <NewVersion agent={record.data} onCreated={(number) => setParams({ v: String(number) })} />;

  return (
    <Page>
      <AgentHeader agent={record.data} />
      {list.length === 0 ? (
        <div className="space-y-6">
          <Card>
            <EmptyState title="No versions yet.">
              {canCreate ? 'Next step: create the first version below.' : 'An engineer of the team adds versions here or with the evenbeam CLI.'}
            </EmptyState>
          </Card>
          {newVersion}
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[18rem_1fr]">
          <VersionList versions={list} selected={selected.number} onSelect={(number) => setParams({ v: String(number) })} />
          <div className="space-y-6">
            <VersionPanel agent={record.data} version={selected} production={production} versions={list} />
            <GateHistory agent={record.data} number={selected.number} />
            {list.length > 1 && <CompareVersionsCard agent={record.data} versions={list} />}
            {(selected.stage === 'production' || selected.stage === 'candidate') && <VersionExport version={selected} />}
            <GateSettingsCard agent={record.data} />
            <AgentDatasetsCard agent={record.data} />
            <NotesCard project={record.data.project} team={record.data.team ?? null} kind="version" target={`${record.data.slug}@${selected.number}`} title={`Notes on v${selected.number}`} />
            <NotesCard project={record.data.project} team={record.data.team ?? null} kind="agent" target={record.data.slug} title="Notes on the agent" />
            {newVersion}
          </div>
        </div>
      )}
    </Page>
  );
}

function AgentHeader({ agent }: { agent: Agent }) {
  return (
    <header className="mb-6">
      <nav className="mb-2 text-xs text-ink-muted">
        <Link to="/agents" className="hover:text-ink">
          Agents
        </Link>{' '}
        / {agent.project}/{agent.slug}
      </nav>
      <h1 className="text-2xl font-semibold tracking-tight text-ink">
        <Mono className="text-2xl">
          {agent.project}/{agent.slug}
        </Mono>
      </h1>
      <p className="mt-1 text-sm text-ink-muted">
        {agent.description || (agent.team ? `A ${agent.type} agent of the ${agent.team} team.` : `A ${agent.type} agent of your personal project.`)} Owner: {agent.owner ?? 'none'} · on call:{' '}
        {agent.on_call || 'none'}
      </p>
    </header>
  );
}

function VersionList({ versions, selected, onSelect }: { versions: Version[]; selected: number; onSelect: (number: number) => void }) {
  return (
    <Card className="h-fit">
      <CardHeader title="Versions" />
      <ul className="divide-y divide-line">
        {versions.map((version) => (
          <li key={version.number}>
            <button
              type="button"
              onClick={() => onSelect(version.number)}
              aria-current={version.number === selected || undefined}
              className={cn(
                'flex w-full items-center justify-between gap-3 px-4 py-3 text-left hover:bg-raised/50',
                version.number === selected && 'bg-raised',
              )}
            >
              <span>
                <Mono className="text-ink">v{version.number}</Mono>
                <span className="block text-[11px] text-ink-muted">
                  {formatAgo(version.created_at)} · <Mono className="text-[11px]">{version.content_hash.slice(0, 7)}</Mono>
                </span>
              </span>
              <span className="flex flex-col items-end gap-1">
                <StageBadge stage={version.stage} />
                {version.last_gate && <VerdictBadge verdict={version.last_gate} />}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </Card>
  );
}

/** The stage moves that the API allows (RegistryService.TRANSITIONS). */
const MOVES: Record<Stage, { to: Stage; label: string; permission: string }[]> = {
  dev: [
    { to: 'candidate', label: 'Make candidate', permission: 'version.stage_candidate' },
    { to: 'retired', label: 'Retire', permission: 'version.retire' },
  ],
  candidate: [
    { to: 'production', label: 'Promote to production', permission: 'version.promote' },
    { to: 'dev', label: 'Back to dev', permission: 'version.stage_candidate' },
    { to: 'retired', label: 'Retire', permission: 'version.retire' },
  ],
  production: [{ to: 'retired', label: 'Retire', permission: 'version.retire' }],
  retired: [],
};

function VersionPanel({
  agent,
  version,
  production,
  versions,
}: {
  agent: Agent;
  version: Version;
  production: Version | undefined;
  versions: Version[];
}) {
  const access = useAccess();
  const toast = useToast();
  const navigate = useNavigate();
  const suites = useSuites();
  const start = useStartGate();
  const stage = useChangeStage();
  const settings = useGateSettings(agent.project, agent.slug);
  const own = settings.data?.suite.split('@')[0];
  const [suite, setSuite] = useState('');
  // "production", a version number as text, or "none".
  const [baseline, setBaseline] = useState('production');
  const [moving, setMoving] = useState<Stage | null>(null);
  const [note, setNote] = useState('');
  const chosen = suite || own || (suites.data?.includes(agent.type) ? agent.type : suites.data?.[0]) || '';

  const runGate = () =>
    start.mutate(
      {
        project: agent.project,
        agent: agent.slug,
        number: version.number,
        suite: chosen,
        baseline: baseline === 'none' ? null : baseline === 'production' ? 'production' : Number(baseline),
      },
      {
        onSuccess: (gate) => navigate(`/gates/${gate.id}`),
        onError: (error) => toast(error.message, 'error'),
      },
    );
  const move = (to: Stage) =>
    stage.mutate(
      { project: agent.project, agent: agent.slug, number: version.number, stage: to, reason: note.trim() },
      {
        onSuccess: () => {
          toast(`v${version.number} is now ${to}.`, 'success');
          setMoving(null);
          setNote('');
        },
        onError: (error) => toast(error.message, 'error'),
      },
    );
  // Production without a PASS is an admin override: the note is required.
  const override = moving === 'production' && version.last_gate !== 'PASS';

  const moves = MOVES[version.stage].filter((item) => access?.canIn(item.permission, agent.team, agent.project));
  return (
    <Card>
      <CardHeader
        title={
          <span className="flex items-center gap-2">
            <Mono>{version.ref}</Mono> <StageBadge stage={version.stage} />
          </span>
        }
        actions={
          <div className="flex flex-wrap gap-2">
            {moves.map((item) => (
              <Button
                key={item.to}
                size="sm"
                variant={item.to === 'production' ? 'primary' : item.to === 'retired' ? 'danger' : 'secondary'}
                aria-pressed={moving === item.to}
                onClick={() => {
                  setMoving(item.to);
                  setNote('');
                }}
              >
                {item.label}
              </Button>
            ))}
          </div>
        }
      />
      <div className="space-y-4 p-4">
        {moving && (
          <form
            className="space-y-3 rounded-lg border border-line bg-raised/40 p-3"
            onSubmit={(event) => {
              event.preventDefault();
              move(moving);
            }}
          >
            <TextAreaField
              label={`Decision note for ${moving}`}
              rows={2}
              value={note}
              required={override}
              onChange={(event) => setNote(event.target.value)}
              hint={
                override
                  ? 'The latest gate is not PASS: only an admin can do this, and the note is required. It goes to the audit log.'
                  : 'Why this change? Optional; kept with the version and in the audit log.'
              }
            />
            <div className="flex gap-2">
              <Button size="sm" type="submit" variant="primary" busy={stage.isPending}>
                <Check aria-hidden className="size-4" /> Confirm
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setMoving(null)}>
                <X aria-hidden className="size-4" /> Cancel
              </Button>
            </div>
          </form>
        )}
        {version.decision && <DecisionLine decision={version.decision} />}
        <SpecDiff version={version} production={production} />
        <p className="text-xs text-ink-muted">
          Created {formatDate(version.created_at)} by {version.created_by ?? 'unknown'} · content hash <Mono>{version.content_hash.slice(0, 12)}</Mono>
        </p>
        {access?.canIn('gate.run', agent.team, agent.project) && (
          <div className="flex flex-wrap items-end gap-3 border-t border-line pt-4">
            <div className="w-56">
              <SelectField label="Suite" value={chosen} onChange={(event) => setSuite(event.target.value)}>
                {(suites.data ?? []).map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </SelectField>
            </div>
            <div className="w-56">
              <SelectField label="Baseline" value={baseline} onChange={(event) => setBaseline(event.target.value)}>
                <option value="production">Production version</option>
                {versions
                  .filter((item) => item.number !== version.number)
                  .map((item) => (
                    <option key={item.number} value={item.number}>
                      v{item.number} ({item.stage})
                    </option>
                  ))}
                <option value="none">None: thresholds only</option>
              </SelectField>
            </div>
            <Button variant="primary" onClick={runGate} busy={start.isPending} disabled={!chosen}>
              <Play aria-hidden className="size-4" /> Run gate
            </Button>
            <p className="text-xs text-ink-muted">
              {chosen === own && settings.data ? `Dataset ${settings.data.dataset} and the agent's gate settings. ` : ''}
              {baseline === 'none'
                ? 'The gate checks thresholds only.'
                : baseline !== 'production'
                  ? `Compares with v${baseline}.`
                  : production && production.number !== version.number
                    ? `Compares with production v${production.number}.`
                    : 'No other production version: the gate checks thresholds only.'}
            </p>
          </div>
        )}
      </div>
    </Card>
  );
}

/** The latest stage change of a version, with its note. */
function DecisionLine({ decision }: { decision: NonNullable<Version['decision']> }) {
  return (
    <p className="text-xs text-ink-soft">
      Decision: <span className="text-ink">{decision.stage}</span> by {decision.by ?? 'unknown'} · {formatAgo(decision.at)}
      {decision.override && <span className="ml-2 rounded-full bg-fail-bg px-2 py-0.5 text-[11px] text-fail">admin override</span>}
      {decision.reason && <span className="mt-1 block text-ink-muted">“{decision.reason}”</span>}
    </p>
  );
}

/** The spec of a version next to the production spec. */
function SpecDiff({ version, production }: { version: Version; production: Version | undefined }) {
  const compare = production && production.number !== version.number ? production : undefined;
  const rows: [string, (spec: Version['spec']) => string][] = [
    ['Model', (spec) => spec.model],
    ['Prompt', (spec) => `${spec.prompt.name}@${spec.prompt.version ?? '1'}`],
    ['Template', (spec) => spec.prompt.template],
    ['Params', (spec) => JSON.stringify(spec.params ?? {})],
    ['Tools', (spec) => (spec.tools?.length ? `${spec.tools.length} tools` : 'none')],
    ['Saved prompt', (spec) => (spec.prompt_ref ? `prompt version #${spec.prompt_ref}` : 'none')],
    [
      'Retrieval',
      (spec) => (spec.rag ? `chunk ${spec.rag.chunk_size} / overlap ${spec.rag.chunk_overlap} · top ${spec.rag.top_k} · ${spec.rag.embedder}` : 'none'),
    ],
    ['Corpus', (spec) => (spec.corpus_ref ? `sha ${spec.corpus_ref.slice(0, 12)}` : 'none')],
    ['Judge', (spec) => spec.judge ?? 'none'],
  ];
  return (
    <Table>
      <thead>
        <tr>
          <Th>Part</Th>
          {compare && <Th>v{compare.number} (production)</Th>}
          <Th>v{version.number}</Th>
        </tr>
      </thead>
      <tbody>
        {rows.map(([label, read]) => {
          const value = read(version.spec);
          const changed = compare !== undefined && read(compare.spec) !== value;
          return (
            <tr key={label}>
              <Td className="text-ink-muted">{label}</Td>
              {compare && (
                <Td>
                  <Mono className="line-clamp-2 break-all">{read(compare.spec)}</Mono>
                </Td>
              )}
              <Td>
                <Mono className={cn('line-clamp-2 break-all', changed && 'text-primary-300')}>{value}</Mono>
                {changed && <span className="ml-2 text-[11px] text-primary-300">changed</span>}
              </Td>
            </tr>
          );
        })}
      </tbody>
    </Table>
  );
}

function GateHistory({ agent, number }: { agent: Agent; number: number }) {
  const gates = useVersionGates(agent.project, agent.slug, number);
  return (
    <Card>
      <CardHeader title={`Gate history of v${number}`} />
      {gates.error ? (
        <div className="p-4">
          <ErrorState error={gates.error} />
        </div>
      ) : gates.isPending ? (
        <Spinner />
      ) : gates.data.length === 0 ? (
        <EmptyState title="No gate runs for this version." />
      ) : (
        <Table>
          <thead>
            <tr>
              <Th>Run</Th>
              <Th>vs baseline</Th>
              <Th>Suite</Th>
              <Th>Started by</Th>
            </tr>
          </thead>
          <tbody>
            {gates.data.map((gate) => (
              <tr key={gate.id}>
                <Td>
                  <GateLink gate={gate} />
                </Td>
                <Td>{gate.baseline ? <Mono>{gate.baseline}</Mono> : <span className="text-ink-muted">none</span>}</Td>
                <Td>{gate.suite}</Td>
                <Td>{gate.created_by ?? 'schedule'}</Td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
    </Card>
  );
}
