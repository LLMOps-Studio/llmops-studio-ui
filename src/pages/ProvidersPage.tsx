import { useEffect, useState } from 'react';
import { usePrices, useProviderAccess, useProviders, useSetAllowlist, useSetPrices, useSetProviderAccess } from '../api/queries';
import type { PriceList, ProviderAccess, ProviderReport, ProviderStatus } from '../api/types';
import { Button, Card, CardHeader, ErrorState, Mono, PageHeader, Spinner, StateBar, StateChip, Table, Td, TextField, Th, useToast } from '../components/ui';
import { Page } from '../layout/AppShell';
import { OperateTabs } from '../layout/AreaTabs';
import { t } from '../i18n';

/** Providers of the gateway: key status, egress allowlist and token prices. */
export function ProvidersPage() {
  const providers = useProviders();
  const prices = usePrices();
  return (
    <Page>
      <PageHeader crumb={t('Operate')} title={t('Providers')} />
      <OperateTabs />
      {providers.error ? <ErrorState error={providers.error} /> : providers.isPending ? <Spinner /> : <EgressCard report={providers.data} prices={prices.data} />}
      {prices.error ? (
        <ErrorState error={prices.error} />
      ) : prices.isPending || !providers.data ? (
        prices.isPending && <Spinner />
      ) : (
        <PricesCard providers={providers.data.providers} prices={prices.data} />
      )}
      {providers.data && <ProjectAccessCard providers={providers.data.providers} />}
    </Page>
  );
}

function EgressCard({ report, prices }: { report: ProviderReport; prices: PriceList | undefined }) {
  const setAllowlist = useSetAllowlist();
  const toast = useToast();
  const [reason, setReason] = useState('');
  const localOnly = report.egress_mode === 'local-only';

  const toggle = (provider: ProviderStatus) => {
    const allowed = new Set(report.allowlist);
    if (allowed.has(provider.host)) allowed.delete(provider.host);
    else allowed.add(provider.host);
    setAllowlist.mutate(
      { allowlist: [...allowed], reason },
      {
        onSuccess: () => {
          toast(`${provider.name}: ${allowed.has(provider.host) ? t('allowed') : t('blocked')}`);
          setReason('');
        },
      },
    );
  };

  const priceOf = (name: string) => {
    const price = prices?.prices.find((item) => item.provider === name);
    return price && (price.input_per_million || price.output_per_million) ? `${price.input_per_million} / ${price.output_per_million}` : t('not set');
  };

  return (
    <>
      <StateBar
        label={t('State')}
        state={localOnly ? t('LOCAL ONLY') : t('ALLOWLIST')}
        tone={localOnly ? 'good' : 'none'}
        line={
          localOnly
            ? t('local-only: no request leaves the host, whatever the allowlist. Change EGRESS_MODE in .env to use a remote provider.')
            : t('A remote provider gets requests only when its host is in the allowlist.')
        }
      />
      <Card aria-label={t('Providers')} className="overflow-hidden">
        <CardHeader title={t('Model providers')} note={t('keys stay in the .env file of the platform')} />
        <Table>
          <thead>
            <tr>
              <Th>{t('Provider')}</Th>
              <Th>{t('Key')}</Th>
              <Th>{t('Traffic')}</Th>
              <Th>{t('Price in / out, 1M')}</Th>
              <Th>
                <span className="sr-only">{t('Actions')}</span>
              </Th>
            </tr>
          </thead>
          <tbody>
            {report.providers.map((provider) => (
              <tr key={provider.name}>
                <Td>
                  <span className="block font-semibold text-strong">{provider.name}</span>
                  <span className="block text-xs text-ink-muted">{provider.host || provider.kind}</span>
                </Td>
                <Td>
                  {!provider.key_env ? (
                    <span className="text-ink-muted">{t('not needed')}</span>
                  ) : (
                    <span className={provider.key_set ? 'text-pass' : 'text-warn'}>{provider.key_set ? t('set ({0})', provider.key_env) : t('not set ({0})', provider.key_env)}</span>
                  )}
                </Td>
                <Td>
                  <StateChip tone={provider.local || provider.allowed ? 'good' : 'none'}>{provider.local ? t('LOCAL') : provider.allowed ? t('ALLOWED') : t('BLOCKED')}</StateChip>
                </Td>
                <Td className="font-mono text-xs">{provider.local ? '0 / 0' : priceOf(provider.name)}</Td>
                <Td className="text-right">
                  {!provider.local && provider.host && (
                    <Button size="sm" busy={setAllowlist.isPending} onClick={() => toggle(provider)} aria-label={report.allowlist.includes(provider.host) ? t('Block {0}', provider.name) : t('Allow {0}', provider.name)}>
                      {report.allowlist.includes(provider.host) ? t('Block') : t('Allow')}
                    </Button>
                  )}
                </Td>
              </tr>
            ))}
          </tbody>
        </Table>
        <div className="border-t border-line px-[18px] py-3.5">
          <div className="max-w-md">
            <TextField label={t('Reason (audit log, optional)')} value={reason} maxLength={500} onChange={(event) => setReason(event.target.value)} />
          </div>
          {setAllowlist.error && <ErrorState error={setAllowlist.error} />}
        </div>
      </Card>
    </>
  );
}

type Draft = Record<string, { input: string; output: string }>;

function PricesCard({ providers, prices }: { providers: ProviderStatus[]; prices: PriceList }) {
  const setPrices = useSetPrices();
  const toast = useToast();
  const [draft, setDraft] = useState<Draft>({});

  useEffect(() => {
    const next: Draft = {};
    for (const provider of providers) {
      const price = prices.prices.find((item) => item.provider === provider.name);
      next[provider.name] = { input: String(price?.input_per_million ?? 0), output: String(price?.output_per_million ?? 0) };
    }
    setDraft(next);
  }, [providers, prices]);

  const invalid = Object.values(draft).some((value) => !(Number(value.input) >= 0) || !(Number(value.output) >= 0));
  const save = () =>
    setPrices.mutate(
      {
        prices: Object.entries(draft).map(([provider, value]) => ({
          provider,
          input_per_million: Number(value.input),
          output_per_million: Number(value.output),
        })),
      },
      { onSuccess: () => toast(t('Prices saved')) },
    );

  return (
    <Card>
      <CardHeader
        title={t('Token prices')}
        note={t('Price per 1M tokens, in your currency. 0: no cost is shown. Runs and gates use these prices.')}
      />
      <Table>
        <thead>
          <tr>
            <Th>{t('Provider')}</Th>
            <Th>{t('Input per 1M tokens')}</Th>
            <Th>{t('Output per 1M tokens')}</Th>
          </tr>
        </thead>
        <tbody>
          {providers.map((provider) => (
            <tr key={provider.name}>
              <Td>
                <Mono>{provider.name}</Mono>
              </Td>
              {(['input', 'output'] as const).map((side) => (
                <Td key={side}>
                  <input
                    aria-label={t('{0} {1} price', provider.name, side)}
                    type="number"
                    min={0}
                    step="any"
                    className="h-8 w-32 rounded-lg border border-line-strong bg-well px-2 text-sm text-ink"
                    value={draft[provider.name]?.[side] ?? '0'}
                    onChange={(event) =>
                      setDraft((current) => ({
                        ...current,
                        [provider.name]: { ...(current[provider.name] ?? { input: '0', output: '0' }), [side]: event.target.value },
                      }))
                    }
                  />
                </Td>
              ))}
            </tr>
          ))}
        </tbody>
      </Table>
      <div className="flex items-center gap-3 border-t border-line px-4 py-3">
        <Button variant="primary" disabled={invalid} busy={setPrices.isPending} onClick={save}>
          {t('Save prices')}
        </Button>
        {invalid && <p className="text-xs text-warn">{t('A price must be 0 or more.')}</p>}
        {setPrices.error && <ErrorState error={setPrices.error} />}
      </div>
    </Card>
  );
}

/**
 * The projects that may use each provider. A provider with no list is open
 * to every project; a run, gate or lab call of another project is refused
 * and written to the audit log (provider.denied).
 */
function ProjectAccessCard({ providers }: { providers: ProviderStatus[] }) {
  const access = useProviderAccess();
  const limits = new Map((access.data ?? []).map((item: ProviderAccess) => [item.provider, item.projects ?? []]));
  return (
    <Card>
      <CardHeader title={t('Projects of each provider')} />
      {access.error ? (
        <ErrorState error={access.error} />
      ) : access.isPending ? (
        <Spinner />
      ) : (
        <Table>
          <thead>
            <tr>
              <Th>{t('Provider')}</Th>
              <Th>{t('Projects')}</Th>
              <Th>{t('Reason (audit log)')}</Th>
              <Th>{''}</Th>
            </tr>
          </thead>
          <tbody>
            {providers.map((provider) => (
              <ProjectAccessRow key={provider.name} provider={provider.name} limited={limits.has(provider.name)} projects={limits.get(provider.name) ?? []} />
            ))}
          </tbody>
        </Table>
      )}
    </Card>
  );
}

function ProjectAccessRow({ provider, limited, projects }: { provider: string; limited: boolean; projects: string[] }) {
  const save = useSetProviderAccess();
  const toast = useToast();
  const joined = projects.join(', ');
  const [text, setText] = useState(joined);
  const [reason, setReason] = useState('');
  useEffect(() => setText(joined), [joined]);

  const send = (list: string[] | null) =>
    save.mutate(
      { provider, projects: list, reason },
      {
        onSuccess: () => {
          toast(list === null ? t('{0}: every project.', provider) : t('{0}: {1} project(s).', provider, list.length), 'success');
          setReason('');
        },
        onError: (error) => toast(error.message, 'error'),
      },
    );
  const slugs = text
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);

  return (
    <tr className="align-top">
      <Td>
        <Mono>{provider}</Mono>
        <p className="text-xs text-ink-muted">{limited ? (projects.length ? t('these projects only') : t('no project')) : t('every project')}</p>
      </Td>
      <Td>
        <TextField label={t('Projects of {0}', provider)} value={text} placeholder={t('every project')} onChange={(event) => setText(event.target.value)} hint={t('Project slugs, comma-separated.')} />
      </Td>
      <Td>
        <TextField label={t('Reason for {0}', provider)} value={reason} onChange={(event) => setReason(event.target.value)} />
      </Td>
      <Td>
        <div className="flex gap-1 pt-[26px]">
          <Button size="sm" variant="primary" busy={save.isPending} onClick={() => send(slugs)}>
            {t('Only these')}
          </Button>
          {limited && (
            <Button size="sm" variant="ghost" busy={save.isPending} onClick={() => send(null)}>
              {t('Every project')}
            </Button>
          )}
        </div>
      </Td>
    </tr>
  );
}
