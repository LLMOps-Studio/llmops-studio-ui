import { Plus } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import { CheckServicesCard } from '../agent/CheckServicesCard';
import { ExtraChecks } from '../agent/JudgeCard';
import { DecisionCard } from '../agent/DecisionCard';
import { GateHistory } from '../agent/GateHistory';
import { GateSettingsSummary } from '../agent/GateSettingsSummary';
import { LatestGate } from '../agent/LatestGate';
import { RunGateForm } from '../agent/RunGateForm';
import { SpecDiff } from '../agent/SpecDiff';
import { StageForm } from '../agent/StageForm';
import { StateLine } from '../agent/StateLine';
import { VersionList } from '../agent/VersionList';
import { VersionPicker } from '../agent/VersionPicker';
import { useAgent, useAgentDatasets, useNotes, useVersionGates, useVersions } from '../api/queries';
import type { Agent, Stage } from '../api/types';
import { ArchiveButton } from '../archive/ArchiveButton';
import { EditAgent } from '../edit/details';
import { useAccess } from '../auth/session';
import { Button, Card, CardHeader, EmptyState, ErrorState, Mono, Spinner, Tabs, type TabItem } from '../components/ui';
import { Page } from '../layout/AppShell';
import { formatDate } from '../lib/format';
import { t } from '../i18n';
import { AgentDatasetsCard } from './AgentDatasetsCard';
import { NewVersion } from './AgentForms';
import { CompareVersionsCard } from './CompareVersionsCard';
import { GateSettingsCard } from './GateSettingsCard';
import { NotesCard } from './NotesCard';
import { VersionExport } from './VersionExport';

const TABS = ['overview', 'versions', 'gates', 'datasets', 'settings', 'comments'] as const;
type Tab = (typeof TABS)[number];

/** One agent (canvas: Main). The address keeps the version, the tab and an open stage change. */
export function AgentDetailPage() {
  const { project = '', agent = '' } = useParams();
  const [params, setParams] = useSearchParams();
  const record = useAgent(project, agent);
  const versions = useVersions(project, agent);
  const access = useAccess();
  const navigate = useNavigate();
  const list = [...(versions.data ?? [])].sort((a, b) => b.number - a.number);
  const selected = list.find((version) => version.number === Number(params.get('v'))) ?? list[0];
  const gates = useVersionGates(project, agent, selected?.number ?? null);
  const datasets = useAgentDatasets(project, agent);
  const agentNotes = useNotes(project, 'agent', agent);
  const versionNotes = useNotes(project, 'version', `${agent}@${selected?.number ?? 0}`);
  const [adding, setAdding] = useState(false);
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

  const data = record.data;
  const wanted = params.get('tab') as Tab | null;
  const tab: Tab = wanted && TABS.includes(wanted) ? wanted : 'overview';
  const move = params.get('move') as Stage | null;
  const production = list.find((version) => version.stage === 'production');
  const canCreate = access?.canIn('version.create', data.team, data.project) ?? false;
  const canGate = access?.canIn('gate.run', data.team, data.project) ?? false;
  const go = (change: { v?: number; tab?: Tab; move?: Stage | null }) => {
    const next = new URLSearchParams(params);
    if (change.v !== undefined) next.set('v', String(change.v));
    if (change.tab) next.set('tab', change.tab);
    if (change.move) next.set('move', change.move);
    else next.delete('move');
    setParams(next);
  };
  const newVersion = (
    <NewVersion
      agent={data}
      key={selected?.number ?? 0}
      draft={selected?.spec ?? (params.has('model') ? { model: params.get('model')!, prompt: { system: params.get('system') ?? '' } } : undefined)}
      onCreated={(number) => {
        setAdding(false);
        go({ v: number, tab: 'overview' });
      }}
    />
  );

  if (!selected) {
    return (
      <Page>
        <AgentHeader agent={data} />
        <Card>
          <EmptyState title={t('No versions yet.')}>
            {canCreate ? t('Next step: create the first version below.') : t('An engineer of the team adds versions here or with the evenbeam CLI.')}
          </EmptyState>
        </Card>
        {canCreate && newVersion}
      </Page>
    );
  }

  const tabs: TabItem<Tab>[] = [
    { value: 'overview', label: t('Overview') },
    { value: 'versions', label: t('Versions'), count: list.length },
    { value: 'gates', label: t('Gates'), count: gates.data?.length },
    { value: 'datasets', label: t('Datasets'), count: datasets.data?.versions.length },
    { value: 'settings', label: t('Settings') },
    { value: 'comments', label: t('Comments'), count: agentNotes.data && versionNotes.data ? agentNotes.data.length + versionNotes.data.length : undefined },
  ];
  return (
    <Page>
      <AgentHeader agent={data}>
        <VersionPicker versions={list} selected={selected.number} onChoose={(number) => go({ v: number })} />
      </AgentHeader>
      <StateLine
        agent={data}
        version={selected}
        production={production}
        gate={gates.data?.[0]}
        onMove={(to) => go({ move: to })}
        onGate={tab === 'gates' ? undefined : () => go({ tab: 'gates' })}
        onNewVersion={() => {
          setAdding(true);
          go({ tab: 'versions' });
        }}
      />
      {move && <StageForm key={`${selected.number}-${move}`} agent={data} version={selected} production={production} to={move} onDone={() => go({ move: null })} />}
      <Tabs pills label={t('Agent sections')} items={tabs} value={tab} onChange={(value) => go({ tab: value, move })} />
      <div key={tab} role="tabpanel" aria-label={tabs.find((item) => item.value === tab)?.label} className="eb-enter flex flex-col gap-4">
        {tab === 'overview' && (
          <div className="grid items-start gap-4 lg:grid-cols-[1fr_20rem]">
            <Card>
              <CardHeader
                title={production && production.number !== selected.number ? t('v{0} vs production v{1}', selected.number, production.number) : `v${selected.number}`}
                actions={
                  <span className="flex flex-wrap gap-4 text-[13px]">
                    {list.length > 1 && (
                      <button type="button" onClick={() => go({ tab: 'versions' })} className="text-link hover:underline">
                        {t('Compare versions')}
                      </button>
                    )}
                    {canCreate && canGate && (
                      <Link to={`/agents/${data.project}/${data.slug}/model`} className="text-link hover:underline">
                        {t('Change the model')}
                      </Link>
                    )}
                  </span>
                }
              />
              <SpecDiff version={selected} production={production} />
              <p className="px-5 py-3 text-xs text-ink-muted">
                {t('Created {0} by {1} · content hash', formatDate(selected.created_at), selected.created_by ?? t('unknown'))} <Mono>{selected.content_hash.slice(0, 12)}</Mono>
              </p>
            </Card>
            <div className="flex flex-col gap-4">
              <LatestGate gate={gates.data?.[0]} />
              <DecisionCard version={selected.decision ? selected : (production ?? selected)} />
            </div>
          </div>
        )}
        {tab === 'versions' && (
          <>
            {canCreate && (
              <div className="flex justify-end">
                <Button aria-expanded={adding} onClick={() => setAdding(!adding)}>
                  <Plus aria-hidden className="size-4" /> {t('New version')}
                </Button>
              </div>
            )}
            {adding && canCreate && newVersion}
            <VersionList versions={list} selected={selected.number} onChoose={(number) => go({ v: number })} />
            {list.length > 1 && <CompareVersionsCard agent={data} versions={list} />}
            {(selected.stage === 'production' || selected.stage === 'candidate') && <VersionExport version={selected} />}
          </>
        )}
        {tab === 'gates' && (
          <>
            {canGate && <RunGateForm key={selected.number} agent={data} version={selected} production={production} versions={list} />}
            <GateHistory agent={data} number={selected.number} />
          </>
        )}
        {tab === 'datasets' && <AgentDatasetsCard agent={data} />}
        {tab === 'settings' && (
          <>
            <div className="max-w-xl">
              <GateSettingsSummary agent={data} onEdit={() => setEditSettings(!editSettings)} editing={editSettings} />
            </div>
            {editSettings && <GateSettingsCard agent={data} />}
            <div className="grid items-start gap-4 lg:grid-cols-2">
              <ExtraChecks agent={data} />
              <CheckServicesCard project={data.project} team={data.team ?? null} />
            </div>
            {access?.canIn('agent.update', data.team ?? null, data.project) && (
              <div className="flex gap-2">
                <EditAgent agent={data} />
                <ArchiveButton thing={{ kind: 'agent', key: data.slug, project: data.project }} name={data.slug} onDone={() => void navigate('/agents')} />
              </div>
            )}
          </>
        )}
        {tab === 'comments' && (
          <div className="grid items-start gap-4 lg:grid-cols-2">
            <NotesCard project={data.project} team={data.team ?? null} kind="version" target={`${data.slug}@${selected.number}`} title={t('Comments on v{0}', selected.number)} />
            <NotesCard project={data.project} team={data.team ?? null} kind="agent" target={data.slug} title={t('Comments on the agent')} />
          </div>
        )}
      </div>
    </Page>
  );
}

function AgentHeader({ agent, children }: { agent: Agent; children?: React.ReactNode }) {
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
        {children}
      </header>
      {agent.description && <p className="-mt-2 text-sm text-ink-muted">{agent.description}</p>}
    </>
  );
}
