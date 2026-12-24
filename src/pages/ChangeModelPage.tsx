import { ArrowRight, Check, FlaskConical, RotateCcw } from 'lucide-react';
import { useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';
import { LatestGate } from '../agent/LatestGate';
import type { Place } from '../agent/ModelPlace';
import { useAgent, useChangeStage, useCopyWithModel, useGateSettings, useModels, useStartGate, useSuites, useSystemStatus, useVersionGates, useVersions } from '../api/queries';
import type { Agent, GateRun, Version } from '../api/types';
import { useAccess } from '../auth/session';
import { Button, Card, CardHeader, ErrorState, Mono, PageHeader, SearchBox, Spinner, StateBar, StateChip, Table, Td, Th, VerdictBadge, useToast } from '../components/ui';
import { Page } from '../layout/AppShell';
import { formatAgo } from '../lib/format';
import { cn } from '../lib/utils';
import { t } from '../i18n';

/** Moves an agent to another model: a copy, a gate against the live version, then live. */
export function ChangeModelPage() {
  const { project = '', agent = '' } = useParams();
  const [params, setParams] = useSearchParams();
  const record = useAgent(project, agent);
  const versions = useVersions(project, agent);
  const list = [...(versions.data ?? [])].sort((a, b) => b.number - a.number);
  const copy = list.find((version) => version.number === Number(params.get('v')));
  const from = list.find((version) => version.number === Number(params.get('from'))) ?? list.find((version) => version.stage === 'production') ?? list[0];
  const error = record.error ?? versions.error;
  if (error) {
    return (
      <Page>
        <ErrorState error={error} />
      </Page>
    );
  }
  if (!record.data || !versions.data) return <Spinner />;
  const back = `/agents/${project}/${agent}`;
  return (
    <Page>
      <PageHeader
        crumb={
          <>
            {project} / {t('Agents')} /{' '}
            <Link to={back} className="hover:text-ink">
              {agent}
            </Link>
          </>
        }
        title={t('Change the model')}
      />
      {!from ? (
        <p className="text-sm text-ink-muted">{t('No versions yet.')}</p>
      ) : copy && copy.number !== from.number ? (
        <Trial agent={record.data} from={from} copy={copy} onOther={() => setParams({})} />
      ) : (
        <Choice agent={record.data} from={from} onCopied={(number) => setParams({ v: String(number), from: String(from.number) })} />
      )}
    </Page>
  );
}

/** Step 1: the models that the project may use, the local ones first. */
function Choice({ agent, from, onCopied }: { agent: Agent; from: Version; onCopied: (number: number) => void }) {
  const toast = useToast();
  const access = useAccess();
  const models = useModels(agent.project);
  const system = useSystemStatus();
  const suites = useSuites();
  const settings = useGateSettings(agent.project, agent.slug);
  const copy = useCopyWithModel(agent);
  const gate = useStartGate();
  const [search, setSearch] = useState('');
  const [model, setModel] = useState('');
  const localOnly = system.data?.gateway.egress_mode === 'local-only';
  const places = new Map((models.data?.details ?? []).map((place) => [place.name, place]));
  const names = (models.data?.models ?? [])
    .filter((name) => name !== from.spec.model && name.toLowerCase().includes(search.trim().toLowerCase()))
    .sort((a, b) => Number(places.get(b)?.local ?? false) - Number(places.get(a)?.local ?? false) || a.localeCompare(b));
  const suite = settings.data?.suite.split('@')[0] || (suites.data?.includes(agent.type) ? agent.type : suites.data?.[0]);
  const allowed = access?.canIn('version.create', agent.team, agent.project) && access.canIn('gate.run', agent.team, agent.project);

  const start = async () => {
    try {
      const { number } = await copy.mutateAsync({ spec: from.spec, model });
      if (suite) await gate.mutateAsync({ project: agent.project, agent: agent.slug, number, suite, baseline: from.stage === 'production' ? 'production' : from.number });
      onCopied(number);
    } catch (error) {
      toast((error as Error).message, 'error');
    }
  };

  const current = places.get(from.spec.model);
  const rows = [from.spec.model, ...names];
  return (
    <>
      <StateBar
        label={t('State')}
        state={from.stage === 'production' ? t('PRODUCTION') : t('NOT LIVE')}
        tone={from.stage === 'production' ? 'good' : 'none'}
        line={current?.provider ? t('v{0} runs on {1} ({2})', from.number, from.spec.model, current.provider) : t('v{0} runs on {1}', from.number, from.spec.model)}
      />
      <div className="grid items-start gap-3.5 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="flex min-w-0 flex-col gap-3.5">
          <Card className="overflow-hidden">
            <CardHeader title={t('Models you can use')} actions={<SearchBox label={t('Find a model')} value={search} onChange={setSearch} />} />
            {models.isPending && <Spinner />}
            {models.data && !models.data.reachable && <p className="px-[18px] pb-4 text-sm text-fail">{t('The gateway does not answer, so its models are not known.')}</p>}
            {models.data?.reachable && names.length === 0 && <p className="px-[18px] pb-4 text-sm text-ink-muted">{t('No other model.')}</p>}
            <div role="radiogroup" aria-label={t('New model')}>
              <Table>
                <thead>
                  <tr>
                    <Th>{t('Model')}</Th>
                    <Th>{t('Where')}</Th>
                    <Th>{t('What it means')}</Th>
                    <Th>
                      <span className="sr-only">{t('Choose')}</span>
                    </Th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((name) => (
                    <ModelRow
                      key={name}
                      name={name}
                      place={places.get(name)}
                      live={name === from.spec.model}
                      closed={localOnly && places.get(name)?.local === false}
                      chosen={model === name}
                      onChoose={() => setModel(name)}
                    />
                  ))}
                </tbody>
              </Table>
            </div>
          </Card>
          <VersionsCard agent={agent} />
        </div>
        <Card className="flex flex-col gap-3.5 p-[18px] text-[13px]">
          <h2 className="text-sm font-semibold text-strong">{t('The copy')}</h2>
          <dl className="grid grid-cols-[72px_1fr] gap-y-2">
            <dt className="text-ink-muted">{t('Now')}</dt>
            <dd className="break-words">{from.spec.model}</dd>
            <dt className="text-ink-muted">{t('New')}</dt>
            <dd className={cn('break-words', model ? 'font-semibold text-link' : 'text-ink-muted')}>{model || t('choose a model')}</dd>
            <dt className="text-ink-muted">{t('Prompt')}</dt>
            <dd>{t('the same')}</dd>
          </dl>
          <p className="leading-normal text-ink-muted">
            {allowed ? t('The gate compares the copy with v{0}. The live version stays as it is until the copy passes.', from.number) : t('Your role cannot make versions of this agent.')}
          </p>
          <Button variant="primary" disabled={!model || !allowed || !suite} busy={copy.isPending || gate.isPending} onClick={() => void start()}>
            <FlaskConical aria-hidden className="size-4" /> {t('Copy and run the gate')}
          </Button>
        </Card>
      </div>
    </>
  );
}

interface ModelRowProps {
  name: string;
  place: Place | undefined;
  live: boolean;
  closed: boolean;
  chosen: boolean;
  onChoose: () => void;
}

function ModelRow({ name, place, live, closed, chosen, onChoose }: ModelRowProps) {
  return (
    <tr className={cn(chosen && 'bg-amber-soft/45')}>
      <Td>
        <span className="block font-semibold break-all text-strong">{name}</span>
        {place?.provider && <span className="block text-xs text-ink-muted">{place.provider}</span>}
      </Td>
      <Td>{place && place.local !== null && <StateChip tone={place.local ? 'good' : 'none'}>{place.local ? t('LOCAL') : t('PROVIDER')}</StateChip>}</Td>
      <Td className="text-ink-muted">
        {closed ? t('Closed: the gateway is local-only.') : place?.local ? t('no text leaves this machine') : place?.local === false ? t('the questions leave this machine') : ''}
      </Td>
      <Td className="text-right">
        {live ? (
          <span className="text-pass">{t('now')}</span>
        ) : (
          <Button
            size="sm"
            role="radio"
            aria-checked={chosen}
            aria-label={name}
            disabled={closed}
            onClick={onChoose}
            className={cn('border-primary-500 text-link', chosen && 'bg-primary-500 text-[#1e1b4b]')}
          >
            {chosen ? t('Chosen') : t('Choose')}
          </Button>
        )}
      </Td>
    </tr>
  );
}

const NEWEST = 5;

/** The newest versions of the agent and the model of each. */
function VersionsCard({ agent }: { agent: Agent }) {
  const versions = useVersions(agent.project, agent.slug);
  const list = [...(versions.data ?? [])].sort((a, b) => b.number - a.number).slice(0, NEWEST);
  return (
    <Card className="overflow-hidden">
      <CardHeader title={t('Versions')} />
      <Table>
        <tbody>
          {list.map((version) => (
            <tr key={version.number}>
              <Td className="font-semibold text-strong">v{version.number}</Td>
              <Td className="font-mono text-xs">{version.spec.model}</Td>
              <Td className={cn(version.stage === 'production' && 'text-pass')}>{t(version.stage)}</Td>
              <Td className="whitespace-nowrap text-ink-muted">{formatAgo(version.created_at)}</Td>
            </tr>
          ))}
        </tbody>
      </Table>
    </Card>
  );
}

/** Step 2 and 3: the gate of the copy, then live or back. */
function Trial({ agent, from, copy, onOther }: { agent: Agent; from: Version; copy: Version; onOther: () => void }) {
  const toast = useToast();
  const access = useAccess();
  const stage = useChangeStage();
  const gates = useVersionGates(agent.project, agent.slug, copy.number);
  const gate: GateRun | undefined = gates.data?.[0];
  const can = (permission: string) => access?.canIn(permission, agent.team, agent.project) ?? false;
  const live = copy.stage === 'production';
  const passed = gate?.verdict === 'PASS';
  const move = async (number: number, stages: ('candidate' | 'production')[], reason: string) => {
    try {
      for (const next of stages) await stage.mutateAsync({ project: agent.project, agent: agent.slug, number, stage: next, reason });
      toast(t('v{0} is now {1}.', number, t(stages[stages.length - 1])), 'success');
    } catch (error) {
      toast((error as Error).message, 'error');
    }
  };
  const goLive = () => void move(copy.number, copy.stage === 'dev' ? ['candidate', 'production'] : ['production'], `Model change: ${from.spec.model} -> ${copy.spec.model}`);
  const line = live
    ? t('v{0} is live.', copy.number)
    : !gate
      ? t('No gate yet.')
      : gate.verdict === null
        ? t('The gate runs. v{0} still answers the users.', from.number)
        : passed
          ? t('The gate passed.')
          : t('The copy did not pass. Nothing changed for the users.');
  const tone = live || passed ? 'good' : !gate ? 'none' : gate.verdict === null ? 'wait' : 'bad';
  return (
    <>
      <StateBar label={t('State')} state={live ? t('LIVE') : !gate ? t('NO GATE') : gate.verdict === null ? t('RUNNING') : t(gate.verdict?.replaceAll('_', ' ') ?? '')} tone={tone} line={line}>
        {gate && (
          <Link to={`/gates/${gate.id}`} className="text-[13px] text-link hover:underline">
            {t('Open gate #{0}', gate.id)}
          </Link>
        )}
        {!live && gate?.verdict !== null && <Button onClick={onOther}>{t('Try another model')}</Button>}
        {!live && passed && can('version.promote') && (
          <Button variant="primary" busy={stage.isPending} onClick={goLive}>
            <Check aria-hidden className="size-4" /> {t('Make v{0} live', copy.number)}
          </Button>
        )}
        {copy.stage === 'dev' && passed && !can('version.promote') && can('version.stage_candidate') && (
          <Button variant="primary" busy={stage.isPending} onClick={() => void move(copy.number, ['candidate'], `Model change: ${from.spec.model} -> ${copy.spec.model}`)}>
            <Check aria-hidden className="size-4" /> {t('Send to the lead')}
          </Button>
        )}
        {copy.stage === 'candidate' && passed && !can('version.promote') && <span className="text-[13px] text-ink-muted">{t('It waits for a lead.')}</span>}
        {live && from.can_roll_back && can('version.promote') && (
          <Button busy={stage.isPending} onClick={() => void move(from.number, ['production'], `Model change undone: ${copy.spec.model} -> ${from.spec.model}`)}>
            <RotateCcw aria-hidden className="size-4" /> {t('Go back to v{0}', from.number)}
          </Button>
        )}
      </StateBar>
      <div className="grid items-stretch gap-3 sm:grid-cols-[1fr_auto_1fr]">
        <Side version={from} label={live ? t('Before') : from.stage === 'production' ? t('Live now') : t('Compared with')} />
        <ArrowRight aria-hidden className="hidden size-5 self-center text-ink-muted sm:block" />
        <Side version={copy} label={live ? t('Live now') : t('Copy')} verdict={gate ? gate.verdict : undefined} accent />
      </div>
      <LatestGate gate={gate} />
      <VersionsCard agent={agent} />
    </>
  );
}

function Side({ version, label, verdict, accent = false }: { version: Version; label: string; verdict?: string | null; accent?: boolean }) {
  return (
    <Card className={cn('flex flex-col gap-1.5 p-5', accent && 'border-primary-500/60')}>
      <span className="flex items-center gap-2 text-xs text-ink-muted">
        {label} {verdict !== undefined && <VerdictBadge verdict={verdict} />}
      </span>
      <span className="text-[17px] font-semibold break-all text-strong">{version.spec.model}</span>
      <Mono className="text-xs text-ink-muted">{version.ref}</Mono>
    </Card>
  );
}
