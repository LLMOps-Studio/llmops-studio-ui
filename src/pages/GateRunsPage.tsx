import { useMemo, useState } from 'react';
import { Navigate, useSearchParams } from 'react-router';
import { useAgents, useGatePage, useRecentGates } from '../api/queries';
import { Card, Chips, EmptyState, ErrorState, PageHeader, Pager, SearchBox, Segmented, Spinner } from '../components/ui';
import { AgentGateRow, GateLines } from '../gates/AgentGateRow';
import { AgentGates, type GateGroup } from '../gates/AgentGates';
import { t } from '../i18n';
import { Page } from '../layout/AppShell';
import { cn } from '../lib/utils';
import { useSelectedProject } from '../projects/ProjectContext';
import { useDebounced } from '../studio/useDebounced';

const VERDICTS = ['', 'running', 'PASS', 'FAIL', 'NOT_ENOUGH_DATA', 'ERROR', 'STOPPED'] as const;
const TRIGGERS = ['', 'manual', 'ci', 'nightly'] as const;
type Trigger = (typeof TRIGGERS)[number];
const TRIGGER_LABEL: Record<Trigger, string> = { '': t('Any start'), manual: t('By hand'), ci: t('From CI'), nightly: t('Nightly') };
const PAGE = 25;
const RECENT = 200;

/** The gates of the project: one row per agent, or all of them in time (canvas: Gates). */
export function GateRunsPage() {
  const [params, setParams] = useSearchParams();
  // The address of earlier versions.
  if (params.get('tab') === 'nightly') return <Navigate to="/checks" replace />;
  const time = params.get('view') === 'time' || params.get('tab') === 'ci';
  return (
    <Page>
      <PageHeader
        title={t('Gates')}
        actions={
          <Segmented
            label={t('Gate views')}
            value={time ? 'time' : 'agent'}
            onChange={(value) => setParams(value === 'time' ? { view: 'time' } : {})}
            options={[
              { value: 'agent', label: t('By agent') },
              { value: 'time', label: t('Timeline') },
            ]}
          />
        }
      />
      {time ? <Timeline key={params.get('agent') ?? ''} agent={params.get('agent') ?? ''} trigger={params.get('tab') === 'ci' ? 'ci' : ''} /> : <ByAgent />}
    </Page>
  );
}

function NoGates() {
  return (
    <Card>
      <EmptyState title={t('No gate runs yet.')}>{t('Start a gate from the page of an agent version, from CI or with the evenbeam CLI.')}</EmptyState>
    </Card>
  );
}

function ByAgent() {
  const gates = useRecentGates(RECENT);
  const agents = useAgents();
  const allProjects = useSelectedProject() === null;
  const [group, setGroup] = useState<GateGroup | 'all'>('all');
  const [open, setOpen] = useState<string | null>(null);
  const [offset, setOffset] = useState(0);
  const all = useMemo(() => AgentGates.group(gates.data ?? []), [gates.data]);
  if (gates.error) return <ErrorState error={gates.error} />;
  if (gates.isPending) return <Spinner />;
  if (all.length === 0) return <NoGates />;
  const count = (wanted: GateGroup) => all.filter((agent) => agent.state === wanted).length;
  const counters: [GateGroup | 'all', string, number, string][] = [
    ['all', t('agents'), all.length, 'text-strong'],
    ['look', t('to look at'), count('look'), 'text-link'],
    ['running', t('running'), count('running'), 'text-strong'],
    ['passed', t('passed'), count('passed'), 'text-pass'],
  ];
  const shown = all.filter((agent) => group === 'all' || agent.state === group);
  const types = new Map((agents.data ?? []).map((agent) => [`${agent.project}/${agent.slug}`, agent.type]));
  return (
    <>
      <section aria-label={t('State')} className="grid grid-cols-2 gap-3 rounded-2xl border border-line bg-surface px-5 py-[18px] lg:grid-cols-4">
        {counters.map(([value, label, number, ink]) => (
          <button
            key={value}
            type="button"
            aria-pressed={group === value}
            onClick={() => {
              setGroup(value);
              setOffset(0);
            }}
            className={cn('flex cursor-pointer flex-col gap-1 rounded-[10px] border bg-canvas/50 px-3 py-2.5 text-left', group === value ? 'border-primary-500' : 'border-line hover:border-line-strong')}
          >
            <span className={cn('text-2xl leading-tight font-semibold', ink)}>{number}</span>
            <span className="text-[13px] text-ink-muted">{label}</span>
          </button>
        ))}
      </section>
      {shown.length === 0 && <p className="text-sm text-ink-muted">{t('No agent matches the filter.')}</p>}
      <ul aria-label={t('Agents')} className="flex flex-col gap-2.5">
        {shown.slice(offset, offset + PAGE).map((agent) => (
          <AgentGateRow key={agent.key} agent={agent} type={types.get(agent.key)} open={open === agent.key} showProject={allProjects} onToggle={() => setOpen(open === agent.key ? null : agent.key)} />
        ))}
      </ul>
      <Pager offset={offset} limit={PAGE} total={shown.length} onChange={setOffset} />
    </>
  );
}

function Timeline({ agent: first, trigger: start }: { agent: string; trigger: Trigger }) {
  const [verdict, setVerdict] = useState('');
  const [trigger, setTrigger] = useState<Trigger>(start);
  const [agent, setAgent] = useState(first);
  const [offset, setOffset] = useState(0);
  const wanted = useDebounced(agent.trim(), 300);
  const gates = useGatePage({ trigger: trigger || null, verdict, agent: wanted, offset, limit: PAGE });
  if (gates.error) return <ErrorState error={gates.error} />;
  if (gates.isPending) return <Spinner />;
  const { gates: shown, total } = gates.data;
  if (total === 0 && !verdict && !wanted && !trigger) return <NoGates />;
  const filter = (change: () => void) => {
    change();
    setOffset(0);
  };
  return (
    <>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <SearchBox label={t('Find an agent')} value={agent} onChange={(text) => filter(() => setAgent(text))} />
        <Chips
          label={t('Verdict')}
          value={verdict}
          onChange={(value) => filter(() => setVerdict(value))}
          options={VERDICTS.map((value) => ({ value, label: value === '' ? t('All') : t(value === 'running' ? 'RUNNING' : value.replaceAll('_', ' ')) }))}
        />
        <Chips label={t('Started by')} value={trigger} onChange={(value) => filter(() => setTrigger(value))} options={TRIGGERS.map((value) => ({ value, label: TRIGGER_LABEL[value] }))} />
      </div>
      {shown.length === 0 ? (
        <p className="text-sm text-ink-muted">{t('No gate run matches the filter.')}</p>
      ) : (
        <Card className="px-5 py-2">
          <GateLines gates={shown} name />
        </Card>
      )}
      <Pager offset={offset} limit={PAGE} total={total} onChange={setOffset} />
    </>
  );
}
