import { Link, useNavigate } from 'react-router';
import { RotateCcw, RotateCw } from 'lucide-react';
import { specParts } from '../agent/SpecDiff';
import { useAgent, useStartGate, useVersionGates, useVersions } from '../api/queries';
import type { FleetEntry } from '../api/types';
import { useAccess } from '../auth/session';
import { DiffLines } from '../components/release';
import { BUTTON_BASE, BUTTON_SIZES, BUTTON_VARIANTS, Button, Card, CardHeader, StateBar, type StateTone, useToast } from '../components/ui';
import { GateLines } from '../gates/AgentGateRow';
import { t } from '../i18n';
import { suiteName } from '../lib/format';
import { cn } from '../lib/utils';
import type { InboxItem } from './Inbox';

export const INBOX_TONES: Record<InboxItem['kind'], StateTone> = { system: 'bad', fails: 'bad', rejected: 'bad', approve: 'wait', unchecked: 'late', question: 'wait', proposal: 'wait', address: 'wait' };
const LAST = 5;

/** Where the chosen item stands and what to do with it. */
export function InboxState({ item }: { item: InboxItem }) {
  return (
    <StateBar label={t('State')} state={item.state} tone={INBOX_TONES[item.kind]} line={item.version ? item.detail : `${item.title}. ${item.detail}`}>
      {item.version && <Actions item={item} version={item.version} />}
      <Link to={item.to} className={cn(BUTTON_BASE, BUTTON_SIZES.md, BUTTON_VARIANTS.primary)}>
        {item.action}
      </Link>
    </StateBar>
  );
}

/** Run the gate again, or go back to the version that was live before. */
function Actions({ item, version }: { item: InboxItem; version: FleetEntry }) {
  const access = useAccess();
  const versions = useVersions(version.project, version.agent);
  const start = useStartGate();
  const navigate = useNavigate();
  const toast = useToast();
  const { gate } = version;
  const earlier = item.kind === 'approve' || item.kind === 'rejected' ? undefined : versions.data?.filter((other) => other.stage === 'retired' && other.can_roll_back).sort((a, b) => b.number - a.number)[0];
  const rerun = () =>
    start.mutate(
      { project: version.project, agent: version.agent, number: version.number, suite: suiteName(gate!.suite), force: true },
      { onSuccess: (next) => navigate(`/gates/${next.id}`), onError: (error) => toast(error.message, 'error') },
    );
  return (
    <>
      {gate && item.kind !== 'approve' && access?.canIn('gate.run', version.team, version.project) && (
        <Button onClick={rerun} busy={start.isPending}>
          <RotateCw aria-hidden className="size-4" /> {t('Run again')}
        </Button>
      )}
      {earlier && access?.canIn('version.promote', version.team, version.project) && (
        <Link to={`/agents/${version.project}/${version.agent}?v=${earlier.number}&move=production`} className={cn(BUTTON_BASE, BUTTON_SIZES.md, BUTTON_VARIANTS.secondary)}>
          <RotateCcw aria-hidden className="size-4" /> {t('Roll back to v{0}', earlier.number)}
        </Link>
      )}
    </>
  );
}

/** What one needs to know to decide: the change, the last gates and who to ask. */
export function InboxFacts({ item, version }: { item: InboxItem; version: FleetEntry }) {
  const agent = useAgent(version.project, version.agent).data;
  const versions = useVersions(version.project, version.agent).data;
  const gates = useVersionGates(version.project, version.agent, version.number).data;
  const own = versions?.find((other) => other.number === version.number);
  const production = versions?.find((other) => other.stage === 'production');
  const changes = version.gate?.changes?.map((change) => ({ name: change.field, before: change.before ?? '–', after: change.after ?? '–' })) ?? [];
  const compared = item.kind === 'approve' && own && production && production.number !== own.number;
  const parts = compared
    ? specParts()
        .map(([name, read]) => ({ name, before: read(production.spec), after: read(own.spec) }))
        .filter((part) => part.before !== t('none') || part.after !== t('none'))
    : changes;
  return (
    <div className="eb-enter flex min-w-0 flex-col gap-3.5">
      {parts.length > 0 && (
        <Card className="overflow-hidden">
          <CardHeader title={t('What changed')} note={compared ? t('v{0} vs production v{1}', own.number, production.number) : t('Compared with the last gate of this version.')} />
          <DiffLines parts={parts} />
        </Card>
      )}
      <Card>
        <CardHeader title={t('Last gates')} note={version.ref} />
        {gates && gates.length > 0 ? (
          <div className="border-t border-line px-[18px]">
            <GateLines gates={gates.slice(0, LAST)} />
          </div>
        ) : (
          <p className="px-[18px] pb-4 text-[13px] text-ink-muted">{t('No gate ran on this version.')}</p>
        )}
      </Card>
      {agent && (
        <Card>
          <CardHeader title={t('Who knows')} />
          <dl className="grid grid-cols-[110px_1fr] gap-x-4 gap-y-2 border-t border-line px-[18px] py-3 text-[13px]">
            <dt className="text-ink-muted">{t('Owner')}</dt>
            <dd>{agent.owner ?? t('none')}</dd>
            <dt className="text-ink-muted">{t('On call')}</dt>
            <dd>{agent.on_call || t('none')}</dd>
          </dl>
        </Card>
      )}
    </div>
  );
}
