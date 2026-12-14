import { useEffect, useState } from 'react';
import { usePrices, useProviders, useSetAllowlist, useSetPrices } from '../api/queries';
import type { PriceList, ProviderReport, ProviderStatus } from '../api/types';
import { Button, Card, CardHeader, ErrorState, Mono, PageHeader, Spinner, Table, Td, TextField, Th, useToast } from '../components/ui';
import { Page } from '../layout/AppShell';

/** Providers of the gateway: key status, egress allowlist and token prices. */
export function ProvidersPage() {
  const providers = useProviders();
  const prices = usePrices();
  return (
    <Page>
      <PageHeader title="Providers" description="Model providers of the gateway. API keys stay in the .env file of the platform; this page never shows them." />
      <div className="space-y-6">
        {providers.error ? <ErrorState error={providers.error} /> : providers.isPending ? <Spinner /> : <EgressCard report={providers.data} />}
        {prices.error ? (
          <ErrorState error={prices.error} />
        ) : prices.isPending || !providers.data ? (
          prices.isPending && <Spinner />
        ) : (
          <PricesCard providers={providers.data.providers} prices={prices.data} />
        )}
      </div>
    </Page>
  );
}

function EgressCard({ report }: { report: ProviderReport }) {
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
          toast(`${provider.name}: ${allowed.has(provider.host) ? 'allowed' : 'blocked'}`);
          setReason('');
        },
      },
    );
  };

  return (
    <Card>
      <CardHeader
        title={`Egress mode: ${report.egress_mode}`}
        actions={
          <p className="text-xs text-ink-muted">
            {localOnly
              ? 'local-only: no request leaves the host, whatever the allowlist. Change EGRESS_MODE in .env to use a remote provider.'
              : 'A remote provider gets requests only when its host is in the allowlist.'}
          </p>
        }
      />
      <Table>
        <thead>
          <tr>
            <Th>Provider</Th>
            <Th>Kind</Th>
            <Th>Host</Th>
            <Th>API key</Th>
            <Th>Requests</Th>
            <Th />
          </tr>
        </thead>
        <tbody>
          {report.providers.map((provider) => (
            <tr key={provider.name}>
              <Td>
                <Mono>{provider.name}</Mono>
              </Td>
              <Td>{provider.local ? `${provider.kind} (local)` : provider.kind}</Td>
              <Td>{provider.host ? <Mono>{provider.host}</Mono> : '—'}</Td>
              <Td>
                {provider.key_env ? (
                  provider.key_set ? (
                    <span className="text-pass">set ({provider.key_env})</span>
                  ) : (
                    <span className="text-warn">not set ({provider.key_env})</span>
                  )
                ) : (
                  <span className="text-ink-muted">not needed</span>
                )}
              </Td>
              <Td>{provider.allowed ? <span className="text-pass">allowed</span> : <span className="text-ink-muted">blocked</span>}</Td>
              <Td>
                {!provider.local && provider.host && (
                  <Button size="sm" busy={setAllowlist.isPending} onClick={() => toggle(provider)}>
                    {report.allowlist.includes(provider.host) ? 'Remove from allowlist' : 'Add to allowlist'}
                  </Button>
                )}
              </Td>
            </tr>
          ))}
        </tbody>
      </Table>
      <div className="max-w-md border-t border-line px-4 py-3">
        <TextField label="Reason (audit log, optional)" value={reason} maxLength={500} onChange={(event) => setReason(event.target.value)} />
        {setAllowlist.error && <ErrorState error={setAllowlist.error} />}
      </div>
    </Card>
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
      { onSuccess: () => toast('Prices saved') },
    );

  return (
    <Card>
      <CardHeader
        title="Token prices"
        actions={<p className="text-xs text-ink-muted">Price per 1M tokens, in your currency. 0: no cost is shown. Runs and gates use these prices.</p>}
      />
      <Table>
        <thead>
          <tr>
            <Th>Provider</Th>
            <Th>Input per 1M tokens</Th>
            <Th>Output per 1M tokens</Th>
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
                    aria-label={`${provider.name} ${side} price`}
                    type="number"
                    min={0}
                    step="any"
                    className="h-8 w-32 rounded-md border border-line-strong bg-canvas px-2 text-sm text-ink"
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
          Save prices
        </Button>
        {invalid && <p className="text-xs text-warn">A price must be 0 or more.</p>}
        {setPrices.error && <ErrorState error={setPrices.error} />}
      </div>
    </Card>
  );
}
