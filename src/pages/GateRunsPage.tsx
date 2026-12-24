import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { useGatePage } from '../api/queries';
import type { GateRun } from '../api/types';
import { headlineRate } from '../components/release';
import { Card, Chips, EmptyState, ErrorState, IntervalTrack, PageHeader, Pager, SearchBox, Segmented, Spinner, Tag, VerdictBadge } from '../components/ui';
import { Page } from '../layout/AppShell';
import { formatAgo } from '../lib/format';
import { useDebounced } from '../studio/useDebounced';
import { NightlyChecks } from './NightlyChecks';
import { t } from '../i18n';

type Tab = 'all' | 'nightly' | 'ci';
const TONE = { PASS: 'pass', FAIL: 'fail', NOT_ENOUGH_DATA: 'nd', ERROR: 'fail', STOPPED: 'nd' } as const;
const VERDICTS = ['', 'running', 'PASS', 'FAIL', 'NOT_ENOUGH_DATA', 'ERROR', 'STOPPED'] as const;
const PAGE = 25;
const TRIGGER = { manual: 'manual', ci: 'CI', nightly: 'nightly' } as const;

/** Every gate of the project as rows of cards (canvas: Gate runs). */
export function GateRunsPage() {
  const [params, setParams] = useSearchParams();
  const raw = params.get('tab');
  const tab: Tab = raw === 'nightly' || raw === 'ci' ? raw : 'all';
  return (
    <Page>
      <PageHeader
        title={t('Gate runs')}
        description={t('Every gate of this project: by hand, from CI and from the nightly check.')}
        actions={
          <Segmented
            label={t('Gate views')}
            value={tab}
            onChange={(value) => setParams(value === 'all' ? {} : { tab: value })}
            options={[
              { value: 'all', label: t('All') },
              { value: 'nightly', label: t('Nightly') },
              { value: 'ci', label: t('From CI') },
            ]}
          />
        }
      />
      {tab === 'nightly' && <NightlyChecks />}
      <GateList key={tab} trigger={tab === 'all' ? null : tab} />
    </Page>
  );
}

function GateList({ trigger }: { trigger: 'nightly' | 'ci' | null }) {
  const [verdict, setVerdict] = useState('');
  const [agent, setAgent] = useState('');
  const [offset, setOffset] = useState(0);
  const wanted = useDebounced(agent.trim(), 300);
  const gates = useGatePage({ trigger, verdict, agent: wanted, offset, limit: PAGE });
  if (gates.error) return <ErrorState error={gates.error} />;
  if (gates.isPending) return <Spinner />;
  const { gates: shown, total } = gates.data;
  if (total === 0 && !verdict && !wanted) {
    return (
      <Card>
        <EmptyState title={trigger ? t('No {0} gate runs yet.', TRIGGER[trigger]) : t('No gate runs yet.')}>
          {t('Start a gate from the page of an agent version, from CI or with the evenbeam CLI.')}
        </EmptyState>
      </Card>
    );
  }
  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <SearchBox
          label={t('Find an agent')}
          value={agent}
          onChange={(text) => {
            setAgent(text);
            setOffset(0);
          }}
        />
        <Chips
          label={t('Verdict')}
          value={verdict}
          onChange={(value) => {
            setVerdict(value);
            setOffset(0);
          }}
          options={VERDICTS.map((value) => ({ value, label: value === '' ? t('All') : t(value === 'running' ? 'RUNNING' : value.replaceAll('_', ' ')) }))}
        />
      </div>
      {shown.length === 0 && <p className="text-sm text-ink-muted">{t('No gate run matches the filter.')}</p>}
      <ul aria-label={t('Gate runs')} className="flex flex-col gap-2.5">
        {shown.map((gate) => (
          <GateRow key={gate.id} gate={gate} />
        ))}
      </ul>
      <Pager offset={offset} limit={PAGE} total={total} onChange={setOffset} />
    </>
  );
}

function GateRow({ gate }: { gate: GateRun }) {
  const rate = headlineRate(gate.summary, 'match', 'schema_valid', 'json_valid');
  const check = gate.summary?.checks.find((item) => item.name === rate?.name);
  const short = gate.summary?.checks.find((item) => item.n_needed);
  const tone = gate.verdict === null ? 'run' : (TONE[gate.verdict as keyof typeof TONE] ?? 'nd');
  const detail =
    gate.verdict === null
      ? 'running'
      : gate.verdict === 'NOT_ENOUGH_DATA' && short?.n_needed
        ? `${short.n} of ${short.n_needed} items needed`
        : rate
          ? `${rate.k} / ${rate.n}${gate.baseline ? ` · vs ${gate.baseline}` : ''}`
          : gate.baseline
            ? `vs ${gate.baseline}`
            : 'thresholds only';
  return (
    <li>
      <Link
        to={`/gates/${gate.id}`}
        className="eb-enter flex flex-wrap items-center gap-4 rounded-xl border border-line bg-surface px-[18px] py-3.5 text-ink backdrop-blur-sm transition hover:border-line-strong hover:shadow-lg"
      >
        <VerdictBadge verdict={gate.verdict} className="w-[132px] py-1" />
        <div className="flex min-w-[220px] flex-1 flex-col gap-0.5">
          <span className="text-sm font-semibold text-strong">
            #{gate.id} · {gate.version}
          </span>
          <span className="text-xs text-ink-muted">
            {gate.suite} · {detail} · {gate.created_by ?? t('schedule')}
          </span>
        </div>
        <div className="w-[220px]">
          <IntervalTrack
            size="sm"
            lower={gate.verdict === null ? 0.5 : (rate?.lower ?? 0)}
            upper={gate.verdict === null ? 0.9 : (rate?.upper ?? 0)}
            threshold={check?.threshold}
            tone={rate || gate.verdict === null ? tone : 'nd'}
            label={rate ? t('interval {0} to {1}', rate.lower.toFixed(2), rate.upper.toFixed(2)) : t('no rate')}
          />
        </div>
        <Tag className="text-xs">{TRIGGER[gate.trigger]}</Tag>
        <span className="w-20 text-right text-xs text-ink-muted">{formatAgo(gate.created_at)}</span>
      </Link>
    </li>
  );
}
