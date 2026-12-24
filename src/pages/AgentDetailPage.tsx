import { Check, Play, X } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import { useAgent, useChangeStage, useGateSettings, useStartGate, useSuites, useVersionGates, useVersions, useTeams } from '../api/queries';
import type { Agent, Stage, Version } from '../api/types';
import { useAccess } from '../auth/session';
import { GateLink } from '../components/release';
import {
  BUTTON_BASE,
  BUTTON_SIZES,
  BUTTON_VARIANTS,
  Button,
  Card,
  CardHeader,
  EmptyState,
  Eyebrow,
  ErrorState,
  HelpTip,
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
import { t } from '../i18n';

export function AgentDetailPage() {
  const { project = '', agent = '' } = useParams();
  const [params, setParams] = useSearchParams();
  const record = useAgent(project, agent);
  const versions = useVersions(project, agent);
  const access = useAccess();
  const [editSettings, setEditSettings] = useState(false);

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
  const canGate = access?.canIn('gate.run', record.data.team, record.data.project) ?? false;
  const newVersion = canCreate && (
    <div id="new-version" className="scroll-mt-24">
      <NewVersion agent={record.data} onCreated={(number) => setParams({ v: String(number) })} />
    </div>
  );
  const choose = (number: number, move?: Stage) => setParams(move ? { v: String(number), move } : { v: String(number) });

  return (
    <Page>
      <AgentHeader agent={record.data} canCreate={canCreate} canGate={canGate && list.length > 0} canCompare={list.length > 1} />
      {list.length === 0 ? (
        <>
          <Card>
            <EmptyState title={t('No versions yet.')}>
              {canCreate ? t('Next step: create the first version below.') : t('An engineer of the team adds versions here or with the evenbeam CLI.')}
            </EmptyState>
          </Card>
          {newVersion}
        </>
      ) : (
        <>
          <ReleaseFlow agent={record.data} newest={list[0]} production={production} />
          <div className="grid gap-4 lg:grid-cols-3">
            <VersionsCard agent={record.data} versions={list} selected={selected.number} onChoose={choose} />
            <div className="flex flex-col gap-4">
              <GateSettingsSummary agent={record.data} onEdit={() => setEditSettings(!editSettings)} editing={editSettings} />
              <DecisionCard version={production ?? selected} />
            </div>
          </div>
          {editSettings && <GateSettingsCard agent={record.data} />}
          <VersionPanel
            key={`${selected.number}-${params.get('move') ?? ''}`}
            agent={record.data}
            version={selected}
            production={production}
            versions={list}
            initialMove={(params.get('move') as Stage | null) ?? null}
          />
          <GateHistory agent={record.data} number={selected.number} />
          {list.length > 1 && (
            <div id="compare" className="scroll-mt-24">
              <CompareVersionsCard agent={record.data} versions={list} />
            </div>
          )}
          {(selected.stage === 'production' || selected.stage === 'candidate') && <VersionExport version={selected} />}
          <AgentDatasetsCard agent={record.data} />
          <div className="grid gap-4 lg:grid-cols-2">
            <NotesCard project={record.data.project} team={record.data.team ?? null} kind="version" target={`${record.data.slug}@${selected.number}`} title={t('Notes on v{0}', selected.number)} />
            <NotesCard project={record.data.project} team={record.data.team ?? null} kind="agent" target={record.data.slug} title={t('Notes on the agent')} />
          </div>
          {newVersion}
        </>
      )}
    </Page>
  );
}

const OUTLINE = cn(BUTTON_BASE, BUTTON_SIZES.md, BUTTON_VARIANTS.secondary);

function AgentHeader({ agent, canCreate, canGate, canCompare }: { agent: Agent; canCreate: boolean; canGate: boolean; canCompare: boolean }) {
  const parts = agent.slug.split(/[-_]+/).filter(Boolean);
  const initials = (parts.length > 1 ? parts[0][0] + parts[1][0] : agent.slug.slice(0, 2)).toUpperCase();
  return (
    <>
      <nav aria-label={t('Breadcrumb')} className="flex flex-wrap items-center gap-2 text-[13px] text-ink-muted">
        <Link to="/fleet" className="hover:text-ink">
          {agent.project}
        </Link>
        <span>/</span>
        <Link to="/agents" className="hover:text-ink">
          {t('Agents')}
        </Link>
        <span>/</span>
        <span className="text-ink">{agent.slug}</span>
      </nav>
      <header className="flex flex-wrap items-center gap-3">
        <span aria-hidden className="grid size-11 place-items-center rounded-xl border border-line bg-surface font-bold text-strong">
          {initials}
        </span>
        <div className="flex flex-col gap-0.5">
          <h1 className="text-[26px] leading-tight font-semibold text-strong">{agent.slug}</h1>
          <span className="text-[13px] text-ink-muted">
            {agent.type} {t('agent · owner')} {agent.owner ?? t('none')} {t('· on call')} {agent.on_call || t('none')}
          </span>
        </div>
        <span className="flex-1" />
        {canCompare && (
          <a href="#compare" className={OUTLINE}>
            {t('Compare versions')}
          </a>
        )}
        {canCreate && (
          <a href="#new-version" className={OUTLINE}>
            {t('New version')}
          </a>
        )}
        {canGate && (
          <a href="#run-gate" className={cn(BUTTON_BASE, BUTTON_SIZES.md, BUTTON_VARIANTS.primary)}>
            {t('Run gate')}
          </a>
        )}
      </header>
      {agent.description && <p className="-mt-2 text-sm text-ink-muted">{agent.description}</p>}
    </>
  );
}

/** Register → version → gate → candidate → production for the newest version (canvas: Agent). */
function ReleaseFlow({ agent, newest, production }: { agent: Agent; newest: Version; production: Version | undefined }) {
  const decidedBy = newest.decision?.stage === 'candidate' ? newest.decision.by : null;
  const steps = [
    { name: t('Register'), note: t('{0} agent', agent.type), done: true },
    { name: t('Version'), note: `v${newest.number} · ${newest.spec.model}`, done: true },
    { name: t('Gate'), note: newest.last_gate ? newest.last_gate.replaceAll('_', ' ') : t('no gate yet'), done: Boolean(newest.last_gate) },
    {
      name: t('Candidate'),
      note: ['candidate', 'production'].includes(newest.stage) ? (decidedBy ? t('made by {0}', decidedBy) : t('yes')) : t('needs a PASS gate'),
      done: ['candidate', 'production'].includes(newest.stage),
    },
    {
      name: t('Production'),
      note: newest.stage === 'production' ? t('live') : production ? t('v{0} is live · needs a lead', production.number) : t('needs a lead'),
      done: newest.stage === 'production',
    },
  ];
  const current = steps.findIndex((step) => !step.done);
  return (
    <Card aria-label={t('Release flow')} className="flex flex-col gap-3.5 px-5 py-[18px]">
      <Eyebrow>
        {t('Release flow · v')}{newest.number}
        <HelpTip
          label={t('What is the release flow?')}
          title={t('Release flow')}
          text={t('A version moves from left to right. It can become a candidate after a PASS gate; a lead promotes a candidate to production.')}
        />
      </Eyebrow>
      <ol className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
        {steps.map((step, index) => (
          <li key={step.name} className="flex flex-col gap-1.5">
            <span aria-hidden className={cn('h-1.5 rounded-[3px]', step.done ? 'bg-done' : index === current ? 'bg-primary-500' : 'bg-track')} />
            <span className={cn('text-[13px] font-semibold', step.done ? 'text-ink' : index === current ? 'text-strong' : 'text-ink-muted')}>
              {index + 1}. {step.name}
              <span className="sr-only">{step.done ? t(' (done)') : index === current ? t(' (next)') : ''}</span>
            </span>
            <span className="text-xs text-ink-muted">{step.note}</span>
          </li>
        ))}
      </ol>
    </Card>
  );
}

function VersionsCard({ agent, versions, selected, onChoose }: { agent: Agent; versions: Version[]; selected: number; onChoose: (number: number, move?: Stage) => void }) {
  const access = useAccess();
  const canPromote = access?.canIn('version.promote', agent.team, agent.project) ?? false;
  return (
    <Card className="flex flex-col gap-3 px-5 py-[18px] lg:col-span-2">
      <h2 className="text-[15px] font-semibold text-strong">{t('Versions')}</h2>
      <ul className="flex flex-col gap-2">
        {versions.map((version) => (
          <li key={version.number}>
            <div
              className={cn(
                'flex flex-wrap items-center gap-3 rounded-[10px] border bg-well p-3 transition-colors',
                version.number === selected ? 'border-primary-500' : 'border-transparent hover:border-line-strong',
              )}
            >
              <button
                type="button"
                onClick={() => onChoose(version.number)}
                aria-current={version.number === selected || undefined}
                className="flex min-w-48 flex-1 items-center gap-3 text-left"
              >
                <Mono className="font-semibold text-strong">v{version.number}</Mono>
                <span className="flex min-w-0 flex-col gap-0.5">
                  <span className="truncate text-[13px]">
                    {version.spec.model} · {version.spec.prompt.name}@{version.spec.prompt.version ?? '1'}
                  </span>
                  <span className="text-xs text-ink-muted">
                    {formatAgo(version.created_at)} · <Mono className="text-xs">{version.content_hash.slice(0, 7)}</Mono>
                  </span>
                </span>
              </button>
              {version.last_gate ? <VerdictBadge verdict={version.last_gate} /> : <span className="text-xs text-ink-muted">{t('no gate')}</span>}
              <span className="min-w-[72px] text-xs text-ink-muted">{t(version.stage)}</span>
              {canPromote && version.stage === 'candidate' && version.last_gate === 'PASS' && (
                <Button size="sm" variant="primary" onClick={() => onChoose(version.number, 'production')}>
                  {t('Promote')}
                </Button>
              )}
            </div>
          </li>
        ))}
      </ul>
    </Card>
  );
}

/** The gate settings in four lines; Edit opens the full form below. */
function GateSettingsSummary({ agent, onEdit, editing }: { agent: Agent; onEdit: () => void; editing: boolean }) {
  const view = useGateSettings(agent.project, agent.slug);
  const canEdit = useAccess()?.canIn('agent.update', agent.team, agent.project) ?? false;
  const settings = view.data?.settings;
  const threshold = Object.values(settings?.rates ?? {})[0];
  const margin = settings?.margin ?? view.data?.suite_margin;
  const rows: [string, string][] = [
    [t('Suite'), view.data?.suite ?? '–'],
    [t('Dataset'), view.data?.dataset ?? t('built-in')],
    [t('Threshold'), threshold !== undefined ? String(threshold) : t('suite default')],
    [t('Margin'), margin !== undefined && margin !== null ? String(margin) : t('suite default')],
  ];
  return (
    <Card className="flex flex-col gap-2 px-5 py-[18px]">
      <div className="flex items-center justify-between">
        <h2 className="text-[15px] font-semibold text-strong">{t('Gate settings')}</h2>
        {canEdit && (
          <button type="button" onClick={onEdit} aria-expanded={editing} className="text-[13px] text-link hover:underline">
            {editing ? t('Close') : t('Edit')}
          </button>
        )}
      </div>
      {view.isPending ? (
        <Spinner />
      ) : (
        <dl className="flex flex-col gap-2">
          {rows.map(([label, value]) => (
            <div key={label} className="flex justify-between gap-3 text-[13px]">
              <dt className="text-ink-muted">{label}</dt>
              <dd className="truncate">{value}</dd>
            </div>
          ))}
        </dl>
      )}
    </Card>
  );
}

/** The last decision on the production version (canvas: Decision note). */
function DecisionCard({ version }: { version: Version }) {
  const decision = version.decision;
  return (
    <Card className="flex flex-col gap-2 px-5 py-[18px]">
      <h2 className="text-[15px] font-semibold text-strong">{t('Decision note · v')}{version.number}</h2>
      {decision ? (
        <>
          <p className="text-[13px] leading-normal">{decision.reason || t('Moved to {0} without a note.', decision.stage)}</p>
          <span className="text-xs text-ink-muted">
            {decision.by ?? t('unknown')} · {formatDate(decision.at)}
            {decision.override && <span className="ml-2 rounded-full bg-fail-bg px-2 py-0.5 text-[11px] text-fail">{t('admin override')}</span>}
          </span>
        </>
      ) : (
        <p className="text-[13px] text-ink-muted">{t('No stage change yet.')}</p>
      )}
    </Card>
  );
}

/** The stage moves that the API allows (RegistryService.TRANSITIONS). */
const MOVES: Record<Stage, { to: Stage; label: string; permission: string }[]> = {
  dev: [
    { to: 'candidate', label: t('Make candidate'), permission: 'version.stage_candidate' },
    { to: 'retired', label: t('Retire'), permission: 'version.retire' },
  ],
  candidate: [
    { to: 'production', label: t('Promote to production'), permission: 'version.promote' },
    { to: 'dev', label: t('Back to dev'), permission: 'version.stage_candidate' },
    { to: 'retired', label: t('Retire'), permission: 'version.retire' },
  ],
  production: [{ to: 'retired', label: t('Retire'), permission: 'version.retire' }],
  retired: [],
};

const ROLL_BACK: { to: Stage; label: string; permission: string }[] = [{ to: 'production', label: t('Roll back to this version'), permission: 'version.promote' }];

function VersionPanel({
  agent,
  version,
  production,
  versions,
  initialMove,
}: {
  agent: Agent;
  version: Version;
  production: Version | undefined;
  versions: Version[];
  initialMove: Stage | null;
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
  const [moving, setMoving] = useState<Stage | null>(initialMove);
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
          toast(t('v{0} is now {1}.', version.number, to), 'success');
          setMoving(null);
          setNote('');
        },
        onError: (error) => toast(error.message, 'error'),
      },
    );
  // Production without a PASS is an admin override: the note is required.
  const rollback = version.stage === 'retired' && version.can_roll_back;
  const teams = useTeams();
  const gateFirst = rollback && version.last_gate !== 'PASS' && (teams.data?.find((team) => team.slug === agent.team)?.rollback_needs_gate ?? false);
  const override = moving === 'production' && !rollback && version.last_gate !== 'PASS';

  const moves = (rollback ? ROLL_BACK : MOVES[version.stage]).filter((item) => access?.canIn(item.permission, agent.team, agent.project));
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
              label={t('Decision note for {0}', moving)}
              rows={2}
              value={note}
              required={override || rollback}
              onChange={(event) => setNote(event.target.value)}
              hint={
                gateFirst
                  ? t('A rule of this team asks for a gate first, and the last gate of v{0} is not PASS. Run a gate below, then roll back.', version.number)
                  : rollback
                  ? production
                    ? t('v{0} was in production before. It takes the place of v{1} now, without a new gate. Write why: the note stays with the version and in the audit log.', version.number, production.number)
                    : t('v{0} was in production before. It goes back now, without a new gate. Write why: the note stays with the version and in the audit log.', version.number)
                  : override
                  ? t('The latest gate is not PASS: only an admin can do this, and the note is required. It goes to the audit log.')
                  : t('Why this change? Optional; kept with the version and in the audit log.')
              }
            />
            <div className="flex gap-2">
              <Button size="sm" type="submit" variant="primary" busy={stage.isPending}>
                <Check aria-hidden className="size-4" /> {t('Confirm')}
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setMoving(null)}>
                <X aria-hidden className="size-4" /> {t('Cancel')}
              </Button>
            </div>
          </form>
        )}
        {version.decision && <DecisionLine decision={version.decision} />}
        <SpecDiff version={version} production={production} />
        <p className="text-xs text-ink-muted">
          {t('Created')} {formatDate(version.created_at)} {t('by')} {version.created_by ?? t('unknown')} {t('· content hash')} <Mono>{version.content_hash.slice(0, 12)}</Mono>
        </p>
        {access?.canIn('gate.run', agent.team, agent.project) && (
          <div id="run-gate" className="flex scroll-mt-24 flex-wrap items-end gap-3 border-t border-line pt-4">
            <div className="w-56">
              <SelectField label={t('Suite')} value={chosen} onChange={(event) => setSuite(event.target.value)}>
                {(suites.data ?? []).map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </SelectField>
            </div>
            <div className="w-56">
              <SelectField label={t('Baseline')} value={baseline} onChange={(event) => setBaseline(event.target.value)}>
                <option value="production">{t('Production version')}</option>
                {versions
                  .filter((item) => item.number !== version.number)
                  .map((item) => (
                    <option key={item.number} value={item.number}>
                      v{item.number} ({item.stage})
                    </option>
                  ))}
                <option value="none">{t('None: thresholds only')}</option>
              </SelectField>
            </div>
            <Button variant="primary" onClick={runGate} busy={start.isPending} disabled={!chosen}>
              <Play aria-hidden className="size-4" /> {t('Run gate')}
            </Button>
            <p className="text-xs text-ink-muted">
              {chosen === own && settings.data ? t('Dataset {0} and the agent\'s gate settings. ', settings.data.dataset) : ''}
              {baseline === 'none'
                ? t('The gate checks thresholds only.')
                : baseline !== 'production'
                  ? t('Compares with v{0}.', baseline)
                  : production && production.number !== version.number
                    ? t('Compares with production v{0}.', production.number)
                    : t('No other production version: the gate checks thresholds only.')}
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
      {t('Decision:')} <span className="text-ink">{t(decision.stage)}</span> {t('by')} {decision.by ?? t('unknown')} · {formatAgo(decision.at)}
      {decision.override && <span className="ml-2 rounded-full bg-fail-bg px-2 py-0.5 text-[11px] text-fail">{t('admin override')}</span>}
      {decision.reason && <span className="mt-1 block text-ink-muted">“{decision.reason}”</span>}
    </p>
  );
}

/** The spec of a version next to the production spec. */
function SpecDiff({ version, production }: { version: Version; production: Version | undefined }) {
  const compare = production && production.number !== version.number ? production : undefined;
  const rows: [string, (spec: Version['spec']) => string][] = [
    [t('Model'), (spec) => spec.model],
    [t('Prompt'), (spec) => `${spec.prompt.name}@${spec.prompt.version ?? '1'}`],
    [t('Template'), (spec) => spec.prompt.template],
    [t('Params'), (spec) => JSON.stringify(spec.params ?? {})],
    [t('Tools'), (spec) => (spec.tools?.length ? t('{0} tools', spec.tools.length) : t('none'))],
    [t('Saved prompt'), (spec) => (spec.prompt_ref ? t('prompt version #{0}', spec.prompt_ref) : t('none'))],
    [
      t('Retrieval'),
      (spec) => (spec.rag ? t('chunk {0} / overlap {1} · top {2} · {3}', spec.rag.chunk_size, spec.rag.chunk_overlap, spec.rag.top_k, spec.rag.embedder) : t('none')),
    ],
    [t('Corpus'), (spec) => (spec.corpus_ref ? t('sha {0}', spec.corpus_ref.slice(0, 12)) : t('none'))],
    [t('Judge'), (spec) => spec.judge ?? t('none')],
  ];
  return (
    <Table>
      <thead>
        <tr>
          <Th>{t('Part')}</Th>
          {compare && <Th>v{compare.number} {t('(production)')}</Th>}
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
                <Mono className={cn('line-clamp-2 break-all', changed && 'text-link')}>{value}</Mono>
                {changed && <span className="ml-2 text-[11px] text-link">{t('changed')}</span>}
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
      <CardHeader title={t('Gate history of v{0}', number)} />
      {gates.error ? (
        <div className="p-4">
          <ErrorState error={gates.error} />
        </div>
      ) : gates.isPending ? (
        <Spinner />
      ) : gates.data.length === 0 ? (
        <EmptyState title={t('No gate runs for this version.')} />
      ) : (
        <Table>
          <thead>
            <tr>
              <Th>{t('Run')}</Th>
              <Th>{t('vs baseline')}</Th>
              <Th>{t('Suite')}</Th>
              <Th>{t('Started by')}</Th>
            </tr>
          </thead>
          <tbody>
            {gates.data.map((gate) => (
              <tr key={gate.id}>
                <Td>
                  <GateLink gate={gate} />
                </Td>
                <Td>{gate.baseline ? <Mono>{gate.baseline}</Mono> : <span className="text-ink-muted">{t('none')}</span>}</Td>
                <Td>{gate.suite}</Td>
                <Td>{gate.created_by ?? t('schedule')}</Td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
    </Card>
  );
}
