import { CheckCircle2 } from 'lucide-react';
import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { useFleet } from '../api/queries';
import { Card, CardHeader, Chips, EmptyState, ErrorState, PageHeader, Pager, Spinner, StateChip } from '../components/ui';
import { InboxFacts, InboxState, INBOX_TONES } from '../inbox/InboxDetail';
import { useInbox } from '../inbox/useInbox';
import { t } from '../i18n';
import { Page } from '../layout/AppShell';
import { formatAgo } from '../lib/format';
import { cn } from '../lib/utils';
import { useSelectedProject } from '../projects/ProjectContext';

const PAGE = 25;
type Scope = 'mine' | 'team';

/** What waits for the user or the team; an item goes away when it is done (canvas: Inbox). */
export function InboxPage() {
  const fleet = useFleet();
  const mine = useInbox();
  const team = useInbox(true);
  const project = useSelectedProject();
  const [params, setParams] = useSearchParams();
  const [offset, setOffset] = useState(0);
  const scope: Scope = params.get('scope') === 'team' ? 'team' : 'mine';
  const items = scope === 'team' ? team : mine;
  const chosen = items?.find((item) => item.key === params.get('item')) ?? items?.[0];
  const open = (change: { scope?: Scope; item?: string }) => {
    const next = new URLSearchParams(params);
    next.delete('item');
    if (change.item) next.set('item', change.item);
    if (change.scope) next.set('scope', change.scope);
    setParams(next, { replace: true });
  };
  const scopes = (
    <Chips
      label={t('Show')}
      value={scope}
      onChange={(value) => {
        open({ scope: value });
        setOffset(0);
      }}
      options={[
        { value: 'mine', label: t('For you {0}', mine?.length ?? 0) },
        { value: 'team', label: t('Whole team {0}', team?.length ?? 0) },
      ]}
    />
  );
  const where = project ?? t('All projects');
  return (
    <Page>
      <PageHeader crumb={chosen ? `${where} / ${t('Inbox')}` : where} title={chosen?.version ? `${chosen.version.agent} v${chosen.version.number}` : t('Inbox')} />
      {chosen && <InboxState key={chosen.key} item={chosen} />}
      {fleet.error && <ErrorState error={fleet.error} />}
      {!items ? (
        <Spinner />
      ) : items.length === 0 ? (
        !fleet.error && (
          <Card>
            <div className="px-[18px] pt-3.5">{scopes}</div>
            <EmptyState title={t('Nothing waits for you.')}>
              <CheckCircle2 aria-hidden className="mx-auto mt-1 size-5 text-done" />
            </EmptyState>
          </Card>
        )
      ) : (
        <div className="grid items-start gap-3.5 lg:grid-cols-[400px_minmax(0,1fr)]">
          <div className="flex flex-col gap-3.5">
            <Card className="overflow-hidden">
              <CardHeader title={t('Inbox')} />
              <div className="px-[18px] pb-3.5">{scopes}</div>
              <ul aria-label={t('Inbox')}>
                {items.slice(offset, offset + PAGE).map((item) => (
                  <li key={item.key} className="border-t border-line">
                    <button
                      type="button"
                      aria-pressed={item === chosen}
                      onClick={() => open({ item: item.key })}
                      className={cn('flex min-h-[58px] w-full cursor-pointer items-center gap-3 px-[18px] py-2.5 text-left hover:bg-raised/45', item === chosen && 'bg-amber-soft/45')}
                    >
                      <span className="w-[118px] shrink-0">
                        <StateChip tone={INBOX_TONES[item.kind]}>{item.state}</StateChip>
                      </span>
                      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                        <span className="text-[13px] font-semibold text-strong">{item.version ? `${item.version.agent} v${item.version.number}` : item.title}</span>
                        <span className="text-xs text-ink-muted">{item.detail}</span>
                      </span>
                      {item.version?.gate && <span className="shrink-0 text-xs text-ink-muted">{formatAgo(item.version.gate.created_at)}</span>}
                    </button>
                  </li>
                ))}
              </ul>
            </Card>
            <Pager offset={offset} limit={PAGE} total={items.length} onChange={setOffset} />
          </div>
          {chosen?.version && <InboxFacts key={chosen.key} item={chosen} version={chosen.version} />}
        </div>
      )}
    </Page>
  );
}
