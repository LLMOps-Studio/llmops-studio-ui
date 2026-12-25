import { useEffect, useState } from 'react';
import { usePrices, useProviderAccess, useProviders, useSetAllowlist, useSetPrices } from '../api/queries';
import { useRemoveProvider, useSetEgressMode } from '../api/platform';
import type { PriceList, ProviderAccess, ProviderReport, ProviderStatus } from '../api/types';
import { Button, Card, CardHeader, ErrorState, Mono, PageHeader, Spinner, StateBar, SelectField, StateChip, Table, Td, TextField, Th, useToast } from '../components/ui';
import { Page } from '../layout/AppShell';
import { OperateTabs } from '../layout/AreaTabs';
import { t } from '../i18n';
import { OllamaCard } from '../operate/OllamaCard';
import { OtherAddresses } from '../operate/OtherAddresses';
import { ProviderProjectsRow } from '../operate/ProviderProjects';
import { AddProviderForm, KeyForm, RemoteModels } from '../operate/ProviderForms';

/** Model providers with their keys, the Ollama in use, other addresses and token prices (canvas: Providers). */
export function ProvidersPage() {
  const providers = useProviders();
  const prices = usePrices();
  return (
    <Page>
      <PageHeader crumb={t('Operate')} title={t('Providers')} />
      <OperateTabs />
      {providers.error ? (
        <ErrorState error={providers.error} />
      ) : providers.isPending ? (
        <Spinner />
      ) : (
        <>
          <ModeBar report={providers.data} />
          <div className="grid items-start gap-3.5 xl:grid-cols-[minmax(0,1fr)_340px]">
            <div className="flex min-w-0 flex-col gap-3.5">
              <ProvidersCard report={providers.data} prices={prices.data} />
              <RemoteModels report={providers.data} />
              <OtherAddresses />
            </div>
            <div className="flex min-w-0 flex-col gap-3.5">
              <OllamaCard />
              <TrafficCard report={providers.data} />
            </div>
          </div>
        </>
      )}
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

/** Where requests may go, in one word. */
function ModeBar({ report }: { report: ProviderReport }) {
  const localOnly = report.egress_mode === 'local-only';
  return (
    <StateBar
      label={t('State')}
      state={localOnly ? t('LOCAL ONLY') : t('ALLOWLIST')}
      tone={localOnly ? 'good' : 'none'}
      line={localOnly ? t('no request leaves this machine') : t('requests go only to the addresses below')}
    />
  );
}

/** May a request leave this machine at all? (canvas: Providers) */
function TrafficCard({ report }: { report: ProviderReport }) {
  const setMode = useSetEgressMode();
  const toast = useToast();
  const localOnly = report.egress_mode === 'local-only';
  return (
    <Card>
      <CardHeader title={t('What may leave this machine')} />
      <div className="grid gap-3 border-t border-line p-[18px]">
        <SelectField
          label={t('Traffic')}
          value={report.egress_mode}
          disabled={report.egress_locked || setMode.isPending}
          hint={report.egress_locked ? t('The installation keeps this setting (EGRESS_LOCKED).') : undefined}
          error={setMode.error?.message}
          onChange={(event) => setMode.mutate(event.target.value as 'local-only' | 'allowlist', { onSuccess: () => toast(t('Saved, in use now.'), 'success') })}
        >
          <option value="local-only">{t('local only')}</option>
          <option value="allowlist">{t('allowlist')}</option>
        </SelectField>
        <p className="text-xs text-ink-muted">
          {localOnly ? t('Only models on this machine. Remote models, your own check service and messages stop.') : t('A new address needs an admin. Each change goes to the audit log.')}
        </p>
      </div>
    </Card>
  );
}

function ProvidersCard({ report, prices }: { report: ProviderReport; prices: PriceList | undefined }) {
  const setAllowlist = useSetAllowlist();
  const toast = useToast();
  const [reason, setReason] = useState('');
  const remove = useRemoveProvider();
  const [editing, setEditing] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const localOnly = report.egress_mode === 'local-only';
  const edited = report.providers.find((provider) => provider.name === editing);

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
      {edited && <KeyForm key={edited.name} provider={edited} onDone={() => setEditing(null)} />}
      <Card aria-label={t('Providers')} className="overflow-hidden">
        <CardHeader
          title={t('Model providers')}
          actions={
            <Button size="sm" aria-expanded={adding} onClick={() => setAdding(!adding)}>
              {t('Add a provider')}
            </Button>
          }
        />
        {adding && (
          <AddProviderForm
            onDone={(name) => {
              setAdding(false);
              setEditing(name);
            }}
          />
        )}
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
                  {!provider.key_env && !provider.added ? (
                    <span className="text-ink-muted">{t('not needed')}</span>
                  ) : (
                    <span className={provider.key_set ? 'text-pass' : 'text-warn'}>{!provider.key_set ? t('not set') : provider.key_source === 'app' ? t('set in the app') : t('set in .env')}</span>
                  )}
                </Td>
                <Td>
                  <StateChip tone={provider.local || (provider.allowed && !localOnly) ? 'good' : 'none'}>
                    {provider.local ? t('LOCAL') : provider.allowed && !localOnly ? t('ALLOWED') : t('BLOCKED')}
                  </StateChip>
                </Td>
                <Td className="font-mono text-xs">{provider.local ? '0 / 0' : priceOf(provider.name)}</Td>
                <Td className="text-right">
                  <span className="flex justify-end gap-2">
                    {(provider.key_env || provider.added) && (
                      <Button
                        size="sm"
                        variant={provider.key_set ? 'secondary' : 'primary'}
                        aria-label={provider.key_set ? t('Replace the key of {0}', provider.name) : t('Add a key for {0}', provider.name)}
                        onClick={() => setEditing(provider.name)}
                      >
                        {provider.key_set ? t('Replace key') : t('Add key')}
                      </Button>
                    )}
                    {!provider.local && provider.host && (
                      <Button
                        size="sm"
                        busy={setAllowlist.isPending}
                        onClick={() => toggle(provider)}
                        aria-label={report.allowlist.includes(provider.host) ? t('Block {0}', provider.name) : t('Allow {0}', provider.name)}
                      >
                        {report.allowlist.includes(provider.host) ? t('Block') : t('Allow')}
                      </Button>
                    )}
                    {provider.added && (
                      <Button
                        size="sm"
                        busy={remove.isPending}
                        aria-label={t('Remove {0}', provider.name)}
                        onClick={() => remove.mutate(provider.name, { onError: (error) => toast(error.message, 'error') })}
                      >
                        {t('Remove')}
                      </Button>
                    )}
                  </span>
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
      <CardHeader title={t('Token prices')} note={t('Price per 1M tokens, in your currency. 0: no cost is shown. Runs and gates use these prices.')} />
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
  const limits = new Map((access.data ?? []).map((item: ProviderAccess) => [item.provider, item.projects ?? null]));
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
              <Th>
                <span className="sr-only">{t('Actions')}</span>
              </Th>
            </tr>
          </thead>
          <tbody>
            {providers.map((provider) => (
              <ProviderProjectsRow key={provider.name} provider={provider.name} projects={limits.get(provider.name) ?? null} />
            ))}
          </tbody>
        </Table>
      )}
    </Card>
  );
}
